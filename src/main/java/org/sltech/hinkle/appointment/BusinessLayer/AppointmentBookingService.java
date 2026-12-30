package org.sltech.hinkle.appointment.BusinessLayer;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.appointment.*;
import org.sltech.hinkle.appointment.DataAccessLayer.*;
import org.sltech.hinkle.appointment.dto.AppointmentResponse;
import org.sltech.hinkle.appointment.dto.AvailabilitySlot;
import org.sltech.hinkle.appointment.dto.CreateAppointmentRequest;
import org.sltech.hinkle.appointment.dto.CustomerAppointmentResponse;
import org.sltech.hinkle.security.OwnershipAuthorization;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.sltech.hinkle.vehicle.DataAccessLayer.Vehicle;
import org.sltech.hinkle.vehicle.DataAccessLayer.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.Set;

import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.sltech.hinkle.appointment.dto.AvailabilityResponse;
import org.sltech.hinkle.appointment.dto.RescheduleAppointmentRequest;
import java.time.Clock;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Autowired;

@Service
public class AppointmentBookingService {
    private final AppointmentAvailabilityService availability;
    private final AppointmentBookingRepository appointments;
    private final EmployeeServiceCapacityRepository capacities;
    private final CustomerRepository customers;
    private final VehicleRepository vehicles;
    private final ServiceRepository services;
    private final OwnershipAuthorization authorization;
    private final AppointmentStatusHistoryRepository history;
    private final ZoneId businessTimeZone;
    private final Clock clock;
    private static final Duration RESCHEDULING_NOTICE = Duration.ofHours(24);


    @Autowired
    public AppointmentBookingService(
            AppointmentAvailabilityService availability,
            AppointmentBookingRepository appointments,
            EmployeeServiceCapacityRepository capacities,
            CustomerRepository customers,
            VehicleRepository vehicles,
            ServiceRepository services,
            OwnershipAuthorization authorization,
            AppointmentStatusHistoryRepository history,
            @Value("${hinkle.business.time-zone:America/Toronto}") String businessTimeZone) {

        this(
                availability,
                appointments,
                capacities,
                customers,
                vehicles,
                services,
                authorization,
                history,
                ZoneId.of(businessTimeZone),
                Clock.systemUTC());
    }

    public AppointmentBookingService(
            AppointmentAvailabilityService availability,
            AppointmentBookingRepository appointments,
            EmployeeServiceCapacityRepository capacities,
            CustomerRepository customers,
            VehicleRepository vehicles,
            ServiceRepository services,
            OwnershipAuthorization authorization,
            AppointmentStatusHistoryRepository history,
            ZoneId businessTimeZone,
            Clock clock) {

        this.availability = availability;
        this.appointments = appointments;
        this.capacities = capacities;
        this.customers = customers;
        this.vehicles = vehicles;
        this.services = services;
        this.authorization = authorization;
        this.history = history;
        this.businessTimeZone = businessTimeZone;
        this.clock = clock;
    }

    @Transactional
    public AppointmentResponse createAppointment(CreateAppointmentRequest request) {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new AccessDeniedException("Authentication required to create an appointment.");
        }

        Vehicle vehicle;
        Customer customer;
        if (authorization.isCustomer()) {
            String firebaseUid = authorization.requireCustomerUid();
            customer = customers.findByFirebaseUid(firebaseUid)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Customer profile not found."));
            vehicle = vehicles.findByVehicleIdAndCustomer_CustomerIdAndActiveTrue(
                            request.vehicleId(), customer.getCustomerId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Vehicle not found for this customer."));
        } else {
            vehicle = vehicles.findByVehicleIdAndActiveTrue(request.vehicleId())
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Vehicle not found."));
            customer = vehicle.getCustomer();
        }
        if (services.findByIdAndActiveTrueAndMaxDurationIsNotNull(request.serviceId()).isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Service not found.");
        }

        LocalDate date = request.startsAt().toLocalDate();
        AvailabilitySlot slot = availability.getAvailability(request.serviceId(), date).slots().stream()
                .filter(candidate -> candidate.startsAt().equals(request.startsAt()))
                .filter(AvailabilitySlot::available)
                .findFirst()
                .orElseThrow(AppointmentBookingService::unavailableSlot);

        lockVehicle(vehicle.getVehicleId());

        validateVehicleAvailability(
                vehicle.getVehicleId(),
                slot.startsAt(),
                slot.endsAt(),
                null);

        validateCapacityUnderLock(
                request.serviceId(),
                slot.startsAt(),
                slot.endsAt(),
                null,
                Set.of()
        );

        AppointmentBooking appointment = appointments.saveAndFlush(
                new AppointmentBooking(
                        request.serviceId(),
                        null,
                        customer.getCustomerId(),
                        vehicle.getVehicleId(),
                        vehicle.getLabel(),
                        vehicle.getVehicleType().name(),
                        slot.startsAt(),
                        slot.endsAt()
                )
        );

        history.save(new AppointmentStatusHistory(
                appointment.getId(), null, appointment.getStatus(), appointment.getVersion(),
                "Appointment created", authentication.getName(), Instant.now()));
        return new AppointmentResponse(
                appointment.getId(), appointment.getServiceId(), appointment.getVehicleId(),
                appointment.getStartsAt(), appointment.getEndsAt(), appointment.getStatus());
    }

