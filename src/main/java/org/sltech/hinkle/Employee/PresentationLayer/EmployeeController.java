package org.sltech.hinkle.Employee.PresentationLayer;

import lombok.Getter;

import org.sltech.hinkle.Employee.BusinessLayer.EmployeeService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@RestController
@RequestMapping("api/employees")
public class EmployeeController {

    private EmployeeService employeeService;

    public EmployeeController(EmployeeService employeeService) {
        this.employeeService = employeeService;
    }

@PostMapping("/register")
    public EmployeeResponseDTO registerEmployee(
            @RequestHeader(HttpHeaders.AUTHORIZATION) String ownerAuthorization,
            @RequestHeader("X-Employee-ID-Token") String employeeAuthorization,
            @Valid @RequestBody EmployeeRegistrationRequest request) {

        return employeeService.registerEmployee(
                extractBearerToken(ownerAuthorization),
                extractBearerToken(employeeAuthorization),
                request);
    }

    private String extractBearerToken(String authorization) {
        if (authorization == null
                || !authorization.regionMatches(true, 0, "Bearer ", 0, 7)
                || authorization.substring(7).isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Missing bearer token");
        }

        return authorization.substring(7).trim();
    }

    @GetMapping
    public List<EmployeeResponseDTO> getAllEmployees(){
        return employeeService.getAllEmployees();
    }


}
