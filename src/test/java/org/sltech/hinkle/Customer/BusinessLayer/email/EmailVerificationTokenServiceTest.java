package org.sltech.hinkle.Customer.BusinessLayer.email;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerification;
import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerificationRepository;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmailVerificationTokenServiceTest {

    private static final String UID = "customer-uid";

    private static final String EMAIL = "customer@example.com";

    private static final String BASE_URL =
            "https://customer.example.com";

    private static final String TOKEN = "a".repeat(43);

    private static final String TOKEN_HASH = "b".repeat(64);

    private static final String ACTION_CODE = "firebase-action-code";

    private static final String ENCRYPTED_CODE = "encrypted-action-code";

    private static final String FIREBASE_LINK =
            "https://example.firebaseapp.com/__/auth/action"
                    + "?mode=verifyEmail&oobCode=" + ACTION_CODE;

    @Mock
    private CustomerEmailVerificationRepository repository;

    @Mock
    private EmailVerificationTokenCodec tokenCodec;

    private EmailVerificationTokenServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new EmailVerificationTokenServiceImpl(
                repository,
                tokenCodec,
                BASE_URL,
                20
        );
    }

    // Happy paths

    @Test
    void createsAndStoresSecureVerificationLink() {

        mockNewVerification();
        mockToken();
        mockActionCodeEncryption();

        Instant before = Instant.now();

        String link = service.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                "en"
        );

        Instant after = Instant.now();

        assertEquals(
                BASE_URL + "/verify-email?lang=en#token=" + TOKEN,
                link
        );

        ArgumentCaptor<CustomerEmailVerification> captor =
                ArgumentCaptor.forClass(CustomerEmailVerification.class);

        verify(repository).saveAndFlush(captor.capture());

        CustomerEmailVerification verification = captor.getValue();

        assertEquals(UID, verification.getFirebaseUid());
        assertEquals(EMAIL, verification.getEmail());

        assertEquals(TOKEN_HASH, verification.getTokenHash());
        assertNotEquals(TOKEN, verification.getTokenHash());

        assertEquals(
                ENCRYPTED_CODE,
                verification.getFirebaseActionCode()
        );

        assertNotEquals(
                ACTION_CODE,
                verification.getFirebaseActionCode()
        );

        assertNull(verification.getVerifiedAt());

        assertFalse(verification.getIssuedAt().isBefore(before));
        assertFalse(verification.getIssuedAt().isAfter(after));

        assertEquals(
                Duration.ofMinutes(20),
                Duration.between(
                        verification.getIssuedAt(),
                        verification.getExpiresAt()
                )
        );
    }

    @ParameterizedTest
    @ValueSource(strings = {"en", "EN"})
    void generatesEnglishVerificationUrl(String language) {

        mockNewVerification();
        mockToken();
        mockActionCodeEncryption();

        String link = service.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                language
        );

        assertEquals(
                BASE_URL + "/verify-email?lang=en#token=" + TOKEN,
                link
        );
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"fr", "FR", "", "de"})
    void defaultsToFrenchVerificationUrl(String language) {

        mockNewVerification();
        mockToken();
        mockActionCodeEncryption();

        String link = service.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                language
        );

        assertEquals(
                BASE_URL + "/verify-email?lang=fr#token=" + TOKEN,
                link
        );
    }

    @Test
    void removesTrailingSlashFromCustomerBaseUrl() {

        service = new EmailVerificationTokenServiceImpl(
                repository,
                tokenCodec,
                BASE_URL + "/",
                20
        );

        mockNewVerification();
        mockToken();
        mockActionCodeEncryption();

        String link = service.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                "en"
        );

        assertEquals(
                BASE_URL + "/verify-email?lang=en#token=" + TOKEN,
                link
        );
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "http://localhost:4200",
            "http://127.0.0.1:4200"
    })
    void allowsLocalDevelopmentUrls(String localUrl) {

        service = new EmailVerificationTokenServiceImpl(
                repository,
                tokenCodec,
                localUrl,
                20
        );

        mockNewVerification();
        mockToken();
        mockActionCodeEncryption();

        String link = service.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                "en"
        );

        assertEquals(
                localUrl + "/verify-email?lang=en#token=" + TOKEN,
                link
        );
    }

    @Test
    void decodesFirebaseActionCodeBeforeEncrypting() {

        String encodedLink =
                "https://example.firebaseapp.com/__/auth/action"
                        + "?mode=verifyEmail&oobCode=abc%2B%2F%3D";

        mockNewVerification();
        mockToken();

        when(tokenCodec.encryptActionCode("abc+/="))
                .thenReturn(ENCRYPTED_CODE);

        service.createVerificationLink(
                UID,
                EMAIL,
                encodedLink,
                "en"
        );

        verify(tokenCodec)
                .encryptActionCode("abc+/=");

        ArgumentCaptor<CustomerEmailVerification> captor =
                ArgumentCaptor.forClass(CustomerEmailVerification.class);

        verify(repository).saveAndFlush(captor.capture());

        assertEquals(
                ENCRYPTED_CODE,
                captor.getValue().getFirebaseActionCode()
        );
    }

    @Test
    void createsLinkWithoutFirebaseActionCodeWhenAlreadyVerifiedInFirebase() {

        mockNewVerification();
        mockToken();

        String link = service.createVerificationLink(
                UID,
                EMAIL,
                null,
                "en"
        );

        assertEquals(
                BASE_URL + "/verify-email?lang=en#token=" + TOKEN,
                link
        );

        ArgumentCaptor<CustomerEmailVerification> captor =
                ArgumentCaptor.forClass(CustomerEmailVerification.class);

        verify(repository).saveAndFlush(captor.capture());

        assertNull(captor.getValue().getFirebaseActionCode());
        assertNull(captor.getValue().getVerifiedAt());

        verify(tokenCodec, never())
                .encryptActionCode(anyString());
    }

    @Test
    void replacesExistingVerificationWithoutCreatingDuplicateRecord() {

        CustomerEmailVerification existing =
                new CustomerEmailVerification();

        Instant oldIssuedAt =
                Instant.now().minusSeconds(1200);

        existing.setFirebaseUid(UID);
        existing.setEmail(EMAIL);
        existing.setTokenHash("old-token-hash");
        existing.setFirebaseActionCode("old-encrypted-code");
        existing.setIssuedAt(oldIssuedAt);
        existing.setExpiresAt(oldIssuedAt.plusSeconds(1200));

        when(repository.findByFirebaseUid(UID))
                .thenReturn(Optional.of(existing));

        mockToken();
        mockActionCodeEncryption();

        String link = service.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                "en"
        );

        assertEquals(
                BASE_URL + "/verify-email?lang=en#token=" + TOKEN,
                link
        );

        verify(repository)
                .saveAndFlush(same(existing));

        assertEquals(UID, existing.getFirebaseUid());
        assertEquals(EMAIL, existing.getEmail());
        assertEquals(TOKEN_HASH, existing.getTokenHash());
        assertEquals(ENCRYPTED_CODE, existing.getFirebaseActionCode());
        assertNull(existing.getVerifiedAt());

        assertTrue(existing.getIssuedAt().isAfter(oldIssuedAt));

        assertEquals(
                Duration.ofMinutes(20),
                Duration.between(
                        existing.getIssuedAt(),
                        existing.getExpiresAt()
                )
        );
    }

    @Test
    void resetsVerificationWhenAccountEmailChanges() {

        CustomerEmailVerification existing =
                new CustomerEmailVerification();

        existing.setFirebaseUid(UID);
        existing.setEmail("old-email@example.com");
        existing.setVerifiedAt(Instant.now().minusSeconds(60));

        when(repository.findByFirebaseUid(UID))
                .thenReturn(Optional.of(existing));

        mockToken();
        mockActionCodeEncryption();

        service.createVerificationLink(
                UID,
                EMAIL,
                FIREBASE_LINK,
                "en"
        );

        verify(repository)
                .saveAndFlush(same(existing));

        assertEquals(UID, existing.getFirebaseUid());
        assertEquals(EMAIL, existing.getEmail());
        assertEquals(TOKEN_HASH, existing.getTokenHash());
        assertNull(existing.getVerifiedAt());
    }

    // Negative paths

    @ParameterizedTest
    @ValueSource(strings = {
            "https://example.firebaseapp.com/action",
            "https://example.firebaseapp.com/action?mode=resetPassword&oobCode=test",
            "https://example.firebaseapp.com/action?mode=verifyEmail",
            "https://example.firebaseapp.com/action?mode=verifyEmail&oobCode="
    })
    void rejectsInvalidFirebaseVerificationLink(String firebaseLink) {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.createVerificationLink(
                        UID,
                        EMAIL,
                        firebaseLink,
                        "en"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );

        verifyNoInteractions(repository);
        verifyNoInteractions(tokenCodec);
    }

    @Test
    void rejectsMalformedEncodedActionCode() {

        String malformedLink =
                "https://example.firebaseapp.com/action"
                        + "?mode=verifyEmail&oobCode=%GG";

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.createVerificationLink(
                        UID,
                        EMAIL,
                        malformedLink,
                        "en"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );

        verifyNoInteractions(repository);
        verifyNoInteractions(tokenCodec);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "",
            "invalid-url",
            "ftp://customer.example.com",
            "http://customer.example.com",
            "http://127.0.0.2:4200",
            "https:///",
            "https://user@customer.example.com",
            "https://customer.example.com?test=value",
            "https://customer.example.com#fragment",
            "https://customer.example.com/register",
            "https://customer.example.com//",
            "https://invalid host.com"
    })
    void rejectsInvalidCustomerBaseUrl(String invalidUrl) {

        service = new EmailVerificationTokenServiceImpl(
                repository,
                tokenCodec,
                invalidUrl,
                20
        );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.createVerificationLink(
                        UID,
                        EMAIL,
                        FIREBASE_LINK,
                        "en"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );

        verifyNoInteractions(repository);
        verifyNoInteractions(tokenCodec);
    }

    @ParameterizedTest
    @ValueSource(ints = {0, -1})
    void rejectsInvalidExpirationConfiguration(int expiryMinutes) {

        service = new EmailVerificationTokenServiceImpl(
                repository,
                tokenCodec,
                BASE_URL,
                expiryMinutes
        );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.createVerificationLink(
                        UID,
                        EMAIL,
                        FIREBASE_LINK,
                        "en"
                )
        );

        assertEquals(
                HttpStatus.SERVICE_UNAVAILABLE,
                exception.getStatusCode()
        );

        verifyNoInteractions(repository);
        verifyNoInteractions(tokenCodec);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "customer@example.com",
            "CUSTOMER@EXAMPLE.COM"
    })
    void rejectsReplacementForAlreadyVerifiedEmail(String verifiedEmail) {

        CustomerEmailVerification existing =
                new CustomerEmailVerification();

        existing.setFirebaseUid(UID);
        existing.setEmail(verifiedEmail);
        existing.setVerifiedAt(Instant.now());

        when(repository.findByFirebaseUid(UID))
                .thenReturn(Optional.of(existing));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.createVerificationLink(
                        UID,
                        EMAIL,
                        FIREBASE_LINK,
                        "en"
                )
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );

        verify(repository, never())
                .saveAndFlush(any(CustomerEmailVerification.class));

        verifyNoInteractions(tokenCodec);

        assertNotNull(existing.getVerifiedAt());
    }

    // Helper methods

    private void mockNewVerification() {
        when(repository.findByFirebaseUid(UID))
                .thenReturn(Optional.empty());
    }

    private void mockToken() {

        when(tokenCodec.generateToken())
                .thenReturn(TOKEN);

        when(tokenCodec.hashToken(TOKEN))
                .thenReturn(TOKEN_HASH);
    }

    private void mockActionCodeEncryption() {

        when(tokenCodec.encryptActionCode(ACTION_CODE))
                .thenReturn(ENCRYPTED_CODE);
    }
}