    @Transactional
    public AppointmentResponse rescheduleAppointment(
            Long appointmentId,
            RescheduleAppointmentRequest request) {

        authorization.requireCustomerUid();

        AppointmentBooking appointment = appointments
                .findByIdForUpdate(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Appointment not found."));

        validateAppointmentOwnership(appointment);
        validateReschedulingEligibility(appointment);

        LocalDateTime now = LocalDateTime.now(
                clock.withZone(businessTimeZone));

        if (!request.startsAt().isAfter(now)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "The new appointment time must be in the future.");
        }

        if (request.startsAt().equals(appointment.getStartsAt())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Please select a different appointment time.");
        }

        AvailabilitySlot slot = availability.getAvailability(
                        appointment.getServiceId(),
                        request.startsAt().toLocalDate(),
                        appointment.getId())
                .slots()
                .stream()
                .filter(candidate ->
                        candidate.startsAt().equals(request.startsAt()))
                .filter(AvailabilitySlot::available)
                .findFirst()
                .orElseThrow(AppointmentBookingService::unavailableSlot);

        lockVehicle(appointment.getVehicleId());

        validateVehicleAvailability(
                appointment.getVehicleId(),
                slot.startsAt(),
                slot.endsAt(),
                appointment.getId());

        validateCapacityUnderLock(
                appointment.getServiceId(),
                slot.startsAt(),
                slot.endsAt(),
                appointment.getId(),
                appointment.getAssignedEmployeeIds()
        );

        validateReschedulingEligibility(appointment);

        if (!slot.startsAt().isAfter(
                LocalDateTime.now(clock.withZone(businessTimeZone)))) {
            throw unavailableSlot();
        }

        appointment.reschedule(
                slot.startsAt(),
                slot.endsAt(),
                null
        );

        AppointmentBooking updatedAppointment =
                appointments.saveAndFlush(appointment);

        return new AppointmentResponse(
                updatedAppointment.getId(),
                updatedAppointment.getServiceId(),
                updatedAppointment.getVehicleId(),
                updatedAppointment.getStartsAt(),
                updatedAppointment.getEndsAt(),
                updatedAppointment.getStatus());
    }

