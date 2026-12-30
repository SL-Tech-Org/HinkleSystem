package org.sltech.hinkle.security;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.sltech.hinkle.email.BusinessLayer.EmailService;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PasswordRecoveryServiceTest {

    @Mock FirebaseAuth firebaseAuth;
    @Mock EmailService emailService;
    @Mock UserRecord user;
    @Mock FirebaseAuthException firebaseError;

    @Test
    void eligibleAccountReceivesOneTimeLinkWithoutReturningIt() throws Exception {
        when(firebaseAuth.getUserByEmail("customer@example.com")).thenReturn(user);
        when(user.getEmail()).thenReturn("customer@example.com");
        when(firebaseAuth.generatePasswordResetLink("customer@example.com"))
                .thenReturn("https://example.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=code-123");
        var service = new PasswordRecoveryService(
                firebaseAuth, emailService, "https://hinkle-customer.duckdns.org", "");

        service.sendResetLink(" CUSTOMER@example.com ", "en");
        service.sendResetLink("customer@example.com", "en");

        verify(emailService, times(1)).sendEmail(eq("customer@example.com"), contains("Reset"),
                contains("https://hinkle-customer.duckdns.org/reset-password?lang=en#oobCode=code-123"));
    }

    @ParameterizedTest
    @CsvSource({
            "EMPLOYEE, https://preview-3.hinkle-customer.duckdns.org, '', https://preview-3.hinkle-staff.duckdns.org",
            "OWNER, https://hinkle-customer.duckdns.org, '', https://hinkle-staff.duckdns.org",
            "EMPLOYEE, https://customers.example.com, https://staff.example.com/, https://staff.example.com"
    })
    void staffAccountReceivesLinkToStaffPortal(String role, String customerBaseUrl,
                                               String staffBaseUrl, String expectedBaseUrl) throws Exception {
        when(firebaseAuth.getUserByEmail("staff@example.com")).thenReturn(user);
        when(user.getEmail()).thenReturn("staff@example.com");
        when(user.getCustomClaims()).thenReturn(Map.of("role", role));
        when(firebaseAuth.generatePasswordResetLink("staff@example.com"))
                .thenReturn("https://example.firebaseapp.com/action?oobCode=code-123");
        var service = new PasswordRecoveryService(firebaseAuth, emailService, customerBaseUrl, staffBaseUrl);

        service.sendResetLink("staff@example.com", "en");

        verify(emailService).sendEmail(eq("staff@example.com"), contains("Reset"),
                contains(expectedBaseUrl + "/reset-password?lang=en#oobCode=code-123"));
    }

    @Test
    void unknownOrDisabledAccountsGetTheSameNeutralOutcome() throws Exception {
        when(firebaseAuth.getUserByEmail("unknown@example.com")).thenThrow(firebaseError);
        when(firebaseAuth.getUserByEmail("disabled@example.com")).thenReturn(user);
        when(user.isDisabled()).thenReturn(true);
        var service = new PasswordRecoveryService(
                firebaseAuth, emailService, "https://hinkle-customer.duckdns.org", "");

        assertDoesNotThrow(() -> service.sendResetLink("unknown@example.com", "fr"));
        assertDoesNotThrow(() -> service.sendResetLink("disabled@example.com", "fr"));
        verifyNoInteractions(emailService);
    }

    @Test
    void frenchRequestUsesVerifiedAccountEmailAndFrenchLink() throws Exception {
        when(firebaseAuth.getUserByEmail("customer@example.com")).thenReturn(user);
        when(user.getEmail()).thenReturn("Customer@Example.com");
        when(firebaseAuth.generatePasswordResetLink("Customer@Example.com"))
                .thenReturn("https://example.firebaseapp.com/action?mode=resetPassword&oobCode=abc_123");
        var service = new PasswordRecoveryService(firebaseAuth, emailService,
                "https://hinkle-customer.duckdns.org/", "");

        service.sendResetLink("customer@example.com", "fr");

        verify(emailService).sendEmail(eq("Customer@Example.com"),
                contains("Réinitialisez"), contains("/reset-password?lang=fr#oobCode=abc_123"));
    }

    @Test
    void malformedFirebaseLinkNeverSendsAnEmail() throws Exception {
        when(firebaseAuth.getUserByEmail("customer@example.com")).thenReturn(user);
        when(user.getEmail()).thenReturn("customer@example.com");
        when(firebaseAuth.generatePasswordResetLink("customer@example.com"))
                .thenReturn("https://example.firebaseapp.com/action?mode=resetPassword");
        var service = new PasswordRecoveryService(firebaseAuth, emailService,
                "https://hinkle-customer.duckdns.org", "");

        assertDoesNotThrow(() -> service.sendResetLink("customer@example.com", "en"));
        verifyNoInteractions(emailService);
    }

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    @ExtendWith(OutputCaptureExtension.class)
    void invalidResetBaseLogsOnlyThePortalAndSkipsEmail(boolean staff, CapturedOutput output) throws Exception {
        when(firebaseAuth.getUserByEmail("customer@example.com")).thenReturn(user);
        when(user.getEmail()).thenReturn("customer@example.com");
        when(user.getCustomClaims()).thenReturn(staff ? Map.of("role", "EMPLOYEE") : Map.of());
        when(firebaseAuth.generatePasswordResetLink("customer@example.com"))
                .thenReturn("https://example.firebaseapp.com/action?oobCode=secret-code");

        String[] invalidUrls = {"", "http://example.com", "https://example.com/path",
                "https://private-config@example.com", "https://bad host"};
        for (String baseUrl : invalidUrls) {
            var service = new PasswordRecoveryService(firebaseAuth, emailService,
                    staff ? "https://customers.example.com" : baseUrl, staff ? baseUrl : "");
            assertDoesNotThrow(() -> service.sendResetLink("customer@example.com", "en"));
        }

        String warning = "Password reset skipped: invalid base URL (staff=" + staff + ")";
        assertEquals(invalidUrls.length, output.getAll().lines().filter(line -> line.contains(warning)).count());
        assertFalse(output.getAll().contains("customer@example.com"));
        assertFalse(output.getAll().contains("secret-code"));
        assertFalse(output.getAll().contains("private-config"));
        verifyNoInteractions(emailService);
    }

    @Test
    void mailProviderFailureKeepsThePublicResponseNeutral() throws Exception {
        when(firebaseAuth.getUserByEmail("customer@example.com")).thenReturn(user);
        when(user.getEmail()).thenReturn("customer@example.com");
        when(firebaseAuth.generatePasswordResetLink("customer@example.com"))
                .thenReturn("https://example.firebaseapp.com/action?oobCode=code-123");
        doThrow(new IllegalStateException("Brevo unavailable")).when(emailService)
                .sendEmail(anyString(), anyString(), anyString());
        var service = new PasswordRecoveryService(firebaseAuth, emailService,
                "https://hinkle-customer.duckdns.org", "");

        assertDoesNotThrow(() -> service.sendResetLink("customer@example.com", "en"));
    }

    @Test
    void rejectsMalformedOneTimeCode() throws Exception {
        when(firebaseAuth.getUserByEmail("customer@example.com")).thenReturn(user);
        when(user.getEmail()).thenReturn("customer@example.com");
        when(firebaseAuth.generatePasswordResetLink("customer@example.com"))
                .thenReturn("https://example.firebaseapp.com/action?oobCode=%3Cscript%3E");
        var service = new PasswordRecoveryService(firebaseAuth, emailService,
                "https://hinkle-customer.duckdns.org", "");

        service.sendResetLink("customer@example.com", "en");

        verifyNoInteractions(emailService);
    }

    @Test
    void capsResetRequestsAcrossDistinctAddresses() throws Exception {
        var service = new PasswordRecoveryService(firebaseAuth, emailService,
                "https://hinkle-customer.duckdns.org", "");
        for (int i = 0; i < 61; i++) {
            service.sendResetLink("unknown" + i + "@example.com", "en");
        }

        verify(firebaseAuth, times(60)).getUserByEmail(anyString());
        verifyNoInteractions(emailService);
    }
}
