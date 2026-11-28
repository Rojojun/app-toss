package com.rojojun.familyshare.household;

import com.rojojun.familyshare.auth.ApiTokenIssuer;
import com.rojojun.familyshare.common.ApiException;
import com.rojojun.familyshare.common.ErrorCode;
import com.rojojun.familyshare.invitation.*;
import com.rojojun.familyshare.user.AppUserModel;
import com.rojojun.familyshare.user.AppUserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.event.EventListener;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "server.servlet.context-path=/api/v1")
@Import(HouseholdTypeRegressionTest.FailureConfig.class)
class HouseholdTypeRegressionTest {
    @Autowired HouseholdService service;
    @Autowired HouseholdRepository households;
    @Autowired HouseholdMemberRepository members;
    @Autowired AppUserRepository users;
    @Autowired InvitationService invitations;
    @Autowired InvitationRepository invitationRepository;
    @Autowired InvitationTokenGenerator tokens;
    @Autowired ApiTokenIssuer apiTokens;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired FailingTypeListener failure;
    @Value("${local.server.port}") int port;
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    private Fixture fixture(HouseholdType type, boolean withMember) {
        return new TransactionTemplate(transactionManager).execute(status -> {
            var owner = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var member = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var outsider = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var snapshot = service.create(owner.getId(), "우리집", "관리자", type);
            if (withMember) members.save(HouseholdMember.member(snapshot.household(), member, "구성원"));
            // 과거 SINGLE 가구에 남아 있는 초대도 재현한다.
            var token = tokens.generate();
            var invitation = invitationRepository.save(InvitationModel.create(snapshot.household().getId(),
                    token.tokenHash(), 1, Instant.now().plusSeconds(3600)));
            return new Fixture(snapshot.household().getId(), owner.getId(), member.getId(), outsider.getId(),
                    invitation.getId(), token.rawToken());
        });
    }

    @Test
    void sameTypeKeepsInvitation() {
        var f = fixture(HouseholdType.FAMILY, false);
        service.changeHouseholdType(f.owner, f.household, HouseholdType.FAMILY);
        assertThat(invitationRepository.findById(f.invitation)).isPresent();
    }

    @Test
    void realTypeChangeInvalidatesEveryInvitationAndPreservesReason() {
        for (var initial : HouseholdType.values()) {
            var f = fixture(initial, false);
            var token = tokens.generate();
            invitationRepository.save(InvitationModel.create(f.household, token.tokenHash(), 1,
                    Instant.now().plusSeconds(3600)));
            var target = initial == HouseholdType.FAMILY ? HouseholdType.SINGLE : HouseholdType.FAMILY;
            service.changeHouseholdType(f.owner, f.household, target);
            assertThat(households.getHousehold(f.household).getHouseholdType()).isEqualTo(target);
            assertThat(invitationRepository.findAllByHouseholdId(f.household)).hasSize(2).allSatisfy(i -> {
                assertThat(i.isAvailableAt(Instant.now())).isFalse();
                assertThat(i.getInvalidationReason()).isEqualTo(InvitationUnavailableReason.HOUSEHOLD_TYPE_CHANGED);
            });
        }
    }

    @Test
    void listenerFailureRollsBackTypeAndInvitations() {
        var f = fixture(HouseholdType.FAMILY, false);
        failure.household.set(f.household);
        try {
            assertThatThrownBy(() -> service.changeHouseholdType(f.owner, f.household, HouseholdType.SINGLE))
                    .hasRootCauseInstanceOf(IllegalStateException.class);
        } finally {
            failure.household.set(null);
        }
        assertThat(households.getHousehold(f.household).getHouseholdType()).isEqualTo(HouseholdType.FAMILY);
        assertThat(invitationRepository.findById(f.invitation)).isPresent();
    }

    @Test
    void singleRejectsIssuingAndAcceptingLegacyInvitation() {
        var f = fixture(HouseholdType.SINGLE, false);
        assertCode(() -> invitations.issue(f.owner, f.household, 1, Duration.ofHours(1)), ErrorCode.VALIDATION_ERROR);
        assertCode(() -> invitations.accept(f.outsider, f.token, "가입자"), ErrorCode.VALIDATION_ERROR);
        assertThat(invitationRepository.findById(f.invitation).orElseThrow().getUsedCount()).isZero();
        assertThat(members.findAllByIdHouseholdIdOrderByJoinedAt(f.household)).hasSize(1);
    }

    @Test
    void familyAcceptsAndExistingMemberRetryDoesNotConsumeAgain() {
        var f = fixture(HouseholdType.FAMILY, false);
        assertThat(invitations.accept(f.outsider, f.token, "가입자").created()).isTrue();
        assertThat(invitations.accept(f.outsider, f.token, "가입자").created()).isFalse();
        assertThat(invitationRepository.findById(f.invitation).orElseThrow().getUsedCount()).isEqualTo(1);
    }

