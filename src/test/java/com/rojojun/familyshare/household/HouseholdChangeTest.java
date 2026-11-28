package com.rojojun.familyshare.household;

import com.rojojun.familyshare.auth.ApiTokenIssuer;
import com.rojojun.familyshare.common.ApiException;
import com.rojojun.familyshare.common.ErrorCode;
import com.rojojun.familyshare.invitation.*;
import com.rojojun.familyshare.user.*;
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
import tools.jackson.databind.json.JsonMapper;

import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "server.servlet.context-path=/api/v1")
@Import(HouseholdChangeTest.FailureConfig.class)
class HouseholdChangeTest {
    @Autowired HouseholdChangeService changes;
    @Autowired HouseholdChangeRepository receipts;
    @Autowired HouseholdService households;
    @Autowired HouseholdMemberRepository members;
    @Autowired AppUserRepository users;
    @Autowired InvitationService invitations;
    @Autowired InvitationRepository invitationRows;
    @Autowired ApiTokenIssuer tokens;
    @Autowired PlatformTransactionManager transactions;
    @Autowired FailingListener failure;
    @Value("${local.server.port}") int port;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final JsonMapper json = JsonMapper.builder().build();

    private Fixture fixture(boolean withMembers) {
        return new TransactionTemplate(transactions).execute(status -> {
            var owner = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var member = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var source = households.create(owner.getId(), "함께 쓰는 집", "가구장", HouseholdType.FAMILY);
            if (withMembers) {
                members.save(HouseholdMember.member(source.household(), member, "남은 구성원"));
                for (int i = 0; i < 2; i++) members.save(HouseholdMember.member(source.household(),
                        users.save(AppUserModel.of(UUID.randomUUID().toString())), "멤버" + i));
            }
            var other = households.create(owner.getId(), "별도 공간", "나", HouseholdType.FAMILY);
            var invite = invitations.issue(owner.getId(), source.household().getId(), 3, Duration.ofDays(1));
            return new Fixture(owner.getId(), member.getId(), source.household().getId(), other.household().getId(), invite);
        });
    }

    @Test
    void lostResponseIsRecoveredWithoutCreatingAnotherSpaceOrLosingOtherMemberships() {
        var f = fixture(true);
        var request = split(f, f.member);
        var id = UUID.randomUUID();
        var first = changes.execute(f.owner, id, request); // Simulate discarding the response.
        assertThatThrownBy(() -> households.get(f.owner, f.source)).isInstanceOf(ApiException.class);
        assertThat(changes.get(f.owner, id)).isEqualTo(first);
        assertThat(changes.execute(f.owner, id, request)).isEqualTo(first);
        assertThat(members.findHouseholdsForUser(f.owner)).extracting(HouseholdMemberRepository.HouseholdSummaryProjection::getHouseholdId)
                .containsExactlyInAnyOrder(f.other, first.householdId());
        assertThat(members.getMember(f.source, f.member).getRole()).isEqualTo(HouseholdMemberRole.OWNER);
        assertThat(invitationRows.findById(f.invite.invitation().getId()).orElseThrow().isAvailableAt(Instant.now())).isTrue();
    }

    @Test
    void memberDepartureNeedsNoOwnershipTransfer() {
        var f = fixture(true);
        var result = changes.execute(f.member, UUID.randomUUID(), split(f, null));
        assertThat(result.recipientNickname()).isNull();
        assertThat(result.departed()).isTrue();
        assertThat(result.householdType()).isEqualTo(HouseholdType.SINGLE);
        assertThat(members.getMember(f.source, f.owner).getRole()).isEqualTo(HouseholdMemberRole.OWNER);
        assertThat(members.findAllByIdHouseholdIdOrderByJoinedAt(f.source)).hasSize(3);
        assertThat(invitationRows.findById(f.invite.invitation().getId()).orElseThrow().isAvailableAt(Instant.now())).isTrue();
    }

