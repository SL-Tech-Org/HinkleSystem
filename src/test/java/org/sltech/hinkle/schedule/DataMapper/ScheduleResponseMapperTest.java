package org.sltech.hinkle.schedule.DataMapper;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;
import org.sltech.hinkle.services.PresentationLayer.EnglishContent;
import org.sltech.hinkle.vehicle.DataAccessLayer.Vehicle;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.UUID;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ScheduleResponseMapperTest {
    private final ScheduleResponseMapper mapper = new ScheduleResponseMapper();
    private final LocalDateTime startsAt = LocalDateTime.of(2026, 12, 18, 9, 0);
    private final LocalDateTime endsAt = startsAt.plusMinutes(30);

    @Test
    void mapsAppointmentTimesServiceNamesAndConflict() {
        var booking = new AppointmentBooking(
                UUID.randomUUID(), "employee-a", null, null, startsAt, endsAt);
        booking.replaceAssignedEmployees(Set.of("employee-a"));
        ReflectionTestUtils.setField(booking, "id", 42L);

        var english = new EnglishContent();
        english.setName("Exterior Wash");
        var service = new Service();
        service.setName("Lavage extérieur");
        service.setEnglish(english);

        var response = mapper.toAppointment(booking, service, true);

        assertEquals(42L, response.getId());
        assertEquals(List.of("employee-a"), response.getAssignedEmployeeIds());
        assertEquals(startsAt, response.getStartsAt());
        assertEquals(endsAt, response.getEndsAt());
        assertEquals(AppointmentStatus.CONFIRMED, response.getStatus());
        assertEquals("Lavage extérieur", response.getService().getName());
        assertEquals("Exterior Wash", response.getService().getEnglishName());
        assertTrue(response.isConflict());
    }

    @Test
    void mapsCustomerAndVehicleDetails() {
        var customer = Customer.builder()
                .firstName("Alex")
                .lastName("Demo")
                .email("alex@example.invalid")
                .phoneNumber("514-555-0101")
                .build();
        var vehicle = new Vehicle(customer, "Demo sedan", VehicleType.CAR);
        var booking = new AppointmentBooking(
                UUID.randomUUID(), "employee-a", null, null, startsAt, endsAt);
        booking.replaceAssignedEmployees(Set.of("employee-a"));

        var response = mapper.toDetails(booking, null, customer, vehicle);

        assertEquals("Alex", response.getCustomer().getFirstName());
        assertEquals("Demo", response.getCustomer().getLastName());
        assertEquals("alex@example.invalid", response.getCustomer().getEmail());
        assertEquals("514-555-0101", response.getCustomer().getPhoneNumber());
        assertEquals("Demo sedan", response.getVehicle().getLabel());
        assertEquals("CAR", response.getVehicle().getType());
    }

    @Test
    void keepsAnAppointmentReadableWhenRelatedDataIsMissing() {
        var booking = new AppointmentBooking(
                UUID.randomUUID(), "employee-a", null, null, startsAt, endsAt);
        booking.replaceAssignedEmployees(Set.of("employee-a"));

        var response = mapper.toDetails(booking, null, null, null);

        assertEquals(List.of("employee-a"), response.getAppointment().getAssignedEmployeeIds());
        assertNull(response.getAppointment().getService());
        assertNull(response.getCustomer());
        assertNull(response.getVehicle());
    }
}
