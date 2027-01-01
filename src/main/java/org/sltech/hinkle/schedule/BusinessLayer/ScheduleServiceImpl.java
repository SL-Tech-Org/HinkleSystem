package org.sltech.hinkle.schedule.BusinessLayer;

import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.AppointmentStatus;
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
import org.sltech.hinkle.Employee.DataAccessLayer.Employee;
import org.sltech.hinkle.Employee.DataAccessLayer.EmployeeRepository;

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
    private final ServiceRepository services;
    private final CustomerRepository customers;
    private final VehicleRepository vehicles;
    private final ScheduleResponseMapper mapper;
    private final EmployeeRepository employees;

    public ScheduleServiceImpl(
            ScheduleRepository schedules,
            AppointmentBookingRepository appointments,
            EmployeeRepository employees,
            ServiceRepository services,
            CustomerRepository customers,
            VehicleRepository vehicles,
            ScheduleResponseMapper mapper
    ) {
        this.schedules = schedules;
        this.appointments = appointments;
        this.employees = employees;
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
                : appointments.findAllByAssignedEmployeeIdsContainingAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                uid, rangeEnd, rangeStart);

        List<UUID> serviceIds = bookings.stream()
                .map(AppointmentBooking::getServiceId)
                .distinct()
                .toList();

        var servicesById = services.findAllById(serviceIds).stream()
                .collect(Collectors.toMap(service -> service.getId(), service -> service));

        Set<Long> conflicts = conflictingBookings(bookings);
        List<ScheduleAppointmentResponseModel> entries = bookings.stream()
                .map(booking -> mapper.toAppointment(booking, servicesById.get(booking.getServiceId()),
                        conflicts.contains(booking.getId())))
                .toList();

        Set<String> visibleEmployeeIds = new HashSet<>();

        visibleEmployeeIds.add(uid);

        visibleShifts.forEach(shift ->
                visibleEmployeeIds.add(shift.getEmployeeId()));

        bookings.forEach(booking ->
                visibleEmployeeIds.addAll(
                        booking.getAssignedEmployeeIds()));

        Map<String, String> staffNames =
                employees.findAll().stream()
                        .filter(employee ->
                                allStaff || visibleEmployeeIds.contains(
                                        employee.getFirebaseUid()))
                        .collect(Collectors.toMap(
                                Employee::getFirebaseUid,
                                employee -> employee.getFirstName()
                                        + " " + employee.getLastName()
                        ));

        return new ScheduleResponseModel(
                today,
                selected,
                from,
                to,
                ZoneId.systemDefault().getId(),
                visibleShifts,
                entries,
                staffNames
        );
    }

    @Override
    public AppointmentDetailsResponseModel details(String uid, boolean owner, long id) {
        AppointmentBooking booking = appointments.findById(id)
                .filter(appointment -> owner || appointment.getAssignedEmployeeIds().contains(uid))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        var service = services.findById(booking.getServiceId()).orElse(null);

        var customer = booking.getCustomerId() == null ? null
                : customers.findById(booking.getCustomerId()).orElse(null);

        var vehicle = booking.getVehicleId() == null ? null
                : vehicles.findById(booking.getVehicleId()).orElse(null);

        return mapper.toDetails(booking, service, customer, vehicle);
    }

    private Set<Long> conflictingBookings(List<AppointmentBooking> bookings) {
        Map<String, List<AppointmentBooking>> byEmployee = new HashMap<>();

        for (AppointmentBooking booking : bookings) {
            if (booking.getStatus() == AppointmentStatus.CANCELLED) {
                continue;
            }

            for (String employeeId : booking.getAssignedEmployeeIds()) {
                byEmployee.computeIfAbsent(
                        employeeId,
                        ignored -> new ArrayList<>()
                ).add(booking);
            }
        }

        Set<Long> conflicts = new HashSet<>();

        for (List<AppointmentBooking> employeeBookings : byEmployee.values()) {
            employeeBookings.sort(
                    Comparator.comparing(AppointmentBooking::getStartsAt)
            );

            for (int i = 0; i < employeeBookings.size(); i++) {
                AppointmentBooking first = employeeBookings.get(i);

                for (int j = i + 1; j < employeeBookings.size(); j++) {
                    AppointmentBooking second = employeeBookings.get(j);

                    if (!second.getStartsAt().isBefore(first.getEndsAt())) {
                        break;
                    }

                    conflicts.add(first.getId());
                    conflicts.add(second.getId());
                }
            }
        }

        return conflicts;
    }

}
