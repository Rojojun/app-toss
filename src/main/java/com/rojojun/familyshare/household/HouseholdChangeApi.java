package com.rojojun.familyshare.household;

import com.rojojun.familyshare.common.CustomPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/household-changes")
public class HouseholdChangeApi {
    private final HouseholdChangeService changes;

    @PutMapping("/{requestId}")
    public HouseholdChangeDto.Result execute(@AuthenticationPrincipal CustomPrincipal principal,
                                            @PathVariable UUID requestId,
                                            @RequestBody @Valid HouseholdChangeDto.Request request) {
        return changes.execute(principal.userId(), requestId, request);
    }

    @GetMapping("/{requestId}")
    public HouseholdChangeDto.Result get(@AuthenticationPrincipal CustomPrincipal principal, @PathVariable UUID requestId) {
        return changes.get(principal.userId(), requestId);
    }
}
