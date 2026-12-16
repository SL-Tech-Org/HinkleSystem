package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentCancellationService;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistory;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistoryRepository;
import org.sltech.hinkle.security.OwnershipAuthorization;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class AppointmentCancellationServiceTest {

    private final AppointmentBookingRepository appointments =
            mock(AppointmentBookingRepository.class);

    private final AppointmentStatusHistoryRepository history =
            mock(AppointmentStatusHistoryRepository.class);

    private final CustomerRepository customers =
            mock(CustomerRepository.class);

    private final OwnershipAuthorization authorization =
            mock(OwnershipAuthorization.class);

    private final AppointmentCancellationService service =
            new AppointmentCancellationService(
                    appointments, history, customers, authorization);

    private AppointmentBooking booking;
    private UUID customerId;

    @BeforeEach
    void setUp() {
        customerId = UUID.randomUUID();

        booking = new AppointmentBooking(
                UUID.randomUUID(),
                "assigned-staff",
                customerId,
                UUID.randomUUID(),
                LocalDateTime.now(ZoneId.of("America/Toronto")).plusDays(3),
                LocalDateTime.now(ZoneId.of("America/Toronto")).plusDays(3)
                        .plusMinutes(30));

        ReflectionTestUtils.setField(booking, "id", 42L);

        when(appointments.findByIdForUpdate(42L))
                .thenReturn(Optional.of(booking));

        when(history.saveAndFlush(any()))
                .thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void assignedEmployeeCancelsAndRecordsActorReasonAndPreviousStatus() {

        var result = service.cancel(
                42,
                "  Customer called  ",
                user("assigned-staff", "ROLE_EMPLOYEE"));

        assertEquals(AppointmentStatus.CANCELLED, booking.getStatus());
        assertEquals("Customer called", result.reason());
        assertEquals("assigned-staff", result.changedBy());
        assertEquals(AppointmentStatus.CONFIRMED, result.previousStatus());

        verify(appointments).flush();

        ArgumentCaptor<AppointmentStatusHistory> change =
                ArgumentCaptor.forClass(AppointmentStatusHistory.class);

        verify(history).saveAndFlush(change.capture());

        assertEquals(42L, change.getValue().getAppointmentId());
    }

    @Test
    void ownerCanCancelAnotherEmployeesCustomerAppointment() {

        service.cancel(
                42,
                "Requested by customer",
                user("owner", "ROLE_OWNER"));

        assertEquals(AppointmentStatus.CANCELLED, booking.getStatus());
    }

    @Test
    void customerCanCancelOwnAppointment() {

        String firebaseUid = "customer-firebase-uid";

        when(authorization.requireCustomerUid())
                .thenReturn(firebaseUid);

        when(customers.findByFirebaseUid(firebaseUid))
                .thenReturn(Optional.of(Customer.builder()
                        .customerId(customerId)
                        .firebaseUid(firebaseUid)
                        .build()));

        var result = service.cancel(
                42,
                "I can no longer attend.",
                user(firebaseUid, "ROLE_CUSTOMER"));

        assertEquals(AppointmentStatus.CANCELLED, booking.getStatus());
        assertEquals("I can no longer attend.", result.reason());

        verify(appointments).flush();
        verify(history).saveAndFlush(any());
    }

    @Test
    void customerCannotCancelAnotherCustomersAppointment() {

        String firebaseUid = "another-customer";

        when(authorization.requireCustomerUid())
                .thenReturn(firebaseUid);

        when(customers.findByFirebaseUid(firebaseUid))
                .thenReturn(Optional.of(Customer.builder()
                        .customerId(UUID.randomUUID())
                        .firebaseUid(firebaseUid)
                        .build()));

        assertThrows(
                AccessDeniedException.class,
                () -> service.cancel(
                        42,
                        "Requested",
                        user(firebaseUid, "ROLE_CUSTOMER")));

        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());

        verify(history, never()).saveAndFlush(any());
        verify(appointments, never()).flush();
    }

    @Test
    void customerCannotCancelWithin24Hours() {

        String firebaseUid = "customer-firebase-uid";

        when(authorization.requireCustomerUid())
                .thenReturn(firebaseUid);

        when(customers.findByFirebaseUid(firebaseUid))
                .thenReturn(Optional.of(Customer.builder()
                        .customerId(customerId)
                        .firebaseUid(firebaseUid)
                        .build()));

        ReflectionTestUtils.setField(
                booking,
                "startsAt",
                LocalDateTime.now(ZoneId.of("America/Toronto"))
                        .plusHours(23));

        assertThrows(
                ResponseStatusException.class,
                () -> service.cancel(
                        42,
                        "Cannot attend",
                        user(firebaseUid, "ROLE_CUSTOMER")));

        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());

        verify(history, never()).saveAndFlush(any());
        verify(appointments, never()).flush();
    }

    @Test
    void rejectsCustomerWithoutCustomerProfile() {

        String firebaseUid = "unknown-customer";

        when(authorization.requireCustomerUid())
                .thenReturn(firebaseUid);

        when(customers.findByFirebaseUid(firebaseUid))
                .thenReturn(Optional.empty());

        assertThrows(
                ResponseStatusException.class,
                () -> service.cancel(
                        42,
                        "Requested",
                        user(firebaseUid, "ROLE_CUSTOMER")));

        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());
        verify(history, never()).saveAndFlush(any());
    }

    @Test
    void employeeCanCancelAppointmentAssignedToAnotherEmployee() {

        service.cancel(
                42,
                "Customer requested",
                user("other-staff", "ROLE_EMPLOYEE"));

        assertEquals(AppointmentStatus.CANCELLED, booking.getStatus());
    }

    @Test
    void rejectsBlankReasonAndRepeatCancellation() {

        assertThrows(
                ResponseStatusException.class,
                () -> service.cancel(
                        42,
                        "  ",
                        user("owner", "ROLE_OWNER")));

        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());

        booking.cancel();

        ResponseStatusException error = assertThrows(
                ResponseStatusException.class,
                () -> service.cancel(
                        42,
                        "Requested",
                        user("owner", "ROLE_OWNER")));

        assertEquals(409, error.getStatusCode().value());

        verify(history, never()).saveAndFlush(any());
    }

    @Test
    void rejectsMissingAppointmentsAndPastAppointments() {

        ResponseStatusException missing = assertThrows(
                ResponseStatusException.class,
                () -> service.cancel(
                        99,
                        "Requested",
                        user("owner", "ROLE_OWNER")));

        assertEquals(404, missing.getStatusCode().value());

        ReflectionTestUtils.setField(
                booking,
                "startsAt",
                LocalDateTime.now(ZoneId.of("America/Toronto")).minusHours(1));

        ResponseStatusException past = assertThrows(
                ResponseStatusException.class,
                () -> service.cancel(
                        42,
                        "Requested",
                        user("owner", "ROLE_OWNER")));

        assertEquals(409, past.getStatusCode().value());
        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());
    }

    @Test
    void historyIsVisibleToStaffButNotCustomers() {

        when(appointments.findById(42L)).thenReturn(Optional.of(booking));

        when(history.findAllByAppointmentIdOrderByAppointmentVersionAsc(42L))
                .thenReturn(List.of(
                        new AppointmentStatusHistory(
                                42L,
                                AppointmentStatus.CONFIRMED,
                                AppointmentStatus.CANCELLED,
                                1,
                                "Requested",
                                "owner",
                                java.time.Instant.now())));

        assertEquals(
                1,
                service.history(42, user("owner", "ROLE_OWNER")).size());

        assertEquals(
                1,
                service.history(42, user("other-staff", "ROLE_EMPLOYEE")).size());

        assertThrows(
                AccessDeniedException.class,
                () -> service.history(
                        42,
                        user("customer", "ROLE_CUSTOMER")));
    }

    private static Authentication user(String uid, String role) {
        return new UsernamePasswordAuthenticationToken(
                uid,
                null,
                List.of(new SimpleGrantedAuthority(role)));
    }

}

