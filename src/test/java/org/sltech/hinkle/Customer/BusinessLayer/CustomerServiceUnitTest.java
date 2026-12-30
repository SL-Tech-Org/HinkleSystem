package org.sltech.hinkle.Customer.BusinessLayer;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.auth.UserRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.Customer.PresentationLayer.CustomerRegistrationRequest;
import org.sltech.hinkle.security.Role;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerificationRepository;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomerServiceUnitTest {
    private static final String TOKEN = "valid-token";
    private static final String UID = "firebase-uid-1";
    private static final String EMAIL = "ada@example.com";
    private static final CustomerRegistrationRequest REQUEST =
            new CustomerRegistrationRequest(" Ada ", " Lovelace ", " 555-555-5555 ");
    private static final Map<String, Object> ORIGINAL_CLAIMS = Map.of("region", "CA");
    private static final Map<String, Object> CUSTOMER_CLAIMS = Map.of("region", "CA", "role", "CUSTOMER");

    @InjectMocks CustomerServiceImpl customerService;
    @Mock CustomerRepository repository;
    @Mock FirebaseAuth firebaseAuth;
    @Mock FirebaseToken verifiedToken;
    @Mock UserRecord firebaseUser;
    @Mock CustomerEmailVerificationRepository emailVerificationRepository;

    @Test
    void registersNewCustomerAndPreservesUnrelatedClaims() throws FirebaseAuthException {
        firebaseAccount(EMAIL, ORIGINAL_CLAIMS);
        verifiedHinkleRequest();

        when(repository.save(any(Customer.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        var response = customerService.registerCustomer(TOKEN, REQUEST);

        assertEquals("Lovelace", response.getLastName());
        assertEquals("Ada", response.getFirstName());
        assertEquals(EMAIL, response.getEmail());
        assertEquals("555-555-5555", response.getPhoneNumber());

        var order = inOrder(firebaseAuth, repository);

        order.verify(firebaseAuth).setCustomUserClaims(UID, CUSTOMER_CLAIMS);
        order.verify(repository).save(argThat(customer ->
                UID.equals(customer.getFirebaseUid())
                        && customer.getRole() == Role.CUSTOMER
                        && customer.getCustomerId() != null));
    }

    @Test
    void returnsExistingCustomerWithoutSavingAgain() throws FirebaseAuthException {
        firebaseAccount(EMAIL, CUSTOMER_CLAIMS);

        var existing = Customer.builder()
                .customerId(UUID.randomUUID())
                .firebaseUid(UID)
                .firstName("Saved name")
                .lastName("Lovelace")
                .email(EMAIL)
                .phoneNumber("555-555-5555")
                .role(Role.CUSTOMER)
                .build();

        when(repository.findByFirebaseUid(UID))
                .thenReturn(Optional.of(existing));

        var response = customerService.registerCustomer(TOKEN, REQUEST);

        assertEquals("Saved name", response.getFirstName());

        verify(repository, never()).save(any());
        verify(firebaseAuth, never()).setCustomUserClaims(any(), any());
    }

    @Test
    void rejectsInvalidFirebaseToken() throws FirebaseAuthException {
        when(firebaseAuth.verifyIdToken(TOKEN, true))
                .thenThrow(mock(FirebaseAuthException.class));

        assertFailure(HttpStatus.UNAUTHORIZED);

        verifyNoInteractions(repository);
    }

    @Test
    void reportsUnavailableWhenFirebaseUserLookupFails() throws FirebaseAuthException {
        verifiedToken();

        when(firebaseAuth.getUser(UID))
                .thenThrow(mock(FirebaseAuthException.class));

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);

        verifyNoInteractions(repository);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = "  ")
    void rejectsFirebaseAccountWithoutEmail(String email) throws FirebaseAuthException {
        firebaseAccount(email, null);

        assertFailure(HttpStatus.BAD_REQUEST);

        verifyNoInteractions(repository);
    }

    @Test
    void rejectsAccountWithDifferentExistingRole() throws FirebaseAuthException {
        firebaseAccount(EMAIL, Map.of("role", "OWNER"));

        assertFailure(HttpStatus.FORBIDDEN);

        verifyNoInteractions(repository);
    }

    @Test
    void reportsUnavailableWhenRoleAssignmentFails() throws FirebaseAuthException {
        firebaseAccount(EMAIL, ORIGINAL_CLAIMS);
        verifiedHinkleRequest();

        doThrow(mock(FirebaseAuthException.class))
                .when(firebaseAuth)
                .setCustomUserClaims(UID, CUSTOMER_CLAIMS);

        assertFailure(HttpStatus.SERVICE_UNAVAILABLE);

        verify(repository, never()).save(any(Customer.class));
    }

    @Test
    void restoresOriginalClaimsWhenSavingTheProfileFails() throws FirebaseAuthException {
        firebaseAccount(EMAIL, ORIGINAL_CLAIMS);
        verifiedHinkleRequest();

        var saveFailure = new IllegalStateException("Database unavailable");

        when(repository.save(any(Customer.class)))
                .thenThrow(saveFailure);

        assertSame(
                saveFailure,
                assertFailure(HttpStatus.SERVICE_UNAVAILABLE).getCause()
        );

        var order = inOrder(firebaseAuth, repository);

        order.verify(firebaseAuth).setCustomUserClaims(UID, CUSTOMER_CLAIMS);
        order.verify(repository).save(any(Customer.class));
        order.verify(firebaseAuth).setCustomUserClaims(UID, ORIGINAL_CLAIMS);
    }

    @Test
    void preservesBothFailuresWhenRestoringClaimsAlsoFails() throws FirebaseAuthException {
        firebaseAccount(EMAIL, ORIGINAL_CLAIMS);
        verifiedHinkleRequest();

        var saveFailure = new IllegalStateException("Database unavailable");
        var rollbackFailure = mock(FirebaseAuthException.class);

        when(repository.save(any(Customer.class)))
                .thenThrow(saveFailure);

        doNothing()
                .when(firebaseAuth)
                .setCustomUserClaims(UID, CUSTOMER_CLAIMS);

        doThrow(rollbackFailure)
                .when(firebaseAuth)
                .setCustomUserClaims(UID, ORIGINAL_CLAIMS);

        assertSame(
                saveFailure,
                assertFailure(HttpStatus.SERVICE_UNAVAILABLE).getCause()
        );

        assertArrayEquals(
                new Throwable[]{rollbackFailure},
                saveFailure.getSuppressed()
        );
    }

    @Test
    void leavesExistingCustomerClaimsIntactWhenSavingFails() throws FirebaseAuthException {
        firebaseAccount(EMAIL, CUSTOMER_CLAIMS);
        verifiedHinkleRequest();

        var saveFailure = new IllegalStateException("Database unavailable");

        when(repository.save(any(Customer.class)))
                .thenThrow(saveFailure);

        assertSame(
                saveFailure,
                assertFailure(HttpStatus.SERVICE_UNAVAILABLE).getCause()
        );

        verify(firebaseAuth, never()).setCustomUserClaims(any(), any());
    }

    private void verifiedToken() throws FirebaseAuthException {
        when(firebaseAuth.verifyIdToken(TOKEN, true))
                .thenReturn(verifiedToken);

        when(verifiedToken.getUid())
                .thenReturn(UID);
    }

    private void firebaseAccount(String email, Map<String, Object> claims)
            throws FirebaseAuthException {

        verifiedToken();

        when(firebaseAuth.getUser(UID))
                .thenReturn(firebaseUser);

        when(firebaseUser.getEmail())
                .thenReturn(email);

        if (email != null && !email.isBlank()) {

            when(verifiedToken.getEmail())
                    .thenReturn(email);

            when(firebaseUser.isEmailVerified())
                    .thenReturn(true);

            when(verifiedToken.isEmailVerified())
                    .thenReturn(true);

            if (claims != null) {
                when(firebaseUser.getCustomClaims())
                        .thenReturn(claims);
            }
        }
    }

    private ResponseStatusException assertFailure(HttpStatus status) {
        var failure = assertThrows(
                ResponseStatusException.class,
                () -> customerService.registerCustomer(TOKEN, REQUEST)
        );

        assertEquals(status, failure.getStatusCode());

        return failure;
    }

    private void verifiedHinkleRequest() {
        when(emailVerificationRepository
                .existsByFirebaseUidAndEmailIgnoreCaseAndVerifiedAtIsNotNull(
                        UID,
                        EMAIL
                ))
                .thenReturn(true);
    }
}