    @Test
    void memberAndOutsiderCannotChangeTypeOrRemoveOriginalOwner() {
        var f = fixture(HouseholdType.FAMILY, true);
        assertCode(() -> service.changeHouseholdType(f.member, f.household, HouseholdType.SINGLE), ErrorCode.OWNER_REQUIRED);
        assertCode(() -> service.changeHouseholdType(f.outsider, f.household, HouseholdType.SINGLE), ErrorCode.NOT_FOUND);
        assertCode(() -> service.startSingleHousehold(f.outsider, f.household, f.member, "혼자", "나"), ErrorCode.NOT_FOUND);
        assertThat(members.findAllByIdHouseholdIdOrderByJoinedAt(f.household)).hasSize(2);
        assertThat(invitationRepository.findById(f.invitation)).isPresent();
    }

    @Test
    void detailAndMeExposeHouseholdTypeOverHttp() throws Exception {
        for (var type : HouseholdType.values()) {
            var f = fixture(type, false);
            var detail = request(f.owner, "GET", "/households/" + f.household, null);
            assertThat(detail.statusCode()).isEqualTo(200);
            assertThat(detail.body()).contains("\"householdType\":\"" + type + "\"");
            var me = request(f.owner, "GET", "/me", null);
            assertThat(me.statusCode()).isEqualTo(200);
            assertThat(me.body()).contains("\"householdType\":\"" + type + "\"");
        }
    }

    @Test
    void legacyCreateDefaultsToFamilyWhileNewSingleRemainsExplicit() throws Exception {
        var f = fixture(HouseholdType.FAMILY, false);
        for (var body : new String[]{"{\"name\":\"구버전\",\"nickname\":\"나\"}", "{\"name\":\"구버전\",\"nickname\":\"나\",\"householdType\":null}"}) {
            var response = request(f.owner, "POST", "/households", body);
            assertThat(response.statusCode()).isEqualTo(201);
            assertThat(response.body()).contains("\"householdType\":\"FAMILY\"");
        }
    }

    @Test
    void createRejectsUnknownTypeAndInvalidNameOverHttp() throws Exception {
        var f = fixture(HouseholdType.FAMILY, false);
        for (var body : new String[]{
                "{\"name\":\"집\",\"nickname\":\"나\",\"householdType\":\"UNKNOWN\"}",
                "{\"name\":\" \",\"nickname\":\"나\",\"householdType\":\"SINGLE\"}"}) {
            var response = request(f.owner, "POST", "/households", body);
            assertThat(response.statusCode()).isEqualTo(400);
            assertThat(response.body()).contains("\"code\":\"VALIDATION_ERROR\"");
        }
        assertThat(members.findHouseholdsForUser(f.owner)).hasSize(1);
    }

    @Test
    void typeAndTransitionEndpointsValidateInputAndPermissions() throws Exception {
        var f = fixture(HouseholdType.FAMILY, true);
        assertThat(request(f.owner, "PATCH", "/households/" + f.household + "/type", "{}").statusCode()).isEqualTo(400);
        assertThat(request(f.member, "PATCH", "/households/" + f.household + "/type",
                "{\"householdType\":\"SINGLE\"}").statusCode()).isEqualTo(403);
        assertThat(request(f.outsider, "POST", "/households/" + f.household + "/single-transition",
                "{\"name\":\"혼자\",\"nickname\":\"나\"}").statusCode()).isEqualTo(404);
        assertThat(request(f.owner, "POST", "/households/" + f.household + "/single-transition",
                "{\"name\":\"혼자\",\"nickname\":\"나\"}").statusCode()).isEqualTo(409);
        assertThat(request(f.owner, "POST", "/households/" + f.household + "/single-transition",
                "{\"name\":\"혼자\",\"nickname\":\" \"}").statusCode()).isEqualTo(400);
        assertThat(members.findAllByIdHouseholdIdOrderByJoinedAt(f.household)).hasSize(2);
    }

    private HttpResponse<String> request(UUID user, String method, String path, String body) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .timeout(Duration.ofSeconds(10))
                .header("Authorization", "Bearer " + apiTokens.issue(user).accessToken())
                .header("Content-Type", "application/json")
                .method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofString(body));
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    private void assertCode(Runnable operation, ErrorCode code) {
        assertThatThrownBy(operation::run).isInstanceOfSatisfying(ApiException.class,
                error -> assertThat(error.code()).isEqualTo(code));
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class FailureConfig {
        @Bean FailingTypeListener failingTypeListener() { return new FailingTypeListener(); }
    }

    static class FailingTypeListener {
        final AtomicReference<UUID> household = new AtomicReference<>();
        @EventListener
        public void on(HouseholdTypeChanged event) {
            if (event.uuid().equals(household.get())) throw new IllegalStateException("초대 파기 중 실패 재현");
        }
    }

    private record Fixture(UUID household, UUID owner, UUID member, UUID outsider, UUID invitation, String token) {}
}
