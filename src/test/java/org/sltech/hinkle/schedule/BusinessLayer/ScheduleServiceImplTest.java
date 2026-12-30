package org.sltech.hinkle.schedule.BusinessLayer;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacityRepository;
import org.sltech.hinkle.schedule.DataAccessLayer.ScheduleRepository;
import org.sltech.hinkle.schedule.DataMapper.ScheduleResponseMapper;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleAppointmentResponseModel;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.sltech.hinkle.vehicle.DataAccessLayer.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;
import org.sltech.hinkle.Employee.DataAccessLayer.EmployeeRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.schedule.DataAccessLayer.Schedule;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleShiftResponseModel;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.verify;

class ScheduleServiceImplTest {
    private final ScheduleRepository shifts = mock(ScheduleRepository.class);
    private final AppointmentBookingRepository appointments = mock(AppointmentBookingRepository.class);
    private final ServiceRepository services = mock(ServiceRepository.class);
    private final CustomerRepository customers = mock(CustomerRepository.class);
    private final VehicleRepository vehicles = mock(VehicleRepository.class);
    private final LocalDate date = LocalDate.of(2026, 12, 18);
    private final UUID serviceId = UUID.randomUUID();
    private final UUID customerId = UUID.randomUUID();

    private final ScheduleService schedule = new ScheduleServiceImpl(
            shifts,
            appointments,
            mock(EmployeeRepository.class),
            services,
            customers,
            vehicles,
            new ScheduleResponseMapper()
    );


    @Test
    void flagsOverlappingBookingsForOneEmployeeAndAllowsConcurrentWorkAcrossEmployees() {
        var first = booking(1, "employee-a", 0, 30);
        var overlap = booking(2, "employee-a", 15, 30);
        var adjacent = booking(3, "employee-a", 30, 45);
        var coworker = booking(4, "employee-b", 0, 30);
        when(appointments.findAllByStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                date.plusDays(1).atStartOfDay(), date.atStartOfDay()))
                .thenReturn(List.of(first, coworker, overlap, adjacent));

        var view = schedule.view("employee-a", true, date, View.DAY);

        assertEquals(List.of(1L, 4L, 2L, 3L), view.getAppointments().stream()
                .map(ScheduleAppointmentResponseModel::getId).toList());
        assertEquals(List.of(1L, 2L), view.getAppointments().stream()
                .filter(ScheduleAppointmentResponseModel::isConflict)
                .map(ScheduleAppointmentResponseModel::getId).toList());
    }

    @Test
    void doesNotReadCustomerOrVehicleForAnotherEmployeesAppointment() {
        when(appointments.findById(1L)).thenReturn(Optional.of(booking(1, "employee-a", 0, 30)));

        var error = assertThrows(ResponseStatusException.class,
                () -> schedule.details("employee-b", false, 1L));

        assertEquals(HttpStatus.NOT_FOUND, error.getStatusCode());
        verifyNoInteractions(customers, vehicles);
    }

    @Test
    void assignedEmployeeAndOwnerCanReadCurrentCustomerDetails() {
        when(appointments.findById(1L)).thenReturn(Optional.of(booking(1, "employee-a", 0, 30)));
        when(customers.findById(customerId))
                .thenReturn(Optional.of(Customer.builder().firstName("Alex").phoneNumber("514-555-0100").build()))
                .thenReturn(Optional.of(Customer.builder().firstName("Alex").phoneNumber("514-555-0101").build()));

        assertEquals("514-555-0100", schedule.details("employee-a", false, 1L).getCustomer().getPhoneNumber());
        assertEquals("514-555-0101", schedule.details("owner", true, 1L).getCustomer().getPhoneNumber());
    }

    private AppointmentBooking booking(long id, String employeeId, int startMinute, int endMinute) {
        var booking = new AppointmentBooking(serviceId, employeeId, customerId, UUID.randomUUID(),
                date.atTime(9, startMinute), date.atTime(9, endMinute));
        booking.replaceAssignedEmployees(Set.of(employeeId));
        ReflectionTestUtils.setField(booking, "id", id);
        return booking;
    }

    @Test
    void personalMonthIncludesOnlyShiftsThatOverlapTheRequestedMonth() {
        var from = date.withDayOfMonth(1).atStartOfDay();
        var to = date.withDayOfMonth(1).plusMonths(1).atStartOfDay();

        var endsAtStart = new Schedule("employee-a", from.minusHours(2), from);
        var crossesStart = new Schedule("employee-a", from.minusHours(1), from.plusHours(1));
        var crossesEnd = new Schedule("employee-a", to.minusHours(1), to.plusHours(1));
        var startsAtEnd = new Schedule("employee-a", to, to.plusHours(2));

        when(shifts.findByEmployeeId("employee-a"))
                .thenReturn(List.of(startsAtEnd, crossesEnd, endsAtStart, crossesStart));
        when(appointments.findAllByAssignedEmployeeIdsContainingAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                "employee-a", to, from)).thenReturn(List.of());

        var response = schedule.view("employee-a", false, date, View.MONTH);

        assertEquals(from.toLocalDate(), response.getFrom());
        assertEquals(to.toLocalDate(), response.getTo());
        assertEquals(List.of(crossesStart.getStartsAt(), crossesEnd.getStartsAt()),
                response.getShifts().stream().map(ScheduleShiftResponseModel::getStartsAt).toList());
        assertEquals(List.of(), response.getAppointments());
        verify(shifts).findByEmployeeId("employee-a");
    }

    @Test
    void cancelledAppointmentsDoNotCauseAConflict() {
        var confirmed = booking(1, "employee-a", 0, 30);
        var cancelled = booking(2, "employee-a", 15, 45);
        ReflectionTestUtils.setField(cancelled, "status", AppointmentStatus.CANCELLED);

        when(appointments.findAllByStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                date.plusDays(1).atStartOfDay(), date.atStartOfDay()))
                .thenReturn(List.of(confirmed, cancelled));

        var response = schedule.view("employee-a", true, date, View.DAY);

        assertEquals(List.of(1L, 2L), response.getAppointments().stream()
                .map(ScheduleAppointmentResponseModel::getId).toList());
        assertFalse(response.getAppointments().stream()
                .anyMatch(ScheduleAppointmentResponseModel::isConflict));
    }

    @Test
    void olderBookingWithoutCustomerOrVehicleStillReturnsDetails() {
        var oldBooking = new AppointmentBooking(
                serviceId, "employee-a", null, null, date.atTime(9, 0), date.atTime(9, 30));
        oldBooking.replaceAssignedEmployees(Set.of("employee-a"));
        ReflectionTestUtils.setField(oldBooking, "id", 1L);
        when(appointments.findById(1L)).thenReturn(Optional.of(oldBooking));

        var response = schedule.details("employee-a", false, 1L);

        assertEquals(1L, response.getAppointment().getId());
        assertNull(response.getCustomer());
        assertNull(response.getVehicle());
        verifyNoInteractions(customers, vehicles);
    }
}
