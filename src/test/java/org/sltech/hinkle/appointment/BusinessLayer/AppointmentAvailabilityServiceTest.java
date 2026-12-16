package org.sltech.hinkle.appointment.BusinessLayer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.sltech.hinkle.appointment.DataAccessLayer.*;
import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

import java.lang.reflect.Constructor;
import java.time.Clock;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.IntStream;

class AppointmentAvailabilityServiceTest {
    private static final UUID SERVICE_ID = UUID.fromString("a1000000-0000-4000-8000-000000000001");
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Toronto");
    private static final LocalTime OPENS_AT = LocalTime.of(9, 0);
    private static final LocalDate FIXED_TODAY = LocalDate.of(2030, 5, 1);
    private static final Clock FIXED_CLOCK =
            Clock.fixed(
                    ZonedDateTime.of(2030, 5, 1, 10, 45, 0, 0, BUSINESS_ZONE).toInstant(),
                    ZoneId.of("UTC"));

    @Mock private ServiceRepository services;
    @Mock private BusinessHoursRepository businessHours;
    @Mock private EmployeeServiceCapacityRepository capacities;
    @Mock private AppointmentBookingRepository appointments;

    private AppointmentAvailabilityService availability;
    private LocalDate futureDate;
    private Service service;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        availability =
                new AppointmentAvailabilityService(
                        services,
                        businessHours,
                        capacities,
                        appointments,
                        BUSINESS_ZONE,
                        FIXED_CLOCK);
        futureDate = FIXED_TODAY.plusDays(30);
        service = entity(Service.class);
        ReflectionTestUtils.setField(service, "id", SERVICE_ID);
        ReflectionTestUtils.setField(service, "name", "Exterior wash");
        ReflectionTestUtils.setField(service, "maxDuration", 30);
        service.setMinDuration(30);

