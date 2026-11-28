package com.rojojun.familyshare.invitation;

import com.rojojun.familyshare.common.ApiException;
import com.rojojun.familyshare.common.ErrorCode;
import com.rojojun.familyshare.household.HouseholdMemberId;
import com.rojojun.familyshare.household.HouseholdMemberRepository;
import com.rojojun.familyshare.household.HouseholdService;
import com.rojojun.familyshare.household.HouseholdType;
import com.rojojun.familyshare.user.AppUserModel;
import com.rojojun.familyshare.user.AppUserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.util.UUID;
import java.util.function.Consumer;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
class InvitationFreshStateTest {
    @Autowired InvitationService service;
    @Autowired InvitationRepository invitations;
    @Autowired InvitationTokenGenerator tokens;
    @Autowired HouseholdService households;
    @Autowired HouseholdMemberRepository members;
    @Autowired AppUserRepository users;
    @Autowired PlatformTransactionManager transactionManager;

    @Test
    void rejectsInvitationConsumedAfterHouseholdIdWasRead() {
        assertRejectsStaleInvitation(f -> service.accept(f.first, f.token, "첫 가입자"));
    }

    @Test
    void rejectsInvitationRevokedAfterHouseholdIdWasRead() {
        assertRejectsStaleInvitation(f -> service.revoke(f.owner, f.household, f.invitation));
    }

    @Test
    void rejectsInvitationDeletedAfterHouseholdIdWasRead() {
        var tx = new TransactionTemplate(transactionManager);
        var separate = new TransactionTemplate(transactionManager);
        separate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        var issued = tx.execute(status -> {
            var owner = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var household = households.create(owner.getId(), "우리집", "관리자", HouseholdType.FAMILY);
            return service.issue(owner.getId(), household.household().getId(), 1, Duration.ofHours(1));
        });

        assertThatThrownBy(() -> tx.executeWithoutResult(status -> {
            invitations.findHouseholdIdByTokenHash(tokens.hash(issued.rawToken())).orElseThrow();
            separate.executeWithoutResult(other -> invitations.deleteById(issued.invitation().getId()));
            invitations.getByTokenHashForUpdate(tokens.hash(issued.rawToken()));
        })).isInstanceOf(InvitationNotFoundException.class);
    }

    private void assertRejectsStaleInvitation(Consumer<Fixture> interveningChange) {
        var tx = new TransactionTemplate(transactionManager);
        var separate = new TransactionTemplate(transactionManager);
        separate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        var f = tx.execute(status -> {
            var owner = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var first = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var second = users.save(AppUserModel.of(UUID.randomUUID().toString()));
            var household = households.create(owner.getId(), "우리집", "관리자", HouseholdType.FAMILY);
            var issued = service.issue(owner.getId(), household.household().getId(), 1, Duration.ofHours(1));
            return new Fixture(owner.getId(), first.getId(), second.getId(),
                    household.household().getId(), issued.invitation().getId(), issued.rawToken());
        });

        assertThatThrownBy(() -> tx.executeWithoutResult(status -> {
            // 잠금 전에는 가구 ID만 읽어 초대 엔티티를 영속성 컨텍스트에 올리지 않는다.
            var householdId = invitations.findHouseholdIdByTokenHash(tokens.hash(f.token)).orElseThrow();
            assertThat(householdId).isEqualTo(f.household);

            // 독립 트랜잭션이 먼저 변경하고 커밋한 상황을 재현한다.
            separate.executeWithoutResult(other -> interveningChange.accept(f));

            service.accept(f.second, f.token, "두 번째 가입자");
        })).isInstanceOfSatisfying(ApiException.class,
                error -> assertThat(error.code()).isEqualTo(ErrorCode.INVITATION_UNAVAILABLE));

        assertThat(members.findById(new HouseholdMemberId(f.household, f.second))).isEmpty();
    }

    private record Fixture(UUID owner, UUID first, UUID second,
                           UUID household, UUID invitation, String token) {}
}
