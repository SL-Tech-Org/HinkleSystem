package org.sltech.hinkle.schedule.PresentationLayer;

import org.springframework.web.bind.annotation.RestController;
import org.sltech.hinkle.schedule.BusinessLayer.ScheduleService;
import org.sltech.hinkle.schedule.BusinessLayer.View;
import org.sltech.hinkle.schedule.DataMapper.Details;
import org.sltech.hinkle.schedule.DataMapper.ScheduleView;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/schedules")
public class ScheduleController {
    private final ScheduleService scheduleService;

    public ScheduleController(ScheduleService scheduleService) {
        this.scheduleService = scheduleService;
    }

    @GetMapping("/me")
    public ScheduleView mine(
            Authentication user,
            @RequestParam(name = "date", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(name = "view", defaultValue = "WEEK") View view) {
        return scheduleService.view(user.getName(), false, date, view);
    }

    @GetMapping("/employees")
    public ScheduleView employees(
            Authentication user,
            @RequestParam(name = "date", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(name = "view", defaultValue = "WEEK") View view) {
        return scheduleService.view(user.getName(), true, date, view);
    }

    @GetMapping("/appointments/{id}")
    public Details details(Authentication user, @PathVariable("id") long id) {
        boolean owner = user.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_OWNER".equals(authority.getAuthority()));

        return scheduleService.details(user.getName(), owner, id);
    }
}