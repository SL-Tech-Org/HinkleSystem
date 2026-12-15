package org.sltech.hinkle.appointment;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistory;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistoryRepository;
import org.sltech.hinkle.appointment.dto.AppointmentHistoryResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AppointmentStatusService {
    private static final ZoneId BUSINESS_TIME_ZONE = ZoneId.of("America/Toronto");
    private static final List<AppointmentStatus> AUTO_COMPLETABLE_STATUSES =
            List.of(AppointmentStatus.PENDING, AppointmentStatus.CONFIRMED);

    private final AppointmentBookingRepository appointments;
    private final AppointmentStatusHistoryRepository history;

    public AppointmentStatusService(AppointmentBookingRepository appointments,
            AppointmentStatusHistoryRepository history) {
        this.appointments = appointments;
        this.history = history;
    }

    @Transactional
    public AppointmentHistoryResponse updateStatus(long id, AppointmentStatus newStatus,
            Authentication user) {
        requireStaffAccess(user);
        if (newStatus == AppointmentStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Use the cancellation workflow to cancel an appointment.");
        }

        AppointmentBooking booking = appointments.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found."));
        if (booking.getStatus() == AppointmentStatus.CANCELLED
                || booking.getStatus() == AppointmentStatus.COMPLETED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A cancelled or completed appointment cannot be changed.");
        }
        if (booking.getStatus() == newStatus) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Appointment already has that status.");
        }
        if (newStatus == AppointmentStatus.COMPLETED
                && booking.getEndsAt().isAfter(LocalDateTime.now(BUSINESS_TIME_ZONE))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "An appointment cannot be completed before it ends.");
        }

        return saveStatusChange(booking, newStatus, "Status updated by staff", user.getName());
    }

    @Transactional
    public int completePastAppointments(LocalDateTime cutoff) {
        List<AppointmentBooking> pastBookings = appointments.findAllPastAppointmentsForUpdate(
                cutoff, AUTO_COMPLETABLE_STATUSES);
        for (AppointmentBooking booking : pastBookings) {
            saveStatusChange(booking, AppointmentStatus.COMPLETED,
                    "Automatically completed after appointment end", "system");
        }
        return pastBookings.size();
    }

    private AppointmentHistoryResponse saveStatusChange(AppointmentBooking booking,
            AppointmentStatus newStatus, String reason, String changedBy) {
        AppointmentStatus previousStatus = booking.getStatus();
        booking.changeStatus(newStatus);
        appointments.flush();
        var change = history.saveAndFlush(new AppointmentStatusHistory(
                booking.getId(), previousStatus, newStatus, booking.getVersion(),
                reason, changedBy, Instant.now()));
        return AppointmentHistoryResponse.from(change);
    }

    private void requireStaffAccess(Authentication user) {
        if (user == null || !user.isAuthenticated()) {
            throw new AccessDeniedException("Staff authentication required.");
        }
        boolean staff = user.getAuthorities().stream().anyMatch(authority ->
                "ROLE_OWNER".equals(authority.getAuthority())
                        || "ROLE_EMPLOYEE".equals(authority.getAuthority()));
        if (!staff) {
            throw new AccessDeniedException("Only staff can update appointment status.");
        }
    }
}
