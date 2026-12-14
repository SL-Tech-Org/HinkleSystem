package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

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
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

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

    private final ObjectMapper objectMapper = new ObjectMapper();

    private final HttpClient client = HttpClient.newHttpClient();
    private UUID serviceId;
    private UUID customerId;
    private UUID vehicleId;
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

        customerId = UUID.randomUUID();
        vehicleId = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO customer (customer_id, firebase_uid, first_name, last_name, role) VALUES (?, ?, 'Test', 'Customer', 'CUSTOMER')",
                customerId,
                "availability-test-CUSTOMER");
        jdbc.update(
                "INSERT INTO vehicle (vehicle_id, customer_id, label, vehicle_type) VALUES (?, ?, 'Test vehicle', 'CAR')",
                vehicleId,
                customerId);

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
                "INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active) VALUES (?, ?, 3, TRUE)",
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
        jdbc.update("DELETE FROM appointment_bookings WHERE customer_id = ?", customerId);
        jdbc.update("DELETE FROM vehicle WHERE vehicle_id = ?", vehicleId);
        jdbc.update("DELETE FROM customer WHERE customer_id = ?", customerId);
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

    @Test
    void customerEmployeeAndOwnerCanBookAppointmentsLinkedToTheVehicleCustomer() throws Exception {
        LocalDateTime startsAt = appointmentDate.atTime(businessOpensAt);
        for (String role : List.of("CUSTOMER", "EMPLOYEE", "OWNER")) {
            HttpResponse<String> response = sendBooking(role, serviceId, vehicleId, startsAt);
            assertEquals(201, response.statusCode(), role);
            assertTrue(response.body().contains("\"serviceId\":\"" + serviceId + "\""));
            assertTrue(response.body().contains("\"vehicleId\":\"" + vehicleId + "\""));
        }
        assertEquals(3, jdbc.queryForObject(
                "SELECT COUNT(*) FROM appointment_bookings WHERE customer_id = ? AND vehicle_id = ? AND service_id = ? AND starts_at = ?",
                Integer.class,
                customerId,
                vehicleId,
                serviceId,
                startsAt));
    }

    @Test
    void rejectsBookingAnotherCustomersVehicleAndTimesThatAreNotAvailableSlots() throws Exception {
        UUID anotherCustomerId = UUID.randomUUID();
        UUID anotherVehicleId = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO customer (customer_id, firebase_uid, first_name, last_name, role) VALUES (?, ?, 'Other', 'Customer', 'CUSTOMER')",
                anotherCustomerId,
                "other-availability-test-customer");
        jdbc.update(
                "INSERT INTO vehicle (vehicle_id, customer_id, label, vehicle_type) VALUES (?, ?, 'Other vehicle', 'CAR')",
                anotherVehicleId,
                anotherCustomerId);

        try {
            assertEquals(404, sendBooking(
                    "CUSTOMER", serviceId, anotherVehicleId,
                    appointmentDate.atTime(businessOpensAt)).statusCode());
            assertEquals(409, sendBooking(
                    "CUSTOMER", serviceId, vehicleId,
                    appointmentDate.atTime(businessOpensAt).plusMinutes(15)).statusCode());
            assertEquals(0, jdbc.queryForObject(
                    "SELECT COUNT(*) FROM appointment_bookings WHERE customer_id = ?",
                    Integer.class,
                    customerId));
        } finally {
            jdbc.update("DELETE FROM vehicle WHERE vehicle_id = ?", anotherVehicleId);
            jdbc.update("DELETE FROM customer WHERE customer_id = ?", anotherCustomerId);
        }
    }

    @Test
    void concurrentBookingsForTheLastCapacityCreateAtMostOneConfirmedAppointment() throws Exception {
        jdbc.update(
                "UPDATE employee_service_capacity SET capacity = 2 WHERE employee_id = ? AND service_id = ?",
                employeeId,
                serviceId);
        LocalDateTime startsAt = appointmentDate.atTime(businessOpensAt);
        jdbc.update(
                "INSERT INTO appointment_bookings (service_id, employee_id, starts_at, ends_at, status) VALUES (?, ?, ?, ?, 'CONFIRMED')",
                serviceId,
                employeeId,
                startsAt,
                startsAt.plusMinutes(30));
        var gate = new CountDownLatch(1);
        var executor = Executors.newFixedThreadPool(2);

        try {
            var first = executor.submit(() -> {
                gate.await();
                return sendBooking("CUSTOMER", serviceId, vehicleId, startsAt);
            });
            var second = executor.submit(() -> {
                gate.await();
                return sendBooking("CUSTOMER", serviceId, vehicleId, startsAt);
            });
            gate.countDown();

            var responses = List.of(
                    first.get(20, TimeUnit.SECONDS),
                    second.get(20, TimeUnit.SECONDS));

            assertEquals(1L, responses.stream().filter(response -> response.statusCode() == 201).count());
            assertEquals(1L, responses.stream().filter(response -> response.statusCode() == 409).count());
            assertEquals(2, jdbc.queryForObject(
                    "SELECT COUNT(*) FROM appointment_bookings WHERE employee_id = ? AND starts_at = ? AND status = 'CONFIRMED'",
                    Integer.class,
                    employeeId,
                    startsAt));
        } finally {
            gate.countDown();
            executor.shutdownNow();
        }
    }

    @Test
    void availabilityUsesPersistedOperatingHoursAndEmployeeCapacity() throws Exception {
        jdbc.update(
                "UPDATE employee_service_capacity SET capacity = 1 WHERE employee_id = ? AND service_id = ?",
                employeeId,
                serviceId);
        LocalDateTime startsAt = appointmentDate.atTime(businessOpensAt);
        jdbc.update(
                "INSERT INTO appointment_bookings (service_id, employee_id, starts_at, ends_at, status) VALUES (?, ?, ?, ?, 'CONFIRMED')",
                serviceId,
                employeeId,
                startsAt,
                startsAt.plusMinutes(30));

        HttpResponse<String> response = send(
                "/api/appointments/availability?serviceId=" + serviceId + "&date=" + appointmentDate,
                "CUSTOMER");

        assertEquals(200, response.statusCode());
        JsonNode slots = objectMapper.readTree(response.body()).path("slots");
        JsonNode occupiedSlot = null;
        for (JsonNode slot : slots) {
            if (LocalDateTime.parse(slot.path("startsAt").asText()).equals(startsAt)) {
                occupiedSlot = slot;
                break;
            }
        }
        assertTrue(occupiedSlot != null, "Expected the persisted business-hours window to include the slot");
        assertFalse(occupiedSlot.path("available").asBoolean());
        assertEquals(0, occupiedSlot.path("availableCapacity").asInt());
        assertEquals(409, sendBooking("CUSTOMER", serviceId, vehicleId, startsAt).statusCode());
    }

    private HttpResponse<String> send(String path, String roleToken) throws Exception {
        HttpRequest.Builder request =
                HttpRequest.newBuilder().uri(URI.create("http://localhost:" + port + path)).GET();
        if (roleToken != null) {
            request.header("Authorization", "Bearer " + roleToken);
        }
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> sendBooking(
            String roleToken, UUID requestedServiceId, UUID requestedVehicleId,
            LocalDateTime startsAt) throws Exception {
        String body = "{\"serviceId\":\"" + requestedServiceId
                + "\",\"vehicleId\":\"" + requestedVehicleId
                + "\",\"startsAt\":\"" + startsAt + "\"}";
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + "/api/appointments"))
                .header("Authorization", "Bearer " + roleToken)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
