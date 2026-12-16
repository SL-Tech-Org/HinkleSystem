package org.sltech.hinkle.appointment.BusinessLayer;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;

import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistory;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistoryRepository;
import org.sltech.hinkle.appointment.dto.AppointmentHistoryResponse;
import org.sltech.hinkle.security.OwnershipAuthorization;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AppointmentCancellationService {
    private static final ZoneId TIME_ZONE = ZoneId.of("America/Toronto");

    private final AppointmentBookingRepository appointments;
    private final AppointmentStatusHistoryRepository history;
    private final CustomerRepository customers;
    private final OwnershipAuthorization authorization;

    public AppointmentCancellationService(AppointmentBookingRepository appointments,
                                          AppointmentStatusHistoryRepository history, CustomerRepository customers, OwnershipAuthorization authorization) {
        this.appointments = appointments;
        this.history = history;
        this.customers = customers;
        this.authorization = authorization;
    }

    @Transactional
    public AppointmentHistoryResponse cancel(
            long id, String reason, Authentication user) {

        if (user == null || !user.isAuthenticated()) {
            throw new AccessDeniedException("Authentication required.");
        }

        String trimmedReason = reason == null ? "" : reason.trim();

        if (trimmedReason.isEmpty() || trimmedReason.length() > 500) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "A reason of at most 500 characters is required.");
        }

        AppointmentBooking booking = appointments.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Appointment not found."));

        if (booking.getCustomerId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "This is not a customer appointment.");
        }

        if (booking.getStatus() == AppointmentStatus.CANCELLED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Appointment already cancelled.");
        }

        boolean customer = user.getAuthorities().stream()
                .anyMatch(a -> "ROLE_CUSTOMER".equals(a.getAuthority()));

        boolean staff = user.getAuthorities().stream()
                .anyMatch(a ->
                        "ROLE_OWNER".equals(a.getAuthority())
                                || "ROLE_EMPLOYEE".equals(a.getAuthority()));

        if (customer) {
            String firebaseUid = authorization.requireCustomerUid();

            Customer currentCustomer = customers.findByFirebaseUid(firebaseUid)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Customer profile not found."));

            if (!booking.getCustomerId().equals(currentCustomer.getCustomerId())) {
                throw new AccessDeniedException(
                        "You can only cancel your own appointments.");
            }

        } else if (!staff) {
            throw new AccessDeniedException(
                    "You are not authorized to cancel this appointment.");
        }

        LocalDateTime now = LocalDateTime.now(TIME_ZONE);

        if (!booking.getStartsAt().isAfter(now)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Past appointments cannot be cancelled.");
        }

        if (booking.getStartsAt().isBefore(now.plusHours(24))) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Appointments cannot be cancelled less than 24 hours in advance.");
        }

        AppointmentStatus previousStatus = booking.getStatus();

        booking.changeStatus(AppointmentStatus.CANCELLED);
        appointments.flush();

        AppointmentStatusHistory change = history.saveAndFlush(
                new AppointmentStatusHistory(
                        booking.getId(),
                        previousStatus,
                        AppointmentStatus.CANCELLED,
                        booking.getVersion(),
                        trimmedReason,
                        user.getName(),
                        Instant.now()
                )
        );

        return AppointmentHistoryResponse.from(change);
    }

    @Transactional(readOnly = true)
    public List<AppointmentHistoryResponse> history(
            long id, Authentication user) {

        requireStaffAccess(user);

        appointments.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Appointment not found."));

        return history.findAllByAppointmentIdOrderByAppointmentVersionAsc(id)
                .stream()
                .map(AppointmentHistoryResponse::from)
                .toList();
    }

    private void requireStaffAccess(Authentication user) {
        if (user == null || !user.isAuthenticated()) {
            throw new AccessDeniedException("Staff authentication required.");
        }

        boolean staff = user.getAuthorities().stream().anyMatch(authority ->
                "ROLE_OWNER".equals(authority.getAuthority())
                        || "ROLE_EMPLOYEE".equals(authority.getAuthority()));

        if (!staff) {
            throw new AccessDeniedException(
                    "Only staff can access appointment history.");
        }
    }
}
