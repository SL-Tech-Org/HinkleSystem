package org.sltech.hinkle.appointment;

import org.sltech.hinkle.appointment.dto.AvailabilityResponse;
import org.sltech.hinkle.appointment.dto.AvailabilitySlot;
import org.sltech.hinkle.appointment.dto.ServiceOption;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;

@org.springframework.stereotype.Service // @Service confuses the IDE
public class AppointmentAvailabilityService {
    private static final int SLOT_INTERVAL_MINUTES = 30;

    private final ServiceRepository services;
    private final BusinessHoursRepository businessHours;
    private final EmployeeServiceCapacityRepository capacities;
    private final AppointmentBookingRepository appointments;
    private final ZoneId businessTimeZone;
    private final Clock clock;

    @Autowired
    public AppointmentAvailabilityService(
            ServiceRepository services,
            BusinessHoursRepository businessHours,
            EmployeeServiceCapacityRepository capacities,
            AppointmentBookingRepository appointments,
            @Value("${hinkle.business.time-zone:America/Toronto}") String businessTimeZone) {
        this(
                services,
                businessHours,
                capacities,
                appointments,
                ZoneId.of(businessTimeZone),
                Clock.systemUTC());
    }

    AppointmentAvailabilityService(
            ServiceRepository services,
            BusinessHoursRepository businessHours,
            EmployeeServiceCapacityRepository capacities,
            AppointmentBookingRepository appointments,
            ZoneId businessTimeZone,
            Clock clock) {
        this.services = services;
        this.businessHours = businessHours;
        this.capacities = capacities;
        this.appointments = appointments;
        this.businessTimeZone = businessTimeZone;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<ServiceOption> getServices() {
        return services.findAllByActiveTrueAndMaxDurationIsNotNullOrderByNameAscIdAsc().stream()
                .map(
                        service ->
                                new ServiceOption(
                                        service.getId(),
                                        service.getName(),
                                        service.getSummary(),
                                        service.getDescription(),
                                        List.copyOf(service.getInclusions()),
                                        service.getMaxDuration(),
                                        service.getMinDuration(),
                                        service.getMaxDuration(), service.getEnglish()))
                .toList();
    }

    public AvailabilityResponse getAvailability(UUID serviceId, LocalDate date) {
        Service service =
                services.findByIdAndActiveTrueAndMaxDurationIsNotNull(serviceId)
                        .orElseThrow(
                                () ->
                                        new ResponseStatusException(
                                                HttpStatus.NOT_FOUND, "Service not found"));

        List<BusinessHours> hours =
                businessHours.findAllByDayOfWeekOrderByOpensAt(date.getDayOfWeek());
        List<EmployeeServiceCapacity> qualifiedEmployees =
                capacities.findAllByServiceIdAndActiveTrue(serviceId);
        List<String> employeeIds =
                qualifiedEmployees.stream()
                        .map(EmployeeServiceCapacity::getEmployeeId)
                        .distinct()
                        .toList();

        LocalDateTime dayStart = date.atStartOfDay();
        LocalDateTime dayEnd = date.plusDays(1).atStartOfDay();
        List<AppointmentBooking> existing =
                employeeIds.isEmpty()
                        ? List.of()
                        : appointments
                                .findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                                        employeeIds, dayEnd, dayStart, AppointmentStatus.CANCELLED);

        Map<String, List<AppointmentBooking>> bookingsByEmployee = new HashMap<>();
        existing.forEach(
                booking ->
                        bookingsByEmployee
                                .computeIfAbsent(
                                        booking.getEmployeeId(), ignored -> new ArrayList<>())
                                .add(booking));

        Map<LocalDateTime, AvailabilitySlot> slots = new LinkedHashMap<>();
        LocalDateTime now = LocalDateTime.now(clock.withZone(businessTimeZone));
        for (BusinessHours window : hours) {
            LocalDateTime candidate = date.atTime(window.getOpensAt());
            LocalDateTime closesAt = date.atTime(window.getClosesAt());
            while (!candidate.plusMinutes(service.getMaxDuration()).isAfter(closesAt)) {
                if (!candidate.isAfter(now)) {
                    candidate = candidate.plusMinutes(SLOT_INTERVAL_MINUTES);
                    continue;
                }
                LocalDateTime startsAt = candidate;
                LocalDateTime endsAt = startsAt.plusMinutes(service.getMaxDuration());
                int freeCapacity =
                        qualifiedEmployees.stream()
                                .mapToInt(
                                        employee ->
                                                freeCapacity(
                                                        employee,
                                                        bookingsByEmployee.get(
                                                                employee.getEmployeeId()),
                                                        startsAt,
                                                        endsAt))
                                .sum();
                slots.put(
                        startsAt,
                        new AvailabilitySlot(startsAt, endsAt, freeCapacity > 0, freeCapacity));
                candidate = candidate.plusMinutes(SLOT_INTERVAL_MINUTES);
            }
        }

        List<AvailabilitySlot> sortedSlots =
                slots.values().stream()
                        .sorted(Comparator.comparing(AvailabilitySlot::startsAt))
                        .toList();
        return new AvailabilityResponse(serviceId, date, service.getMaxDuration(), sortedSlots);
    }

    private int freeCapacity(
            EmployeeServiceCapacity employee,
            List<AppointmentBooking> bookings,
            LocalDateTime startsAt,
            LocalDateTime endsAt) {
        if (employee.getCapacity() <= 0) {
            return 0;
        }
        if (bookings == null) {
            return employee.getCapacity();
        }

        List<CapacityChange> changes = new ArrayList<>();
        for (AppointmentBooking booking : bookings) {
            LocalDateTime overlapStart =
                    booking.getStartsAt().isAfter(startsAt) ? booking.getStartsAt() : startsAt;
            LocalDateTime overlapEnd =
                    booking.getEndsAt().isBefore(endsAt) ? booking.getEndsAt() : endsAt;
            if (overlapStart.isBefore(overlapEnd)) {
                changes.add(new CapacityChange(overlapStart, 1));
                changes.add(new CapacityChange(overlapEnd, -1));
            }
        }

        changes.sort(
                Comparator.comparing(CapacityChange::at).thenComparingInt(CapacityChange::delta));
        int concurrentAppointments = 0;
        int peakConcurrentAppointments = 0;
        for (CapacityChange change : changes) {
            concurrentAppointments += change.delta();
            peakConcurrentAppointments =
                    Math.max(peakConcurrentAppointments, concurrentAppointments);
        }
        return Math.max(0, employee.getCapacity() - peakConcurrentAppointments);
    }

    private record CapacityChange(LocalDateTime at, int delta) {}
}
