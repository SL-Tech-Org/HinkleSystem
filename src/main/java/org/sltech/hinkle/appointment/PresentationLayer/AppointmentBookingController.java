package org.sltech.hinkle.appointment.PresentationLayer;

import jakarta.validation.Valid;
import org.sltech.hinkle.appointment.dto.*;
import org.springframework.format.annotation.DateTimeFormat;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentBookingService;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentCancellationService;
import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.appointment.AppointmentStatusService;
import org.sltech.hinkle.appointment.dto.AppointmentResponse;
import org.sltech.hinkle.appointment.dto.CreateAppointmentRequest;
import org.sltech.hinkle.appointment.dto.CancelAppointmentRequest;
import org.sltech.hinkle.appointment.dto.AppointmentHistoryResponse;
import org.sltech.hinkle.appointment.dto.UpdateAppointmentStatusRequest;
import org.springframework.security.core.Authentication;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.time.LocalDate;

import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.PathVariable;

import org.springframework.web.bind.annotation.PatchMapping;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentBookingController {
    private final AppointmentBookingService bookings;
    private final AppointmentCancellationService cancellations;
    private final AppointmentStatusService statuses;

    public AppointmentBookingController(AppointmentBookingService bookings,
            AppointmentCancellationService cancellations, AppointmentStatusService statuses) {
        this.bookings = bookings;
        this.cancellations = cancellations;
        this.statuses = statuses;
    }

    @GetMapping
    public List<CustomerAppointmentResponse> getMyAppointments(
            @RequestParam(required = false) AppointmentStatus status,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        return bookings.getMyAppointments(status, from, to);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AppointmentResponse createAppointment(
            @Valid @RequestBody CreateAppointmentRequest request) {
        return bookings.createAppointment(request);
    }

    @PostMapping("/{id}/cancellation")
    public AppointmentHistoryResponse cancel(@PathVariable long id,
            @Valid @RequestBody CancelAppointmentRequest request, Authentication user) {
        return cancellations.cancel(id, request.reason(), user);
    }

    @PatchMapping("/{id}/status")
    public AppointmentHistoryResponse updateStatus(@PathVariable long id,
            @Valid @RequestBody UpdateAppointmentStatusRequest request, Authentication user) {
        return statuses.updateStatus(id, request.status(), user);
    }

    @GetMapping("/{id}/history")
    public List<AppointmentHistoryResponse> history(@PathVariable long id, Authentication user) {
        return cancellations.history(id, user);
    }

    @PatchMapping("/{id}/reschedule")
    public AppointmentResponse rescheduleAppointment(@PathVariable long id, @Valid @RequestBody RescheduleAppointmentRequest request) {

        return bookings.rescheduleAppointment(id, request);
    }

    @GetMapping("/{id}/reschedule/availability")
    public AvailabilityResponse getReschedulingAvailability(
            @PathVariable long id,
            @RequestParam
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
            LocalDate date) {

        return bookings.getReschedulingAvailability(id, date);
    }
}
