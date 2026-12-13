package org.sltech.hinkle.appointment;

import jakarta.validation.Valid;
import org.sltech.hinkle.appointment.dto.AppointmentResponse;
import org.sltech.hinkle.appointment.dto.CreateAppointmentRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.time.LocalDate;
import org.sltech.hinkle.appointment.dto.CustomerAppointmentResponse;
import org.springframework.web.bind.annotation.RequestParam;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentBookingController {
    private final AppointmentBookingService bookings;

    public AppointmentBookingController(AppointmentBookingService bookings) {
        this.bookings = bookings;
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
}
