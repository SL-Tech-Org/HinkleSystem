package org.sltech.hinkle.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.sltech.hinkle.services.BusinessLayer.ServiceService;
import org.sltech.hinkle.services.PresentationLayer.ServiceDetailsResponseModel;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentBookingService;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

import java.time.LocalDate;
import org.sltech.hinkle.appointment.dto.AvailabilityResponse;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentAssignmentService;
import org.sltech.hinkle.appointment.dto.AppointmentAssignmentResponse;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(SecurityConfigTest.TestEndpoints.class)
class SecurityConfigTest {

    @LocalServerPort private int port;

    @MockitoBean private FirebaseAuth firebaseAuth;

    @MockitoBean private ServiceService serviceService;

    @MockitoBean private AppointmentBookingService appointmentBookingService;

    private static final UUID SERVICE_ID = UUID.fromString("a1000000-0000-4000-8000-000000000001");

    private final HttpClient client = HttpClient.newHttpClient();
    @MockitoBean private AppointmentAssignmentService appointmentAssignmentService;

    @BeforeEach
    void setUp() throws FirebaseAuthException {

        for (Role role : Role.values()) {

            FirebaseToken token = mock(FirebaseToken.class);

            when(token.getUid()).thenReturn("test-" + role.name());

            when(token.getClaims()).thenReturn(Map.of("role", role.name()));
            if (role == Role.CUSTOMER) {
                when(token.isEmailVerified()).thenReturn(true);
            }

            when(firebaseAuth.verifyIdToken(role.name())).thenReturn(token);
        }

        when(serviceService.getAllServicesForOwner()).thenReturn(List.of());
        when(serviceService.getServiceImage(SERVICE_ID)).thenReturn("data:image/png;base64,AQ==");
        // Mock public service endpoints
        when(serviceService.getAllActiveServices()).thenReturn(List.of());
        when(appointmentBookingService.getMyAppointments(null, null, null)).thenReturn(List.of());

        when(serviceService.getServiceById(SERVICE_ID))
                .thenReturn(
                        new ServiceDetailsResponseModel(
                                SERVICE_ID,
                                "Exterior Wash",
                                "Exterior hand wash",
                                "Complete exterior cleaning",
                                List.of("Wheel cleaning")));

        when(appointmentBookingService.getReschedulingAvailability(
                1L, LocalDate.of(2030, 5, 6)))
                .thenReturn(new AvailabilityResponse(
                        SERVICE_ID,
                        LocalDate.of(2030, 5, 6),
                        30,
                        List.of()));
        when(appointmentAssignmentService.updateAssignments(eq(1L), any(), any()))
                .thenReturn(new AppointmentAssignmentResponse(
                        1L,
                        List.of("employee-1"),
                        false));
    }

    @ParameterizedTest(name = "{0} {1} as {2} should return {3}")
    @MethodSource("permissionCases")
    void shouldEnforceEndpointPermissions(
            String method, String path, String token, int expectedStatus) throws Exception {

        assertEquals(expectedStatus, sendRequest(method, path, token));
    }

