package org.sltech.hinkle.schedule;

import org.sltech.hinkle.schedule.PresentationLayer.AppointmentDetailsResponseModel;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleResponseModel;

import java.time.LocalDate;

public interface ScheduleService {
    ScheduleResponseModel view(String uid, boolean allStaff, LocalDate date, View view);

    AppointmentDetailsResponseModel details(String uid, boolean owner, long id);
}
