package org.sltech.hinkle.Customer.BusinessLayer.email;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;

import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerification;
import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerificationRepository;

import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

@ExtendWith(MockitoExtension.class)
class EmailVerificationConfirmationServiceTest {

    private static final String UID = "customer-uid";

    private static final String EMAIL = "customer@example.com";

    private static final String TOKEN = "a".repeat(43);

    private static final String TOKEN_HASH = "b".repeat(64);

    private static final String ENCRYPTED_CODE = "encrypted-code";

    private static final String ACTION_CODE = "firebase-action-code";

    private static final String API_KEY = "test-api-key";

    private static final String FIREBASE_URL =
            "https://identitytoolkit.googleapis.com/v1/accounts:update"
                    + "?key=" + API_KEY;

    private static final String SUCCESS_RESPONSE = """
            {
                "localId": "customer-uid",
                "email": "customer@example.com"
            }
            """;

    @Mock
    private CustomerEmailVerificationRepository repository;

    @Mock
    private EmailVerificationTokenCodec tokenCodec;

    @Mock
    private FirebaseAuth firebaseAuth;

    @Mock
    private UserRecord firebaseUser;

    @Mock
    private UserRecord confirmedUser;

    private RestClient restClient;

    private MockRestServiceServer server;

    private EmailVerificationConfirmationServiceImpl service;

    private CustomerEmailVerification verification;

    @BeforeEach
    void setUp() {

        RestClient.Builder builder = RestClient.builder()
                .baseUrl("https://identitytoolkit.googleapis.com/v1");

        server = MockRestServiceServer.bindTo(builder).build();

        restClient = builder.build();

        service = new EmailVerificationConfirmationServiceImpl(
                repository,
                tokenCodec,
                firebaseAuth,
                API_KEY,
                restClient
        );

        verification = new CustomerEmailVerification();

        verification.setFirebaseUid(UID);
        verification.setEmail(EMAIL);
        verification.setTokenHash(TOKEN_HASH);
        verification.setFirebaseActionCode(ENCRYPTED_CODE);
        verification.setIssuedAt(Instant.now());
        verification.setExpiresAt(Instant.now().plusSeconds(1200));
        verification.setVerifiedAt(null);
    }

    @AfterEach
    void verifyHttpRequests() {
        server.verify();
    }

    // Happy paths

    @Test
    void successfullyConfirmsVerificationAndStoresResult()
            throws FirebaseAuthException {

        mockVerificationRecord();

        mockAccountDetails(firebaseUser);
        mockAccountDetails(confirmedUser);

        when(confirmedUser.isEmailVerified())
                .thenReturn(true);

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser, confirmedUser);

        mockActionCode();

