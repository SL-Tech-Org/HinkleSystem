package org.sltech.hinkle.appointment.DataAccessLayer;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;
import org.sltech.hinkle.appointment.AppointmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AppointmentBookingRepository extends JpaRepository<AppointmentBooking, Long> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from AppointmentBooking a where a.id = :id")
    Optional<AppointmentBooking> findByIdForUpdate(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from AppointmentBooking a where a.endsAt <= :cutoff and a.status in :statuses")
    List<AppointmentBooking> findAllPastAppointmentsForUpdate(
            @Param("cutoff") LocalDateTime cutoff,
            @Param("statuses") Collection<AppointmentStatus> statuses);
    List<AppointmentBooking> findAllByCustomerIdOrderByStartsAtDesc(java.util.UUID customerId);

    List<AppointmentBooking> findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
            Collection<String> employeeIds,
            LocalDateTime before,
            LocalDateTime after,
            AppointmentStatus excludedStatus);

    List<AppointmentBooking> findAllByStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
            LocalDateTime rangeEnd,
            LocalDateTime rangeStart);

    List<AppointmentBooking> findAllByEmployeeIdAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
            String employeeId,
            LocalDateTime rangeEnd,
            LocalDateTime rangeStart);
    List<AppointmentBooking> findAllByVehicleId(UUID vehicleId);

    List<AppointmentBooking>
    findAllByAssignedEmployeeIdsContainingAndStartsAtLessThanAndEndsAtGreaterThanOrderByStartsAtAscIdAsc(
            String employeeId,
            LocalDateTime rangeEnd,
            LocalDateTime rangeStart);

    boolean
    existsByAssignedEmployeeIdsContainingAndStartsAtLessThanAndEndsAtGreaterThanAndIdNotAndStatusNot(
            String employeeId,
            LocalDateTime endsAt,
            LocalDateTime startsAt,
            Long appointmentId,
            AppointmentStatus excludedStatus);
}
