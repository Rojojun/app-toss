package com.rojojun.familyshare.household;

import com.rojojun.familyshare.common.ApiException;
import com.rojojun.familyshare.common.ErrorCode;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

public class HouseholdChangeDto {
    public record Request(@NotNull UUID householdId, @NotNull HouseholdChange.Kind kind,
                          HouseholdType householdType, UUID newOwnerUserId,
                          @Size(max = 100) String name, @Size(max = 20) String nickname) {
        void validate() {
            boolean valid = householdId != null && kind != null && switch (kind) {
                case CHANGE_TYPE -> householdType != null && newOwnerUserId == null && name == null && nickname == null;
                case START_SINGLE -> householdType == null && name != null && !name.isBlank()
                        && name.length() <= 100 && nickname != null && !nickname.isBlank() && nickname.length() <= 20;
            };
            if (!valid) throw new ApiException(ErrorCode.VALIDATION_ERROR, "가구 변경 요청을 확인해 주세요.");
        }

        String fingerprint() {
            var canonical = new StringBuilder();
            for (Object value : new Object[]{householdId, kind, householdType, newOwnerUserId, name, nickname}) {
                String text = value == null ? "" : value.toString();
                canonical.append(value == null ? -1 : text.length()).append(':').append(text);
            }
            try {
                return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                        .digest(canonical.toString().getBytes(StandardCharsets.UTF_8)));
            } catch (NoSuchAlgorithmException impossible) {
                throw new IllegalStateException(impossible);
            }
        }
    }

    public record Result(UUID requestId, UUID sourceHouseholdId, HouseholdChange.Kind kind,
                         UUID householdId, String householdName, HouseholdType householdType,
                         HouseholdMemberRole myRole, String myNickname, boolean departed,
                         String recipientNickname, Instant completedAt) {
        static Result from(HouseholdChange receipt) {
            return new Result(receipt.getId().requestId(), receipt.getSourceHouseholdId(), receipt.getKind(),
                    receipt.getHouseholdId(), receipt.getHouseholdName(), receipt.getHouseholdType(),
                    receipt.getMyRole(), receipt.getMyNickname(), receipt.getKind() == HouseholdChange.Kind.START_SINGLE,
                    receipt.getRecipientNickname(), receipt.getCompletedAt());
        }
    }
}
