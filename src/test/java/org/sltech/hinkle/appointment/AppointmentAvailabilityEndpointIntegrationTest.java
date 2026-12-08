package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.sltech.hinkle.security.Role;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        useMainMethod = SpringBootTest.UseMainMethod.ALWAYS)
@ActiveProfiles("test")
class AppointmentAvailabilityEndpointIntegrationTest {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Toronto");

    @LocalServerPort private int port;
    @MockitoBean private FirebaseAuth firebaseAuth;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private BusinessHoursRepository businessHours;

    private final HttpClient client = HttpClient.newHttpClient();
    private UUID serviceId;
    private String employeeId;
    private LocalDate appointmentDate;
    private LocalTime businessOpensAt;
    private boolean insertedHours;

    @BeforeEach
    void setUp() throws Exception {
        for (Role role : List.of(Role.CUSTOMER, Role.EMPLOYEE, Role.OWNER)) {
            FirebaseToken token = mock(FirebaseToken.class);
            when(token.getUid()).thenReturn("availability-test-" + role.name());
            when(token.getClaims()).thenReturn(Map.of("role", role.name()));
            when(firebaseAuth.verifyIdToken(role.name())).thenReturn(token);
        }

        String serviceName = "availability-test-" + UUID.randomUUID();
        serviceId = UUID.randomUUID();
        jdbc.update(
                """
                INSERT INTO offered_services (service_id, name, summary, description, min_duration, max_duration, active)
                VALUES (?, ?, 'Test summary', 'Test description', 30, 30, TRUE)
                """,
                serviceId,
                serviceName);
        employeeId = "availability-test-" + UUID.randomUUID();
        appointmentDate = LocalDate.now(BUSINESS_ZONE).plusDays(30);
        jdbc.update(
                "INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active) VALUES (?, ?, 1, TRUE)",
                employeeId,
                serviceId);

        for (int minuteOfDay = 9 * 60; minuteOfDay <= 23 * 60; minuteOfDay += 30) {
            LocalTime candidate = LocalTime.of(minuteOfDay / 60, minuteOfDay % 60);
            Integer existingHours =
                    jdbc.queryForObject(
                            "SELECT COUNT(*) FROM business_hours WHERE day_of_week = ? AND opens_at = ?",
                            Integer.class,
                            appointmentDate.getDayOfWeek().name(),
                            candidate);
            if (existingHours == 0) {
                businessOpensAt = candidate;
                jdbc.update(
                        "INSERT INTO business_hours (day_of_week, opens_at, closes_at) VALUES (?, ?, ?)",
                        appointmentDate.getDayOfWeek().name(),
                        businessOpensAt,
                        businessOpensAt.plusMinutes(30));
                insertedHours = true;
                break;
            }
        }
        if (businessOpensAt == null) {
            throw new IllegalStateException(
                    "Could not reserve an operating-hours fixture for the integration test");
        }
    }

    @AfterEach
    void cleanUp() {
        jdbc.update("DELETE FROM employee_service_capacity WHERE employee_id = ?", employeeId);
        jdbc.update("DELETE FROM offered_services WHERE service_id = ?", serviceId);
        if (insertedHours) {
            jdbc.update(
                    "DELETE FROM business_hours WHERE day_of_week = ? AND opens_at = ?",
                    appointmentDate.getDayOfWeek().name(),
                    businessOpensAt);
            insertedHours = false;
        }
    }

    @Test
    void availableServicesAndSlotsAreReachableByEveryAuthenticatedRole() throws Exception {
        var day = appointmentDate.getDayOfWeek();
        var hours = businessHours.findAllByDayOfWeekOrderByOpensAt(day).stream()
                .filter(window -> window.getOpensAt().equals(businessOpensAt))
                .findFirst().orElseThrow();
        assertEquals(day, hours.getDayOfWeek());
        assertEquals(businessOpensAt.plusMinutes(30), hours.getClosesAt());

        assertEquals(401, send("/api/appointments/availability/services", null).statusCode());
        for (Role role : Role.values()) {
            HttpResponse<String> servicesResponse =
                    send("/api/appointments/availability/services", role.name());
            assertEquals(200, servicesResponse.statusCode());
            assertTrue(servicesResponse.body().contains("\"id\":\"" + serviceId + "\""));

            HttpResponse<String> slotsResponse =
                    send(
                            "/api/appointments/availability?serviceId="
                                    + serviceId
                                    + "&date="
                                    + appointmentDate,
                            role.name());
            assertEquals(200, slotsResponse.statusCode());
            assertTrue(slotsResponse.body().contains("\"available\":true"));
        }
    }

    private HttpResponse<String> send(String path, String roleToken) throws Exception {
        HttpRequest.Builder request =
                HttpRequest.newBuilder().uri(URI.create("http://localhost:" + port + path)).GET();
        if (roleToken != null) {
            request.header("Authorization", "Bearer " + roleToken);
        }
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }
}