//package org.sltech.hinkle.appointment;
//
//import static org.junit.jupiter.api.Assertions.assertEquals;
//import static org.junit.jupiter.api.Assertions.assertThrows;
//import static org.mockito.ArgumentMatchers.any;
//import static org.mockito.Mockito.never;
//import static org.mockito.Mockito.verify;
//import static org.mockito.Mockito.when;
//
//import java.time.LocalDateTime;
//import java.util.List;
//import java.util.Optional;
//import java.util.UUID;
//import org.junit.jupiter.api.BeforeEach;
//import org.junit.jupiter.api.Test;
//import org.mockito.ArgumentCaptor;
//import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
//import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBookingRepository;
//import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistory;
//import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentStatusHistoryRepository;
//import org.sltech.hinkle.appointment.BusinessLayer.AppointmentCancellationService;
//import org.springframework.security.access.AccessDeniedException;
//import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
//import org.springframework.security.core.Authentication;
//import org.springframework.security.core.authority.SimpleGrantedAuthority;
//import org.springframework.test.util.ReflectionTestUtils;
//import org.springframework.web.server.ResponseStatusException;
//
//class AppointmentCancellationServiceTest {
//    private final AppointmentBookingRepository appointments =
//            org.mockito.Mockito.mock(AppointmentBookingRepository.class);
//    private final AppointmentStatusHistoryRepository history =
//            org.mockito.Mockito.mock(AppointmentStatusHistoryRepository.class);
//    private final AppointmentCancellationService service = new AppointmentCancellationService(appointments, history);
//    private AppointmentBooking booking;
//
//    @BeforeEach
//    void setUp() {
//        booking = new AppointmentBooking(UUID.randomUUID(), "assigned-staff", UUID.randomUUID(),
//                UUID.randomUUID(), LocalDateTime.of(2030, 1, 1, 9, 0),
//                LocalDateTime.of(2030, 1, 1, 9, 30));
//        ReflectionTestUtils.setField(booking, "id", 42L);
//        when(appointments.findByIdForUpdate(42L)).thenReturn(Optional.of(booking));
//    }
//
//    @Test
//    void assignedEmployeeCancelsAndRecordsActorReasonAndPreviousStatus() {
//        when(history.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
//
//        var result = service.cancel(42, "  Customer called  ", user("assigned-staff", "ROLE_EMPLOYEE"));
//
//        assertEquals(AppointmentStatus.CANCELLED, booking.getStatus());
//        assertEquals("Customer called", result.reason());
//        assertEquals("assigned-staff", result.changedBy());
//        assertEquals(AppointmentStatus.CONFIRMED, result.previousStatus());
//        verify(appointments).flush();
//        ArgumentCaptor<AppointmentStatusHistory> change = ArgumentCaptor.forClass(AppointmentStatusHistory.class);
//        verify(history).saveAndFlush(change.capture());
//        assertEquals(42L, change.getValue().getAppointmentId());
//    }
//
//    @Test
//    void ownerCanCancelAnotherEmployeesCustomerAppointment() {
//        when(history.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
//        service.cancel(42, "Requested by customer", user("owner", "ROLE_OWNER"));
//        assertEquals(AppointmentStatus.CANCELLED, booking.getStatus());
//    }
//
//    @Test
//    void rejectsCustomersAndDoesNotFreeSlot() {
//        assertThrows(AccessDeniedException.class,
//                () -> service.cancel(42, "Requested", user("customer", "ROLE_CUSTOMER")));
//        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());
//        verify(history, never()).saveAndFlush(any());
//    }
//
//    @Test
//    void employeeCanCancelCustomerAppointmentAssignedToAnotherEmployee() {
//        when(history.saveAndFlush(any())).thenAnswer(call -> call.getArgument(0));
//        service.cancel(42, "Customer requested", user("other-staff", "ROLE_EMPLOYEE"));
//        assertEquals(AppointmentStatus.CANCELLED, booking.getStatus());
//    }
//
//    @Test
//    void rejectsBlankReasonAndRepeatCancellation() {
//        assertThrows(ResponseStatusException.class,
//                () -> service.cancel(42, "  ", user("owner", "ROLE_OWNER")));
//        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());
//        booking.cancel();
//        ResponseStatusException error = assertThrows(ResponseStatusException.class,
//                () -> service.cancel(42, "Requested", user("owner", "ROLE_OWNER")));
//        assertEquals(409, error.getStatusCode().value());
//        verify(history, never()).saveAndFlush(any());
//    }
//
//    @Test
//    void rejectsMissingAppointmentsAndPastAppointments() {
//        ResponseStatusException missing = assertThrows(ResponseStatusException.class,
//                () -> service.cancel(99, "Requested", user("owner", "ROLE_OWNER")));
//        assertEquals(404, missing.getStatusCode().value());
//
//        ReflectionTestUtils.setField(booking, "startsAt", LocalDateTime.of(2020, 1, 1, 9, 0));
//        ResponseStatusException past = assertThrows(ResponseStatusException.class,
//                () -> service.cancel(42, "Requested", user("owner", "ROLE_OWNER")));
//        assertEquals(409, past.getStatusCode().value());
//        assertEquals(AppointmentStatus.CONFIRMED, booking.getStatus());
//    }
//
//    @Test
//    void historyIsVisibleToStaffButNotCustomers() {
//        when(appointments.findById(42L)).thenReturn(Optional.of(booking));
//        when(history.findAllByAppointmentIdOrderByAppointmentVersionAsc(42L)).thenReturn(List.of(
//                new AppointmentStatusHistory(42L, AppointmentStatus.CONFIRMED,
//                        AppointmentStatus.CANCELLED, 1, "Requested", "owner", java.time.Instant.now())));
//        assertEquals(1, service.history(42, user("owner", "ROLE_OWNER")).size());
//        assertEquals(1, service.history(42, user("other-staff", "ROLE_EMPLOYEE")).size());
//        assertThrows(AccessDeniedException.class,
//                () -> service.history(42, user("customer", "ROLE_CUSTOMER")));
//    }
//
//    private static Authentication user(String uid, String role) {
//        return new UsernamePasswordAuthenticationToken(uid, null,
//                List.of(new SimpleGrantedAuthority(role)));
//    }
//}
