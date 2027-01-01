package org.sltech.hinkle.schedule.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ScheduleResponseModel {
    private LocalDate today;
    private LocalDate selected;
    private LocalDate from;
    private LocalDate to;
    private String timeZone;
    private List<ScheduleShiftResponseModel> shifts;
    private List<ScheduleAppointmentResponseModel> appointments;
    private Map<String, String> staffNames;
}
