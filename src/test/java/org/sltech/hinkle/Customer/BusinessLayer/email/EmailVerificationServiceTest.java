package org.sltech.hinkle.Customer.BusinessLayer.email;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.auth.UserRecord;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerificationRepository;
import org.sltech.hinkle.email.BusinessLayer.EmailService;
import org.sltech.hinkle.email.BusinessLayer.EmailValidationService;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmailVerificationServiceTest {

    private static final String TOKEN = "valid-firebase-token";
    private static final String UID = "customer-uid";
    private static final String EMAIL = "customer@example.com";

    private static final String FIREBASE_LINK =
            "https://example.firebaseapp.com/__/auth/action"
                    + "?mode=verifyEmail&oobCode=test-code";

    private static final String VERIFICATION_LINK =
            "https://customer.example.com/verify-email?lang=en#token=test-token";

    private static final String REPLACEMENT_LINK =
            "https://customer.example.com/verify-email?lang=en#token=new-token";

    @Mock
    private FirebaseAuth firebaseAuth;

    @Mock
    private FirebaseToken firebaseToken;

    @Mock
    private UserRecord firebaseUser;

    @Mock
    private EmailService emailService;

    @Mock
    private EmailValidationService emailValidationService;

    @Mock
    private EmailVerificationTokenService emailVerificationTokenService;

    @Mock
    private CustomerEmailVerificationRepository emailVerificationRepository;

    private AtomicReference<Instant> currentTime;

    private EmailVerificationServiceImpl service;

    @BeforeEach
    void setUp() {

        currentTime = new AtomicReference<>(
                Instant.parse("2026-01-01T12:00:00Z")
        );

        service = new EmailVerificationServiceImpl(
                firebaseAuth,
                emailService,
                emailValidationService,
                emailVerificationTokenService,
                emailVerificationRepository,
                currentTime::get
        );
    }

    // Happy paths

    @ParameterizedTest
    @ValueSource(strings = {"en", "fr", "EN"})
    void sendsVerificationEmailInRequestedLanguage(String language)
            throws FirebaseAuthException {

        mockPendingAccount();

        mockVerificationLink(language);

        service.sendVerificationEmail(TOKEN, language);

        boolean english = "en".equalsIgnoreCase(language);

        String expectedSubject = english
                ? "Verify your Lave-Auto Kimber account"
                : "Vérifiez votre compte Lave-Auto Kimber";

        String expectedExpirationMessage = english
                ? "This verification link expires in 20 minutes."
                : "Ce lien de vérification expire dans 20 minutes.";

        verify(emailService).sendEmail(
                eq(EMAIL),
                eq(expectedSubject),
                argThat(message ->
                        message.contains(VERIFICATION_LINK)
                                && message.contains(expectedExpirationMessage)
                                && !message.contains(FIREBASE_LINK)
                )
        );

        verify(firebaseAuth)
                .verifyIdToken(TOKEN, true);

        verify(firebaseAuth)
                .generateEmailVerificationLink(EMAIL);

        verify(emailVerificationTokenService)
                .createVerificationLink(
                        UID,
                        EMAIL,
                        FIREBASE_LINK,
                        language
                );
    }

    @Test
    void doesNotSendEmailToAlreadyVerifiedCustomer()
            throws FirebaseAuthException {

        mockMatchingAccount(Map.of("role", "CUSTOMER"));

        when(firebaseUser.isEmailVerified())
                .thenReturn(true);

        service.sendVerificationEmail(TOKEN, "en");

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailValidationService);
        verifyNoInteractions(emailVerificationTokenService);
        verifyNoInteractions(emailVerificationRepository);

        verify(firebaseAuth, never())
                .generateEmailVerificationLink(anyString());
    }

    @Test
    void doesNotSendEmailWhenVerificationIsAlreadyRecorded()
            throws FirebaseAuthException {

        mockMatchingAccount(Map.of());

        when(firebaseUser.getUid())
                .thenReturn(UID);

        when(firebaseUser.isEmailVerified())
                .thenReturn(true);

        when(emailVerificationRepository
                .existsByFirebaseUidAndEmailIgnoreCaseAndVerifiedAtIsNotNull(
                        UID,
                        EMAIL
                ))
                .thenReturn(true);

        service.sendVerificationEmail(TOKEN, "en");

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailValidationService);
        verifyNoInteractions(emailVerificationTokenService);

        verify(firebaseAuth, never())
                .generateEmailVerificationLink(anyString());
    }

    @Test
    void sendsCustomVerificationLinkWhenFirebaseIsVerifiedButProofIsMissing()
            throws FirebaseAuthException {

        mockMatchingAccount(Map.of());

        when(firebaseUser.getUid())
                .thenReturn(UID);

        when(firebaseUser.isEmailVerified())
                .thenReturn(true);

        when(emailVerificationRepository
                .existsByFirebaseUidAndEmailIgnoreCaseAndVerifiedAtIsNotNull(
                        UID,
                        EMAIL
                ))
                .thenReturn(false);

        when(emailValidationService.hasMailDomain(EMAIL))
                .thenReturn(true);

        when(emailVerificationTokenService.createVerificationLink(
                UID,
                EMAIL,
                null,
                "en"
        )).thenReturn(VERIFICATION_LINK);

        service.sendVerificationEmail(TOKEN, "en");

        verify(firebaseAuth, never())
                .generateEmailVerificationLink(anyString());

        verify(emailVerificationTokenService)
                .createVerificationLink(
                        UID,
                        EMAIL,
                        null,
                        "en"
                );

        verify(emailService).sendEmail(
                eq(EMAIL),
                anyString(),
                contains(VERIFICATION_LINK)
        );
    }

    @Test
    void allowsReplacementEmailAfterCooldownExpires()
            throws FirebaseAuthException {

        mockPendingAccount();

        when(emailValidationService.hasMailDomain(EMAIL))
                .thenReturn(true);

        when(firebaseAuth.generateEmailVerificationLink(EMAIL))
                .thenReturn(FIREBASE_LINK);

        when(emailVerificationTokenService.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                "en"
        )).thenReturn(
                VERIFICATION_LINK,
                REPLACEMENT_LINK
        );

        service.sendVerificationEmail(TOKEN, "en");

        currentTime.updateAndGet(
                time -> time.plusSeconds(60)
        );

        service.sendVerificationEmail(TOKEN, "en");

        verify(emailService).sendEmail(
                eq(EMAIL),
                anyString(),
                contains(VERIFICATION_LINK)
        );

        verify(emailService).sendEmail(
                eq(EMAIL),
                anyString(),
                contains(REPLACEMENT_LINK)
        );

        verify(firebaseAuth, times(2))
                .generateEmailVerificationLink(EMAIL);
    }

    // Negative paths

    @Test
    void rejectsInvalidFirebaseToken()
            throws FirebaseAuthException {

        when(firebaseAuth.verifyIdToken(TOKEN, true))
                .thenThrow(mock(FirebaseAuthException.class));

        assertFailure(HttpStatus.UNAUTHORIZED);

        verify(firebaseAuth, never())
                .getUser(anyString());

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailVerificationTokenService);
    }

    @Test
    void rejectsMalformedFirebaseToken()
            throws FirebaseAuthException {

        when(firebaseAuth.verifyIdToken(TOKEN, true))
                .thenThrow(
                        new IllegalArgumentException("Invalid token")
                );

        assertFailure(HttpStatus.UNAUTHORIZED);

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailVerificationTokenService);
    }

    @Test
    void reportsUnavailableWhenFirebaseAccountLookupFails()
            throws FirebaseAuthException {

        when(firebaseAuth.verifyIdToken(TOKEN, true))
                .thenReturn(firebaseToken);

        when(firebaseToken.getUid())
                .thenReturn(UID);

        when(firebaseAuth.getUser(UID))
                .thenThrow(mock(FirebaseAuthException.class));

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailVerificationTokenService);
    }

    @Test
    void rejectsDisabledAccount()
            throws FirebaseAuthException {

        mockAccountLookup();

        when(firebaseUser.isDisabled())
                .thenReturn(true);

        assertFailure(HttpStatus.FORBIDDEN);

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailValidationService);
        verifyNoInteractions(emailVerificationTokenService);
    }

    @ParameterizedTest
    @ValueSource(strings = {"OWNER", "EMPLOYEE", "ADMIN"})
    void rejectsNonCustomerRole(String role)
            throws FirebaseAuthException {

        mockAccountLookup();

        when(firebaseUser.getCustomClaims())
                .thenReturn(Map.of("role", role));

        assertFailure(HttpStatus.FORBIDDEN);

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailValidationService);
        verifyNoInteractions(emailVerificationTokenService);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   "})
    void rejectsAccountWithoutEmail(String email)
            throws FirebaseAuthException {

        mockAccountLookup();

        when(firebaseUser.getCustomClaims())
                .thenReturn(Map.of());

        when(firebaseUser.getEmail())
                .thenReturn(email);

        assertFailure(HttpStatus.BAD_REQUEST);

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailValidationService);
        verifyNoInteractions(emailVerificationTokenService);
    }

    @Test
    void rejectsAccountWhenTokenEmailDoesNotMatch()
            throws FirebaseAuthException {

        mockAccountLookup();

        when(firebaseUser.getCustomClaims())
                .thenReturn(Map.of());

        when(firebaseUser.getEmail())
                .thenReturn(EMAIL);

        when(firebaseToken.getEmail())
                .thenReturn("different@example.com");

        assertFailure(HttpStatus.UNAUTHORIZED);

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailValidationService);
        verifyNoInteractions(emailVerificationTokenService);

        verify(firebaseAuth, never())
                .generateEmailVerificationLink(anyString());
    }

    @Test
    void rejectsInvalidEmailDomain()
            throws FirebaseAuthException {

        mockPendingAccount();

        when(emailValidationService.hasMailDomain(EMAIL))
                .thenReturn(false);

        assertFailure(HttpStatus.UNPROCESSABLE_ENTITY);

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailVerificationTokenService);

        verify(firebaseAuth, never())
                .generateEmailVerificationLink(anyString());
    }

    @Test
    void rejectsRepeatedResendDuringCooldown()
            throws FirebaseAuthException {

        mockPendingAccount();

        mockVerificationLink("en");

        service.sendVerificationEmail(TOKEN, "en");

        assertFailure(HttpStatus.TOO_MANY_REQUESTS);

        verify(emailService, times(1))
                .sendEmail(
                        eq(EMAIL),
                        anyString(),
                        anyString()
                );

        verify(firebaseAuth, times(1))
                .generateEmailVerificationLink(EMAIL);
    }

    @Test
    void rejectsResendBeforeSixtySecondsHavePassed()
            throws FirebaseAuthException {

        mockPendingAccount();

        mockVerificationLink("en");

        service.sendVerificationEmail(TOKEN, "en");

        currentTime.updateAndGet(
                time -> time.plusSeconds(59)
        );

        assertFailure(HttpStatus.TOO_MANY_REQUESTS);

        verify(emailService, times(1))
                .sendEmail(
                        eq(EMAIL),
                        anyString(),
                        anyString()
                );
    }

    @Test
    void reportsUnavailableWhenFirebaseLinkGenerationFails()
            throws FirebaseAuthException {

        mockPendingAccount();

        when(emailValidationService.hasMailDomain(EMAIL))
                .thenReturn(true);

        when(firebaseAuth.generateEmailVerificationLink(EMAIL))
                .thenThrow(mock(FirebaseAuthException.class));

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);

        verifyNoInteractions(emailService);
        verifyNoInteractions(emailVerificationTokenService);
    }

    @Test
    void doesNotSendEmailWhenCustomLinkCreationFails()
            throws FirebaseAuthException {

        mockPendingAccount();

        when(emailValidationService.hasMailDomain(EMAIL))
                .thenReturn(true);

        when(firebaseAuth.generateEmailVerificationLink(EMAIL))
                .thenReturn(FIREBASE_LINK);

        when(emailVerificationTokenService.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                "en"
        )).thenThrow(
                new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Unable to create verification link"
                )
        );

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);

        verifyNoInteractions(emailService);
    }

    @Test
    void propagatesEmailDeliveryFailure()
            throws FirebaseAuthException {

        mockPendingAccount();

        mockVerificationLink("en");

        ResponseStatusException deliveryFailure =
                new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Email delivery unavailable"
                );

        doThrow(deliveryFailure)
                .when(emailService)
                .sendEmail(
                        eq(EMAIL),
                        anyString(),
                        anyString()
                );

        ResponseStatusException exception = assertFailure(
                HttpStatus.SERVICE_UNAVAILABLE
        );

        assertSame(deliveryFailure, exception);
    }

    // Helper methods

    private void mockAccountLookup()
            throws FirebaseAuthException {

        when(firebaseAuth.verifyIdToken(TOKEN, true))
                .thenReturn(firebaseToken);

        when(firebaseToken.getUid())
                .thenReturn(UID);

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser);
    }

    private void mockMatchingAccount(
            Map<String, Object> claims
    ) throws FirebaseAuthException {

        mockAccountLookup();

        when(firebaseUser.getCustomClaims())
                .thenReturn(claims);

        when(firebaseUser.getEmail())
                .thenReturn(EMAIL);

        when(firebaseToken.getEmail())
                .thenReturn(EMAIL);
    }

    private void mockPendingAccount()
            throws FirebaseAuthException {

        mockMatchingAccount(Map.of());

        when(firebaseUser.getUid())
                .thenReturn(UID);
    }

    private void mockVerificationLink(String language)
            throws FirebaseAuthException {

        when(emailValidationService.hasMailDomain(EMAIL))
                .thenReturn(true);

        when(firebaseAuth.generateEmailVerificationLink(EMAIL))
                .thenReturn(FIREBASE_LINK);

        when(emailVerificationTokenService.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                language
        )).thenReturn(VERIFICATION_LINK);
    }

    private ResponseStatusException assertFailure(
            HttpStatus expectedStatus
    ) {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.sendVerificationEmail(TOKEN, "en")
        );

        assertEquals(
                expectedStatus,
                exception.getStatusCode()
        );

        return exception;
    }
}