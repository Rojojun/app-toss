package com.rojojun.familyshare.invitation;

import com.rojojun.familyshare.household.HouseholdMember;
import com.rojojun.familyshare.household.HouseholdMemberId;
import com.rojojun.familyshare.household.HouseholdMemberRepository;
import com.rojojun.familyshare.household.HouseholdRepository;
import com.rojojun.familyshare.user.AppUserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

@RequiredArgsConstructor
@Service
public class InvitationService {

    private final InvitationRepository invitationRepository;
    private final InvitationTokenGenerator tokenGenerator;
    private final HouseholdRepository householdRepository;
    private final HouseholdMemberRepository memberRepository;
    private final AppUserRepository appUserRepository;

    @Transactional
    public Issued issue(UUID userId, UUID householdId, int maxUses, Duration validFor) {
        var household = householdRepository.getHouseholdForUpdate(householdId);
        memberRepository.getMember(householdId, userId).requireOwner();
        household.requireFamily();

        var issued = tokenGenerator.generate();
        var invitation = invitationRepository.save(InvitationModel.create(
                householdId,
                issued.tokenHash(),
                maxUses,
                Instant.now().plus(validFor)
        ));

        return new Issued(invitation, issued.rawToken());
    }

    @Transactional(readOnly = true)
    public Preview preview(String rawToken) {
        return preview(rawToken, null);
    }

    @Transactional(readOnly = true)
    public Preview preview(String rawToken, UUID userId) {
        var invitation = invitationRepository.getByTokenHash(tokenGenerator.hash(rawToken));
        var household = householdRepository.getHousehold(invitation.getHouseholdId());
        var reason = invitation.unavailableReasonAt(Instant.now());
        if (reason == null && household.getHouseholdType() != com.rojojun.familyshare.household.HouseholdType.FAMILY)
            reason = InvitationUnavailableReason.NOT_FAMILY;
        boolean member = userId != null && memberRepository.existsById(new HouseholdMemberId(household.getId(), userId));
        return new Preview(household.getName(), reason == null, reason, member ? household.getId() : null, member);
    }

    @Transactional
    public Accepted accept(UUID userId, String rawToken, String nickname) {
        var tokenHash = tokenGenerator.hash(rawToken);
        var householdId = invitationRepository.findHouseholdIdByTokenHash(tokenHash)
                .orElseThrow(InvitationNotFoundException::new);

        var household = householdRepository.getHouseholdForUpdate(householdId);
        var invitation = invitationRepository.getByTokenHashForUpdate(tokenHash);

        return memberRepository.findById(new HouseholdMemberId(invitation.getHouseholdId(), userId))
                .map(existing -> new Accepted(existing, false))
                .orElseGet(() ->{
                    return new Accepted(memberRepository.save(invitation.accept(
                            household,
                            appUserRepository.getReferenceById(userId),
                            nickname,
                            Instant.now())), true);
                });
    }

    @Transactional
    public void revoke(UUID userId, UUID householdId, UUID invitationId) {
        householdRepository.getHouseholdForUpdate(householdId);
        memberRepository.getMember(householdId, userId).requireOwner();

        invitationRepository.getInHousehold(invitationId, householdId).revokeAt(Instant.now());
    }

    public record Issued(InvitationModel invitation, String rawToken) {}

    public record Preview(String householdName, boolean available, InvitationUnavailableReason reason,
                          UUID householdId, boolean alreadyMember) {}

    public record Accepted(HouseholdMember member, boolean created) {}
}
