package org.sltech.hinkle.schedule.DataAccessLayer;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

import java.util.UUID;

@Getter
@Entity
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "schedules", uniqueConstraints = @UniqueConstraint(
        name = "uk_schedule_employee_time",
        columnNames = {"employee_id", "starts_at", "ends_at"}))
public class Schedule {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "employee_id", nullable = false, length = 160)
    private String employeeId;

    @Column(name = "starts_at", nullable = false)
    private LocalDateTime startsAt;

    @Column(name = "ends_at", nullable = false)
    private LocalDateTime endsAt;

    public Schedule(String employeeId, LocalDateTime startsAt, LocalDateTime endsAt) {
        if (employeeId == null || employeeId.isBlank()
                || startsAt == null || endsAt == null || !startsAt.isBefore(endsAt)) {
            throw new IllegalArgumentException("A staff ID and a valid shift interval are required.");
        }

        this.employeeId = employeeId;
        this.startsAt = startsAt;
        this.endsAt = endsAt;
    }
}