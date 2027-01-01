package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.sltech.hinkle.appointment.BusinessLayer.AppointmentStatusService;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistory;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;

@ExtendWith(MockitoExtension.class)
class AppointmentStatusServiceTest {
    @Mock private AppointmentBookingRepository appointments;
    @Mock private AppointmentStatusHistoryRepository history;

    @InjectMocks private AppointmentStatusService statusService;

    private AppointmentBooking booking;

    @BeforeEach
    void setUp() {
        booking = new AppointmentBooking(UUID.randomUUID(), "employee-1", UUID.randomUUID(),
                UUID.randomUUID(), LocalDateTime.of(2030, 1, 1, 9, 0),
                LocalDateTime.of(2030, 1, 1, 9, 30));
        ReflectionTestUtils.setField(booking, "id", 42L);
    }

    @Test
    void employeeCanUpdateStatusAndTheChangeIsRecorded() {
        when(appointments.findByIdForUpdate(42L)).thenReturn(Optional.of(booking));
        when(history.saveAndFlush(any(AppointmentStatusHistory.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        var employee = new UsernamePasswordAuthenticationToken("employee-1", null,
                List.of(new SimpleGrantedAuthority("ROLE_EMPLOYEE")));

        var result = statusService.updateStatus(42L, AppointmentStatus.PENDING, employee);

        assertEquals(AppointmentStatus.PENDING, booking.getStatus());
        assertEquals(AppointmentStatus.CONFIRMED, result.previousStatus());
        assertEquals(AppointmentStatus.PENDING, result.newStatus());
        assertEquals("employee-1", result.changedBy());
        verify(appointments).flush();
    }

    @Test
    void employeeCanMarkAnAppointmentCompletedBeforeItsScheduledEnd() {
        when(appointments.findByIdForUpdate(42L)).thenReturn(Optional.of(booking));
        when(history.saveAndFlush(any(AppointmentStatusHistory.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        var employee = new UsernamePasswordAuthenticationToken("employee-1", null,
                List.of(new SimpleGrantedAuthority("ROLE_EMPLOYEE")));

        var result = statusService.updateStatus(42L, AppointmentStatus.COMPLETED, employee);

        assertEquals(AppointmentStatus.COMPLETED, booking.getStatus());
        assertEquals(AppointmentStatus.CONFIRMED, result.previousStatus());
        assertEquals(AppointmentStatus.COMPLETED, result.newStatus());
        assertEquals("employee-1", result.changedBy());
        verify(appointments).flush();
    }

    @Test
    void customersCannotUpdateAppointmentStatus() {
        var customer = new UsernamePasswordAuthenticationToken("customer-1", null,
                List.of(new SimpleGrantedAuthority("ROLE_CUSTOMER")));

        assertThrows(AccessDeniedException.class,
                () -> statusService.updateStatus(42L, AppointmentStatus.PENDING, customer));

        verify(appointments, never()).findByIdForUpdate(42L);
    }

    @Test
    void completesPastBookingsAndRecordsSystemHistory() {
        AppointmentBooking second = new AppointmentBooking(UUID.randomUUID(), "employee-2",
                UUID.randomUUID(), UUID.randomUUID(), LocalDateTime.of(2030, 1, 1, 8, 0),
                LocalDateTime.of(2030, 1, 1, 8, 30));
        ReflectionTestUtils.setField(second, "id", 43L);
        LocalDateTime cutoff = LocalDateTime.of(2030, 1, 1, 10, 0);
        when(appointments.findAllPastAppointmentsForUpdate(cutoff,
                List.of(AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED)))
                .thenReturn(List.of(booking, second));
        when(history.saveAndFlush(any(AppointmentStatusHistory.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));

        int changed = statusService.completePastAppointments(cutoff);

        assertEquals(2, changed);
        assertEquals(AppointmentStatus.COMPLETED, booking.getStatus());
        assertEquals(AppointmentStatus.COMPLETED, second.getStatus());
        ArgumentCaptor<AppointmentStatusHistory> changes = ArgumentCaptor.forClass(AppointmentStatusHistory.class);
        verify(history, org.mockito.Mockito.times(2)).saveAndFlush(changes.capture());
        assertEquals(List.of("system", "system"),
                changes.getAllValues().stream().map(AppointmentStatusHistory::getChangedBy).toList());
        assertEquals(List.of("Automatically completed after appointment end",
                        "Automatically completed after appointment end"),
                changes.getAllValues().stream().map(AppointmentStatusHistory::getReason).toList());
    }
}