    static Stream<Arguments> permissionCases() {

        return Stream.of(

                // Public service endpoints
                Arguments.of("GET", "/api/services", null, 200),
                Arguments.of("GET", "/api/services/" + SERVICE_ID, null, 200),
                Arguments.of("GET", "/api/services/" + SERVICE_ID + "/prices", null, 200),
                Arguments.of("GET", "/api/services/" + SERVICE_ID + "/reviews", null, 200),
                Arguments.of("GET", "/api/services/" + SERVICE_ID + "/discounts", null, 200),
                Arguments.of("GET", "/api/discounts", null, 200),

                // Service management
                Arguments.of("POST", "/api/services", null, 401),
                Arguments.of("POST", "/api/services", "CUSTOMER", 403),
                Arguments.of("POST", "/api/services", "EMPLOYEE", 403),
                Arguments.of("POST", "/api/services", "OWNER", 400),
                Arguments.of("GET", "/api/services/manage", null, 401),
                Arguments.of("GET", "/api/services/manage", "CUSTOMER", 403),
                Arguments.of("GET", "/api/services/manage", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/services/manage", "OWNER", 200),
                Arguments.of("GET", "/api/services/" + SERVICE_ID + "/image", null, 200),

                // Customer account
                Arguments.of("GET", "/api/customers/me", null, 401),
                Arguments.of("GET", "/api/customers/me", "CUSTOMER", 200),
                Arguments.of("GET", "/api/customers/me", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/customers/me", "OWNER", 403),

                // Customer vehicles
                Arguments.of("GET", "/api/customers/me/vehicles", "CUSTOMER", 200),
                Arguments.of("GET", "/api/customers/1/vehicles", "CUSTOMER", 403),
                Arguments.of("GET", "/api/customers/1/vehicles", "EMPLOYEE", 200),
                Arguments.of("GET", "/api/customers/1/vehicles", "OWNER", 200),

                // Owner customer management
                Arguments.of("GET", "/api/customers", "CUSTOMER", 403),
                Arguments.of("GET", "/api/customers", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/customers", "OWNER", 200),

                // Owner reporting
                Arguments.of("GET", "/api/reports/popularity", null, 401),
                Arguments.of("GET", "/api/reports/popularity", "CUSTOMER", 403),
                Arguments.of("GET", "/api/reports/popularity", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/reports/popularity", "OWNER", 200),

                // Expenses
                Arguments.of("GET", "/api/expenses", "CUSTOMER", 403),
                Arguments.of("GET", "/api/expenses", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/expenses", "OWNER", 200),

                // Employee management
                Arguments.of("GET", "/api/employees", "CUSTOMER", 403),
                Arguments.of("GET", "/api/employees", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/employees", "OWNER", 200),

                // Employee work schedule
                Arguments.of("GET", "/api/schedules/me", null, 401),
                Arguments.of("GET", "/api/schedules/me", "CUSTOMER", 403),
                Arguments.of("GET", "/api/schedules/me", "EMPLOYEE", 200),
                Arguments.of("GET", "/api/schedules/me", "OWNER", 200),
                Arguments.of("GET", "/api/schedules/employees", null, 401),
                Arguments.of("GET", "/api/schedules/employees", "CUSTOMER", 403),
                Arguments.of("GET", "/api/schedules/employees", "EMPLOYEE", 200),
                Arguments.of("GET", "/api/schedules/employees", "OWNER", 200),
                Arguments.of("GET", "/api/schedules/appointments/987654321", null, 401),
                Arguments.of("GET", "/api/schedules/appointments/987654321", "CUSTOMER", 403),
                Arguments.of("GET", "/api/schedules/appointments/987654321", "EMPLOYEE", 404),
                Arguments.of("GET", "/api/schedules/appointments/987654321", "OWNER", 404),

                // Owner schedule management
                Arguments.of("GET", "/api/schedules/employees/1", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/schedules/employees/1", "OWNER", 200),

                // Appointment availability
                Arguments.of("GET", "/api/appointments/availability", null, 401),
                Arguments.of("GET", "/api/appointments/availability", "CUSTOMER", 400),
                Arguments.of("GET", "/api/appointments/availability", "EMPLOYEE", 400),
                Arguments.of("GET", "/api/appointments/availability", "OWNER", 400),
                Arguments.of("GET", "/api/appointments/availability/services", null, 401),
                Arguments.of("GET", "/api/appointments/availability/services", "CUSTOMER", 200),
                Arguments.of("GET", "/api/appointments/availability/services", "EMPLOYEE", 200),
                Arguments.of("GET", "/api/appointments/availability/services", "OWNER", 200),

                // Appointment booking
                Arguments.of("POST", "/api/appointments", null, 401),
                Arguments.of("POST", "/api/appointments", "CUSTOMER", 400),
                Arguments.of("POST", "/api/appointments", "EMPLOYEE", 400),
                Arguments.of("POST", "/api/appointments", "OWNER", 400),

                // Appointment viewing
                Arguments.of("GET", "/api/appointments", "CUSTOMER", 200),
                Arguments.of("GET", "/api/appointments", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/appointments", "OWNER", 403),

                // Appointment modification
                Arguments.of("PUT", "/api/appointments/1", null, 401),
                Arguments.of("PUT", "/api/appointments/1", "CUSTOMER", 200),
                Arguments.of("PUT", "/api/appointments/1", "EMPLOYEE", 200),
                Arguments.of("PUT", "/api/appointments/1", "OWNER", 200),

                // Customer appointment rescheduling
                Arguments.of("PATCH", "/api/appointments/1/reschedule", null, 401),
                Arguments.of("PATCH", "/api/appointments/1/reschedule", "CUSTOMER", 400),
                Arguments.of("PATCH", "/api/appointments/1/reschedule", "EMPLOYEE", 403),
                Arguments.of("PATCH", "/api/appointments/1/reschedule", "OWNER", 403),

                // Customer rescheduling availability
                Arguments.of("GET", "/api/appointments/1/reschedule/availability?date=2030-05-06", null, 401),
                Arguments.of("GET", "/api/appointments/1/reschedule/availability?date=2030-05-06", "CUSTOMER", 200),
                Arguments.of("GET", "/api/appointments/1/reschedule/availability?date=2030-05-06", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/appointments/1/reschedule/availability?date=2030-05-06", "OWNER", 403),

                // Appointment cancellation
                Arguments.of("DELETE", "/api/appointments/1", null, 401),
                Arguments.of("DELETE", "/api/appointments/1", "CUSTOMER", 200),
                Arguments.of("DELETE", "/api/appointments/1", "EMPLOYEE", 200),
                Arguments.of("DELETE", "/api/appointments/1", "OWNER", 200),

                // Appointment status
                Arguments.of("PATCH", "/api/appointments/1/status", "CUSTOMER", 403),
                Arguments.of("PATCH", "/api/appointments/1/status", "EMPLOYEE", 404),
                Arguments.of("PATCH", "/api/appointments/1/status", "OWNER", 404),

                // Appointment assignment
                Arguments.of("PUT", "/api/appointments/1/employees", null, 401),
                Arguments.of("PUT", "/api/appointments/1/employees", "CUSTOMER", 403),
                Arguments.of("PUT", "/api/appointments/1/employees", "EMPLOYEE", 403),
                Arguments.of("PUT", "/api/appointments/1/employees", "OWNER", 200),

                // Customer reviews
                Arguments.of("POST", "/api/reviews", "CUSTOMER", 200),
                Arguments.of("POST", "/api/reviews", "EMPLOYEE", 403),
                Arguments.of("POST", "/api/reviews", "OWNER", 403),

                // Current authenticated user
                Arguments.of("GET", "/api/auth/current-user", null, 401),
                Arguments.of("GET", "/api/auth/current-user", "CUSTOMER", 200),
                Arguments.of("GET", "/api/auth/current-user", "EMPLOYEE", 200),
                Arguments.of("GET", "/api/auth/current-user", "OWNER", 200),

                // Unrecognized endpoints are denied
                Arguments.of("GET", "/api/unknown", null, 401),
                Arguments.of("GET", "/api/unknown", "CUSTOMER", 403),
                Arguments.of("GET", "/api/unknown", "EMPLOYEE", 403),
                Arguments.of("GET", "/api/unknown", "OWNER", 403),

                // Unrecognized appointment actions are denied
                Arguments.of("POST", "/api/appointments/1/unknown", "OWNER", 403));
    }

    @Test
    void shouldRejectInvalidToken() throws Exception {

        when(firebaseAuth.verifyIdToken("invalid-token"))
                .thenThrow(mock(FirebaseAuthException.class));

        assertEquals(401, sendRequest("GET", "/api/auth/current-user", "invalid-token"));
    }

    @Test
    void shouldRejectUnknownRole() throws Exception {

        FirebaseToken token = mock(FirebaseToken.class);

        when(token.getClaims()).thenReturn(Map.of("role", "ADMIN"));

        when(firebaseAuth.verifyIdToken("unknown-role")).thenReturn(token);

        assertEquals(403, sendRequest("GET", "/api/auth/current-user", "unknown-role"));
    }

    @Test
    void shouldNotReuseAuthenticationAcrossRequests() throws Exception {

        assertEquals(200, sendRequest("GET", "/api/reports/popularity", "OWNER"));

        assertEquals(401, sendRequest("GET", "/api/reports/popularity", null));
    }

    private int sendRequest(String method, String path, String token) throws Exception {

        HttpRequest.Builder builder = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + path));
        if ("PATCH".equals(method) && path.endsWith("/status")) {
            builder.header("Content-Type", "application/json")
                    .method(method, HttpRequest.BodyPublishers.ofString("{\"status\":\"PENDING\"}"));
        } else if ("PUT".equals(method) && path.endsWith("/employees")) {
            builder.header("Content-Type", "application/json")
                    .method(method, HttpRequest.BodyPublishers.ofString("{\"employeeIds\":[\"employee-1\"]}"));
        } else {
            builder.method(method, HttpRequest.BodyPublishers.noBody());
        }

        if ("POST".equals(method)) builder.header("Content-Type", "application/json");
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }

        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString()).statusCode();
    }

    // These endpoints exist exclusively in the test environment.
    @RestController
    static class TestEndpoints {

        @RequestMapping({
            "/api/services/{id}",
            "/api/services/{id}/prices",
            "/api/services/{id}/reviews",
            "/api/services/{id}/discounts",
            "/api/discounts",
            "/api/customers",
            "/api/customers/me",
            "/api/customers/me/vehicles",
            "/api/customers/{id}/vehicles",
            "/api/reports/popularity",
            "/api/expenses",
            "/api/employees",
            "/api/schedules/employees/{id}",
            "/api/appointments/{id}",
            "/api/appointments/{id}/status",
            "/api/appointments/{id}/unknown",
            "/api/reviews",
            "/api/unknown"
        })
        public String testEndpoint() {
            return "OK";
        }

    }
}
