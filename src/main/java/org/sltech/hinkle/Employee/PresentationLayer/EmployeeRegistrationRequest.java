package org.sltech.hinkle.Employee.PresentationLayer;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record EmployeeRegistrationRequest(
        @NotBlank @Size(min = 2, max = 15)String firstName,
        @NotBlank @Size(min = 2, max = 15)String lastName,
        @NotBlank @Pattern(
                regexp = "^(?:\\+?1 ?)?[0-9]{3}-?[0-9]{3}-?[0-9]{4}$") String phoneNumber
) {
}
