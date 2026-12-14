package org.sltech.hinkle.schedule.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ScheduleShiftResponseModel {
    private UUID id;
    private String employeeId;
    private LocalDateTime startsAt;
    private LocalDateTime endsAt;
}
