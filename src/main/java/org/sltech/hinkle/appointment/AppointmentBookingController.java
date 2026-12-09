package org.sltech.hinkle.appointment;

import jakarta.validation.Valid;
import org.sltech.hinkle.appointment.dto.AppointmentResponse;
import org.sltech.hinkle.appointment.dto.CreateAppointmentRequest;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentBookingController {
    private final AppointmentBookingService bookings;

    public AppointmentBookingController(AppointmentBookingService bookings) {
        this.bookings = bookings;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AppointmentResponse createAppointment(
            @Valid @RequestBody CreateAppointmentRequest request) {
        return bookings.createAppointment(request);
    }
}