        when(services.findByIdAndActiveTrueAndMaxDurationIsNotNull(SERVICE_ID))
                .thenReturn(Optional.of(service));
        when(businessHours.findAllByDayOfWeekOrderByOpensAt(futureDate.getDayOfWeek()))
                .thenReturn(
                        List.of(hours(futureDate.getDayOfWeek(), OPENS_AT, LocalTime.of(11, 0))));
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
        ReflectionTestUtils.setField(service, "maxDuration", 60);

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertEquals(60, result.durationMinutes());
        assertEquals(
                IntStream.rangeClosed(0, 12).mapToObj(index -> OPENS_AT.plusMinutes(index * 5)).toList(),
                result.slots().stream().map(slot -> slot.startsAt().toLocalTime()).toList());
        assertEquals(LocalTime.of(11, 0), result.slots().getLast().endsAt().toLocalTime());
    }

    @Test
    void usesFifteenMinuteSlotsForLegacyServicesWithShorterDurations() {
        service.setMinDuration(5);
        service.setMaxDuration(10);

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertEquals(15, result.durationMinutes());
        var first = result.slots().getFirst();
        assertEquals(first.startsAt().plusMinutes(15), first.endsAt());
    }

    @Test
    void usesSimultaneousBookingsRatherThanEveryBookingThatTouchesTheRequestedSlot() {
        ReflectionTestUtils.setField(service, "maxDuration", 60);
        when(capacities.findAllByServiceIdAndActiveTrue(SERVICE_ID))
                .thenReturn(List.of(capacity("employee-1", 2)));
        when(appointments.findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        org.mockito.ArgumentMatchers.anyCollection(),
                        org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any()))
                .thenReturn(
                        List.of(
                                booking(
                                        "employee-1",
                                        futureDate.atTime(9, 0),
                                        futureDate.atTime(9, 30)),
                                booking(
                                        "employee-1",
                                        futureDate.atTime(9, 30),
                                        futureDate.atTime(10, 0))));

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertTrue(result.slots().get(0).available());
        assertEquals(1, result.slots().get(0).availableCapacity());
        assertTrue(result.slots().get(6).available());
        assertEquals(1, result.slots().get(6).availableCapacity());
        assertEquals(2, result.slots().get(12).availableCapacity());
    }

    @Test
    void countsOverlappingBookingsAgainstEmployeeCapacity() {
        when(capacities.findAllByServiceIdAndActiveTrue(SERVICE_ID))
                .thenReturn(List.of(capacity("employee-1", 2)));
        when(appointments.findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        org.mockito.ArgumentMatchers.anyCollection(),
                        org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any()))
                .thenReturn(
                        List.of(
                                booking(
                                        "employee-1",
                                        futureDate.atTime(9, 0),
                                        futureDate.atTime(10, 0)),
                                booking(
                                        "employee-1",
                                        futureDate.atTime(9, 15),
                                        futureDate.atTime(9, 45))));

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertFalse(result.slots().get(0).available());
        assertEquals(0, result.slots().get(0).availableCapacity());
        assertTrue(result.slots().get(12).available());
        assertEquals(2, result.slots().get(12).availableCapacity());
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
    void requestsNonCancelledAppointmentsAndTreatsTouchingBookingsAsNonOverlapping() {
        when(appointments.findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        org.mockito.ArgumentMatchers.anyCollection(),
                        org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any()))
                .thenReturn(
                        List.of(
                                booking(
                                        "employee-1",
                                        futureDate.atTime(9, 0),
                                        futureDate.atTime(9, 30))));

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertFalse(result.slots().get(0).available());
        assertTrue(result.slots().get(6).available());
        verify(appointments)
                .findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        List.of("employee-1"),
                        futureDate.plusDays(1).atStartOfDay(),
                        futureDate.atStartOfDay(),
                        AppointmentStatus.CANCELLED);
    }

    @Test
    void leavesSlotsUnavailableWhenQualifiedEmployeeHasZeroCapacity() {
        when(capacities.findAllByServiceIdAndActiveTrue(SERVICE_ID))
                .thenReturn(List.of(capacity("employee-1", 0)));

        var slots = availability.getAvailability(SERVICE_ID, futureDate).slots();

        assertFalse(slots.isEmpty());
        for (var slot : slots) {
            assertFalse(slot.available());
            assertEquals(0, slot.availableCapacity());
        }
    }

    @Test
    void returnsSlotsAsUnavailableWhenThereAreNoQualifiedEmployees() {
        when(capacities.findAllByServiceIdAndActiveTrue(SERVICE_ID)).thenReturn(List.of());

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertFalse(result.slots().isEmpty());
        assertTrue(result.slots().stream().noneMatch(slot -> slot.available()));
        assertTrue(result.slots().stream().allMatch(slot -> slot.availableCapacity() == 0));
    }

    @Test
    void omitsPastDates() {
        LocalDate pastDate = FIXED_TODAY.minusDays(1);
        when(businessHours.findAllByDayOfWeekOrderByOpensAt(pastDate.getDayOfWeek()))
                .thenReturn(List.of(hours(pastDate.getDayOfWeek(), OPENS_AT, LocalTime.of(11, 0))));

        var result = availability.getAvailability(SERVICE_ID, pastDate);

        assertTrue(result.slots().isEmpty());
    }

    @Test
    void omitsElapsedTimesTodayUsingTheBusinessTimeZoneClock() {
        when(businessHours.findAllByDayOfWeekOrderByOpensAt(FIXED_TODAY.getDayOfWeek()))
                .thenReturn(List.of(hours(FIXED_TODAY.getDayOfWeek(), OPENS_AT, LocalTime.NOON)));

        var result = availability.getAvailability(SERVICE_ID, FIXED_TODAY);

        assertEquals(
                IntStream.rangeClosed(0, 8)
                        .mapToObj(index -> LocalTime.of(10, 50).plusMinutes(index * 5))
                        .toList(),
                result.slots().stream().map(slot -> slot.startsAt().toLocalTime()).toList());
    }

    @Test
    void blocksAppointmentsThatOverlapTheBreakOnlyOnFriday() {
        LocalDate friday = LocalDate.of(2030, 6, 7);
        LocalDate thursday = friday.minusDays(1);
        for (LocalDate date : List.of(thursday, friday)) {
            when(businessHours.findAllByDayOfWeekOrderByOpensAt(date.getDayOfWeek()))
                    .thenReturn(List.of(hours(date.getDayOfWeek(), OPENS_AT, LocalTime.of(17, 0))));
        }

        var fridaySlots = availability.getAvailability(SERVICE_ID, friday).slots();
        assertTrue(fridaySlots.stream().anyMatch(slot -> slot.startsAt().equals(friday.atTime(11, 30))));
        assertTrue(fridaySlots.stream().anyMatch(slot -> slot.startsAt().equals(friday.atTime(14, 0))));
        assertFalse(fridaySlots.stream().anyMatch(slot ->
                slot.startsAt().isBefore(friday.atTime(14, 0))
                        && slot.endsAt().isAfter(friday.atTime(LocalTime.NOON))));

        var thursdaySlots = availability.getAvailability(SERVICE_ID, thursday).slots();
        assertTrue(thursdaySlots.stream().anyMatch(slot ->
                slot.startsAt().equals(thursday.atTime(12, 5)) && slot.available()));
    }

    @Test
    void returnsNoSlotsWhenBusinessIsClosed() {
        when(businessHours.findAllByDayOfWeekOrderByOpensAt(futureDate.getDayOfWeek()))
                .thenReturn(List.of());

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertTrue(result.slots().isEmpty());
    }

    @Test
    void doesNotWrapSlotEndTimePastMidnight() {
        ReflectionTestUtils.setField(service, "maxDuration", 60);
        when(businessHours.findAllByDayOfWeekOrderByOpensAt(futureDate.getDayOfWeek()))
                .thenReturn(
                        List.of(
                                hours(
                                        futureDate.getDayOfWeek(),
                                        LocalTime.of(23, 0),
                                        LocalTime.of(23, 30))));

        var result = availability.getAvailability(SERVICE_ID, futureDate);

        assertTrue(result.slots().isEmpty());
    }

    @Test
    void rejectsInactiveOrUnknownServices() {
        when(services.findByIdAndActiveTrueAndMaxDurationIsNotNull(SERVICE_ID))
                .thenReturn(Optional.empty());

        assertThrows(
                ResponseStatusException.class,
                () -> availability.getAvailability(SERVICE_ID, futureDate));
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

    private static AppointmentBooking booking(
            String employeeId, LocalDateTime startsAt, LocalDateTime endsAt) {
        AppointmentBooking booking = entity(AppointmentBooking.class);
        ReflectionTestUtils.setField(booking, "employeeId", employeeId);
        ReflectionTestUtils.setField(booking, "startsAt", startsAt);
        ReflectionTestUtils.setField(booking, "endsAt", endsAt);
        return booking;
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

    @Test
    void serviceOptionsExposeRangeAndReserveMaximum() {
        service.setMinDuration(30);
        service.setMaxDuration(60);
        service.setSummary("Exterior hand wash");
        service.setDescription("A detailed exterior clean.");
        service.setInclusions(List.of("Rinse the vehicle"));
        when(services.findAllByActiveTrueAndMaxDurationIsNotNullOrderByNameAscIdAsc())
                .thenReturn(List.of(service));
        var option = availability.getServices().getFirst();
        assertEquals("Exterior hand wash", option.summary());
        assertEquals("A detailed exterior clean.", option.description());
        assertEquals(List.of("Rinse the vehicle"), option.inclusions());
        assertEquals(30, option.minDuration());
        assertEquals(60, option.maxDuration());
        assertEquals(60, option.durationMinutes());
        var result = availability.getAvailability(SERVICE_ID, futureDate);
        assertFalse(result.slots().isEmpty());
        result.slots()
                .forEach(
                        slot ->
                                assertEquals(
                                        60L,
                                        java.time.Duration.between(slot.startsAt(), slot.endsAt())
                                                .toMinutes()));
    }

    @Test
    void excludesCurrentAppointmentWhenCalculatingReschedulingAvailability() {
        AppointmentBooking currentBooking = booking(
                "employee-1",
                futureDate.atTime(9, 0),
                futureDate.atTime(9, 30));

        ReflectionTestUtils.setField(currentBooking, "id", 42L);

        when(appointments
                .findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        List.of("employee-1"),
                        futureDate.plusDays(1).atStartOfDay(),
                        futureDate.atStartOfDay(),
                        AppointmentStatus.CANCELLED))
                .thenReturn(List.of(currentBooking));

        var result = availability.getAvailability(
                SERVICE_ID,
                futureDate,
                42L);

        assertTrue(result.slots().getFirst().available());
        assertEquals(1, result.slots().getFirst().availableCapacity());
    }

    @Test
    void excludesOnlyTheAppointmentBeingRescheduled() {
        AppointmentBooking currentBooking = booking(
                "employee-1",
                futureDate.atTime(9, 0),
                futureDate.atTime(9, 30));

        ReflectionTestUtils.setField(currentBooking, "id", 42L);

        AppointmentBooking anotherBooking = booking(
                "employee-1",
                futureDate.atTime(9, 30),
                futureDate.atTime(10, 0));

        ReflectionTestUtils.setField(anotherBooking, "id", 43L);

        when(appointments
                .findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        List.of("employee-1"),
                        futureDate.plusDays(1).atStartOfDay(),
                        futureDate.atStartOfDay(),
                        AppointmentStatus.CANCELLED))
                .thenReturn(List.of(currentBooking, anotherBooking));

        var result = availability.getAvailability(
                SERVICE_ID,
                futureDate,
                42L);

        var originalSlot = result.slots().stream()
                .filter(slot -> slot.startsAt().equals(
                        futureDate.atTime(9, 0)))
                .findFirst()
                .orElseThrow();

        var occupiedSlot = result.slots().stream()
                .filter(slot -> slot.startsAt().equals(
                        futureDate.atTime(9, 30)))
                .findFirst()
                .orElseThrow();

        assertTrue(originalSlot.available());
        assertEquals(1, originalSlot.availableCapacity());

        assertFalse(occupiedSlot.available());
        assertEquals(0, occupiedSlot.availableCapacity());
    }

    @Test
    void normalAvailabilityStillIncludesAllExistingAppointments() {
        AppointmentBooking existingBooking = booking(
                "employee-1",
                futureDate.atTime(9, 0),
                futureDate.atTime(9, 30));

        ReflectionTestUtils.setField(existingBooking, "id", 42L);

        when(appointments
                .findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        List.of("employee-1"),
                        futureDate.plusDays(1).atStartOfDay(),
                        futureDate.atStartOfDay(),
                        AppointmentStatus.CANCELLED))
                .thenReturn(List.of(existingBooking));

        var result = availability.getAvailability(
                SERVICE_ID,
                futureDate);

        assertFalse(result.slots().getFirst().available());
        assertEquals(0, result.slots().getFirst().availableCapacity());
    }

    @Test
    void originalSlotBecomesAvailableAfterAppointmentIsRescheduled() {
        LocalDateTime originalStart = futureDate.atTime(9, 0);
        LocalDateTime originalEnd = futureDate.atTime(9, 30);

        LocalDateTime newStart = futureDate.atTime(10, 0);
        LocalDateTime newEnd = futureDate.atTime(10, 30);

        AppointmentBooking currentBooking = booking(
                "employee-1",
                originalStart,
                originalEnd);

        ReflectionTestUtils.setField(currentBooking, "id", 42L);

        when(appointments
                .findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
                        List.of("employee-1"),
                        futureDate.plusDays(1).atStartOfDay(),
                        futureDate.atStartOfDay(),
                        AppointmentStatus.CANCELLED))
                .thenReturn(List.of(currentBooking));

        var beforeRescheduling = availability.getAvailability(
                SERVICE_ID,
                futureDate);

        assertFalse(beforeRescheduling.slots().getFirst().available());

        currentBooking.reschedule(
                newStart,
                newEnd,
                "employee-1");

        var afterRescheduling = availability.getAvailability(
                SERVICE_ID,
                futureDate);

        var originalSlot = afterRescheduling.slots().stream()
                .filter(slot -> slot.startsAt().equals(originalStart))
                .findFirst()
                .orElseThrow();

        var newSlot = afterRescheduling.slots().stream()
                .filter(slot -> slot.startsAt().equals(newStart))
                .findFirst()
                .orElseThrow();

        assertTrue(originalSlot.available());
        assertEquals(1, originalSlot.availableCapacity());

        assertFalse(newSlot.available());
        assertEquals(0, newSlot.availableCapacity());
    }
}
