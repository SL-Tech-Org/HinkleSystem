package org.sltech.hinkle.schedule.BusinessLayer;

import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacityRepository;
import org.sltech.hinkle.schedule.DataAccessLayer.Schedule;
import org.sltech.hinkle.schedule.DataAccessLayer.ScheduleRepository;
import org.sltech.hinkle.schedule.DataMapper.ScheduleResponseMapper;
import org.sltech.hinkle.schedule.PresentationLayer.AppointmentDetailsResponseModel;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleAppointmentResponseModel;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleResponseModel;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleShiftResponseModel;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.sltech.hinkle.vehicle.DataAccessLayer.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class ScheduleServiceImpl implements ScheduleService {
    private final ScheduleRepository schedules;
    private final AppointmentBookingRepository appointments;
    private final EmployeeServiceCapacityRepository capacities;
    private final ServiceRepository services;
    private final CustomerRepository customers;
    private final VehicleRepository vehicles;
    private final ScheduleResponseMapper mapper;

    public ScheduleServiceImpl(
            ScheduleRepository schedules,
            AppointmentBookingRepository appointments,
            EmployeeServiceCapacityRepository capacities,
            ServiceRepository services,
            CustomerRepository customers,
            VehicleRepository vehicles,
            ScheduleResponseMapper mapper) {
        this.schedules = schedules;
        this.appointments = appointments;
        this.capacities = capacities;
        this.services = services;
        this.customers = customers;
        this.vehicles = vehicles;
        this.mapper = mapper;
    }

    @Override
    public ScheduleResponseModel view(String uid, boolean allStaff, LocalDate date, View view) {
        LocalDate today = LocalDate.now();
        LocalDate selected = date == null ? today : date;

        LocalDate from = switch (view) {
            case DAY -> selected;
            case WEEK -> selected.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            case MONTH -> selected.withDayOfMonth(1);
        };
        LocalDate to = switch (view) {
            case DAY -> from.plusDays(1);
            case WEEK -> from.plusWeeks(1);
            case MONTH -> from.plusMonths(1);
        };

        LocalDateTime rangeStart = from.atStartOfDay();
        LocalDateTime rangeEnd = to.atStartOfDay();

        List<Schedule> staffShifts = allStaff
                ? schedules.findAll()
                : schedules.findByEmployeeId(uid);
        List<ScheduleShiftResponseModel> visibleShifts = staffShifts.stream()
                .filter(shift -> shift.getStartsAt().isBefore(rangeEnd)
                        && shift.getEndsAt().isAfter(rangeStart))
                .sorted(Comparator.comparing(Schedule::getStartsAt)
                        .thenComparing(Schedule::getId))
                .map(mapper::toShift)
                .toList();

        List<AppointmentBooking> bookings = allStaff
                ? appointments.findAllByStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                rangeEnd, rangeStart)
                : appointments.findAllByEmployeeIdAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                uid, rangeEnd, rangeStart);

        List<UUID> serviceIds = bookings.stream()
                .map(AppointmentBooking::getServiceId)
                .distinct()
                .toList();

        var servicesById = services.findAllById(serviceIds).stream()
                .collect(Collectors.toMap(service -> service.getId(), service -> service));

        Set<Long> conflicts = conflictingBookings(bookings, rangeStart, rangeEnd);
        List<ScheduleAppointmentResponseModel> entries = bookings.stream()
                .map(booking -> mapper.toAppointment(booking, servicesById.get(booking.getServiceId()),
                        conflicts.contains(booking.getId())))
                .toList();

        return new ScheduleResponseModel(
                today, selected, from, to, ZoneId.systemDefault().getId(),
                visibleShifts, entries);
    }

    @Override
    public AppointmentDetailsResponseModel details(String uid, boolean owner, long id) {
        AppointmentBooking booking = appointments.findById(id)
                .filter(appointment -> owner || uid.equals(appointment.getEmployeeId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        var service = services.findById(booking.getServiceId()).orElse(null);

        var customer = booking.getCustomerId() == null ? null
                : customers.findById(booking.getCustomerId()).orElse(null);

        var vehicle = booking.getVehicleId() == null ? null
                : vehicles.findById(booking.getVehicleId()).orElse(null);

        return mapper.toDetails(booking, service, customer, vehicle);
    }

    private Set<Long> conflictingBookings(
            List<AppointmentBooking> bookings, LocalDateTime rangeStart, LocalDateTime rangeEnd) {
        Map<String, List<AppointmentBooking>> byEmployee = bookings.stream()
                .filter(booking -> booking.getStatus() != AppointmentStatus.CANCELLED)
                .collect(Collectors.groupingBy(AppointmentBooking::getEmployeeId));
        if (byEmployee.isEmpty()) {
            return Set.of();
        }

        Map<CapacityKey, Integer> limits = new HashMap<>();
        capacities.findAllByEmployeeIdInAndActiveTrue(List.copyOf(byEmployee.keySet()))
                .forEach(capacity -> limits.put(
                        new CapacityKey(capacity.getEmployeeId(), capacity.getServiceId()),
                        capacity.getCapacity()));

        Set<Long> conflicts = new HashSet<>();
        byEmployee.forEach((employeeId, assigned) -> {
            List<Boundary> events = new ArrayList<>();
            for (AppointmentBooking booking : assigned) {
                LocalDateTime start = booking.getStartsAt().isBefore(rangeStart)
                        ? rangeStart : booking.getStartsAt();
                LocalDateTime end = booking.getEndsAt().isAfter(rangeEnd)
                        ? rangeEnd : booking.getEndsAt();
                events.add(new Boundary(start, true, booking));
                events.add(new Boundary(end, false, booking));
            }

            // A booking ending when another starts frees capacity first.
            events.sort(Comparator.comparing(Boundary::at).thenComparing(Boundary::start));

            Map<Long, AppointmentBooking> active = new HashMap<>();
            for (Boundary event : events) {
                AppointmentBooking booking = event.booking();
                if (!event.start()) {
                    active.remove(booking.getId());
                    continue;
                }

                active.put(booking.getId(), booking);
                for (AppointmentBooking current : active.values()) {
                    CapacityKey key = new CapacityKey(employeeId, current.getServiceId());
                    if (active.size() > limits.getOrDefault(key, 1)) {
                        conflicts.add(current.getId());
                    }
                }
            }
        });

        return conflicts;
    }

    private record CapacityKey(String employeeId, UUID serviceId) {}

    private record Boundary(LocalDateTime at, boolean start, AppointmentBooking booking) {}
}
