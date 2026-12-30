package org.sltech.hinkle.Employee.BusinessLayer;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.auth.UserRecord;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Employee.DataAccessLayer.Employee;
import org.sltech.hinkle.Employee.DataAccessLayer.EmployeeRepository;
import org.sltech.hinkle.Employee.Mapper.EmployeeResponseMapper;
import org.sltech.hinkle.Employee.PresentationLayer.EmployeeRegistrationRequest;
import org.sltech.hinkle.Employee.PresentationLayer.EmployeeResponseDTO;
import org.sltech.hinkle.security.Role;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.sltech.hinkle.appointment.BusinessLayer.EmployeeCapacityService;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class EmployeeServiceUnitTest {

    // These mocks replace the real database, Firebase service, and mapper.
    @Mock
    private EmployeeRepository repository;

    @Mock
    private FirebaseAuth firebaseAuth;

    @Mock
    private EmployeeResponseMapper mapper;

    // Mockito creates EmployeeServiceImpl and provides the mocks above.
    @InjectMocks
    private EmployeeServiceImpl employeeService;

    @Mock
    private EmployeeCapacityService capacityService;

    @Test
    void registersNewEmployeeAndAssignsEmployeeRoleClaim() throws Exception {
        // Arrange: create owner and employee Firebase users.
        UserRecord owner = firebaseUser(
                "owner-uid",
                null,
                Map.of("role", "OWNER")
        );

        UserRecord firebaseEmployee = firebaseUser(
                "employee-uid",
                "employee@example.com",
                Map.of()
        );

        mockFirebaseToken("owner-token", owner);
        mockFirebaseToken("employee-token", firebaseEmployee);

        // There is no saved employee profile yet.
        when(repository.findEmployeeByFirebaseUid("employee-uid"))
                .thenReturn(Optional.empty());

        // Provide request values with surrounding spaces to test trimming.
        EmployeeRegistrationRequest request = registrationRequest(
                "  Ada  ",
                "  Lovelace  ",
                "  555-0100  "
        );

        // Make capacityService.saveEmployee return the entity it receives.
        when(capacityService.saveEmployee(any(Employee.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        // Act: register the employee.
        EmployeeResponseDTO response = employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                request
        );

        // Assert: verify the entity passed to the capacity service.
        ArgumentCaptor<Employee> employeeCaptor =
                ArgumentCaptor.forClass(Employee.class);
        verify(capacityService).saveEmployee(employeeCaptor.capture());

        Employee savedEmployee = employeeCaptor.getValue();
        assertThat(savedEmployee.getEmployeeId()).isNotNull();
        assertThat(savedEmployee.getFirebaseUid()).isEqualTo("employee-uid");
        assertThat(savedEmployee.getFirstName()).isEqualTo("Ada");
        assertThat(savedEmployee.getLastName()).isEqualTo("Lovelace");
        assertThat(savedEmployee.getPhoneNumber()).isEqualTo("555-0100");
        assertThat(savedEmployee.getEmail()).isEqualTo("employee@example.com");
        assertThat(savedEmployee.getRole()).isEqualTo(Role.EMPLOYEE);
        assertThat(savedEmployee.isOwner()).isFalse();
        assertThat(savedEmployee.getHourlyRate()).isGreaterThanOrEqualTo(0.0);

        // Verify the returned DTO contains the employee's public information.
        assertThat(response)
                .usingRecursiveComparison()
                .isEqualTo(new EmployeeResponseDTO(
                        "Lovelace",
                        "Ada",
                        "employee@example.com",
                        "555-0100"
                ));

        // Verify Firebase receives the new EMPLOYEE role claim.
        verify(firebaseAuth).setCustomUserClaims(
                "employee-uid",
                Map.of("role", "EMPLOYEE")
        );
    }

    @Test
    void rejectsRegistrationWhenOwnerTokenDoesNotHaveOwnerRole() throws Exception {
        // Arrange: this user's role claim is CUSTOMER, not OWNER.
        UserRecord notOwner = firebaseUser(
                "customer-uid",
                null,
                Map.of("role", "CUSTOMER")
        );
        mockFirebaseToken("not-owner-token", notOwner);

        // Act + assert: the service rejects the request with HTTP 403.
        assertThatThrownBy(() -> employeeService.registerEmployee(
                "not-owner-token",
                "employee-token",
                mock(EmployeeRegistrationRequest.class)
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.FORBIDDEN));

        // The service should stop before checking or saving an employee.
        verifyNoInteractions(repository, capacityService);
        verify(firebaseAuth, never()).setCustomUserClaims(any(), anyMap());
    }

    @Test
    void returnsExistingEmployeeWithoutSavingDuplicate() throws Exception {
        // Arrange: Firebase already identifies this account as an employee.
        UserRecord owner = firebaseUser(
                "owner-uid",
                null,
                Map.of("role", "OWNER")
        );

        UserRecord firebaseEmployee = firebaseUser(
                "employee-uid",
                "existing@example.com",
                Map.of("role", "EMPLOYEE")
        );

        mockFirebaseToken("owner-token", owner);
        mockFirebaseToken("employee-token", firebaseEmployee);

        Employee existingEmployee = Employee.builder()
                .employeeId(UUID.randomUUID())
                .firebaseUid("employee-uid")
                .firstName("Existing")
                .lastName("Employee")
                .phoneNumber("555-0199")
                .email("existing@example.com")
                .role(Role.EMPLOYEE)
                .isOwner(false)
                .hourlyRate(25.0)
                .build();

        when(repository.findEmployeeByFirebaseUid("employee-uid"))
                .thenReturn(Optional.of(existingEmployee));

        // Act: register the account again.
        EmployeeResponseDTO response = employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                mock(EmployeeRegistrationRequest.class)
        );

        // Assert: return the existing profile without inserting another one.
        assertThat(response)
                .usingRecursiveComparison()
                .isEqualTo(new EmployeeResponseDTO(
                        "Employee",
                        "Existing",
                        "existing@example.com",
                        "555-0199"
                ));

        verify(capacityService, never()).saveEmployee(any());
        verify(firebaseAuth, never()).setCustomUserClaims(any(), anyMap());
    }

    @Test
    void rejectsInvalidFirebaseToken() throws Exception {
        // Arrange: Firebase token verification fails.
        FirebaseAuthException firebaseError =
                mock(FirebaseAuthException.class);
        when(firebaseAuth.verifyIdToken("bad-owner-token", false))
                .thenThrow(firebaseError);

        // Act + assert: the service translates the Firebase error to HTTP 401.
        assertThatThrownBy(() -> employeeService.registerEmployee(
                "bad-owner-token",
                "employee-token",
                mock(EmployeeRegistrationRequest.class)
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.UNAUTHORIZED));

        // No user lookup or database access should happen after token verification fails.
        verify(firebaseAuth, never()).getUser(any());
        verifyNoInteractions(repository, capacityService);
    }

    @Test
    void rejectsRegisteringOwnerAsEmployee() throws Exception {
        // Arrange: both tokens resolve to the same Firebase account.
        UserRecord sameUser = mock(UserRecord.class);
        when(sameUser.getUid()).thenReturn("same-uid");
        when(sameUser.getCustomClaims()).thenReturn(Map.of("role", "OWNER"));

        stubVerifiedFirebaseToken("owner-token", "same-uid");
        stubVerifiedFirebaseToken("employee-token", "same-uid");
        when(firebaseAuth.getUser("same-uid")).thenReturn(sameUser);

        // Act + assert: the owner account cannot also be registered as an employee.
        assertThatThrownBy(() -> employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                mock(EmployeeRegistrationRequest.class)
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.BAD_REQUEST));

        verifyNoInteractions(repository, capacityService);
    }

    @Test
    void rejectsEmployeeFirebaseAccountWithoutEmail() throws Exception {
        // Arrange: authorize the owner and create an employee user with no email.
        stubAuthorizedOwner();

        UserRecord employee = mock(UserRecord.class);
        when(employee.getUid()).thenReturn("employee-uid");
        // An unstubbed String-returning mock method returns null for getEmail().
        stubVerifiedFirebaseUser("employee-token", "employee-uid", employee);

        // Act + assert: the service rejects the account with HTTP 400.
        assertThatThrownBy(() -> employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                mock(EmployeeRegistrationRequest.class)
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.BAD_REQUEST));

        // Email is checked before profile lookup or claim assignment.
        verifyNoInteractions(repository, capacityService);
        verify(firebaseAuth, never()).setCustomUserClaims(any(), anyMap());
    }

    @Test
    void rejectsEmployeeFirebaseAccountWithBlankEmail() throws Exception {
        // Arrange: the employee email exists but contains only whitespace.
        stubAuthorizedOwner();

        UserRecord employee = mock(UserRecord.class);
        when(employee.getUid()).thenReturn("employee-uid");
        when(employee.getEmail()).thenReturn("   ");
        stubVerifiedFirebaseUser("employee-token", "employee-uid", employee);

        // Act + assert: a blank email is also rejected with HTTP 400.
        assertThatThrownBy(() -> employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                mock(EmployeeRegistrationRequest.class)
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.BAD_REQUEST));

        verifyNoInteractions(repository, capacityService);
        verify(firebaseAuth, never()).setCustomUserClaims(any(), anyMap());
    }

    @Test
    void rejectsEmployeeFirebaseAccountWithDifferentRole() throws Exception {
        // Arrange: the Firebase account already has a conflicting role.
        stubAuthorizedOwner();

        UserRecord employee = mock(UserRecord.class);
        when(employee.getUid()).thenReturn("employee-uid");
        when(employee.getEmail()).thenReturn("employee@example.com");
        when(employee.getCustomClaims()).thenReturn(Map.of("role", "CUSTOMER"));
        stubVerifiedFirebaseUser("employee-token", "employee-uid", employee);

        // Act + assert: a conflicting role maps to HTTP 409.
        assertThatThrownBy(() -> employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                mock(EmployeeRegistrationRequest.class)
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.CONFLICT));

        // The conflict is detected before repository access or Firebase updates.
        verifyNoInteractions(repository, capacityService);
        verify(firebaseAuth, never()).setCustomUserClaims(any(), anyMap());
    }

    @Test
    void returnsServiceUnavailableWhenFirebaseRoleAssignmentFails() throws Exception {
        // Arrange: the account is valid and there is no existing profile.
        stubAuthorizedOwner();

        UserRecord employee = mock(UserRecord.class);
        when(employee.getUid()).thenReturn("employee-uid");
        when(employee.getEmail()).thenReturn("employee@example.com");
        when(employee.getCustomClaims()).thenReturn(Map.of());
        stubVerifiedFirebaseUser("employee-token", "employee-uid", employee);

        when(repository.findEmployeeByFirebaseUid("employee-uid"))
                .thenReturn(Optional.empty());

        FirebaseAuthException firebaseError =
                mock(FirebaseAuthException.class);
        doThrow(firebaseError)
                .when(firebaseAuth)
                .setCustomUserClaims(eq("employee-uid"), anyMap());

        // Act + assert: failure to assign the role maps to HTTP 503.
        assertThatThrownBy(() -> employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                validRegistrationRequest()
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));

        // Saving must not happen if Firebase role assignment fails.
        verify(capacityService, never()).saveEmployee(any());
    }

    @Test
    void returnsServiceUnavailableAndRollsBackClaimsWhenSavingFails() throws Exception {
        // Arrange: Firebase role assignment succeeds, but saving fails.
        stubAuthorizedOwner();

        UserRecord employee = mock(UserRecord.class);
        when(employee.getUid()).thenReturn("employee-uid");
        when(employee.getEmail()).thenReturn("employee@example.com");
        when(employee.getCustomClaims()).thenReturn(Map.of());
        stubVerifiedFirebaseUser("employee-token", "employee-uid", employee);

        when(repository.findEmployeeByFirebaseUid("employee-uid"))
                .thenReturn(Optional.empty());
        when(capacityService.saveEmployee(any(Employee.class)))
                .thenThrow(new IllegalStateException("Database unavailable"));

        // Act + assert: the service reports HTTP 503 and preserves the save failure.
        assertThatThrownBy(() -> employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                validRegistrationRequest()
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception -> {
                    assertThat(exception.getStatusCode())
                            .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(exception.getCause())
                            .isInstanceOf(IllegalStateException.class);
                });

        // Verify Firebase was first assigned EMPLOYEE, then restored to the
        // original empty claims map after saving failed.
        verify(firebaseAuth).setCustomUserClaims(
                "employee-uid",
                Map.of("role", "EMPLOYEE")
        );
        verify(firebaseAuth).setCustomUserClaims(
                "employee-uid",
                Map.of()
        );
    }

    @Test
    void addsRollbackFailureAsSuppressedWhenSavingAndRollbackFail() throws Exception {
        // Arrange: saving fails, and the follow-up claims rollback also fails.
        stubAuthorizedOwner();

        UserRecord employee = mock(UserRecord.class);
        when(employee.getUid()).thenReturn("employee-uid");
        when(employee.getEmail()).thenReturn("employee@example.com");
        when(employee.getCustomClaims()).thenReturn(Map.of());
        stubVerifiedFirebaseUser("employee-token", "employee-uid", employee);

        when(repository.findEmployeeByFirebaseUid("employee-uid"))
                .thenReturn(Optional.empty());
        when(capacityService.saveEmployee(any(Employee.class)))
                .thenThrow(new IllegalStateException("Database unavailable"));

        FirebaseAuthException rollbackError =
                mock(FirebaseAuthException.class);

        // First claim update succeeds; the second call is the rollback and fails.
        doNothing()
                .doThrow(rollbackError)
                .when(firebaseAuth)
                .setCustomUserClaims(eq("employee-uid"), anyMap());

        // Act + assert: the original save failure remains the main cause,
        // and the rollback failure is attached as a suppressed exception.
        assertThatThrownBy(() -> employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                validRegistrationRequest()
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception -> {
                    assertThat(exception.getStatusCode())
                            .isEqualTo(HttpStatus.SERVICE_UNAVAILABLE);
                    assertThat(exception.getCause())
                            .isInstanceOf(IllegalStateException.class);
                    assertThat(exception.getCause().getSuppressed())
                            .containsExactly(rollbackError);
                });
    }

    // Creates a Firebase user mock with only the fields this helper needs.
    private UserRecord firebaseUser(
            String uid,
            String email,
            Map<String, Object> claims
    ) {
        UserRecord user = mock(UserRecord.class);
        when(user.getUid()).thenReturn(uid);

        // Only stub email when the test supplies one.
        if (email != null) {
            when(user.getEmail()).thenReturn(email);
        }

        when(user.getCustomClaims()).thenReturn(claims);
        return user;
    }

    // Sets up an authorized owner and its Firebase token.
    private void stubAuthorizedOwner() throws Exception {
        UserRecord owner = firebaseUser(
                "owner-uid",
                null,
                Map.of("role", "OWNER")
        );
        mockFirebaseToken("owner-token", owner);
    }

    // Sets up token verification and lookup for a Firebase user.
    private void mockFirebaseToken(String idToken, UserRecord user) throws Exception {
        String uid = user.getUid();
        stubVerifiedFirebaseToken(idToken, uid);
        when(firebaseAuth.getUser(uid)).thenReturn(user);
    }

    // Sets up only token verification, useful when two tokens resolve to the same UID.
    private void stubVerifiedFirebaseToken(String idToken, String uid) throws Exception {
        FirebaseToken token = mock(FirebaseToken.class);
        when(token.getUid()).thenReturn(uid);
        when(firebaseAuth.verifyIdToken(idToken, false)).thenReturn(token);
    }

    // Sets up token verification and Firebase user lookup for a known UID.
    private void stubVerifiedFirebaseUser(
            String idToken,
            String uid,
            UserRecord user
    ) throws Exception {
        stubVerifiedFirebaseToken(idToken, uid);
        when(firebaseAuth.getUser(uid)).thenReturn(user);
    }

    // Creates a request with valid values so tests can reach the save branch.
    private EmployeeRegistrationRequest validRegistrationRequest() {
        return registrationRequest("Test", "Employee", "555-0100");
    }

    // Creates a request DTO mock with the provided values.
    private EmployeeRegistrationRequest registrationRequest(
            String firstName,
            String lastName,
            String phoneNumber
    ) {
        EmployeeRegistrationRequest request =
                mock(EmployeeRegistrationRequest.class);
        when(request.firstName()).thenReturn(firstName);
        when(request.lastName()).thenReturn(lastName);
        when(request.phoneNumber()).thenReturn(phoneNumber);
        return request;
    }
}