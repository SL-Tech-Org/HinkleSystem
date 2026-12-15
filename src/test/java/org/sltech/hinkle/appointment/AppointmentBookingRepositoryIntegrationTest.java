package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.google.firebase.auth.FirebaseAuth;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@ActiveProfiles("test")
class AppointmentBookingRepositoryIntegrationTest {
    @MockitoBean private FirebaseAuth firebaseAuth;
    @Autowired private AppointmentBookingRepository appointments;
    @Autowired private JdbcTemplate jdbc;

    private UUID serviceId;
    private String employeeId;
    private LocalDateTime confirmedStartsAt;

    @BeforeEach
    void setUp() {
        serviceId = UUID.randomUUID();
        jdbc.update(
                """
                INSERT INTO offered_services (service_id, name, summary, description, min_duration, max_duration, active)
                VALUES (?, ?, 'Test summary', 'Test description', 30, 30, TRUE)
                """,
                serviceId,
                "repository-test-" + UUID.randomUUID());
        employeeId = "repository-test-" + UUID.randomUUID();
        confirmedStartsAt =
                LocalDateTime.now()
                        .plusDays(30)
                        .withHour(9)
                        .withMinute(0)
                        .withSecond(0)
                        .withNano(0);
        jdbc.update(
                "INSERT INTO employee_service_capacity (employee_id, service_id, capacity, active) VALUES (?, ?, 1, TRUE)",
                employeeId,
                serviceId);
        insertBooking(confirmedStartsAt, AppointmentStatus.CONFIRMED);
        insertBooking(confirmedStartsAt, AppointmentStatus.CANCELLED);
    }

    @AfterEach
    void cleanUp() {
        jdbc.update("DELETE FROM appointment_bookings WHERE employee_id = ?", employeeId);
        jdbc.update("DELETE FROM employee_service_capacity WHERE employee_id = ?", employeeId);
        jdbc.update("DELETE FROM offered_services WHERE service_id = ?", serviceId);
    }

    @Test
    void overlappingAppointmentQueryExcludesCancelledBookings() {
        LocalDateTime slotEnd = confirmedStartsAt.plusMinutes(30);

        List<AppointmentBooking> found =
                appointments
                        .findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                                List.of(employeeId),
                                slotEnd,
                                confirmedStartsAt,
                                AppointmentStatus.CANCELLED);

        assertEquals(1, found.size());
        assertEquals(confirmedStartsAt, found.get(0).getStartsAt());
    }

    private void insertBooking(LocalDateTime start, AppointmentStatus status) {
        jdbc.update(
                "INSERT INTO appointment_bookings (service_id, employee_id, starts_at, ends_at, status) VALUES (?, ?, ?, ?, ?)",
                serviceId,
                employeeId,
                start,
                start.plusMinutes(30),
                status.name());
    }
}