    @Test
    void replayAndLookupKeepOriginalSnapshotAfterRenamingOrDissolvingResultSpace() {
        var f = fixture(true);
        var id = UUID.randomUUID();
        var request = split(f, f.member);
        var result = changes.execute(f.owner, id, request);
        households.rename(f.owner, result.householdId(), "바뀐 이름");
        households.dissolve(f.owner, result.householdId());
        assertThat(changes.get(f.owner, id)).isEqualTo(result);
        assertThat(changes.execute(f.owner, id, request)).isEqualTo(result);
    }

    @Test
    void failedTransferLeavesNoReceiptAndCanRetrySameKeyAfterCorrectingTarget() {
        var f = fixture(true);
        var id = UUID.randomUUID();
        assertThatThrownBy(() -> changes.execute(f.owner, id, split(f, UUID.randomUUID())))
                .isInstanceOf(ApiException.class);
        assertThat(receipts.findById(new HouseholdChange.Id(f.owner, id))).isEmpty();
        assertThat(members.getMember(f.source, f.owner).getRole()).isEqualTo(HouseholdMemberRole.OWNER);
        assertThat(changes.execute(f.owner, id, split(f, f.member)).departed()).isTrue();
    }

    @Test
    void receiptAndInvitationInvalidationRollbackTogether() {
        var f = fixture(false);
        var id = UUID.randomUUID();
        failure.household.set(f.source);
        try {
            assertThatThrownBy(() -> changes.execute(f.owner, id, type(f, HouseholdType.SINGLE)))
                    .isInstanceOf(RuntimeException.class);
        } finally { failure.household.set(null); }
        assertThat(receipts.findById(new HouseholdChange.Id(f.owner, id))).isEmpty();
        assertThat(households.get(f.owner, f.source).household().getHouseholdType()).isEqualTo(HouseholdType.FAMILY);
        assertThat(invitationRows.findById(f.invite.invitation().getId()).orElseThrow().isAvailableAt(Instant.now())).isTrue();
        assertThat(changes.execute(f.owner, id, type(f, HouseholdType.SINGLE)).householdType()).isEqualTo(HouseholdType.SINGLE);
    }

    @Test
    void keyReuseWithDifferentPayloadOrHouseholdIsRejected() {
        var f = fixture(false);
        var id = UUID.randomUUID();
        changes.execute(f.owner, id, type(f, HouseholdType.SINGLE));
        assertCode(() -> changes.execute(f.owner, id, type(f, HouseholdType.FAMILY)), ErrorCode.IDEMPOTENCY_CONFLICT);
        assertCode(() -> changes.execute(f.owner, id, new HouseholdChangeDto.Request(f.other,
                HouseholdChange.Kind.CHANGE_TYPE, HouseholdType.SINGLE, null, null, null)), ErrorCode.IDEMPOTENCY_CONFLICT);
        assertThat(households.get(f.owner, f.other).household().getHouseholdType()).isEqualTo(HouseholdType.FAMILY);
    }

    @Test
    void resultIsPrivateAndHttpRetryReturnsSameReceipt() throws Exception {
        var f = fixture(true);var id = UUID.randomUUID();
        var body = json.writeValueAsString(split(f, f.member));
        var first = request(f.owner, "PUT", "/household-changes/" + id, body);
        assertThat(first.statusCode()).isEqualTo(200);
        assertThat(request(f.owner, "PUT", "/household-changes/" + id, body).body()).isEqualTo(first.body());
        assertThat(request(f.owner, "GET", "/household-changes/" + id, null).body()).isEqualTo(first.body());
        assertThat(request(f.member, "GET", "/household-changes/" + id, null).statusCode()).isEqualTo(404);
        assertThat(request(null, "GET", "/household-changes/" + id, null).statusCode()).isEqualTo(401);
        var conflicting = request(f.owner, "PUT", "/household-changes/" + id, json.writeValueAsString(type(f, HouseholdType.SINGLE)));
        assertThat(conflicting.statusCode()).isEqualTo(409);
        assertThat(conflicting.body()).contains("IDEMPOTENCY_CONFLICT");
    }

