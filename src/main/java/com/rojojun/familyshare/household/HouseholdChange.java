package com.rojojun.familyshare.household;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

/** Immutable receipt, committed in the same transaction as the household change. */
@Entity
@Table(name = "household_change")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class HouseholdChange {
    @Embeddable
    public record Id(@Column(name = "actor_user_id") UUID actorUserId,
                     @Column(name = "request_id") UUID requestId) { }

    public enum Kind { CHANGE_TYPE, START_SINGLE }

    @EmbeddedId private Id id;
    @Column(nullable = false) private UUID sourceHouseholdId;
    @Enumerated(EnumType.STRING) @org.hibernate.annotations.JdbcTypeCode(java.sql.Types.VARCHAR) @Column(nullable = false, length = 20) private Kind kind;
    @Column(nullable = false, length = 64) private String fingerprint;
    @Column(nullable = false) private UUID householdId;
    @Column(nullable = false, length = 100) private String householdName;
    @Enumerated(EnumType.STRING) @org.hibernate.annotations.JdbcTypeCode(java.sql.Types.VARCHAR) @Column(nullable = false, length = 20) private HouseholdType householdType;
    @Enumerated(EnumType.STRING) @org.hibernate.annotations.JdbcTypeCode(java.sql.Types.VARCHAR) @Column(nullable = false, length = 20) private HouseholdMemberRole myRole;
    @Column(nullable = false, length = 20) private String myNickname;
    @Column(length = 20) private String recipientNickname;
    @Column(nullable = false) private Instant completedAt;

    static HouseholdChange completed(Id id, HouseholdChangeDto.Request request, String fingerprint,
                                     HouseholdService.Snapshot result, String recipientNickname) {
        var receipt = new HouseholdChange();
        receipt.id = id;
        receipt.sourceHouseholdId = request.householdId();
        receipt.kind = request.kind();
        receipt.fingerprint = fingerprint;
        receipt.householdId = result.household().getId();
        receipt.householdName = result.household().getName();
        receipt.householdType = result.household().getHouseholdType();
        receipt.myRole = result.me().getRole();
        receipt.myNickname = result.me().getNickname();
        receipt.recipientNickname = recipientNickname;
        receipt.completedAt = Instant.now().truncatedTo(java.time.temporal.ChronoUnit.MICROS);
        return receipt;
    }
}
