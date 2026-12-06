package org.sltech.hinkle.appointment;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AppointmentAvailabilityService {
    private static final int SLOT_INTERVAL_MINUTES = 30;

    private final BookableServiceRepository services;
    private final BusinessHoursRepository businessHours;
    private final EmployeeServiceCapacityRepository capacities;
    private final AppointmentBookingRepository appointments;

    public AppointmentAvailabilityService(
            BookableServiceRepository services,
            BusinessHoursRepository businessHours,
            EmployeeServiceCapacityRepository capacities,
            AppointmentBookingRepository appointments) {
        this.services = services;
        this.businessHours = businessHours;
        this.capacities = capacities;
        this.appointments = appointments;
    }

    public List<ServiceOption> getServices() {
        return services.findAllByActiveTrueOrderByNameAsc().stream()
                .map(service -> new ServiceOption(service.getId(), service.getName(), service.getDurationMinutes()))
                .toList();
    }

    public AvailabilityResponse getAvailability(Long serviceId, LocalDate date) {
        BookableService service = services.findByIdAndActiveTrue(serviceId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Service not found"));

        List<BusinessHours> hours = businessHours.findAllByDayOfWeekOrderByOpensAt(date.getDayOfWeek());
        List<EmployeeServiceCapacity> qualifiedEmployees = capacities.findAllByServiceIdAndActiveTrue(serviceId);
        List<String> employeeIds = qualifiedEmployees.stream()
                .map(EmployeeServiceCapacity::getEmployeeId)
                .distinct()
                .toList();

        LocalDateTime dayStart = date.atStartOfDay();
        LocalDateTime dayEnd = date.plusDays(1).atStartOfDay();
        List<AppointmentBooking> existing = employeeIds.isEmpty()
                ? List.of()
                : appointments.findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        employeeIds, dayEnd, dayStart, AppointmentStatus.CANCELLED);

        Map<String, List<AppointmentBooking>> bookingsByEmployee = new HashMap<>();
        existing.forEach(booking -> bookingsByEmployee
                .computeIfAbsent(booking.getEmployeeId(), ignored -> new ArrayList<>())
                .add(booking));

        Map<LocalTime, Slot> slots = new LinkedHashMap<>();
        LocalDateTime now = LocalDateTime.now(ZoneId.systemDefault());
        for (BusinessHours window : hours) {
            LocalTime candidate = window.getOpensAt();
            while (!candidate.plusMinutes(service.getDurationMinutes()).isAfter(window.getClosesAt())) {
                LocalDateTime startsAt = date.atTime(candidate);
                if (!startsAt.isAfter(now)) {
                    candidate = candidate.plusMinutes(SLOT_INTERVAL_MINUTES);
                    continue;
                }
                LocalDateTime endsAt = startsAt.plusMinutes(service.getDurationMinutes());
                int freeCapacity = qualifiedEmployees.stream()
                        .mapToInt(employee -> freeCapacity(
                                employee,
                                bookingsByEmployee.get(employee.getEmployeeId()),
                                startsAt,
                                endsAt))
                        .sum();
                slots.put(candidate, new Slot(startsAt, endsAt, freeCapacity > 0, freeCapacity));
                candidate = candidate.plusMinutes(SLOT_INTERVAL_MINUTES);
            }
        }

        List<Slot> sortedSlots = slots.values().stream()
                .sorted(Comparator.comparing(Slot::startsAt))
                .toList();
        return new AvailabilityResponse(serviceId, date, service.getDurationMinutes(), sortedSlots);
    }

    private int freeCapacity(
            EmployeeServiceCapacity employee,
            List<AppointmentBooking> bookings,
            LocalDateTime startsAt,
            LocalDateTime endsAt) {
        if (employee.getCapacity() <= 0) {
            return 0;
        }
        long overlapping = bookings == null ? 0 : bookings.stream()
                .filter(booking -> booking.getStartsAt().isBefore(endsAt) && booking.getEndsAt().isAfter(startsAt))
                .count();
        return (int) Math.max(0, employee.getCapacity() - overlapping);
    }

    public record ServiceOption(Long id, String name, int durationMinutes) {}

    public record Slot(LocalDateTime startsAt, LocalDateTime endsAt, boolean available, int availableCapacity) {}

    public record AvailabilityResponse(Long serviceId, LocalDate date, int durationMinutes, List<Slot> slots) {}
}