        server.expect(requestTo(FIREBASE_URL))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().json("""
                        {
                            "oobCode": "firebase-action-code"
                        }
                        """))
                .andRespond(
                        withSuccess(
                                SUCCESS_RESPONSE,
                                MediaType.APPLICATION_JSON
                        )
                );

        Instant before = Instant.now();

        service.confirmVerification(TOKEN);

        assertNotNull(verification.getVerifiedAt());

        assertFalse(
                verification.getVerifiedAt().isBefore(before)
        );

        assertNull(verification.getFirebaseActionCode());

        verify(repository)
                .saveAndFlush(same(verification));

        verify(firebaseAuth, times(2))
                .getUser(UID);
    }

    @Test
    void confirmsAccountAlreadyVerifiedInFirebase()
            throws FirebaseAuthException {

        mockVerificationRecord();

        mockAccountDetails(firebaseUser);

        when(firebaseUser.isEmailVerified())
                .thenReturn(true);

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser);

        service.confirmVerification(TOKEN);

        assertNotNull(verification.getVerifiedAt());
        assertNull(verification.getFirebaseActionCode());

        verify(repository)
                .saveAndFlush(same(verification));

        verify(tokenCodec, never())
                .decryptActionCode(any());
    }

    @Test
    void confirmsAlreadyVerifiedFirebaseAccountWithoutActionCode()
            throws FirebaseAuthException {

        verification.setFirebaseActionCode(null);

        mockVerificationRecord();

        mockAccountDetails(firebaseUser);

        when(firebaseUser.isEmailVerified())
                .thenReturn(true);

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser);

        service.confirmVerification(TOKEN);

        assertNotNull(verification.getVerifiedAt());

        verify(repository)
                .saveAndFlush(same(verification));

        verify(tokenCodec, never())
                .decryptActionCode(any());
    }

    @Test
    void acceptsMatchingEmailIgnoringCase()
            throws FirebaseAuthException {

        mockVerificationRecord();

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser);

        when(firebaseUser.getCustomClaims())
                .thenReturn(Map.of("role", "CUSTOMER"));

        when(firebaseUser.getEmail())
                .thenReturn("CUSTOMER@EXAMPLE.COM");

        when(firebaseUser.isEmailVerified())
                .thenReturn(true);

        service.confirmVerification(TOKEN);

        assertNotNull(verification.getVerifiedAt());

        verify(repository)
                .saveAndFlush(same(verification));
    }

    // Invalid tokens

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {
            "",
            "   ",
            "invalid-token",
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!",
            "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
    })
    void rejectsInvalidTokenFormat(String token) {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.confirmVerification(token)
        );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );

        verifyNoInteractions(repository);
        verifyNoInteractions(tokenCodec);
        verifyNoInteractions(firebaseAuth);
    }

    @Test
    void rejectsUnknownOrReplacedToken() {

        when(tokenCodec.hashToken(TOKEN))
                .thenReturn(TOKEN_HASH);

        when(repository.findByTokenHash(TOKEN_HASH))
                .thenReturn(Optional.empty());

        assertFailure(HttpStatus.BAD_REQUEST);

        verifyNoInteractions(firebaseAuth);
    }

    @Test
    void rejectsPreviouslyUsedVerificationLink() {

        Instant previousVerification = Instant.now()
                .minusSeconds(60);

        verification.setVerifiedAt(previousVerification);

        mockVerificationRecord();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.confirmVerification(TOKEN)
        );

        assertEquals(
                HttpStatus.CONFLICT,
                exception.getStatusCode()
        );

        assertEquals(
                previousVerification,
                verification.getVerifiedAt()
        );

        verify(repository, never())
                .saveAndFlush(any(CustomerEmailVerification.class));

        verifyNoInteractions(firebaseAuth);
    }

    @Test
    void rejectsExpiredVerificationLink() {

        verification.setExpiresAt(
                Instant.now().minusSeconds(1)
        );

        mockVerificationRecord();

        assertFailure(HttpStatus.GONE);

        verifyNoInteractions(firebaseAuth);
    }

    @Test
    void rejectsLinkThatExpiresDuringFirebaseAccountLookup()
            throws FirebaseAuthException {

        mockVerificationRecord();

        mockAccountDetails(firebaseUser);

        when(firebaseAuth.getUser(UID))
                .thenAnswer(invocation -> {

                    verification.setExpiresAt(
                            Instant.now().minusSeconds(1)
                    );

                    return firebaseUser;
                });

        assertFailure(HttpStatus.GONE);

        verify(tokenCodec, never())
                .decryptActionCode(any());
    }

    // Account validation

    @Test
    void rejectsDisabledFirebaseAccount()
            throws FirebaseAuthException {

        mockVerificationRecord();

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser);

        when(firebaseUser.getCustomClaims())
                .thenReturn(Map.of());

        when(firebaseUser.isDisabled())
                .thenReturn(true);

        assertFailure(HttpStatus.FORBIDDEN);

        verify(tokenCodec, never())
                .decryptActionCode(any());
    }

    @ParameterizedTest
    @ValueSource(strings = {"OWNER", "EMPLOYEE", "ADMIN"})
    void rejectsNonCustomerAccount(String role)
            throws FirebaseAuthException {

        mockVerificationRecord();

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser);

        when(firebaseUser.getCustomClaims())
                .thenReturn(Map.of("role", role));

        when(firebaseUser.getEmail())
                .thenReturn(EMAIL);

        assertFailure(HttpStatus.FORBIDDEN);
    }

    @Test
    void rejectsAccountWithDifferentEmail()
            throws FirebaseAuthException {

        mockVerificationRecord();

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser);

        when(firebaseUser.getCustomClaims())
                .thenReturn(Map.of());

        when(firebaseUser.getEmail())
                .thenReturn("different@example.com");

        assertFailure(HttpStatus.FORBIDDEN);
    }

    @Test
    void reportsUnavailableWhenFirebaseAccountLookupFails()
            throws FirebaseAuthException {

        mockVerificationRecord();

        when(firebaseAuth.getUser(UID))
                .thenThrow(mock(FirebaseAuthException.class));

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);
    }

    // Action code failures

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   "})
    void rejectsUnverifiedAccountWithoutActionCode(String code)
            throws FirebaseAuthException {

        verification.setFirebaseActionCode(code);

        mockPendingAccount();

        assertFailure(HttpStatus.GONE);

        verify(tokenCodec, never())
                .decryptActionCode(any());
    }

    @Test
    void rejectsCorruptedEncryptedActionCode()
            throws FirebaseAuthException {

        mockPendingAccount();

        when(tokenCodec.decryptActionCode(ENCRYPTED_CODE))
                .thenThrow(
                        new IllegalArgumentException("Invalid encrypted code")
                );

        assertFailure(HttpStatus.GONE);

        assertEquals(
                ENCRYPTED_CODE,
                verification.getFirebaseActionCode()
        );
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"", "   "})
    void reportsUnavailableWhenFirebaseApiKeyIsMissing(String apiKey)
            throws FirebaseAuthException {

        service = new EmailVerificationConfirmationServiceImpl(
                repository,
                tokenCodec,
                firebaseAuth,
                apiKey,
                restClient
        );

        mockPendingAccount();
        mockActionCode();

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);
    }

    // Firebase REST API failures

    @ParameterizedTest
    @ValueSource(strings = {
            "EXPIRED_OOB_CODE",
            "INVALID_OOB_CODE"
    })
    void rejectsExpiredOrInvalidFirebaseActionCode(String error)
            throws FirebaseAuthException {

        mockPendingAccount();
        mockActionCode();

        server.expect(requestTo(FIREBASE_URL))
                .andExpect(method(HttpMethod.POST))
                .andRespond(
                        withBadRequest()
                                .contentType(MediaType.APPLICATION_JSON)
                                .body("""
                                        {
                                            "error": {
                                                "message": "%s"
                                            }
                                        }
                                        """.formatted(error))
                );

        assertFailure(HttpStatus.GONE);
    }

    @Test
    void reportsUnavailableWhenFirebaseReturnsServerError()
            throws FirebaseAuthException {

        mockPendingAccount();
        mockActionCode();

        server.expect(requestTo(FIREBASE_URL))
                .andRespond(
                        withServerError()
                                .body("Internal server error")
                );

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);
    }

    @Test
    void reportsUnavailableWhenFirebaseCannotBeReached()
            throws FirebaseAuthException {

        mockPendingAccount();
        mockActionCode();

        server.expect(requestTo(FIREBASE_URL))
                .andRespond(
                        withException(
                                new IOException("Connection failed")
                        )
                );

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{}",
            "{\"localId\":\"different-uid\",\"email\":\"customer@example.com\"}",
            "{\"localId\":\"customer-uid\",\"email\":\"different@example.com\"}",
            "{\"localId\":\"customer-uid\"}",
            "{\"localId\":\"customer-uid\",\"email\":123}"
    })
    void rejectsUnexpectedFirebaseResponse(String response)
            throws FirebaseAuthException {

        mockPendingAccount();
        mockActionCode();

        server.expect(requestTo(FIREBASE_URL))
                .andRespond(
                        withSuccess(
                                response,
                                MediaType.APPLICATION_JSON
                        )
                );

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);

        verify(firebaseAuth, times(1))
                .getUser(UID);
    }

    @Test
    void rejectsEmptyFirebaseResponse()
            throws FirebaseAuthException {

        mockPendingAccount();
        mockActionCode();

        server.expect(requestTo(FIREBASE_URL))
                .andRespond(withNoContent());

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);
    }

    @Test
    void doesNotMarkEmailVerifiedWhenFirebaseStillReportsUnverified()
            throws FirebaseAuthException {

        mockPendingAccount();
        mockActionCode();

        server.expect(requestTo(FIREBASE_URL))
                .andRespond(
                        withSuccess(
                                SUCCESS_RESPONSE,
                                MediaType.APPLICATION_JSON
                        )
                );

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);

        verify(firebaseAuth, times(2))
                .getUser(UID);

        assertEquals(
                ENCRYPTED_CODE,
                verification.getFirebaseActionCode()
        );
    }

    @Test
    void rejectsWhenAccountEmailChangesDuringConfirmation()
            throws FirebaseAuthException {

        mockVerificationRecord();

        mockAccountDetails(firebaseUser);

        when(confirmedUser.getCustomClaims())
                .thenReturn(Map.of());

        when(confirmedUser.getEmail())
                .thenReturn("changed@example.com");

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser, confirmedUser);

        mockActionCode();

        server.expect(requestTo(FIREBASE_URL))
                .andRespond(
                        withSuccess(
                                SUCCESS_RESPONSE,
                                MediaType.APPLICATION_JSON
                        )
                );

        assertFailure(HttpStatus.FORBIDDEN);
    }

    @Test
    void productionConstructorInitializesService() {

        EmailVerificationConfirmationServiceImpl productionService =
                new EmailVerificationConfirmationServiceImpl(
                        repository,
                        tokenCodec,
                        firebaseAuth,
                        API_KEY
                );

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> productionService.confirmVerification("invalid")
        );

        assertEquals(
                HttpStatus.BAD_REQUEST,
                exception.getStatusCode()
        );

        verifyNoInteractions(firebaseAuth);
        verifyNoInteractions(repository);
    }

    // Helper methods

    private void mockVerificationRecord() {

        when(tokenCodec.hashToken(TOKEN))
                .thenReturn(TOKEN_HASH);

        when(repository.findByTokenHash(TOKEN_HASH))
                .thenReturn(Optional.of(verification));
    }

    private void mockAccountDetails(UserRecord user) {

        when(user.getCustomClaims())
                .thenReturn(Map.of());

        when(user.getEmail())
                .thenReturn(EMAIL);
    }

    private void mockPendingAccount()
            throws FirebaseAuthException {

        mockVerificationRecord();

        mockAccountDetails(firebaseUser);

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser);
    }

    private void mockActionCode() {

        when(tokenCodec.decryptActionCode(ENCRYPTED_CODE))
                .thenReturn(ACTION_CODE);
    }

    private ResponseStatusException assertFailure(
            HttpStatus expectedStatus
    ) {

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.confirmVerification(TOKEN)
        );

        assertEquals(
                expectedStatus,
                exception.getStatusCode()
        );

        assertNull(verification.getVerifiedAt());

        verify(repository, never())
                .saveAndFlush(any(CustomerEmailVerification.class));

        return exception;
    }
}