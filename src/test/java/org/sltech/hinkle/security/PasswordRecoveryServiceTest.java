package org.sltech.hinkle.security;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.email.BusinessLayer.EmailService;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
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
                firebaseAuth, emailService, "https://hinkle-customer.duckdns.org");

        service.sendResetLink(" CUSTOMER@example.com ", "en");
        service.sendResetLink("customer@example.com", "en");

        verify(emailService, times(1)).sendEmail(eq("customer@example.com"),
                contains("Reset"), contains("/reset-password?lang=en#oobCode=code-123"));
    }

    @Test
    void unknownOrDisabledAccountsGetTheSameNeutralOutcome() throws Exception {
        when(firebaseAuth.getUserByEmail("unknown@example.com")).thenThrow(firebaseError);
        when(firebaseAuth.getUserByEmail("disabled@example.com")).thenReturn(user);
        when(user.isDisabled()).thenReturn(true);
        var service = new PasswordRecoveryService(
                firebaseAuth, emailService, "https://hinkle-customer.duckdns.org");

        assertDoesNotThrow(() -> service.sendResetLink("unknown@example.com", "fr"));
        assertDoesNotThrow(() -> service.sendResetLink("disabled@example.com", "fr"));
        verifyNoInteractions(emailService);
    }
}
