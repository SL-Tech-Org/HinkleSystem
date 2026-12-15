package org.sltech.hinkle.appointment.DataAccessLayer;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AppointmentStatusHistoryRepository extends JpaRepository<AppointmentStatusHistory, Long> {
    List<AppointmentStatusHistory> findAllByAppointmentIdOrderByAppointmentVersionAsc(Long appointmentId);
}
