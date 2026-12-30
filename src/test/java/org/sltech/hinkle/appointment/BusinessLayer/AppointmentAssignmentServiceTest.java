package org.sltech.hinkle.appointment.BusinessLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Employee.DataAccessLayer.Employee;
import org.sltech.hinkle.Employee.DataAccessLayer.EmployeeRepository;
import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacity;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacityRepository;
import org.sltech.hinkle.appointment.dto.UpdateAppointmentAssignmentsRequest;
import org.sltech.hinkle.security.Role;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AppointmentAssignmentServiceTest {

    @Mock
    private AppointmentBookingRepository appointments;

    @Mock
    private EmployeeRepository employees;

    @Mock
    private EmployeeServiceCapacityRepository capacities;

    @InjectMocks
    private AppointmentAssignmentService assignmentService;

    private AppointmentBooking appointment;
    private UUID serviceId;

    @BeforeEach
    void setUp() {
        serviceId = UUID.randomUUID();

        appointment = new AppointmentBooking(
                serviceId,
                null,
                UUID.randomUUID(),
                UUID.randomUUID(),
                LocalDateTime.of(2030, 1, 10, 9, 0),
                LocalDateTime.of(2030, 1, 10, 10, 0)
        );

        ReflectionTestUtils.setField(appointment, "id", 1L);
    }

    @Test
    void ownerCanAssignEmployeeToAppointment() {
        prepareAssignment("employee-a");

        assignmentService.updateAssignments(
                1L,
                new UpdateAppointmentAssignmentsRequest(
                        List.of("employee-a")
                ),
                owner()
        );

        assertThat(appointment.getAssignedEmployeeIds())
                .containsExactly("employee-a");

        assertThat(appointment.isUnassigned()).isFalse();

        verify(appointments).save(appointment);
    }

    @Test
    void ownerCanReplaceAssignedEmployee() {
        appointment.replaceAssignedEmployees(Set.of("employee-a"));

        prepareAssignment("employee-b");

        assignmentService.updateAssignments(
                1L,
                new UpdateAppointmentAssignmentsRequest(
                        List.of("employee-b")
                ),
                owner()
        );

        assertThat(appointment.getAssignedEmployeeIds())
                .containsExactly("employee-b");

        verify(appointments).save(appointment);
    }

    @Test
    void ownerCanRemoveAllAssignments() {
        appointment.replaceAssignedEmployees(Set.of("employee-a"));

        when(appointments.findByIdForUpdate(1L))
                .thenReturn(Optional.of(appointment));

        assignmentService.updateAssignments(
                1L,
                new UpdateAppointmentAssignmentsRequest(List.of()),
                owner()
        );

        assertThat(appointment.getAssignedEmployeeIds()).isEmpty();
        assertThat(appointment.isUnassigned()).isTrue();

        verify(appointments).save(appointment);
    }

    @Test
    void rejectsOverlappingEmployeeAssignment() {
        appointment.replaceAssignedEmployees(Set.of("employee-b"));

        prepareAssignment("employee-a");

        when(appointments
                .existsByAssignedEmployeeIdsContainingAndStartsAtLessThanAndEndsAtGreaterThanAndIdNotAndStatusNot(
                        "employee-a",
                        appointment.getEndsAt(),
                        appointment.getStartsAt(),
                        appointment.getId(),
                        AppointmentStatus.CANCELLED
                ))
                .thenReturn(true);

        assertThatThrownBy(() -> assignmentService.updateAssignments(
                1L,
                new UpdateAppointmentAssignmentsRequest(
                        List.of("employee-a")
                ),
                owner()
        )).isInstanceOfSatisfying(
                ResponseStatusException.class,
                exception -> assertThat(exception.getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT)
        );

        assertThat(appointment.getAssignedEmployeeIds())
                .containsExactly("employee-b");

        verify(appointments, never()).save(any());
    }

    @Test
    void employeeCannotChangeAssignments() {
        assertThatThrownBy(() -> assignmentService.updateAssignments(
                1L,
                new UpdateAppointmentAssignmentsRequest(
                        List.of("employee-a")
                ),
                employee()
        )).isInstanceOf(AccessDeniedException.class);

        verifyNoInteractions(appointments, employees, capacities);
    }

    @Test
    void employeeCannotRetrieveAssignmentOptions() {
        assertThatThrownBy(() -> assignmentService.getEmployeeOptions(
                1L,
                employee()
        )).isInstanceOf(AccessDeniedException.class);

        verifyNoInteractions(appointments, employees, capacities);
    }

    @Test
    void rejectsDuplicateEmployeeAssignments() {
        assertThatThrownBy(() -> assignmentService.updateAssignments(
                1L,
                new UpdateAppointmentAssignmentsRequest(
                        List.of("employee-a", "employee-a")
                ),
                owner()
        )).isInstanceOfSatisfying(
                ResponseStatusException.class,
                exception -> assertThat(exception.getStatusCode())
                        .isEqualTo(HttpStatus.BAD_REQUEST)
        );

        verifyNoInteractions(appointments, employees, capacities);
    }

    @Test
    void rejectsAssignmentsForCancelledAppointment() {
        appointment.cancel();

        when(appointments.findByIdForUpdate(1L))
                .thenReturn(Optional.of(appointment));

        assertThatThrownBy(() -> assignmentService.updateAssignments(
                1L,
                new UpdateAppointmentAssignmentsRequest(
                        List.of("employee-a")
                ),
                owner()
        )).isInstanceOfSatisfying(
                ResponseStatusException.class,
                exception -> assertThat(exception.getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT)
        );

        verify(appointments, never()).save(any());
    }

    @Test
    void rejectsAssignmentsForCompletedAppointment() {
        appointment.changeStatus(AppointmentStatus.COMPLETED);

        when(appointments.findByIdForUpdate(1L))
                .thenReturn(Optional.of(appointment));

        assertThatThrownBy(() -> assignmentService.updateAssignments(
                1L,
                new UpdateAppointmentAssignmentsRequest(
                        List.of("employee-a")
                ),
                owner()
        )).isInstanceOfSatisfying(
                ResponseStatusException.class,
                exception -> assertThat(exception.getStatusCode())
                        .isEqualTo(HttpStatus.CONFLICT)
        );

        verify(appointments, never()).save(any());
    }

    private void prepareAssignment(String employeeId) {
        Employee employee = Employee.builder()
                .firebaseUid(employeeId)
                .firstName("Test")
                .lastName("Employee")
                .role(Role.EMPLOYEE)
                .build();

        EmployeeServiceCapacity capacity =
                new EmployeeServiceCapacity(employeeId, serviceId, 1);

        when(appointments.findByIdForUpdate(1L))
                .thenReturn(Optional.of(appointment));

        when(capacities.findAllByActiveTrue())
                .thenReturn(List.of(capacity));

        when(capacities.lockActiveCapacityRowsForEmployees(anyList()))
                .thenReturn(List.of(capacity));

        when(employees.findEmployeeByFirebaseUid(employeeId))
                .thenReturn(Optional.of(employee));
    }

    private Authentication owner() {
        return new UsernamePasswordAuthenticationToken(
                "owner-uid",
                null,
                List.of(new SimpleGrantedAuthority("ROLE_OWNER"))
        );
    }

    private Authentication employee() {
        return new UsernamePasswordAuthenticationToken(
                "employee-uid",
                null,
                List.of(new SimpleGrantedAuthority("ROLE_EMPLOYEE"))
        );
    }
}