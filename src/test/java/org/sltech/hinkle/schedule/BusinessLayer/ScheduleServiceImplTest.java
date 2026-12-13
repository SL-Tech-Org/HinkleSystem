package org.sltech.hinkle.schedule.BusinessLayer;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.appointment.AppointmentBooking;
import org.sltech.hinkle.appointment.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.EmployeeServiceCapacityRepository;
import org.sltech.hinkle.schedule.DataAccessLayer.ScheduleRepository;
import org.sltech.hinkle.schedule.DataMapper.ScheduleResponseMapper;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleAppointmentResponseModel;
import org.sltech.hinkle.schedule.ScheduleService;
import org.sltech.hinkle.schedule.ScheduleServiceImpl;
import org.sltech.hinkle.schedule.View;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.sltech.hinkle.vehicle.DataAccessLayer.VehicleRepository;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class ScheduleServiceImplTest {
    private final AppointmentBookingRepository appointments = mock(AppointmentBookingRepository.class);
    private final ServiceRepository services = mock(ServiceRepository.class);
    private final CustomerRepository customers = mock(CustomerRepository.class);
    private final VehicleRepository vehicles = mock(VehicleRepository.class);
    private final ScheduleService schedule = new ScheduleServiceImpl(
            mock(ScheduleRepository.class), appointments, mock(EmployeeServiceCapacityRepository.class),
            services, customers, vehicles, new ScheduleResponseMapper());
    private final LocalDate date = LocalDate.of(2026, 12, 18);
    private final UUID serviceId = UUID.randomUUID();
    private final UUID customerId = UUID.randomUUID();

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
        ReflectionTestUtils.setField(booking, "id", id);
        return booking;
    }
}