    @Test
    void validatesCommandBeforeChangingMembership() throws Exception {
        var f = fixture(true);
        for (String body : new String[]{"{}", "{\"householdId\":\"" + f.source + "\",\"kind\":\"START_SINGLE\",\"name\":\" \",\"nickname\":\"나\"}",
                "{\"householdId\":\"" + f.source + "\",\"kind\":\"CHANGE_TYPE\"}"}) {
            assertThat(request(f.owner, "PUT", "/household-changes/" + UUID.randomUUID(), body).statusCode()).isEqualTo(400);
        }
        assertThat(members.getMember(f.source, f.owner).getRole()).isEqualTo(HouseholdMemberRole.OWNER);
    }

    @Test
    void settingChangeReasonSurvivesChangingBackAndJoiningIsStillRejected() throws Exception {
        var f = fixture(false);
        changes.execute(f.owner, UUID.randomUUID(), type(f, HouseholdType.SINGLE));
        var preview = request(f.member, "GET", "/invitations/" + f.invite.rawToken(), null);
        assertThat(preview.statusCode()).isEqualTo(200);
        assertThat(preview.body()).contains("HOUSEHOLD_TYPE_CHANGED", "\"available\":false", "\"alreadyMember\":false");
        assertThat(json.readTree(preview.body()).get("householdId").isNull()).isTrue();
        changes.execute(f.owner, UUID.randomUUID(), type(f, HouseholdType.FAMILY));
        assertThat(request(f.member, "POST", "/invitations/" + f.invite.rawToken() + "/accept", "{\"nickname\":\"나\"}").statusCode()).isEqualTo(410);
        assertThat(invitations.preview(f.invite.rawToken(), f.owner).alreadyMember()).isTrue();
        assertThat(invitationRows.findById(f.invite.invitation().getId()).orElseThrow().getUsedCount()).isZero();
    }

    @Test
    void noOpTypeRequestKeepsInvitesAvailable() {
        var f = fixture(false);
        changes.execute(f.owner, UUID.randomUUID(), type(f, HouseholdType.FAMILY));
        assertThat(invitations.preview(f.invite.rawToken()).available()).isTrue();
    }

    private HouseholdChangeDto.Request split(Fixture f, UUID recipient) {
        return new HouseholdChangeDto.Request(f.source, HouseholdChange.Kind.START_SINGLE, null, recipient, "나의 살림", "나");
    }
    private HouseholdChangeDto.Request type(Fixture f, HouseholdType type) {
        return new HouseholdChangeDto.Request(f.source, HouseholdChange.Kind.CHANGE_TYPE, type, null, null, null);
    }
    private HttpResponse<String> request(UUID actor, String method, String path, String body) throws Exception {
        var builder = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1" + path))
                .timeout(Duration.ofSeconds(10)).header("Content-Type", "application/json");
        if (actor != null) builder.header("Authorization", "Bearer " + tokens.issue(actor).accessToken());
        return http.send(builder.method(method, body == null ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
    }
    private void assertCode(Runnable action, ErrorCode code) {
        assertThatThrownBy(action::run).isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo(code));
    }
    private record Fixture(UUID owner, UUID member, UUID source, UUID other, InvitationService.Issued invite) { }
    @TestConfiguration(proxyBeanMethods = false)
    static class FailureConfig { @Bean FailingListener changeFailingListener() { return new FailingListener(); } }
    static class FailingListener {
        final AtomicReference<UUID> household = new AtomicReference<>();
        @EventListener public void fail(HouseholdTypeChanged event) {
            if (event.uuid().equals(household.get())) throw new IllegalStateException("Rollback receipt with household");
        }
    }
}
