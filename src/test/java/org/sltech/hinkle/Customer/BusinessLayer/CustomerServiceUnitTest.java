package org.sltech.hinkle.Customer.BusinessLayer;


import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.auth.UserRecord;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.auth.UserRecord;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.Customer.PresentationLayer.CustomerRegistrationRequest;
import org.sltech.hinkle.security.Role;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class CustomerServiceUnitTest {

    @InjectMocks
    CustomerServiceImpl customerService;

    @Mock
    CustomerRepository repository;

    @Mock
    FirebaseAuth firebaseAuth;

    @Mock
    FirebaseToken verifiedToken;

    @Mock
    UserRecord firebaseUser;

    private static final String TOKEN = "valid-token";
    private static final String UID = "firebase-uid-1";

    @BeforeEach
    void setUp() throws FirebaseAuthException {
        when(firebaseAuth.verifyIdToken(TOKEN, false)).thenReturn(verifiedToken);
        when(verifiedToken.getUid()).thenReturn(UID);
        when(firebaseAuth.getUser(UID)).thenReturn(firebaseUser);
        when(firebaseUser.getEmail()).thenReturn("ada@example.com");
        when(firebaseUser.getCustomClaims()).thenReturn(Map.of());
    }


    @Test
    void registersNewCustomerAndAssignsCustomerRole() throws FirebaseAuthException {
        when(repository.findByFirebaseUid(UID)).thenReturn(Optional.empty());
        when(repository.save(any(Customer.class))).thenAnswer(invocation -> invocation.getArgument(0));

        var response = customerService.registerCustomer(
                TOKEN, new CustomerRegistrationRequest(" Ada ", " Lovelace ", " 555-555-5555 "));

        assertEquals("Lovelace", response.getLastName());
        assertEquals("Ada", response.getFirstName());
        assertEquals("ada@example.com", response.getEmail());
        assertEquals("555-555-5555", response.getPhoneNumber());
        verify(repository).save(argThat(customer ->
                UID.equals(customer.getFirebaseUid())
                        && customer.getRole() == Role.CUSTOMER
                        && customer.getCustomerId() != null));
        verify(firebaseAuth).setCustomUserClaims(UID, Map.of("role", "CUSTOMER"));
    }

    @Test
    void returnsExistingCustomerWithoutSavingAgain() throws FirebaseAuthException {
        Customer existing = Customer.builder()
                .customerId(UUID.randomUUID()).firebaseUid(UID).firstName("Ada")
                .lastName("Lovelace").email("ada@example.com").phoneNumber("555-555-5555")
                .role(Role.CUSTOMER).build();
        when(firebaseUser.getCustomClaims()).thenReturn(Map.of("role", "CUSTOMER"));
        when(repository.findByFirebaseUid(UID)).thenReturn(Optional.of(existing));

        var response = customerService.registerCustomer(
                TOKEN, new CustomerRegistrationRequest("Ignored", "Input", "555-555-5555"));

        assertEquals("Ada", response.getFirstName());
        verify(repository, never()).save(any());
        verify(firebaseAuth, never()).setCustomUserClaims(any(), any());
    }

    @Test
    void rejectsInvalidFirebaseToken() throws FirebaseAuthException {
        when(firebaseAuth.verifyIdToken(TOKEN, false)).thenThrow(mock(FirebaseAuthException.class));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> customerService.registerCustomer(TOKEN,
                        new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555")));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(repository);
    }

    @Test
    void reportsUnavailableWhenFirebaseUserLookupFails() throws FirebaseAuthException {
        when(firebaseAuth.getUser(UID)).thenThrow(mock(FirebaseAuthException.class));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> customerService.registerCustomer(TOKEN,
                        new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555")));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exception.getStatusCode());
        verifyNoInteractions(repository);
    }

    @Test
    void rejectsFirebaseAccountWithoutEmail() throws FirebaseAuthException {
        when(firebaseUser.getEmail()).thenReturn("  ");

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> customerService.registerCustomer(TOKEN,
                        new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555")));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(repository);
    }


    @Test
    void rejectsAccountWithDifferentExistingRole() throws FirebaseAuthException {
        when(firebaseUser.getCustomClaims()).thenReturn(Map.of("role", "ADMIN"));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> customerService.registerCustomer(TOKEN,
                        new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555")));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verifyNoInteractions(repository);
    }

    @Test
    void reportsUnavailableWhenRoleAssignmentFails() throws FirebaseAuthException {
        when(repository.findByFirebaseUid(UID)).thenReturn(Optional.empty());
        when(repository.save(any(Customer.class))).thenAnswer(invocation -> invocation.getArgument(0));
        doThrow(mock(FirebaseAuthException.class)).when(firebaseAuth)
                .setCustomUserClaims(UID, Map.of("role", "CUSTOMER"));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> customerService.registerCustomer(TOKEN,
                        new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555")));

        assertEquals(HttpStatus.SERVICE_UNAVAILABLE, exception.getStatusCode());
        verify(repository, never()).save(any(Customer.class));
    }

}