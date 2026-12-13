package org.sltech.hinkle.schedule.DataMapper;

import java.time.LocalDate;
import java.util.List;

public record ScheduleView(
        LocalDate today,
        LocalDate selected,
        LocalDate from,
        LocalDate to,
        String timeZone,
        List<Shift> shifts,
        List<Entry> appointments) {}
