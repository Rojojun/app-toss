package com.rojojun.familyshare.household;

import com.rojojun.familyshare.common.ApiException;
import com.rojojun.familyshare.common.ErrorCode;
import com.rojojun.familyshare.user.AppUserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class HouseholdChangeService {
    private final AppUserRepository users;
    private final HouseholdService households;
    private final HouseholdMemberRepository members;
    private final HouseholdChangeRepository changes;

    @Transactional
    public HouseholdChangeDto.Result execute(UUID actor, UUID requestId, HouseholdChangeDto.Request request) {
        request.validate();
        // Serializes this user's request keys across app instances, including first-use races.
        users.findByIdForUpdate(actor).orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "사용자를 찾을 수 없습니다."))
                .requireActive();
        var id = new HouseholdChange.Id(actor, requestId);
        var existing = changes.findById(id);
        if (existing.isPresent()) {
            if (!existing.get().getFingerprint().equals(request.fingerprint()))
                throw new ApiException(ErrorCode.IDEMPOTENCY_CONFLICT, "같은 요청 번호에 다른 변경 내용을 사용할 수 없습니다.");
            return HouseholdChangeDto.Result.from(existing.get());
        }
        var result = switch (request.kind()) {
            case CHANGE_TYPE -> households.changeHouseholdType(actor, request.householdId(), request.householdType());
            case START_SINGLE -> households.startSingleHousehold(actor, request.householdId(), request.newOwnerUserId(),
                    request.name(), request.nickname());
        };
        String recipient = request.kind() == HouseholdChange.Kind.START_SINGLE && request.newOwnerUserId() != null
                ? members.getMember(request.householdId(), request.newOwnerUserId()).getNickname() : null;
        return HouseholdChangeDto.Result.from(changes.save(HouseholdChange.completed(id, request,
                request.fingerprint(), result, recipient)));
    }

    @Transactional(readOnly = true)
    public HouseholdChangeDto.Result get(UUID actor, UUID requestId) {
        return changes.findById(new HouseholdChange.Id(actor, requestId)).map(HouseholdChangeDto.Result::from)
                .orElseThrow(() -> new ApiException(ErrorCode.NOT_FOUND, "아직 확인된 변경 결과가 없습니다."));
    }
}
