package org.sltech.hinkle.appointment;

import java.time.DayOfWeek;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface BusinessHoursRepository extends JpaRepository<BusinessHours, Long> {
    List<BusinessHours> findAllByDayOfWeekOrderByOpensAt(DayOfWeek dayOfWeek);
}
