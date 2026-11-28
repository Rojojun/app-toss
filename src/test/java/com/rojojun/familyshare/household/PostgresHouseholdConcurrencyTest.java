package com.rojojun.familyshare.household;

import com.rojojun.familyshare.common.ApiException;
import com.rojojun.familyshare.common.ErrorCode;
import com.rojojun.familyshare.invitation.InvitationRepository;
import com.rojojun.familyshare.invitation.InvitationService;
import com.rojojun.familyshare.user.AppUserModel;
import com.rojojun.familyshare.user.AppUserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.*;

/** POSTGRES_TEST_URL must point to an isolated test database, never a production database. */
@SpringBootTest(properties = {
        "spring.datasource.url=${POSTGRES_TEST_URL}",
        "spring.datasource.username=${POSTGRES_TEST_USER:postgres}",
        "spring.datasource.password=${POSTGRES_TEST_PASSWORD:postgres}",
        "spring.datasource.hikari.maximum-pool-size=6",
        "spring.datasource.hikari.connection-init-sql=SET lock_timeout = '10s'",
        "spring.jpa.hibernate.ddl-auto=validate",
        "spring.flyway.enabled=true"
})
@EnabledIfEnvironmentVariable(named = "POSTGRES_TEST_URL", matches = "jdbc:postgresql:.*")
@Timeout(40)
class PostgresHouseholdConcurrencyTest {
    @Autowired HouseholdService households;
    @Autowired HouseholdRepository householdRepository;
    @Autowired HouseholdMemberRepository members;
    @Autowired InvitationService invitations;
    @Autowired InvitationRepository invitationRepository;
    @Autowired AppUserRepository users;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired HouseholdChangeService changes;

    private Fixture fixture(boolean withMember) {
        return new TransactionTemplate(transactionManager).execute(status -> {
            var owner = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var first = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var second = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var household = households.create(owner.getId(), "경합 테스트", "관리자", HouseholdType.FAMILY);
            if (withMember) {
                members.save(HouseholdMember.member(household.household(), first, "구성원"));
            }
            var invite = invitations.issue(owner.getId(), household.household().getId(), 1, Duration.ofHours(1));
            return new Fixture(household.household().getId(), owner.getId(), first.getId(), second.getId(),
                    invite.invitation().getId(), invite.rawToken());
        });
    }

    @Test
    void duplicateTransitionCreatesOnlyOneNewHousehold() throws Exception {
        var f = fixture(true);
        var result = race(f, () -> households.startSingleHousehold(f.owner, f.household, f.first, "혼자", "나"),
                () -> households.startSingleHousehold(f.owner, f.household, f.first, "혼자", "나"));
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isEqualTo(ErrorCode.NOT_FOUND);
        var mine = members.findHouseholdsForUser(f.owner);
        assertThat(mine).hasSize(1);
        assertThat(mine.getFirst().getHouseholdType()).isEqualTo(HouseholdType.SINGLE);
        assertOwner(f.household, f.first);
    }

    @Test
    void sameRequestKeyReturnsTheSameCommittedReceiptToBothCallers() throws Exception {
        var f = fixture(true);
        var id = UUID.randomUUID();
        var command = new HouseholdChangeDto.Request(f.household, HouseholdChange.Kind.START_SINGLE,
                null, f.first, "나의 살림", "나");
        var result = race(f, () -> changes.execute(f.owner, id, command), () -> changes.execute(f.owner, id, command));
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isNull();
        assertThat(result.second.value).isEqualTo(result.first.value);
        assertThat(members.findHouseholdsForUser(f.owner)).hasSize(1);
        assertOwner(f.household, f.first);
        assertThat(invitationRepository.findById(f.invitation).orElseThrow().isAvailableAt(java.time.Instant.now())).isTrue();
    }

    @Test
    void lastInvitationUseCanBeConsumedOnlyOnce() throws Exception {
        var f = fixture(false);
        var result = race(f, () -> invitations.accept(f.first, f.token, "첫째"),
                () -> invitations.accept(f.second, f.token, "둘째"));
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isEqualTo(ErrorCode.INVITATION_UNAVAILABLE);
        assertThat(invitationRepository.findById(f.invitation).orElseThrow().getUsedCount()).isEqualTo(1);
        assertThat(members.findAllByIdHouseholdIdOrderByJoinedAt(f.household)).hasSize(2);
    }

    @Test
    void typeChangeBeforeAcceptancePreventsJoiningSingleHousehold() throws Exception {
        var f = fixture(false);
        var result = race(f, () -> households.changeHouseholdType(f.owner, f.household, HouseholdType.SINGLE),
                () -> invitations.accept(f.first, f.token, "가입자"));
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isEqualTo(ErrorCode.INVITATION_UNAVAILABLE);
        assertSingleOwnerOnly(f);
    }

    @Test
    void acceptanceBeforeTypeChangePreventsSingleWithMultipleMembers() throws Exception {
        var f = fixture(false);
        var result = race(f, () -> invitations.accept(f.first, f.token, "가입자"),
                () -> households.changeHouseholdType(f.owner, f.household, HouseholdType.SINGLE));
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isEqualTo(ErrorCode.OWNER_TRANSFER_REQUIRED);
        assertThat(householdRepository.getHousehold(f.household).getHouseholdType()).isEqualTo(HouseholdType.FAMILY);
        assertThat(members.findAllByIdHouseholdIdOrderByJoinedAt(f.household)).hasSize(2);
    }

