package org.sltech.hinkle.appointment;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.lang.reflect.Constructor;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class AppointmentAvailabilityServiceTest {
    private static final Long SERVICE_ID = 41L;
    private static final LocalTime OPENS_AT = LocalTime.of(9, 0);

    @Mock private BookableServiceRepository services;
    @Mock private BusinessHoursRepository businessHours;
    @Mock private EmployeeServiceCapacityRepository capacities;
    @Mock private AppointmentBookingRepository appointments;

    private AppointmentAvailabilityService availability;
    private LocalDate futureDate;
    private BookableService service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        availability = new AppointmentAvailabilityService(services, businessHours, capacities, appointments);
        futureDate = LocalDate.now().plusDays(30);
        service = entity(BookableService.class);
        ReflectionTestUtils.setField(service, "id", SERVICE_ID);
        ReflectionTestUtils.setField(service, "name", "Exterior wash");
        ReflectionTestUtils.setField(service, "durationMinutes", 30);

        when(services.findByIdAndActiveTrue(SERVICE_ID)).thenReturn(Optional.of(service));
        when(businessHours.findAllByDayOfWeekOrderByOpensAt(futureDate.getDayOfWeek()))
                .thenReturn(List.of(hours(futureDate.getDayOfWeek(), OPENS_AT, LocalTime.of(11, 0))));
        when(capacities.findAllByServiceIdAndActiveTrue(SERVICE_ID))
                .thenReturn(List.of(capacity("employee-1", 1)));
        when(appointments.findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                org.mockito.ArgumentMatchers.anyCollection(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any()))
                .thenReturn(List.of());
    }

    @Test
    void generatesOnlySlotsThatFitInsideOperatingHoursUsingServiceDuration() {
        ReflectionTestUtils.setField(service, "durationMinutes", 60);

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertEquals(60, result.durationMinutes());
        assertEquals(List.of(OPENS_AT, OPENS_AT.plusMinutes(30), OPENS_AT.plusMinutes(60)),
                result.slots().stream().map(slot -> slot.startsAt().toLocalTime()).toList());
        assertEquals(LocalTime.of(11, 0), result.slots().get(2).endsAt().toLocalTime());
    }

    @Test
    void sumsCapacityAcrossQualifiedEmployees() {
        when(capacities.findAllByServiceIdAndActiveTrue(SERVICE_ID))
                .thenReturn(List.of(capacity("employee-1", 1), capacity("employee-2", 2)));

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertTrue(result.slots().get(0).available());
        assertEquals(3, result.slots().get(0).availableCapacity());
    }

    @Test
    void subtractsOverlappingBookingsFromCapacityAndIgnoresBoundaryTouchingBookings() {
        AppointmentBooking booking = entity(AppointmentBooking.class);
        ReflectionTestUtils.setField(booking, "employeeId", "employee-1");
        ReflectionTestUtils.setField(booking, "startsAt", futureDate.atTime(9, 0));
        ReflectionTestUtils.setField(booking, "endsAt", futureDate.atTime(9, 30));
        when(appointments.findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                org.mockito.ArgumentMatchers.anyCollection(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any()))
                .thenReturn(List.of(booking));

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertFalse(result.slots().get(0).available());
        assertEquals(0, result.slots().get(0).availableCapacity());
        assertTrue(result.slots().get(1).available());
        assertEquals(1, result.slots().get(1).availableCapacity());
        verify(appointments).findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                List.of("employee-1"), futureDate.plusDays(1).atStartOfDay(), futureDate.atStartOfDay(),
                AppointmentStatus.CANCELLED);
    }

    @Test
    void returnsNoSlotsWhenThereAreNoQualifiedEmployees() {
        when(capacities.findAllByServiceIdAndActiveTrue(SERVICE_ID)).thenReturn(List.of());

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertFalse(result.slots().isEmpty());
        assertTrue(result.slots().stream().noneMatch(AppointmentAvailabilityService.Slot::available));
        assertTrue(result.slots().stream().allMatch(slot -> slot.availableCapacity() == 0));
    }

    @Test
    void rejectsInactiveOrUnknownServices() {
        when(services.findByIdAndActiveTrue(SERVICE_ID)).thenReturn(Optional.empty());

        assertThrows(ResponseStatusException.class, () -> availability.getAvailability(SERVICE_ID, futureDate));
    }

    private static BusinessHours hours(DayOfWeek day, LocalTime opensAt, LocalTime closesAt) {
        BusinessHours hours = entity(BusinessHours.class);
        ReflectionTestUtils.setField(hours, "dayOfWeek", day);
        ReflectionTestUtils.setField(hours, "opensAt", opensAt);
        ReflectionTestUtils.setField(hours, "closesAt", closesAt);
        return hours;
    }

    private static EmployeeServiceCapacity capacity(String employeeId, int count) {
        EmployeeServiceCapacity capacity = entity(EmployeeServiceCapacity.class);
        ReflectionTestUtils.setField(capacity, "employeeId", employeeId);
        ReflectionTestUtils.setField(capacity, "capacity", count);
        return capacity;
    }

    private static <T> T entity(Class<T> type) {
        try {
            Constructor<T> constructor = type.getDeclaredConstructor();
            constructor.setAccessible(true);
            return constructor.newInstance();
        } catch (ReflectiveOperationException exception) {
            throw new IllegalStateException(exception);
        }
    }
}
