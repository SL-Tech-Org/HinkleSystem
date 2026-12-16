package org.sltech.hinkle.appointment.BusinessLayer;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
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

    public AppointmentBookingService(
            AppointmentAvailabilityService availability,
            AppointmentBookingRepository appointments,
            EmployeeServiceCapacityRepository capacities,
            CustomerRepository customers,
            VehicleRepository vehicles,
            ServiceRepository services,
            OwnershipAuthorization authorization,
            AppointmentStatusHistoryRepository history) {
        this.availability = availability;
        this.appointments = appointments;
        this.capacities = capacities;
        this.customers = customers;
        this.vehicles = vehicles;
        this.services = services;
        this.authorization = authorization;
        this.history = history;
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

        String employeeId = lockAndFindAvailableEmployee(
                request.serviceId(), slot.startsAt(), slot.endsAt());
        AppointmentBooking appointment = appointments.saveAndFlush(new AppointmentBooking(
                request.serviceId(), employeeId, customer.getCustomerId(), vehicle.getVehicleId(),
                vehicle.getLabel(), vehicle.getVehicleType().name(),
                slot.startsAt(), slot.endsAt()));
        history.save(new AppointmentStatusHistory(
                appointment.getId(), null, appointment.getStatus(), appointment.getVersion(),
                "Appointment created", authentication.getName(), Instant.now()));
        return new AppointmentResponse(
                appointment.getId(), appointment.getServiceId(), appointment.getVehicleId(),
                appointment.getStartsAt(), appointment.getEndsAt(), appointment.getStatus());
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

    private String lockAndFindAvailableEmployee(
            UUID serviceId, LocalDateTime startsAt, LocalDateTime endsAt) {
        List<String> employeeIds = capacities.findAllByServiceIdAndActiveTrue(serviceId).stream()
                .map(EmployeeServiceCapacity::getEmployeeId)
                .distinct()
                .sorted()
                .toList();
        if (employeeIds.isEmpty()) {
            throw unavailableSlot();
        }

        List<EmployeeServiceCapacity> lockedRows =
                capacities.lockActiveCapacityRowsForEmployees(employeeIds);
        Map<String, EmployeeServiceCapacity> eligible = new HashMap<>();
        lockedRows.stream()
                .filter(capacity -> serviceId.equals(capacity.getServiceId()))
                .forEach(capacity -> eligible.put(capacity.getEmployeeId(), capacity));

        List<AppointmentBooking> overlaps =
                appointments.findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        employeeIds, endsAt, startsAt, AppointmentStatus.CANCELLED);
        Map<String, List<AppointmentBooking>> bookingsByEmployee = new HashMap<>();
        overlaps.forEach(booking -> bookingsByEmployee.computeIfAbsent(
                booking.getEmployeeId(), ignored -> new ArrayList<>()).add(booking));

        return employeeIds.stream()
                .map(eligible::get)
                .filter(Objects::nonNull)
                .filter(capacity -> freeCapacity(
                        capacity, bookingsByEmployee.get(capacity.getEmployeeId()), startsAt, endsAt) > 0)
                .map(EmployeeServiceCapacity::getEmployeeId)
                .findFirst()
                .orElseThrow(AppointmentBookingService::unavailableSlot);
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
            LocalDateTime overlapStart = booking.getStartsAt().isAfter(startsAt)
                    ? booking.getStartsAt() : startsAt;
            LocalDateTime overlapEnd = booking.getEndsAt().isBefore(endsAt)
                    ? booking.getEndsAt() : endsAt;
            if (overlapStart.isBefore(overlapEnd)) {
                changes.add(new CapacityChange(overlapStart, 1));
                changes.add(new CapacityChange(overlapEnd, -1));
            }
        }
        changes.sort(Comparator.comparing(CapacityChange::at)
                .thenComparingInt(CapacityChange::delta));

        int concurrent = 0;
        int peak = 0;
        for (CapacityChange change : changes) {
            concurrent += change.delta();
            peak = Math.max(peak, concurrent);
        }
        return Math.max(0, employee.getCapacity() - peak);
    }

    private static ResponseStatusException unavailableSlot() {
        return new ResponseStatusException(
                HttpStatus.CONFLICT,
                "That time is no longer available. Please choose another slot.");
    }

    private record CapacityChange(LocalDateTime at, int delta) {}
}
