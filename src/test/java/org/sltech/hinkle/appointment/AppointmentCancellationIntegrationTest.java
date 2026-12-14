package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.google.firebase.auth.FirebaseAuth;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("test")
class AppointmentCancellationIntegrationTest {
    @MockitoBean private FirebaseAuth firebaseAuth;
    @Autowired private AppointmentCancellationService service;
    @Autowired private AppointmentBookingRepository appointments;
    @Autowired private AppointmentStatusHistoryRepository history;
    @Autowired private JdbcTemplate jdbc;

    private final UUID serviceId = UUID.randomUUID();
    private final UUID customerId = UUID.randomUUID();
    private final UUID vehicleId = UUID.randomUUID();
    private Long bookingId;

    @AfterEach
    void cleanUp() {
        if (bookingId != null) {
            history.deleteAll(history.findAllByAppointmentIdOrderByAppointmentVersionAsc(bookingId));
            appointments.deleteById(bookingId);
        }
        jdbc.update("DELETE FROM vehicle WHERE vehicle_id = ?", vehicleId);
        jdbc.update("DELETE FROM customer WHERE customer_id = ?", customerId);
        jdbc.update("DELETE FROM offered_services WHERE service_id = ?", serviceId);
    }

    @Test
    void cancellationPersistsAppointmentAndItsHistoryAndFreesCapacity() {
        createBooking();
        var result = service.cancel(bookingId, "Customer requested cancellation", owner("owner-uid"));

        assertEquals(AppointmentStatus.CANCELLED, appointments.findById(bookingId).orElseThrow().getStatus());
        assertEquals(1, history.findAllByAppointmentIdOrderByAppointmentVersionAsc(bookingId).size());
        assertEquals(1, result.version());
        assertEquals("Customer requested cancellation", result.reason());
        var booking = appointments.findById(bookingId).orElseThrow();
        assertEquals(0, appointments
                .findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        List.of(booking.getEmployeeId()), booking.getEndsAt(), booking.getStartsAt(),
                        AppointmentStatus.CANCELLED).size());
    }

    @Test
    void failedHistoryInsertRollsBackStatusSoSlotRemainsOccupied() {
        createBooking();
        // The actor exceeds the history column limit, so its insert fails after the status flush.
        assertThrows(DataIntegrityViolationException.class,
                () -> service.cancel(bookingId, "Requested", owner("x".repeat(161))));

        var booking = appointments.findById(bookingId).orElseThrow();
        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());
        assertEquals(0, history.findAllByAppointmentIdOrderByAppointmentVersionAsc(bookingId).size());
        assertEquals(1, appointments
                .findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        List.of(booking.getEmployeeId()), booking.getEndsAt(), booking.getStartsAt(),
                        AppointmentStatus.CANCELLED).size());
    }

    private void createBooking() {
        jdbc.update("""
                INSERT INTO offered_services (service_id, name, summary, description, min_duration, max_duration, active)
                VALUES (?, ?, 'Test summary', 'Test description', 30, 30, TRUE)
                """, serviceId, "cancellation-test-" + serviceId);
        jdbc.update("""
                INSERT INTO customer (customer_id, firebase_uid, first_name, last_name, role)
                VALUES (?, ?, 'Test', 'Customer', 'CUSTOMER')
                """, customerId, "cancellation-test-" + customerId);
        jdbc.update("""
                INSERT INTO vehicle (vehicle_id, customer_id, label, vehicle_type, active)
                VALUES (?, ?, 'Test vehicle', 'CAR', TRUE)
                """, vehicleId, customerId);
        var startsAt = LocalDate.now(ZoneId.of("America/Toronto")).plusDays(7).atTime(9, 0);
        var booking = new AppointmentBooking(serviceId, "assigned-staff", customerId,
                vehicleId, startsAt, startsAt.plusMinutes(30));
        bookingId = appointments.saveAndFlush(booking).getId();
    }

    private static UsernamePasswordAuthenticationToken owner(String uid) {
        return new UsernamePasswordAuthenticationToken(uid, null,
                List.of(new SimpleGrantedAuthority("ROLE_OWNER")));
    }
}
