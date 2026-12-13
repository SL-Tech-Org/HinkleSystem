package org.sltech.hinkle.schedule.BusinessLayer;

import org.sltech.hinkle.schedule.DataMapper.Details;
import org.sltech.hinkle.schedule.DataMapper.ScheduleView;

import java.time.LocalDate;

public interface ScheduleService {
    ScheduleView view(String uid, boolean allStaff, LocalDate date, View view);

    Details details(String uid, boolean owner, long id);
}