    @Test
    void issueBeforeTypeChangeDoesNotLeaveNewUsableInvitations() throws Exception {
        var f = fixture(false);
        var result = race(f, () -> invitations.issue(f.owner, f.household, 1, Duration.ofHours(1)),
                () -> households.changeHouseholdType(f.owner, f.household, HouseholdType.SINGLE));
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isNull();
        assertThat(invitationRepository.findAllByHouseholdId(f.household)).allSatisfy(i -> assertThat(i.isAvailableAt(java.time.Instant.now())).isFalse());
        assertSingleOwnerOnly(f);
    }

    @Test
    void typeChangeBeforeIssuePreventsIssuingInvitation() throws Exception {
        var f = fixture(false);
        var result = race(f, () -> households.changeHouseholdType(f.owner, f.household, HouseholdType.SINGLE),
                () -> invitations.issue(f.owner, f.household, 1, Duration.ofHours(1)));
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertSingleOwnerOnly(f);
    }

    @Test
    void targetLeavingFirstAbortsTransitionWithoutLosingOwner() throws Exception {
        var f = fixture(true);
        var result = race(f, () -> { households.leave(f.first, f.household); return null; },
                () -> households.startSingleHousehold(f.owner, f.household, f.first, "혼자", "나"));
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertOwner(f.household, f.owner);
        assertThat(members.findHouseholdsForUser(f.owner)).hasSize(1);
        assertThat(invitationRepository.findById(f.invitation)).isPresent();
    }

    @Test
    void transferFirstPreventsNewOwnerLeavingWithoutAnotherTransfer() throws Exception {
        var f = fixture(true);
        var result = race(f, () -> households.startSingleHousehold(f.owner, f.household, f.first, "혼자", "나"),
                () -> { households.leave(f.first, f.household); return null; });
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isEqualTo(ErrorCode.OWNER_TRANSFER_REQUIRED);
        assertOwner(f.household, f.first);
    }

    @Test
    void targetRemovedFirstAbortsTransitionWithoutPartialChanges() throws Exception {
        var f = fixture(true);
        var result = race(f, () -> { households.removeMember(f.owner, f.household, f.first); return null; },
                () -> households.startSingleHousehold(f.owner, f.household, f.first, "혼자", "나"));
        assertThat(result.first.error).isNull();
        assertThat(result.second.error).isEqualTo(ErrorCode.VALIDATION_ERROR);
        assertOwner(f.household, f.owner);
        assertThat(invitationRepository.findById(f.invitation)).isPresent();
    }

    private void assertOwner(UUID householdId, UUID userId) {
        var list = members.findAllByIdHouseholdIdOrderByJoinedAt(householdId);
        assertThat(list.stream().filter(m -> m.getRole() == HouseholdMemberRole.OWNER).toList())
                .singleElement().satisfies(m -> assertThat(m.getUserId()).isEqualTo(userId));
    }

    private void assertSingleOwnerOnly(Fixture f) {
        assertThat(householdRepository.getHousehold(f.household).getHouseholdType()).isEqualTo(HouseholdType.SINGLE);
        assertThat(members.findAllByIdHouseholdIdOrderByJoinedAt(f.household)).hasSize(1);
        assertOwner(f.household, f.owner);
    }

    private Result race(Fixture f, Callable<?> first, Callable<?> second) throws Exception {
        var firstApplied = new CountDownLatch(1);
        var releaseFirst = new CountDownLatch(1);
        var secondStarted = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            var a = executor.submit(() -> attempt(() -> new TransactionTemplate(transactionManager).execute(status -> {
                householdRepository.getHouseholdForUpdate(f.household);
                var value = call(first);
                firstApplied.countDown();
                await(releaseFirst);
                return value;
            })));
            Future<Outcome> b = null;
            try {
                assertThat(firstApplied.await(15, TimeUnit.SECONDS)).as("첫 트랜잭션 잠금 및 변경").isTrue();
                b = executor.submit(() -> {
                    secondStarted.countDown();
                    return attempt(second);
                });
                assertThat(secondStarted.await(5, TimeUnit.SECONDS)).isTrue();
                var waiting = b;
                assertThatThrownBy(() -> waiting.get(300, TimeUnit.MILLISECONDS))
                        .as("첫 트랜잭션이 커밋되기 전 두 번째 요청은 대기해야 함")
                        .isInstanceOf(TimeoutException.class);
            } finally {
                releaseFirst.countDown();
            }
            return new Result(a.get(15, TimeUnit.SECONDS), b.get(15, TimeUnit.SECONDS));
        }
    }

    private Outcome attempt(Callable<?> action) throws Exception {
        try {
            return new Outcome(action.call(), null);
        } catch (ApiException e) {
            return new Outcome(null, e.code());
        }
    }

    private Object call(Callable<?> action) {
        try {
            return action.call();
        } catch (RuntimeException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private void await(CountDownLatch latch) {
        try {
            if (!latch.await(15, TimeUnit.SECONDS)) throw new IllegalStateException("트랜잭션 동기화 시간 초과");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(e);
        }
    }

    private record Outcome(Object value, ErrorCode error) {}
    private record Result(Outcome first, Outcome second) {}
    private record Fixture(UUID household, UUID owner, UUID first, UUID second, UUID invitation, String token) {}
}
