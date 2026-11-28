package com.rojojun.familyshare.preview;

import com.rojojun.familyshare.FamilyShareApplication;
import com.rojojun.familyshare.auth.TossIdentityProvider;
import com.rojojun.familyshare.common.ApiException;
import com.rojojun.familyshare.common.ErrorCode;
import com.rojojun.familyshare.household.*;
import com.rojojun.familyshare.invitation.InvitationService;
import com.rojojun.familyshare.user.AppUserModel;
import com.rojojun.familyshare.user.AppUserRepository;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;

/** Disposable preview only: never packaged in the production application. */
public class PreviewServer {
    public static void main(String[] args) {
        var context = new SpringApplication(FamilyShareApplication.class, PreviewIdentity.class).run(
                "--server.address=127.0.0.1", "--server.port=" + Integer.getInteger("salim.preview.port", 18080),
                "--server.servlet.context-path=/api/v1",
                "--spring.datasource.url=jdbc:h2:mem:salim-preview;DB_CLOSE_DELAY=-1",
                "--spring.jpa.hibernate.ddl-auto=create-drop", "--spring.flyway.enabled=false",
                "--family-share.cors.allowed-origins=http://127.0.0.1:5186,http://localhost:5186,http://127.0.0.1:5297",
                "--family-share.auth.jwt.secret-base64=dGVzdC1vbmx5LXNlY3JldC1rZXktMzItYnl0ZXMtbG9uZyEh");
        var users = context.getBean(AppUserRepository.class);
        var service = context.getBean(HouseholdService.class);
        var members = context.getBean(HouseholdMemberRepository.class);
        var invitations = context.getBean(InvitationService.class);
        new TransactionTemplate(context.getBean(PlatformTransactionManager.class)).executeWithoutResult(status -> {
            var owner = users.save(AppUserModel.of("preview-owner"));
            var household = service.create(owner.getId(), "미리보기 우리집 (테스트)", "나", HouseholdType.FAMILY).household();
            for (var nickname : new String[]{"민지", "준호", "지수"}) {
                var user = users.save(AppUserModel.of("preview-" + nickname));
                members.save(HouseholdMember.member(household, user, nickname));
            }
            invitations.issue(owner.getId(), household.getId(), 3, Duration.ofDays(1));
            service.create(owner.getId(), "다른 소속 (테스트)", "나", HouseholdType.FAMILY);
        });
        System.out.println("Preview ready: disposable test data, loopback only, dev code salim-preview-owner");
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class PreviewIdentity {
        @Bean
        @Primary
        TossIdentityProvider previewIdentityProvider() {
            return code -> {
                if (code != null && code.matches("salim-preview-e2e-[a-zA-Z0-9-]{1,80}")) {
                    return new TossIdentityProvider.VerifiedIdentity(code);
                }
                if (!"salim-preview-owner".equals(code)) {
                    throw new ApiException(ErrorCode.TOSS_AUTH_FAILED, "미리보기 전용 코드가 아닙니다.");
                }
                return new TossIdentityProvider.VerifiedIdentity("preview-owner");
            };
        }
    }
}
