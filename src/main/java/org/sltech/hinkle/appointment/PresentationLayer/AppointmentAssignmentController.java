package org.sltech.hinkle.appointment.PresentationLayer;

import jakarta.validation.Valid;
import org.sltech.hinkle.appointment.BusinessLayer.AppointmentAssignmentService;
import org.sltech.hinkle.appointment.dto.AppointmentAssignmentResponse;
import org.sltech.hinkle.appointment.dto.EmployeeAssignmentOption;
import org.sltech.hinkle.appointment.dto.UpdateAppointmentAssignmentsRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentAssignmentController {

    private final AppointmentAssignmentService assignments;

    public AppointmentAssignmentController(AppointmentAssignmentService assignments) {
        this.assignments = assignments;
    }

    @GetMapping("/{id}/employees")
    public List<EmployeeAssignmentOption> getEmployeeOptions(@PathVariable long id, Authentication user) {
        return assignments.getEmployeeOptions(id, user);
    }

    @PutMapping("/{id}/employees")
    public AppointmentAssignmentResponse updateAssignments(@PathVariable long id,
                                                           @Valid @RequestBody UpdateAppointmentAssignmentsRequest request,
                                                           Authentication user
    ) {
        return assignments.updateAssignments(id, request, user);
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handleAssignmentException(ResponseStatusException exception) {
        String message = exception.getReason() == null
                ? "Assignment request failed."
                : exception.getReason();

        return ResponseEntity
                .status(exception.getStatusCode())
                .body(Map.of("message", message));
    }
}