package org.sltech.hinkle.appointment;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AppointmentBookingRepository extends JpaRepository<AppointmentBooking, Long> {
    List<AppointmentBooking> findAllByCustomerIdOrderByStartsAtDesc(java.util.UUID customerId);

    List<AppointmentBooking> findAllByEmployeeIdInAndStartsAtLessThanAndEndsAtGreaterThanAndStatusNot(
            Collection<String> employeeIds,
            LocalDateTime before,
            LocalDateTime after,
            AppointmentStatus excludedStatus);
}
