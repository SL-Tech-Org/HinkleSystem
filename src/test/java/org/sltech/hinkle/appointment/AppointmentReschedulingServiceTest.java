package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.Set;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentAvailabilityService;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentBookingService;
import org.sltech.hinkle.appointment.DataAccessLayer.*;
import org.sltech.hinkle.appointment.dto.AvailabilityResponse;
import org.sltech.hinkle.appointment.dto.AvailabilitySlot;
import org.sltech.hinkle.appointment.dto.RescheduleAppointmentRequest;
import org.sltech.hinkle.security.OwnershipAuthorization;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.sltech.hinkle.vehicle.DataAccessLayer.Vehicle;
import org.sltech.hinkle.vehicle.DataAccessLayer.VehicleRepository;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class AppointmentReschedulingServiceTest {

    private static final UUID CUSTOMER_ID =
            UUID.fromString("b1000000-0000-4000-8000-000000000001");

    private static final UUID SERVICE_ID =
            UUID.fromString("b2000000-0000-4000-8000-000000000001");

    private static final UUID VEHICLE_ID =
            UUID.fromString("b3000000-0000-4000-8000-000000000001");

    private static final String FIREBASE_UID = "customer-firebase-uid";
    private static final String EMPLOYEE_ID = "employee-1";
    private static final Long APPOINTMENT_ID = 42L;

    private static final ZoneId BUSINESS_ZONE =
            ZoneId.of("America/Toronto");

    private static final Clock FIXED_CLOCK = Clock.fixed(
            Instant.parse("2030-05-01T13:00:00Z"),
            BUSINESS_ZONE);

    private static final LocalDateTime ORIGINAL_START =
            LocalDateTime.of(2030, 5, 3, 10, 0);

    private static final LocalDateTime ORIGINAL_END =
            ORIGINAL_START.plusMinutes(30);

    private static final LocalDateTime NEW_START =
            LocalDateTime.of(2030, 5, 6, 11, 0);

    private static final LocalDateTime NEW_END =
            NEW_START.plusMinutes(30);

    private final AppointmentAvailabilityService availability =
            mock(AppointmentAvailabilityService.class);

    private final AppointmentBookingRepository appointments =
            mock(AppointmentBookingRepository.class);

    private final EmployeeServiceCapacityRepository capacities =
            mock(EmployeeServiceCapacityRepository.class);

    private final CustomerRepository customers =
            mock(CustomerRepository.class);

    private final VehicleRepository vehicles =
            mock(VehicleRepository.class);

    private final ServiceRepository services =
            mock(ServiceRepository.class);

    private final AppointmentStatusHistoryRepository history =
            mock(AppointmentStatusHistoryRepository.class);

    private final OwnershipAuthorization authorization =
            new OwnershipAuthorization();

    private AppointmentBookingService service;
    private AppointmentBooking booking;
    private Customer customer;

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
                BUSINESS_ZONE,
                FIXED_CLOCK);

        customer = Customer.builder()
                .customerId(CUSTOMER_ID)
                .firebaseUid(FIREBASE_UID)
                .build();

        booking = createBooking(
                CUSTOMER_ID,
                ORIGINAL_START);

        authenticateCustomer();

        when(customers.findByFirebaseUid(FIREBASE_UID))
                .thenReturn(Optional.of(customer));

        when(appointments.findByIdForUpdate(APPOINTMENT_ID))
                .thenReturn(Optional.of(booking));

        when(appointments.findById(APPOINTMENT_ID))
                .thenReturn(Optional.of(booking));
    }

    @AfterEach
    void clearSecurityContext() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void customerCanRescheduleTheirOwnAppointment() {
        mockAvailableSlot();

        var result = service.rescheduleAppointment(
                APPOINTMENT_ID,
                new RescheduleAppointmentRequest(NEW_START));

        assertEquals(APPOINTMENT_ID, result.id());
        assertEquals(NEW_START, result.startsAt());
        assertEquals(NEW_END, result.endsAt());
        assertEquals(SERVICE_ID, result.serviceId());
        assertEquals(VEHICLE_ID, result.vehicleId());
        assertEquals(AppointmentStatus.CONFIRMED, result.status());

        assertEquals(CUSTOMER_ID, booking.getCustomerId());
        assertEquals(NEW_START, booking.getStartsAt());
        assertEquals(NEW_END, booking.getEndsAt());

        verify(appointments).findByIdForUpdate(APPOINTMENT_ID);
        verify(appointments).saveAndFlush(booking);
    }

    @Test
    void customerCannotRescheduleAnotherCustomersAppointment() {
        AppointmentBooking anotherCustomersBooking = createBooking(
                UUID.randomUUID(),
                ORIGINAL_START);

        when(appointments.findByIdForUpdate(APPOINTMENT_ID))
                .thenReturn(Optional.of(anotherCustomersBooking));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.rescheduleAppointment(
                        APPOINTMENT_ID,
                        new RescheduleAppointmentRequest(NEW_START)));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

        verifyNoInteractions(availability);
        verify(appointments, never()).saveAndFlush(any());
    }

    @Test
    void customerCannotRescheduleNonexistentAppointment() {
        when(appointments.findByIdForUpdate(APPOINTMENT_ID))
                .thenReturn(Optional.empty());

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.rescheduleAppointment(
                        APPOINTMENT_ID,
                        new RescheduleAppointmentRequest(NEW_START)));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

        verify(appointments, never()).saveAndFlush(any());
    }

    @Test
    void customerCannotRescheduleCancelledAppointment() {
        booking.cancel();

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.rescheduleAppointment(
                        APPOINTMENT_ID,
                        new RescheduleAppointmentRequest(NEW_START)));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        assertEquals(AppointmentStatus.CANCELLED, booking.getStatus());

        verifyNoInteractions(availability);
        verify(appointments, never()).saveAndFlush(any());
    }

    @Test
    void customerCannotRescheduleLessThanTwentyFourHoursBeforeAppointment() {
        LocalDateTime currentTime =
                LocalDateTime.now(FIXED_CLOCK.withZone(BUSINESS_ZONE));

        booking.reschedule(
                currentTime.plusHours(23).plusMinutes(59),
                currentTime.plusHours(24).plusMinutes(29),
                EMPLOYEE_ID);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.rescheduleAppointment(
                        APPOINTMENT_ID,
                        new RescheduleAppointmentRequest(NEW_START)));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());

        verifyNoInteractions(availability);
        verify(appointments, never()).saveAndFlush(any());
    }

    @Test
    void customerCanRescheduleExactlyTwentyFourHoursBeforeAppointment() {
        LocalDateTime currentTime =
                LocalDateTime.now(FIXED_CLOCK.withZone(BUSINESS_ZONE));

        LocalDateTime appointmentStart = currentTime.plusHours(24);

        booking.reschedule(
                appointmentStart,
                appointmentStart.plusMinutes(30),
                EMPLOYEE_ID);

        mockAvailableSlot();

        var result = service.rescheduleAppointment(
                APPOINTMENT_ID,
                new RescheduleAppointmentRequest(NEW_START));

        assertEquals(NEW_START, result.startsAt());

        verify(appointments).saveAndFlush(booking);
    }

    @Test
    void customerCannotRescheduleToPastTime() {
        LocalDateTime pastTime =
                LocalDateTime.now(FIXED_CLOCK.withZone(BUSINESS_ZONE))
                        .minusHours(1);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.rescheduleAppointment(
                        APPOINTMENT_ID,
                        new RescheduleAppointmentRequest(pastTime)));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());

        verifyNoInteractions(availability);
        verify(appointments, never()).saveAndFlush(any());
    }

    @Test
    void customerCannotRescheduleToSameAppointmentTime() {
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.rescheduleAppointment(
                        APPOINTMENT_ID,
                        new RescheduleAppointmentRequest(ORIGINAL_START)));

        assertEquals(HttpStatus.BAD_REQUEST, exception.getStatusCode());

        verifyNoInteractions(availability);
        verify(appointments, never()).saveAndFlush(any());
    }

    @Test
    void unavailableSlotDoesNotModifyOriginalAppointment() {
        when(availability.getAvailability(
                SERVICE_ID,
                NEW_START.toLocalDate(),
                APPOINTMENT_ID))
                .thenReturn(new AvailabilityResponse(
                        SERVICE_ID,
                        NEW_START.toLocalDate(),
                        30,
                        List.of(new AvailabilitySlot(
                                NEW_START,
                                NEW_END,
                                false,
                                0))));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.rescheduleAppointment(
                        APPOINTMENT_ID,
                        new RescheduleAppointmentRequest(NEW_START)));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        assertOriginalAppointmentUnchanged();

        verify(appointments, never()).saveAndFlush(any());
    }

    @Test
    void customerCannotRescheduleWhenCapacityBecomesUnavailable() {
        mockAvailableSlot();

        AppointmentBooking conflictingBooking =
                new AppointmentBooking(
                        SERVICE_ID,
                        null,
                        UUID.randomUUID(),
                        UUID.randomUUID(),
                        NEW_START,
                        NEW_END);

        conflictingBooking.replaceAssignedEmployees(Set.of(EMPLOYEE_ID));

        ReflectionTestUtils.setField(conflictingBooking, "id", 43L);

        when(appointments
                .findAllByStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                        NEW_END.toLocalDate().plusDays(1).atStartOfDay(),
                        NEW_START.toLocalDate().atStartOfDay()))
                .thenReturn(List.of(conflictingBooking));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.rescheduleAppointment(
                        APPOINTMENT_ID,
                        new RescheduleAppointmentRequest(NEW_START)));

        assertEquals(HttpStatus.CONFLICT, exception.getStatusCode());
        assertOriginalAppointmentUnchanged();

        verify(capacities)
                .lockActiveCapacityRowsForEmployees(List.of(EMPLOYEE_ID));

        verify(appointments, never()).saveAndFlush(any());
    }

    @Test
    void currentAppointmentIsExcludedFromCapacityCalculation() {
        LocalDateTime overlappingStart =
                ORIGINAL_START.plusMinutes(15);

        LocalDateTime overlappingEnd =
                overlappingStart.plusMinutes(30);

        mockAvailableSlot(overlappingStart, overlappingEnd);

        when(appointments.findAllByVehicleId(VEHICLE_ID))
                .thenReturn(List.of(booking));

        when(appointments
                .findAllByStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                        overlappingEnd.toLocalDate().plusDays(1).atStartOfDay(),
                        overlappingStart.toLocalDate().atStartOfDay()))
                .thenReturn(List.of(booking));

        var result = service.rescheduleAppointment(
                APPOINTMENT_ID,
                new RescheduleAppointmentRequest(overlappingStart));

        assertEquals(overlappingStart, result.startsAt());
        assertEquals(overlappingEnd, result.endsAt());
        assertEquals(Set.of(EMPLOYEE_ID), booking.getAssignedEmployeeIds());

        verify(appointments).saveAndFlush(booking);
    }

    @Test
    void customerCanRetrieveReschedulingAvailability() {
        LocalDate date = NEW_START.toLocalDate();

        AvailabilityResponse expected = new AvailabilityResponse(
                SERVICE_ID,
                date,
                30,
                List.of(new AvailabilitySlot(
                        NEW_START,
                        NEW_END,
                        true,
                        1)));

        when(availability.getAvailability(
                SERVICE_ID,
                date,
                APPOINTMENT_ID))
                .thenReturn(expected);

        var result = service.getReschedulingAvailability(
                APPOINTMENT_ID,
                date);

        assertEquals(expected, result);

        verify(availability).getAvailability(
                SERVICE_ID,
                date,
                APPOINTMENT_ID);

        verify(appointments, never()).saveAndFlush(any());
    }

    @Test
    void reschedulingAvailabilityBlocksVehicleOverlapButAllowsAnAdjacentSlot() {
        LocalDate date = NEW_START.toLocalDate();
        LocalDateTime adjacentStart = NEW_START.plusMinutes(40);
        AppointmentBooking overlappingBooking = createBooking(CUSTOMER_ID, NEW_START.plusMinutes(10));
        ReflectionTestUtils.setField(overlappingBooking, "id", 43L);
        AppointmentBooking cancelledBooking = createBooking(CUSTOMER_ID, adjacentStart);
        ReflectionTestUtils.setField(cancelledBooking, "id", 44L);
        cancelledBooking.cancel();

        AvailabilitySlot overlapping = new AvailabilitySlot(NEW_START, NEW_END, true, 2);
        AvailabilitySlot adjacent = new AvailabilitySlot(adjacentStart, adjacentStart.plusMinutes(30), true, 2);
        when(availability.getAvailability(SERVICE_ID, date, APPOINTMENT_ID))
                .thenReturn(new AvailabilityResponse(SERVICE_ID, date, 30, List.of(overlapping, adjacent)));
        when(appointments.findAllByVehicleId(VEHICLE_ID))
                .thenReturn(List.of(overlappingBooking, cancelledBooking));

        var result = service.getReschedulingAvailability(APPOINTMENT_ID, date);

        assertEquals(List.of(new AvailabilitySlot(NEW_START, NEW_END, false, 0), adjacent), result.slots());
    }

    @Test
    void customerCannotRetrieveAnotherCustomersReschedulingAvailability() {
        AppointmentBooking anotherCustomersBooking =
                createBooking(UUID.randomUUID(), ORIGINAL_START);

        when(appointments.findById(APPOINTMENT_ID))
                .thenReturn(Optional.of(anotherCustomersBooking));

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> service.getReschedulingAvailability(
                        APPOINTMENT_ID,
                        NEW_START.toLocalDate()));

        assertEquals(HttpStatus.NOT_FOUND, exception.getStatusCode());

        verifyNoInteractions(availability);
    }

    @Test
    void unauthenticatedUserCannotRescheduleAppointment() {
        SecurityContextHolder.clearContext();

        assertThrows(
                AccessDeniedException.class,
                () -> service.rescheduleAppointment(
                        APPOINTMENT_ID,
                        new RescheduleAppointmentRequest(NEW_START)));

        verifyNoInteractions(appointments, availability);
    }

    private void authenticateCustomer() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken(
                        FIREBASE_UID,
                        null,
                        List.of(new SimpleGrantedAuthority("ROLE_CUSTOMER"))));
    }

    private AppointmentBooking createBooking(
            UUID customerId,
            LocalDateTime startsAt) {

        AppointmentBooking appointment = new AppointmentBooking(
                SERVICE_ID,
                null,
                customerId,
                VEHICLE_ID,
                startsAt,
                startsAt.plusMinutes(30));

        appointment.replaceAssignedEmployees(Set.of(EMPLOYEE_ID));

        ReflectionTestUtils.setField(
                appointment,
                "id",
                APPOINTMENT_ID);

        return appointment;
    }

    private void mockAvailableSlot() {
        mockAvailableSlot(NEW_START, NEW_END);
    }

    private void mockAvailableSlot(
            LocalDateTime startsAt,
            LocalDateTime endsAt) {

        when(availability.getAvailability(
                SERVICE_ID,
                startsAt.toLocalDate(),
                APPOINTMENT_ID))
                .thenReturn(new AvailabilityResponse(
                        SERVICE_ID,
                        startsAt.toLocalDate(),
                        30,
                        List.of(new AvailabilitySlot(
                                startsAt,
                                endsAt,
                                true,
                                1))));

        when(vehicles.findLockedByVehicleId(VEHICLE_ID))
                .thenReturn(Optional.of(mock(Vehicle.class)));

        EmployeeServiceCapacity capacity = mock(EmployeeServiceCapacity.class);

        when(capacity.getEmployeeId()).thenReturn(EMPLOYEE_ID);
        when(capacity.getServiceId()).thenReturn(SERVICE_ID);
        when(capacity.getCapacity()).thenReturn(1);

        when(capacities.findAllByActiveTrue())
                .thenReturn(List.of(capacity));

        when(capacities.lockActiveCapacityRowsForEmployees(
                List.of(EMPLOYEE_ID)))
                .thenReturn(List.of(capacity));

        when(appointments
                .findAllByStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
                        endsAt.toLocalDate().plusDays(1).atStartOfDay(),
                        startsAt.toLocalDate().atStartOfDay()))
                .thenReturn(List.of());

        when(appointments.saveAndFlush(booking))
                .thenReturn(booking);
    }

    private void assertOriginalAppointmentUnchanged() {
        assertEquals(ORIGINAL_START, booking.getStartsAt());
        assertEquals(ORIGINAL_END, booking.getEndsAt());
        assertEquals(Set.of(EMPLOYEE_ID), booking.getAssignedEmployeeIds());
        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());
    }
}
