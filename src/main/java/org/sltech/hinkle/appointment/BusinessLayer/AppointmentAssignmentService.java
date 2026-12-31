package org.sltech.hinkle.appointment.BusinessLayer;

import org.sltech.hinkle.Employee.DataAccessLayer.Employee;
import org.sltech.hinkle.Employee.DataAccessLayer.EmployeeRepository;
import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacity;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacityRepository;
import org.sltech.hinkle.appointment.dto.AppointmentAssignmentResponse;
import org.sltech.hinkle.appointment.dto.EmployeeAssignmentOption;
import org.sltech.hinkle.appointment.dto.UpdateAppointmentAssignmentsRequest;
import org.sltech.hinkle.security.Role;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDateTime;
import java.util.Objects;

import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class AppointmentAssignmentService {

    private final AppointmentBookingRepository appointments;
    private final EmployeeRepository employees;
    private final EmployeeServiceCapacityRepository capacities;

    public AppointmentAssignmentService(
            AppointmentBookingRepository appointments,
            EmployeeRepository employees,
            EmployeeServiceCapacityRepository capacities
    ) {
        this.appointments = appointments;
        this.employees = employees;
        this.capacities = capacities;
    }

    @Transactional(readOnly = true)
    public List<EmployeeAssignmentOption> getEmployeeOptions(long appointmentId, Authentication user) {
        requireOwner(user);

        AppointmentBooking appointment = appointments
                .findById(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Appointment not found."
                ));

        List<EmployeeServiceCapacity> activeCapacities =
                capacities.findAllByActiveTrue();

        Set<String> eligibleIds = getEligibleEmployeeIds(
                appointment.getServiceId(),
                activeCapacities
        );

        List<AppointmentBooking> otherBookings = getOtherBookings(appointment);
        Set<String> assignedIds = appointment.getAssignedEmployeeIds();

        return employees.findAll().stream()
                .filter(employee ->
                        eligibleIds.contains(employee.getFirebaseUid())
                                || assignedIds.contains(employee.getFirebaseUid()))
                .sorted(Comparator.comparing(Employee::getFirstName)
                        .thenComparing(Employee::getLastName))
                .map(employee -> {
                    String employeeId = employee.getFirebaseUid();

                    boolean eligible =
                            (employee.getRole() == Role.EMPLOYEE
                                    || employee.getRole() == Role.OWNER)
                                    && eligibleIds.contains(employeeId);

                    boolean available =
                            eligible
                                    && !hasConflict(appointment, employeeId)
                                    && AppointmentCapacityPlanner.availableCapacity(
                                    appointment.getServiceId(),
                                    appointment.getStartsAt(),
                                    appointment.getEndsAt(),
                                    otherBookings,
                                    activeCapacities,
                                    Set.of(employeeId)
                            ) > 0;

                    return new EmployeeAssignmentOption(
                            employeeId,
                            employee.getFirstName(),
                            employee.getLastName(),
                            available,
                            assignedIds.contains(employeeId)
                    );
                })
                .toList();
    }

    @Transactional
    public AppointmentAssignmentResponse updateAssignments(long appointmentId, UpdateAppointmentAssignmentsRequest request, Authentication user) {
        requireOwner(user);

        Set<String> requestedIds = validateRequest(request);

        AppointmentBooking appointment = appointments
                .findByIdForUpdate(appointmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Appointment not found."
                ));

        validateAppointment(appointment);

        Set<String> lockIds = new TreeSet<>(requestedIds);
        lockIds.addAll(appointment.getAssignedEmployeeIds());

        if (appointment.getEmployeeId() != null) {
            lockIds.add(appointment.getEmployeeId());
        }

        capacities.findAllByActiveTrue()
                .stream()
                .map(EmployeeServiceCapacity::getEmployeeId)
                .forEach(lockIds::add);

        List<EmployeeServiceCapacity> lockedCapacities =
                lockIds.isEmpty()
                        ? List.of()
                        : capacities.lockActiveCapacityRowsForEmployees(
                        List.copyOf(lockIds)
                );

        Set<String> eligibleIds = getEligibleEmployeeIds(
                appointment.getServiceId(),
                lockedCapacities
        );

        for (String employeeId : requestedIds.stream().sorted().toList()) {
            validateEmployee(
                    appointment,
                    employeeId,
                    eligibleIds
            );
        }

        boolean addsEmployees = !appointment.getAssignedEmployeeIds().containsAll(requestedIds);

        if (addsEmployees
                && AppointmentCapacityPlanner.availableCapacity(
                appointment.getServiceId(),
                appointment.getStartsAt(),
                appointment.getEndsAt(),
                getOtherBookings(appointment),
                lockedCapacities,
                requestedIds
        ) == 0) {

            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "This assignment would leave insufficient employee capacity "
                            + "for other confirmed appointments."
            );
        }

        appointment.replaceAssignedEmployees(requestedIds);
        appointments.save(appointment);

        return new AppointmentAssignmentResponse(
                appointment.getId(),
                appointment.getAssignedEmployeeIds().stream()
                        .sorted()
                        .toList(),
                appointment.isUnassigned()
        );
    }

    private void validateEmployee(AppointmentBooking appointment, String employeeId, Set<String> eligibleIds) {
        Employee employee = employees
                .findEmployeeByFirebaseUid(employeeId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Employee not found."
                ));

        String employeeName =
                employee.getFirstName() + " " + employee.getLastName();

        if ((employee.getRole() != Role.EMPLOYEE
                && employee.getRole() != Role.OWNER)
                || !eligibleIds.contains(employeeId)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    employeeName + " is not eligible for this service."
            );
        }

        if (hasConflict(appointment, employeeId)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    employeeName + " already has an overlapping appointment."
            );
        }
    }

    private boolean hasConflict(AppointmentBooking appointment, String employeeId) {
        return appointments
                .existsByAssignedEmployeeIdsContainingAndStartsAtLessThanAndEndsAtGreaterThanAndIdNotAndStatusNot(
                        employeeId,
                        appointment.getEndsAt(),
                        appointment.getStartsAt(),
                        appointment.getId(),
                        AppointmentStatus.CANCELLED
                );
    }

    private Set<String> getEligibleEmployeeIds(UUID serviceId, List<EmployeeServiceCapacity> employeeCapacities) {
        return employeeCapacities.stream()
                .filter(capacity ->
                        serviceId.equals(capacity.getServiceId()))
                .filter(capacity -> capacity.getCapacity() > 0)
                .map(EmployeeServiceCapacity::getEmployeeId)
                .collect(Collectors.toSet());
    }

    private Set<String> validateRequest(UpdateAppointmentAssignmentsRequest request) {
        if (request == null || request.employeeIds() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Employee IDs are required."
            );
        }

        Set<String> employeeIds = new HashSet<>();

        for (String employeeId : request.employeeIds()) {
            if (employeeId == null
                    || employeeId.isBlank()
                    || employeeId.length() > 160) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Invalid employee ID."
                );
            }

            if (!employeeIds.add(employeeId)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Duplicate employee assignments are not allowed."
                );
            }
        }

        return employeeIds;
    }

    private void validateAppointment(AppointmentBooking appointment) {
        if (appointment.getStatus() == AppointmentStatus.CANCELLED
                || appointment.getStatus() == AppointmentStatus.COMPLETED) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Assignments cannot be changed for cancelled or completed appointments."
            );
        }
    }

    private void requireOwner(Authentication user) {
        if (user == null
                || !user.isAuthenticated()
                || user.getAuthorities().stream().noneMatch(
                authority ->
                        "ROLE_OWNER".equals(authority.getAuthority()))) {
            throw new AccessDeniedException(
                    "Only the owner can manage employee assignments."
            );
        }
    }

    private List<AppointmentBooking> getOtherBookings(AppointmentBooking appointment) {
        LocalDateTime dayStart =
                appointment.getStartsAt()
                        .toLocalDate()
                        .atStartOfDay();

        LocalDateTime dayEnd =
                appointment.getEndsAt()
                        .toLocalDate()
                        .plusDays(1)
                        .atStartOfDay();

        return appointments
                .findAllByStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                        dayEnd,
                        dayStart
                )
                .stream()
                .filter(booking ->
                        !Objects.equals(
                                booking.getId(),
                                appointment.getId()))
                .toList();
    }
}