    @Transactional(readOnly = true)
    public AvailabilityResponse getReschedulingAvailability(
            Long appointmentId,
            LocalDate date) {

        authorization.requireCustomerUid();

        AppointmentBooking appointment = appointments.findById(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Appointment not found."));

        validateAppointmentOwnership(appointment);
        validateReschedulingEligibility(appointment);

        AvailabilityResponse response = availability.getAvailability(appointment.getServiceId(), date, appointment.getId());

        List<AppointmentBooking> vehicleBookings = appointments.findAllByVehicleId(appointment.getVehicleId());

        List<AvailabilitySlot> filteredSlots = response.slots()
                .stream()
                .map(slot -> {
                    if (slot.available() && hasVehicleConflict(
                            vehicleBookings,
                            slot.startsAt(),
                            slot.endsAt(),
                            appointment.getId())) {

                        return new AvailabilitySlot(
                                slot.startsAt(),
                                slot.endsAt(),
                                false,
                                0);
                    }

                    return slot;
                })
                .toList();

        return new AvailabilityResponse(
                response.serviceId(),
                response.date(),
                response.durationMinutes(),
                filteredSlots);
    }

    @Transactional(readOnly = true)
    public List<CustomerAppointmentResponse> getMyAppointments(
            AppointmentStatus status, LocalDate from, LocalDate to) {
        if (from != null && to != null && from.isAfter(to)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The start date must be before the end date.");
        }
        String firebaseUid = authorization.requireCustomerUid();
        Customer customer = customers.findByFirebaseUid(firebaseUid)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Customer profile not found."));
        List<AppointmentBooking> bookings = appointments
                .findAllByCustomerIdOrderByStartsAtDesc(customer.getCustomerId());
        bookings = bookings.stream()
                .filter(booking -> status == null || booking.getStatus() == status)
                .filter(booking -> from == null || !booking.getStartsAt().toLocalDate().isBefore(from))
                .filter(booking -> to == null || !booking.getStartsAt().toLocalDate().isAfter(to))
                .toList();

        Map<UUID, org.sltech.hinkle.services.DataAccessLayer.Service> serviceById = new HashMap<>();
        services.findAllById(bookings.stream().map(AppointmentBooking::getServiceId).distinct().toList())
                .forEach(service -> serviceById.put(service.getId(), service));
        return bookings.stream().map(booking -> {
            var service = serviceById.get(booking.getServiceId());
            return new CustomerAppointmentResponse(
                    booking.getId(), booking.getStartsAt(), booking.getEndsAt(), booking.getStatus(),
                    service == null ? "Service" : service.getName(),
                    service == null ? null : service.getEnglish() == null ? null : service.getEnglish().getName(),
                    booking.getVehicleLabel() == null ? "Vehicle details unavailable" : booking.getVehicleLabel(),
                    booking.getVehicleType());
        }).toList();
    }

    private static ResponseStatusException unavailableSlot() {
        return new ResponseStatusException(
                HttpStatus.CONFLICT,
                "That time is no longer available. Please choose another slot.");
    }

    private void validateReschedulingEligibility(AppointmentBooking appointment) {
        if (appointment.getStatus() != AppointmentStatus.CONFIRMED
                && appointment.getStatus() != AppointmentStatus.PENDING) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This appointment cannot be rescheduled.");
        }

        Instant appointmentStart = appointment.getStartsAt()
                .atZone(businessTimeZone)
                .toInstant();

        Instant reschedulingDeadline = appointmentStart.minus(RESCHEDULING_NOTICE);

        if (clock.instant().isAfter(reschedulingDeadline)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Appointments cannot be rescheduled less than "
                            + "24 hours before their scheduled time.");
        }
    }

    private void validateAppointmentOwnership(AppointmentBooking appointment) {
        String firebaseUid = authorization.requireCustomerUid();

        Customer customer = customers.findByFirebaseUid(firebaseUid)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Customer profile not found."));

        if (!Objects.equals(appointment.getCustomerId(), customer.getCustomerId())) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Appointment not found.");
        }
    }

    private boolean hasVehicleConflict(List<AppointmentBooking> bookings, LocalDateTime startsAt, LocalDateTime endsAt, Long excludedAppointmentId) {
        return bookings.stream()
                .filter(appointment ->
                        appointment.getStatus() != AppointmentStatus.CANCELLED)
                .filter(appointment ->
                        !Objects.equals(appointment.getId(), excludedAppointmentId))
                .anyMatch(appointment ->
                        appointment.getStartsAt().isBefore(endsAt)
                                && appointment.getEndsAt().isAfter(startsAt));
    }

    private void validateVehicleAvailability(UUID vehicleId, LocalDateTime startsAt, LocalDateTime endsAt, Long excludedAppointmentId) {
        List<AppointmentBooking> bookings =
                appointments.findAllByVehicleId(vehicleId);

        if (hasVehicleConflict(
                bookings,
                startsAt,
                endsAt,
                excludedAppointmentId)) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This vehicle already has an appointment during the selected time.");
        }
    }

    private void lockVehicle(UUID vehicleId) {
        vehicles.findLockedByVehicleId(vehicleId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Vehicle not found."));
    }

    private void validateCapacityUnderLock(
            UUID serviceId,
            LocalDateTime startsAt,
            LocalDateTime endsAt,
            Long excludedAppointmentId,
            Set<String> requiredEmployeeIds
    ) {
        List<String> employeeIds =
                capacities.findAllByActiveTrue()
                        .stream()
                        .map(EmployeeServiceCapacity::getEmployeeId)
                        .distinct()
                        .sorted()
                        .toList();

        if (employeeIds.isEmpty()) {
            throw unavailableSlot();
        }

        List<EmployeeServiceCapacity> lockedCapacities =
                capacities.lockActiveCapacityRowsForEmployees(employeeIds);

        LocalDateTime dayStart =
                startsAt.toLocalDate().atStartOfDay();

        LocalDateTime dayEnd =
                endsAt.toLocalDate().plusDays(1).atStartOfDay();

        List<AppointmentBooking> existing =
                appointments
                        .findAllByStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                                dayEnd,
                                dayStart
                        )
                        .stream()
                        .filter(booking ->
                                excludedAppointmentId == null
                                        || !Objects.equals(
                                        booking.getId(),
                                        excludedAppointmentId))
                        .toList();

        int availableCapacity =
                AppointmentCapacityPlanner.availableCapacity(
                        serviceId,
                        startsAt,
                        endsAt,
                        existing,
                        lockedCapacities,
                        requiredEmployeeIds
                );

        if (availableCapacity == 0) {
            throw unavailableSlot();
        }
    }
}
