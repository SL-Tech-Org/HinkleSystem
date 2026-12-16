package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistoryRepository;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentAvailabilityService;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentBookingService;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacityRepository;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.security.OwnershipAuthorization;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.sltech.hinkle.services.PresentationLayer.EnglishContent;
import org.sltech.hinkle.vehicle.DataAccessLayer.Vehicle;
import org.sltech.hinkle.vehicle.DataAccessLayer.VehicleRepository;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;
import java.time.Clock;
import java.time.ZoneId;

class CustomerAppointmentsTest {
    private static final UUID CUSTOMER_ID = UUID.fromString("b1000000-0000-4000-8000-000000000001");
    private static final UUID SERVICE_ID = UUID.fromString("b2000000-0000-4000-8000-000000000001");
    private static final UUID VEHICLE_ID = UUID.fromString("b3000000-0000-4000-8000-000000000001");
    private static final String FIREBASE_UID = "customer-firebase-uid";

    private final AppointmentAvailabilityService availability = mock(AppointmentAvailabilityService.class);
    private final AppointmentBookingRepository appointments = mock(AppointmentBookingRepository.class);
    private final EmployeeServiceCapacityRepository capacities = mock(EmployeeServiceCapacityRepository.class);
    private final CustomerRepository customers = mock(CustomerRepository.class);
    private final VehicleRepository vehicles = mock(VehicleRepository.class);
    private final ServiceRepository services = mock(ServiceRepository.class);
    private final OwnershipAuthorization authorization = new OwnershipAuthorization();
    private final AppointmentStatusHistoryRepository history = mock(AppointmentStatusHistoryRepository.class);

    private AppointmentBookingService service;
    private Customer customer;
    private org.sltech.hinkle.services.DataAccessLayer.Service offeredService;
    private Vehicle vehicle;

    @BeforeEach
    void setUp() {
        service = new AppointmentBookingService(
                availability,
                appointments,
                capacities,
                customers,
                vehicles,
                services,
                authorization,
                history,
                ZoneId.of("America/Toronto"),
                Clock.systemUTC());
        customer = Customer.builder().customerId(CUSTOMER_ID).firebaseUid(FIREBASE_UID).build();
        offeredService = new org.sltech.hinkle.services.DataAccessLayer.Service();
        offeredService.setId(SERVICE_ID);
        offeredService.setName("Lavage extérieur");
        EnglishContent english = new EnglishContent();
        english.setName("Exterior wash");
        offeredService.setEnglish(english);
        vehicle = new Vehicle(customer, "Customer Civic", VehicleType.CAR);
        ReflectionTestUtils.setField(vehicle, "vehicleId", VEHICLE_ID);

        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        FIREBASE_UID, null, List.of(new SimpleGrantedAuthority("ROLE_CUSTOMER"))));
        when(customers.findByFirebaseUid(FIREBASE_UID)).thenReturn(Optional.of(customer));
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void returnsOnlyAppointmentsScopedToTheAuthenticatedCustomerWithServiceAndVehicleDetails() {
        AppointmentBooking booking = new AppointmentBooking(
                SERVICE_ID, "employee-1", CUSTOMER_ID, VEHICLE_ID, "Vehicle at booking", "SUV",
                LocalDateTime.of(2030, 5, 1, 9, 0), LocalDateTime.of(2030, 5, 1, 9, 30));
        ReflectionTestUtils.setField(booking, "id", 42L);
        when(appointments.findAllByCustomerIdOrderByStartsAtDesc(CUSTOMER_ID)).thenReturn(List.of(booking));
        when(services.findAllById(List.of(SERVICE_ID))).thenReturn(List.of(offeredService));

        var result = service.getMyAppointments(null, null, null);

        verify(appointments).findAllByCustomerIdOrderByStartsAtDesc(CUSTOMER_ID);
        assertEquals(1, result.size());
        assertEquals(42L, result.get(0).id());
        assertEquals("Lavage extérieur", result.get(0).serviceName());
        assertEquals("Exterior wash", result.get(0).serviceNameEnglish());
        assertEquals("Vehicle at booking", result.get(0).vehicleLabel());
        assertEquals("SUV", result.get(0).vehicleType());
    }

    @Test
    void appliesStatusAndInclusiveDateFiltersToTheAuthenticatedCustomersAppointments() {
        AppointmentBooking insideRange = new AppointmentBooking(
                SERVICE_ID, "employee-1", CUSTOMER_ID, VEHICLE_ID,
                LocalDateTime.of(2030, 5, 2, 9, 0), LocalDateTime.of(2030, 5, 2, 9, 30));
        AppointmentBooking outsideRange = new AppointmentBooking(
                SERVICE_ID, "employee-1", CUSTOMER_ID, VEHICLE_ID,
                LocalDateTime.of(2030, 5, 4, 9, 0), LocalDateTime.of(2030, 5, 4, 9, 30));
        when(appointments.findAllByCustomerIdOrderByStartsAtDesc(CUSTOMER_ID))
                .thenReturn(List.of(insideRange, outsideRange));
        when(services.findAllById(List.of(SERVICE_ID))).thenReturn(List.of(offeredService));
        when(vehicles.findAllById(List.of(VEHICLE_ID))).thenReturn(List.of(vehicle));

        var result = service.getMyAppointments(
                AppointmentStatus.CONFIRMED, LocalDate.of(2030, 5, 2), LocalDate.of(2030, 5, 2));

        assertEquals(1, result.size());
        assertEquals(LocalDateTime.of(2030, 5, 2, 9, 0), result.get(0).startsAt());
    }

    @Test
    void rejectsAnInvertedDateRange() {
        assertThrows(ResponseStatusException.class, () -> service.getMyAppointments(
                null, LocalDate.of(2030, 5, 3), LocalDate.of(2030, 5, 2)));
    }
}
