package org.sltech.hinkle.appointment.BusinessLayer;

import org.sltech.hinkle.appointment.AppointmentStatus;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.appointment.DataAccessLayer.EmployeeServiceCapacity;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

public final class AppointmentCapacityPlanner {

    private AppointmentCapacityPlanner() {}

    public static int availableCapacity(
            UUID serviceId,
            LocalDateTime startsAt,
            LocalDateTime endsAt,
            List<AppointmentBooking> bookings,
            List<EmployeeServiceCapacity> activeCapacities,
            Set<String> requiredEmployeeIds
    ) {
        Map<UUID, Set<String>> eligibleByService = new HashMap<>();

        for (EmployeeServiceCapacity capacity : activeCapacities) {
            if (capacity.getCapacity() > 0) {
                eligibleByService
                        .computeIfAbsent(
                                capacity.getServiceId(),
                                ignored -> new HashSet<>())
                        .add(capacity.getEmployeeId());
            }
        }

        Set<String> eligibleEmployees = eligibleByService
                .getOrDefault(serviceId, Set.of());

        TimeRange requestedRange = new TimeRange(startsAt, endsAt);

        List<AppointmentBooking> relatedBookings =
                findRelatedBookings(bookings, requestedRange);

        if (!requiredEmployeeIds.isEmpty()) {
            if (!eligibleEmployees.containsAll(requiredEmployeeIds)) {
                return 0;
            }

            return canFit(
                    relatedBookings,
                    eligibleByService,
                    requestedRange,
                    eligibleEmployees,
                    requiredEmployeeIds,
                    1
            ) ? 1 : 0;
        }

        for (int count = eligibleEmployees.size(); count > 0; count--) {
            if (canFit(
                    relatedBookings,
                    eligibleByService,
                    requestedRange,
                    eligibleEmployees,
                    Set.of(),
                    count
            )) {
                return count;
            }
        }

        return 0;
    }

    private static boolean canFit(
            List<AppointmentBooking> bookings,
            Map<UUID, Set<String>> eligibleByService,
            TimeRange requestedRange,
            Set<String> eligibleEmployees,
            Set<String> requiredEmployeeIds,
            int requestedCount
    ) {
        Map<String, List<TimeRange>> occupied = new HashMap<>();
        List<PendingBooking> pending = new ArrayList<>();

        for (AppointmentBooking booking : bookings) {
            TimeRange range = new TimeRange(
                    booking.getStartsAt(),
                    booking.getEndsAt()
            );

            if (booking.isUnassigned()) {
                pending.add(new PendingBooking(
                        range,
                        eligibleByService.getOrDefault(
                                booking.getServiceId(),
                                Set.of()
                        )
                ));
            } else {
                for (String employeeId : booking.getAssignedEmployeeIds()) {
                    occupy(occupied, employeeId, range);
                }
            }
        }

        if (!requiredEmployeeIds.isEmpty()) {
            for (String employeeId : requiredEmployeeIds) {
                if (!isFree(occupied, employeeId, requestedRange)) {
                    return false;
                }

                occupy(occupied, employeeId, requestedRange);
            }
        } else {
            for (int i = 0; i < requestedCount; i++) {
                pending.add(new PendingBooking(
                        requestedRange,
                        eligibleEmployees
                ));
            }
        }

        pending.sort(
                Comparator.comparingInt(
                                (PendingBooking booking) ->
                                        booking.eligibleEmployees().size())
                        .thenComparing(booking ->
                                booking.range().startsAt())
        );

        return fitPendingBookings(pending, occupied, 0);
    }

    private static boolean fitPendingBookings(
            List<PendingBooking> pending,
            Map<String, List<TimeRange>> occupied,
            int index
    ) {
        if (index == pending.size()) {
            return true;
        }

        PendingBooking booking = pending.get(index);

        for (String employeeId : booking.eligibleEmployees()) {
            if (!isFree(occupied, employeeId, booking.range())) {
                continue;
            }

            List<TimeRange> employeeBookings = occupied
                    .computeIfAbsent(
                            employeeId,
                            ignored -> new ArrayList<>()
                    );

            employeeBookings.add(booking.range());

            if (fitPendingBookings(pending, occupied, index + 1)) {
                return true;
            }

            employeeBookings.removeLast();
        }

        return false;
    }

    private static List<AppointmentBooking> findRelatedBookings(List<AppointmentBooking> bookings, TimeRange requestedRange) {
        List<AppointmentBooking> remaining = new ArrayList<>(
                bookings.stream()
                        .filter(booking ->
                                booking.getStatus() != AppointmentStatus.CANCELLED)
                        .toList()
        );

        List<AppointmentBooking> related = new ArrayList<>();

        LocalDateTime startsAt = requestedRange.startsAt();
        LocalDateTime endsAt = requestedRange.endsAt();

        boolean changed;

        do {
            changed = false;

            Iterator<AppointmentBooking> iterator = remaining.iterator();

            while (iterator.hasNext()) {
                AppointmentBooking booking = iterator.next();

                if (booking.getStartsAt().isBefore(endsAt)
                        && booking.getEndsAt().isAfter(startsAt)) {

                    related.add(booking);
                    iterator.remove();

                    if (booking.getStartsAt().isBefore(startsAt)) {
                        startsAt = booking.getStartsAt();
                    }

                    if (booking.getEndsAt().isAfter(endsAt)) {
                        endsAt = booking.getEndsAt();
                    }

                    changed = true;
                }
            }
        } while (changed);

        return related;
    }

    private static boolean isFree(Map<String, List<TimeRange>> occupied, String employeeId, TimeRange requestedRange) {
        return occupied
                .getOrDefault(employeeId, List.of())
                .stream()
                .noneMatch(range -> range.overlaps(requestedRange));
    }

    private static void occupy(Map<String, List<TimeRange>> occupied, String employeeId, TimeRange range) {
        occupied.computeIfAbsent(
                employeeId,
                ignored -> new ArrayList<>()
        ).add(range);
    }

    private record PendingBooking(TimeRange range, Set<String> eligibleEmployees) {}

    private record TimeRange(LocalDateTime startsAt, LocalDateTime endsAt) {
        boolean overlaps(TimeRange other) {
            return startsAt.isBefore(other.endsAt())
                    && endsAt.isAfter(other.startsAt());
        }
    }
}