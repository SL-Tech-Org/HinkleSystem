package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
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
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentStatusService;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistory;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistoryRepository;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentCancellationService;
import org.sltech.hinkle.appointment.DataAccessLayer.BusinessHoursRepository;
import org.sltech.hinkle.security.Role;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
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
    @Autowired private AppointmentCancellationService cancellationService;
    @Autowired private AppointmentBookingRepository appointments;
    @Autowired private AppointmentStatusHistoryRepository history;
    @Autowired private AppointmentStatusService appointmentStatuses;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private final HttpClient client = HttpClient.newHttpClient();
    private UUID serviceId;
    private UUID customerId;
    private UUID vehicleId;
    private String employeeId;
    private LocalDate appointmentDate;
    private LocalTime businessOpensAt;
    private boolean insertedHours;
    private List<String> employeeIds;

    @BeforeEach
    void setUp() throws Exception {
        for (Role role : List.of(Role.CUSTOMER, Role.EMPLOYEE, Role.OWNER)) {
            FirebaseToken token = mock(FirebaseToken.class);
            when(token.getUid()).thenReturn("availability-test-" + role.name());
            when(token.getClaims()).thenReturn(Map.of("role", role.name()));
            if (role == Role.CUSTOMER) {
                when(token.isEmailVerified()).thenReturn(true);
            }
            when(firebaseAuth.verifyIdToken(role.name())).thenReturn(token);
        }

        customerId = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO customer (customer_id, firebase_uid, first_name, last_name, role) VALUES (?, ?, 'Test', 'Customer', 'CUSTOMER')",
                customerId,
                "availability-test-CUSTOMER");
        vehicleId = createVehicle();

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

        employeeIds = List.of(
                employeeId,
                employeeId + "-2",
                employeeId + "-3");

        for (String id : employeeIds) {
            jdbc.update(
                    """
                    INSERT INTO employee
                        (employee_id, firebase_uid, first_name, last_name,
                         phone_number, email, role, is_owner, hourly_rate)
                    VALUES (?, ?, 'Test', 'Employee', '5145550100', ?, 'EMPLOYEE', FALSE, 0)
                    """,
                    UUID.randomUUID(),
                    id,
                    id + "@example.com");

            jdbc.update(
                    """
                    INSERT INTO employee_service_capacity
                        (employee_id, service_id, capacity, active)
                    VALUES (?, ?, 1, TRUE)
                    """,
                    id,
                    serviceId);
        }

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
        jdbc.update("""
            DELETE FROM appointment_status_history WHERE appointment_id IN
                (SELECT id FROM appointment_bookings WHERE service_id = ?)
            """, serviceId);

        jdbc.update(
                "DELETE FROM appointment_bookings WHERE service_id = ?",
                serviceId);

        deleteBookings(customerId);
        jdbc.update("DELETE FROM vehicle WHERE customer_id = ?", customerId);
        jdbc.update("DELETE FROM customer WHERE customer_id = ?", customerId);

        jdbc.update(
                "DELETE FROM employee_service_capacity WHERE service_id = ?",
                serviceId);

        for (String id : employeeIds) {
            jdbc.update("DELETE FROM employee WHERE firebase_uid = ?", id);
        }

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
            UUID roleVehicleId = role.equals("CUSTOMER") ? vehicleId : createVehicle();
            HttpResponse<String> response = sendBooking(role, serviceId, roleVehicleId, startsAt);
            assertEquals(201, response.statusCode(), role);
            assertTrue(response.body().contains("\"serviceId\":\"" + serviceId + "\""));
            assertTrue(response.body().contains("\"vehicleId\":\"" + roleVehicleId + "\""));
        }
        assertEquals(3, jdbc.queryForObject(
                "SELECT COUNT(*) FROM appointment_bookings WHERE customer_id = ? AND service_id = ? AND starts_at = ?",
                Integer.class,
                customerId,
                serviceId,
                startsAt));
        assertEquals(0, jdbc.queryForObject(
                """
                SELECT COUNT(*)
                FROM appointment_employee_assignments assignment
                JOIN appointment_bookings booking
                    ON booking.id = assignment.appointment_id
                WHERE booking.service_id = ?
                """,
                Integer.class,
                serviceId));
    }

    @Test
    void sameVehicleCannotBookOrRescheduleToPartiallyOverlappingSlot() throws Exception {
        jdbc.update(
                "UPDATE business_hours SET closes_at = ? WHERE day_of_week = ? AND opens_at = ?",
                businessOpensAt.plusMinutes(40), appointmentDate.getDayOfWeek().name(), businessOpensAt);
        LocalDateTime occupiedStart = appointmentDate.atTime(businessOpensAt);
        LocalDateTime overlappingStart = occupiedStart.plusMinutes(10);
        LocalDateTime originalStart = getReplacementStart();
        createCustomerBooking("CUSTOMER", vehicleId, occupiedStart);
        long appointmentId = createCustomerBooking("CUSTOMER", vehicleId, originalStart);

        assertEquals(2, getAvailableCapacity(overlappingStart));
        assertEquals(409, sendBooking("CUSTOMER", serviceId, vehicleId, overlappingStart).statusCode());
        assertEquals(409, sendRescheduling(appointmentId, "CUSTOMER", overlappingStart).statusCode());
        assertEquals(originalStart, appointments.findById(appointmentId).orElseThrow().getStartsAt());
        assertEquals(201, sendBooking("CUSTOMER", serviceId, createVehicle(), overlappingStart).statusCode());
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
                "INSERT INTO vehicle (vehicle_id, customer_id, label, vehicle_type, active) VALUES (?, ?, 'Other vehicle', 'CAR', TRUE)",
                anotherVehicleId,
                anotherCustomerId);

        try {
            assertEquals(404, sendBooking(
                    "CUSTOMER", serviceId, anotherVehicleId,
                    appointmentDate.atTime(businessOpensAt)).statusCode());
            assertEquals(409, sendBooking(
                    "CUSTOMER", serviceId, vehicleId,
                    appointmentDate.atTime(businessOpensAt).plusMinutes(1)).statusCode());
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
        setEmployeeCapacity(2);

        LocalDateTime startsAt = appointmentDate.atTime(businessOpensAt);

        createCustomerBooking("CUSTOMER", createVehicle(), startsAt);

        UUID secondVehicleId = createVehicle();
        var gate = new CountDownLatch(1);
        var executor = Executors.newFixedThreadPool(2);

        try {
            var first = executor.submit(() -> {
                gate.await();
                return sendBooking("CUSTOMER", serviceId, vehicleId, startsAt);
            });
            var second = executor.submit(() -> {
                gate.await();
                return sendBooking("CUSTOMER", serviceId, secondVehicleId, startsAt);
            });
            gate.countDown();

            var responses = List.of(
                    first.get(20, TimeUnit.SECONDS),
                    second.get(20, TimeUnit.SECONDS));

            assertEquals(1L, responses.stream()
                    .filter(response -> response.statusCode() == 201)
                    .count());

            assertEquals(1L, responses.stream()
                    .filter(response -> response.statusCode() == 409)
                    .count());

            assertEquals(2, jdbc.queryForObject(
                    """
                    SELECT COUNT(*)
                    FROM appointment_bookings
                    WHERE service_id = ?
                      AND starts_at = ?
                      AND status = 'CONFIRMED'
                    """,
                    Integer.class,
                    serviceId,
                    startsAt));
        } finally {
            gate.countDown();
            executor.shutdownNow();
            executor.awaitTermination(25, TimeUnit.SECONDS);
        }
    }

    @Test
    void customersCanRetrieveOnlyTheirOwnSavedAppointments() throws Exception {
        UUID secondCustomerId = UUID.randomUUID();
        UUID secondVehicleId = UUID.randomUUID();
        String secondFirebaseUid = "availability-test-second-customer";
        String firstVehicleLabel = "customer-one-" + UUID.randomUUID();
        String secondVehicleLabel = "customer-two-" + UUID.randomUUID();

        FirebaseToken secondToken = mock(FirebaseToken.class);
        when(secondToken.isEmailVerified()).thenReturn(true);
        when(secondToken.getUid()).thenReturn(secondFirebaseUid);
        when(secondToken.getClaims()).thenReturn(Map.of("role", Role.CUSTOMER.name()));
        when(firebaseAuth.verifyIdToken("SECOND_CUSTOMER")).thenReturn(secondToken);

        jdbc.update(
                "INSERT INTO customer (customer_id, firebase_uid, first_name, last_name, role) VALUES (?, ?, 'Other', 'Customer', 'CUSTOMER')",
                secondCustomerId,
                secondFirebaseUid);
        jdbc.update(
                "INSERT INTO vehicle (vehicle_id, customer_id, label, vehicle_type, active) VALUES (?, ?, ?, 'CAR', TRUE)",
                secondVehicleId,
                secondCustomerId,
                secondVehicleLabel);

        LocalDateTime firstStartsAt = appointmentDate.atTime(businessOpensAt);
        LocalDateTime secondStartsAt = firstStartsAt.plusDays(1);
        insertCustomerAppointment(customerId, vehicleId, firstVehicleLabel, firstStartsAt);
        insertCustomerAppointment(secondCustomerId, secondVehicleId, secondVehicleLabel, secondStartsAt);

        try {
            HttpResponse<String> firstResponse = send("/api/appointments", "CUSTOMER");
            HttpResponse<String> secondResponse = send("/api/appointments", "SECOND_CUSTOMER");

            assertEquals(200, firstResponse.statusCode());
            assertEquals(200, secondResponse.statusCode());
            assertTrue(firstResponse.body().contains(firstVehicleLabel));
            assertFalse(firstResponse.body().contains(secondVehicleLabel));
            assertTrue(secondResponse.body().contains(secondVehicleLabel));
            assertFalse(secondResponse.body().contains(firstVehicleLabel));
        } finally {
            deleteBookings(secondCustomerId);
            jdbc.update("DELETE FROM vehicle WHERE vehicle_id = ?", secondVehicleId);
            jdbc.update("DELETE FROM customer WHERE customer_id = ?", secondCustomerId);
        }
    }

    @Test
    void availabilityUsesPersistedOperatingHoursAndEmployeeCapacity() throws Exception {
        setEmployeeCapacity(1);

        LocalDateTime startsAt = appointmentDate.atTime(businessOpensAt);

        createCustomerBooking("CUSTOMER", createVehicle(), startsAt);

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


    @Test
    void customerCannotCancelAnotherCustomersAppointment() throws Exception {
        UUID secondCustomerId = UUID.randomUUID();
        UUID secondVehicleId = UUID.randomUUID();
        String secondFirebaseUid = "ownership-test-second-customer";

        FirebaseToken secondToken = mock(FirebaseToken.class);
        when(secondToken.isEmailVerified()).thenReturn(true);
        when(secondToken.getUid()).thenReturn(secondFirebaseUid);
        when(secondToken.getClaims()).thenReturn(Map.of("role", Role.CUSTOMER.name()));
        when(firebaseAuth.verifyIdToken("SECOND_CUSTOMER")).thenReturn(secondToken);

        jdbc.update(
                "INSERT INTO customer (customer_id, firebase_uid, first_name, last_name, role) VALUES (?, ?, 'Other', 'Customer', 'CUSTOMER')",
                secondCustomerId,
                secondFirebaseUid);

        jdbc.update(
                "INSERT INTO vehicle (vehicle_id, customer_id, label, vehicle_type, active) VALUES (?, ?, 'Other vehicle', 'CAR', TRUE)",
                secondVehicleId,
                secondCustomerId);

        try {
            LocalDateTime startsAt = appointmentDate.atTime(businessOpensAt);

            insertCustomerAppointment(
                    secondCustomerId,
                    secondVehicleId,
                    "Other customer vehicle",
                    startsAt);

            Long appointmentId = jdbc.queryForObject(
                    "SELECT id FROM appointment_bookings WHERE customer_id = ?",
                    Long.class,
                    secondCustomerId);

            // Customer A attempts to cancel Customer B's appointment.
            HttpResponse<String> response = sendCancellation(
                    appointmentId,
                    "CUSTOMER",
                    "I want to cancel this appointment");

            assertEquals(403, response.statusCode(), response.body());

            // The appointment must remain unchanged.
            assertEquals("CONFIRMED", jdbc.queryForObject(
                    "SELECT status FROM appointment_bookings WHERE id = ?",
                    String.class,
                    appointmentId));

            // No cancellation history should have been recorded.
            assertEquals(0, jdbc.queryForObject(
                    "SELECT COUNT(*) FROM appointment_status_history WHERE appointment_id = ?",
                    Integer.class,
                    appointmentId));

        } finally {
            deleteBookings(secondCustomerId);
            jdbc.update("DELETE FROM vehicle WHERE vehicle_id = ?", secondVehicleId);
            jdbc.update("DELETE FROM customer WHERE customer_id = ?", secondCustomerId);
        }
    }


    @Test
    void staffCancellationUpdatesSchedulesAndHistoryAndReleasesCapacityOnlyAfterSuccess() throws Exception {
        LocalDateTime startsAt = appointmentDate.atTime(businessOpensAt);
        List<Long> bookingIds = fillSlot(startsAt);
        long bookingId = bookingIds.getFirst();
        String appointmentPath = "/api/appointments/" + bookingId;
        String availabilityPath = "/api/appointments/availability?serviceId=" + serviceId + "&date=" + appointmentDate;
        String reason = "Customer requested cancellation";

        assertEquals(200, sendCancellation(bookingId, "CUSTOMER", reason).statusCode());

        assertEquals(400, sendCancellation(bookingId, "EMPLOYEE", "   ").statusCode());

        assertTrue(send(availabilityPath, "CUSTOMER").body().contains("\"availableCapacity\":1"));

        var customerSchedule = send("/api/appointments?status=CANCELLED", "CUSTOMER");
        assertEquals(200, customerSchedule.statusCode());
        assertTrue(customerSchedule.body().contains("\"id\":" + bookingId + ","));
        assertTrue(customerSchedule.body().contains("\"status\":\"CANCELLED\""));

        var staffSchedule = send("/api/schedules/employees?view=DAY&date=" + appointmentDate, "EMPLOYEE");
        assertEquals(200, staffSchedule.statusCode());
        assertTrue(staffSchedule.body().contains("\"id\":" + bookingId + ","));
        assertTrue(staffSchedule.body().contains("\"status\":\"CANCELLED\""));

        var history = send(appointmentPath + "/history", "OWNER");
        assertEquals(200, history.statusCode());
        assertTrue(history.body().contains("\"version\":0"));
        assertTrue(history.body().contains("\"version\":1"));
        assertTrue(history.body().contains("\"reason\":\"" + reason + "\""));
        assertEquals(409, sendCancellation(bookingId, "OWNER", reason).statusCode());
        assertEquals(200, sendCancellation(bookingIds.get(1), "OWNER", reason).statusCode());
    }

    @Test
    void failedHistoryInsertRollsBackStatusSoSlotRemainsOccupied() throws Exception {
        LocalDateTime startsAt = appointmentDate.atTime(businessOpensAt);
        long bookingId = fillSlot(startsAt).getFirst();

        // An oversized actor fails the history insert after the appointment update has been flushed.
        var owner = new UsernamePasswordAuthenticationToken("x".repeat(161), null,
                List.of(new SimpleGrantedAuthority("ROLE_OWNER")));
        assertThrows(DataIntegrityViolationException.class,
                () -> cancellationService.cancel(bookingId, "Customer requested cancellation", owner));

        assertEquals(AppointmentStatus.CONFIRMED, appointments.findById(bookingId).orElseThrow().getStatus());
        assertEquals(List.of(0L), history.findAllByAppointmentIdOrderByAppointmentVersionAsc(bookingId).stream()
                .map(AppointmentStatusHistory::getAppointmentVersion).toList());
        assertEquals(409, sendBooking("CUSTOMER", serviceId, createVehicle(), startsAt).statusCode());
    }

    @Test
    void onlyStaffCanUpdateAppointmentStatusAndChangesAreAddedToHistory() throws Exception {
        LocalDateTime startsAt = appointmentDate.atTime(businessOpensAt);
        long bookingId = fillSlot(startsAt).getFirst();

        assertEquals(403, sendStatus(bookingId, "CUSTOMER", "PENDING").statusCode());

        assertEquals(200, sendStatus(bookingId, "EMPLOYEE", "PENDING").statusCode());
        assertEquals(AppointmentStatus.PENDING, appointments.findById(bookingId).orElseThrow().getStatus());
        assertEquals(200, sendStatus(bookingId, "OWNER", "CONFIRMED").statusCode());
        assertEquals(AppointmentStatus.CONFIRMED, appointments.findById(bookingId).orElseThrow().getStatus());
        assertEquals(200, sendStatus(bookingId, "EMPLOYEE", "COMPLETED").statusCode());
        assertEquals(AppointmentStatus.COMPLETED, appointments.findById(bookingId).orElseThrow().getStatus());
        assertEquals(List.of(AppointmentStatus.CONFIRMED, AppointmentStatus.PENDING,
                        AppointmentStatus.CONFIRMED, AppointmentStatus.COMPLETED),
                history.findAllByAppointmentIdOrderByAppointmentVersionAsc(bookingId).stream()
                        .map(AppointmentStatusHistory::getNewStatus).toList());
    }
    private List<Long> fillSlot(LocalDateTime startsAt) throws Exception {
        for (int booking = 0; booking < 3; booking++) {
            UUID bookingVehicleId = booking == 0 ? vehicleId : createVehicle();

            HttpResponse<String> response =
                    sendBooking("CUSTOMER", serviceId, bookingVehicleId, startsAt);

            assertEquals(201, response.statusCode(), response.body());
        }

        return jdbc.queryForList(
                "SELECT id FROM appointment_bookings WHERE customer_id = ? ORDER BY id",
                Long.class,
                customerId);
    }

    private UUID createVehicle() {
        UUID newVehicleId = UUID.randomUUID();
        jdbc.update(
                "INSERT INTO vehicle (vehicle_id, customer_id, label, vehicle_type, active) VALUES (?, ?, 'Test vehicle', 'CAR', TRUE)",
                newVehicleId,
                customerId);
        return newVehicleId;
    }

    private void deleteBookings(UUID appointmentCustomerId) {
        jdbc.update("""
                DELETE FROM appointment_status_history WHERE appointment_id IN
                    (SELECT id FROM appointment_bookings WHERE customer_id = ?)
                """, appointmentCustomerId);
        jdbc.update("DELETE FROM appointment_bookings WHERE customer_id = ?", appointmentCustomerId);
    }

    private HttpResponse<String> sendCancellation(long id, String roleToken, String reason) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + "/api/appointments/" + id + "/cancellation"))
                .header("Authorization", "Bearer " + roleToken)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"reason\":\"" + reason + "\"}"))
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }

    private void insertCustomerAppointment(
            UUID appointmentCustomerId, UUID appointmentVehicleId, String vehicleLabel,
            LocalDateTime startsAt) {
        jdbc.update(
                """
                INSERT INTO appointment_bookings
                    (service_id, employee_id, customer_id, vehicle_id, vehicle_label, vehicle_type, starts_at, ends_at, status)
                VALUES (?, ?, ?, ?, ?, 'CAR', ?, ?, 'CONFIRMED')
                """,
                serviceId,
                employeeId,
                appointmentCustomerId,
                appointmentVehicleId,
                vehicleLabel,
                startsAt,
                startsAt.plusMinutes(30));
    }

    private HttpResponse<String> send(String path, String roleToken) throws Exception {
        HttpRequest.Builder request =
                HttpRequest.newBuilder().uri(URI.create("http://localhost:" + port + path)).GET();
        if (roleToken != null) {
            request.header("Authorization", "Bearer " + roleToken);
        }
        return client.send(request.build(), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<String> sendStatus(long id, String roleToken, String status) throws Exception {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create("http://localhost:" + port + "/api/appointments/" + id + "/status"))
                .header("Authorization", "Bearer " + roleToken)
                .header("Content-Type", "application/json")
                .method("PATCH", HttpRequest.BodyPublishers.ofString("{\"status\":\"" + status + "\"}"))
                .build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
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

    private HttpResponse<String> sendRescheduling(
            long appointmentId,
            String roleToken,
            LocalDateTime startsAt) throws Exception {

        String body = "{\"startsAt\":\"" + startsAt + "\"}";

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(
                        "http://localhost:" + port
                                + "/api/appointments/"
                                + appointmentId
                                + "/reschedule"))
                .header("Authorization", "Bearer " + roleToken)
                .header("Content-Type", "application/json")
                .method("PATCH", HttpRequest.BodyPublishers.ofString(body))
                .build();

        return client.send(
                request,
                HttpResponse.BodyHandlers.ofString());
    }

    private long createCustomerBooking(
            String roleToken,
            UUID requestedVehicleId,
            LocalDateTime startsAt) throws Exception {

        HttpResponse<String> response = sendBooking(
                roleToken,
                serviceId,
                requestedVehicleId,
                startsAt);

        assertEquals(201, response.statusCode(), response.body());

        return objectMapper.readTree(response.body())
                .path("id")
                .asLong();
    }

    private int getAvailableCapacity(
            LocalDateTime startsAt) throws Exception {

        HttpResponse<String> response = send(
                "/api/appointments/availability?serviceId="
                        + serviceId
                        + "&date="
                        + startsAt.toLocalDate(),
                "CUSTOMER");

        assertEquals(200, response.statusCode(), response.body());

        JsonNode slots = objectMapper.readTree(response.body())
                .path("slots");

        for (JsonNode slot : slots) {
            if (LocalDateTime.parse(slot.path("startsAt").asText())
                    .equals(startsAt)) {

                return slot.path("availableCapacity").asInt();
            }
        }

        throw new AssertionError(
                "Expected availability slot was not found: " + startsAt);
    }

    private void setEmployeeCapacity(int capacity) {
        jdbc.update(
                """
                UPDATE employee_service_capacity
                SET active = FALSE
                WHERE service_id = ?
                """,
                serviceId);

        for (int i = 0; i < capacity; i++) {
            jdbc.update(
                    """
                    UPDATE employee_service_capacity
                    SET active = TRUE
                    WHERE employee_id = ? AND service_id = ?
                    """,
                    employeeIds.get(i),
                    serviceId);
        }
    }

    private LocalDateTime getReplacementStart() {
        return appointmentDate.plusWeeks(1)
                .atTime(businessOpensAt);
    }

    @Test
    void successfulReschedulingPersistsChangesAndReleasesOriginalSlot()
            throws Exception {

        setEmployeeCapacity(1);

        LocalDateTime originalStart =
                appointmentDate.atTime(businessOpensAt);

        LocalDateTime replacementStart = getReplacementStart();

        long appointmentId = createCustomerBooking(
                "CUSTOMER",
                vehicleId,
                originalStart);

        long originalVersion = appointments.findById(appointmentId)
                .orElseThrow()
                .getVersion();

        assertEquals(0, getAvailableCapacity(originalStart));
        assertEquals(1, getAvailableCapacity(replacementStart));

        HttpResponse<String> response = sendRescheduling(
                appointmentId,
                "CUSTOMER",
                replacementStart);

        assertEquals(200, response.statusCode(), response.body());

        var updatedAppointment = appointments.findById(appointmentId)
                .orElseThrow();

        assertEquals(appointmentId, updatedAppointment.getId());
        assertEquals(customerId, updatedAppointment.getCustomerId());
        assertEquals(vehicleId, updatedAppointment.getVehicleId());
        assertEquals(serviceId, updatedAppointment.getServiceId());

        assertEquals(
                replacementStart,
                updatedAppointment.getStartsAt());

        assertEquals(
                replacementStart.plusMinutes(30),
                updatedAppointment.getEndsAt());

        assertEquals(
                AppointmentStatus.CONFIRMED,
                updatedAppointment.getStatus());

        assertEquals(
                originalVersion + 1,
                updatedAppointment.getVersion());

        assertEquals(1, getAvailableCapacity(originalStart));
        assertEquals(0, getAvailableCapacity(replacementStart));

        assertEquals(1, jdbc.queryForObject(
                """
                SELECT COUNT(*)
                FROM appointment_bookings
                WHERE customer_id = ? AND service_id = ?
                """,
                Integer.class,
                customerId,
                serviceId));
    }

    @Test
    void failedReschedulingPreservesOriginalAppointmentAndCapacity()
            throws Exception {

        setEmployeeCapacity(1);

        LocalDateTime originalStart =
                appointmentDate.atTime(businessOpensAt);

        LocalDateTime replacementStart = getReplacementStart();

        long originalAppointmentId = createCustomerBooking(
                "CUSTOMER",
                vehicleId,
                originalStart);

        long conflictingAppointmentId = createCustomerBooking(
                "CUSTOMER",
                vehicleId,
                replacementStart);

        long originalVersion = appointments.findById(originalAppointmentId)
                .orElseThrow()
                .getVersion();

        assertEquals(0, getAvailableCapacity(originalStart));
        assertEquals(0, getAvailableCapacity(replacementStart));

        HttpResponse<String> response = sendRescheduling(
                originalAppointmentId,
                "CUSTOMER",
                replacementStart);

        assertEquals(409, response.statusCode(), response.body());

        var originalAppointment = appointments
                .findById(originalAppointmentId)
                .orElseThrow();

        var conflictingAppointment = appointments
                .findById(conflictingAppointmentId)
                .orElseThrow();

        assertEquals(originalStart, originalAppointment.getStartsAt());

        assertEquals(
                originalStart.plusMinutes(30),
                originalAppointment.getEndsAt());

        assertEquals(originalVersion, originalAppointment.getVersion());

        assertEquals(
                AppointmentStatus.CONFIRMED,
                originalAppointment.getStatus());

        assertEquals(
                replacementStart,
                conflictingAppointment.getStartsAt());

        assertEquals(0, getAvailableCapacity(originalStart));
        assertEquals(0, getAvailableCapacity(replacementStart));
    }

    @Test
    void concurrentReschedulingCannotExceedAvailableEmployeeCapacity()
            throws Exception {

        setEmployeeCapacity(1);

        UUID secondCustomerId = UUID.randomUUID();
        UUID secondVehicleId = UUID.randomUUID();

        String secondFirebaseUid =
                "rescheduling-test-" + UUID.randomUUID();

        FirebaseToken secondToken = mock(FirebaseToken.class);
        when(secondToken.isEmailVerified()).thenReturn(true);

        when(secondToken.getUid()).thenReturn(secondFirebaseUid);
        when(secondToken.getClaims())
                .thenReturn(Map.of("role", "CUSTOMER"));

        when(firebaseAuth.verifyIdToken("SECOND_CUSTOMER"))
                .thenReturn(secondToken);

        var gate = new CountDownLatch(1);
        var executor = Executors.newFixedThreadPool(2);

        try {
            jdbc.update(
                    """
                    INSERT INTO customer
                        (customer_id, firebase_uid, first_name, last_name, role)
                    VALUES (?, ?, 'Second', 'Customer', 'CUSTOMER')
                    """,
                    secondCustomerId,
                    secondFirebaseUid);

            jdbc.update(
                    """
                    INSERT INTO vehicle
                        (vehicle_id, customer_id, label, vehicle_type, active)
                    VALUES (?, ?, 'Second vehicle', 'CAR', TRUE)
                    """,
                    secondVehicleId,
                    secondCustomerId);

            LocalDateTime firstOriginalStart =
                    appointmentDate.atTime(businessOpensAt);

            LocalDateTime secondOriginalStart =
                    firstOriginalStart.plusWeeks(1);

            LocalDateTime replacementStart =
                    firstOriginalStart.plusWeeks(2);

            long firstAppointmentId = createCustomerBooking(
                    "CUSTOMER",
                    vehicleId,
                    firstOriginalStart);

            long secondAppointmentId = createCustomerBooking(
                    "SECOND_CUSTOMER",
                    secondVehicleId,
                    secondOriginalStart);

            assertEquals(1, getAvailableCapacity(replacementStart));

            var first = executor.submit(() -> {
                gate.await();

                return sendRescheduling(
                        firstAppointmentId,
                        "CUSTOMER",
                        replacementStart);
            });

            var second = executor.submit(() -> {
                gate.await();

                return sendRescheduling(
                        secondAppointmentId,
                        "SECOND_CUSTOMER",
                        replacementStart);
            });

            gate.countDown();

            HttpResponse<String> firstResponse =
                    first.get(20, TimeUnit.SECONDS);

            HttpResponse<String> secondResponse =
                    second.get(20, TimeUnit.SECONDS);

            var responses = List.of(firstResponse, secondResponse);

            assertEquals(1L, responses.stream()
                    .filter(response -> response.statusCode() == 200)
                    .count());

            assertEquals(1L, responses.stream()
                    .filter(response -> response.statusCode() == 409)
                    .count());

            var firstAppointment = appointments
                    .findById(firstAppointmentId)
                    .orElseThrow();

            var secondAppointment = appointments
                    .findById(secondAppointmentId)
                    .orElseThrow();

            if (firstResponse.statusCode() == 200) {
                assertEquals(
                        replacementStart,
                        firstAppointment.getStartsAt());

                assertEquals(
                        secondOriginalStart,
                        secondAppointment.getStartsAt());

                assertEquals(1, getAvailableCapacity(firstOriginalStart));
                assertEquals(0, getAvailableCapacity(secondOriginalStart));
            } else {
                assertEquals(
                        firstOriginalStart,
                        firstAppointment.getStartsAt());

                assertEquals(
                        replacementStart,
                        secondAppointment.getStartsAt());

                assertEquals(0, getAvailableCapacity(firstOriginalStart));
                assertEquals(1, getAvailableCapacity(secondOriginalStart));
            }

            assertEquals(0, getAvailableCapacity(replacementStart));

            assertEquals(1, jdbc.queryForObject(
                    """
                    SELECT COUNT(*)
                    FROM appointment_bookings
                    WHERE service_id = ?
                      AND starts_at = ?
                      AND status = 'CONFIRMED'
                    """,
                    Integer.class,
                    serviceId,
                    replacementStart));

        } finally {
            gate.countDown();
            executor.shutdownNow();
            executor.awaitTermination(25, TimeUnit.SECONDS);

            deleteBookings(secondCustomerId);

            jdbc.update(
                    "DELETE FROM vehicle WHERE vehicle_id = ?",
                    secondVehicleId);

            jdbc.update(
                    "DELETE FROM customer WHERE customer_id = ?",
                    secondCustomerId);
        }
    }


}
