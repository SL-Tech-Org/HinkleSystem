package org.sltech.hinkle.Employee.PresentationLayer;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Employee.BusinessLayer.EmployeeService;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;
import java.util.List;

@ExtendWith(MockitoExtension.class)
class EmployeeControllerUnitTest {

    // Replace the real service with a mock.
    // These tests will not call Firebase or the database.
    @Mock
    private EmployeeService employeeService;

    // Mockito creates the controller and passes it the mocked service.
    @InjectMocks
    private EmployeeController employeeController;

    @Test
    void registerEmployeeExtractsBearerTokensAndCallsService() {
        // Arrange: prepare a request and a response from the mocked service.
        EmployeeRegistrationRequest request =
                mock(EmployeeRegistrationRequest.class);
        EmployeeResponseDTO expectedResponse =
                mock(EmployeeResponseDTO.class);

        when(employeeService.registerEmployee(
                "owner-token",
                "employee-token",
                request
        )).thenReturn(expectedResponse);

        // Act: call the controller with mixed-case Bearer prefixes and extra spaces.
        EmployeeResponseDTO actualResponse = employeeController.registerEmployee(
                "bEaReR   owner-token  ",
                "BEARER employee-token",
                request
        );

        // Assert: the controller returns the service response.
        assertThat(actualResponse).isSameAs(expectedResponse);

        // Verify: both headers were stripped to just their token values.
        verify(employeeService).registerEmployee(
                "owner-token",
                "employee-token",
                request
        );
    }

    @Test
    void registerEmployeeRejectsMissingOwnerAuthorizationHeader() {
        // Act + assert: a missing owner header should produce HTTP 401.
        assertThatThrownBy(() -> employeeController.registerEmployee(
                null,
                "Bearer employee-token",
                null
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.UNAUTHORIZED));

        // Verify: invalid authorization prevents the service call.
        verifyNoInteractions(employeeService);
    }

    @Test
    void registerEmployeeRejectsAuthorizationHeaderWithoutBearerPrefix() {
        // Act + assert: "Basic" is not an accepted authorization scheme.
        assertThatThrownBy(() -> employeeController.registerEmployee(
                "Basic owner-token",
                "Bearer employee-token",
                null
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.UNAUTHORIZED));

        // Verify: the service is not called for an invalid header.
        verifyNoInteractions(employeeService);
    }

    @Test
    void registerEmployeeRejectsBearerHeaderWithBlankToken() {
        // Act + assert: the header has the Bearer prefix, but no token after it.
        assertThatThrownBy(() -> employeeController.registerEmployee(
                "Bearer     ",
                "Bearer employee-token",
                null
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.UNAUTHORIZED));

        // Verify: the service is not called for a blank token.
        verifyNoInteractions(employeeService);
    }

    @Test
    void registerEmployeeRejectsInvalidEmployeeAuthorizationHeader() {
        // The owner header is valid, so the controller reaches the employee header.
        // Act + assert: the employee header has no Bearer prefix.
        assertThatThrownBy(() -> employeeController.registerEmployee(
                "Bearer owner-token",
                "Basic employee-token",
                null
        ))
                .isInstanceOfSatisfying(ResponseStatusException.class, exception ->
                        assertThat(exception.getStatusCode())
                                .isEqualTo(HttpStatus.UNAUTHORIZED));

        // Verify: the service is not called unless both headers are valid.
        verifyNoInteractions(employeeService);
    }

    @Test
    void getAllEmployeesReturnsEmployeesFromService() {
        // Arrange: prepare the list that the mocked service will return.
        var expectedEmployees = List.<EmployeeResponseDTO>of();
        when(employeeService.getAllEmployees()).thenReturn(expectedEmployees);

        // Act: call the controller method.
        var actualEmployees = employeeController.getAllEmployees();

        // Assert: the controller returns the same list and delegates to the service.
        assertThat(actualEmployees).isSameAs(expectedEmployees);
        verify(employeeService).getAllEmployees();
    }
}