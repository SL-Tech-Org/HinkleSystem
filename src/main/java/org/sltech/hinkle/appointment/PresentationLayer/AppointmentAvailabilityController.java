package org.sltech.hinkle.appointment.PresentationLayer;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.sltech.hinkle.appointment.BusinessLayer.AppointmentAvailabilityService;
import org.sltech.hinkle.appointment.dto.AvailabilityResponse;
import org.sltech.hinkle.appointment.dto.ServiceOption;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import static org.springframework.format.annotation.DateTimeFormat.ISO.DATE;

@RestController
@RequestMapping("/api/appointments/availability")
public class AppointmentAvailabilityController {
    private final AppointmentAvailabilityService availability;

    public AppointmentAvailabilityController(AppointmentAvailabilityService availability) {
        this.availability = availability;
    }

    @GetMapping("/services")
    public List<ServiceOption> getServices() {
        return availability.getServices();
    }

    @GetMapping
    public AvailabilityResponse getAvailability(
            @RequestParam UUID serviceId,
            @RequestParam @DateTimeFormat(iso = DATE) LocalDate date) {
        return availability.getAvailability(serviceId, date);
    }

}
