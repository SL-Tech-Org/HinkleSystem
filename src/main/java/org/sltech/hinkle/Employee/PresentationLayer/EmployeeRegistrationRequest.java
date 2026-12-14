package org.sltech.hinkle.Employee.PresentationLayer;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record EmployeeRegistrationRequest(
        @NotBlank @Size(min = 2, max = 25)String firstName,
        @NotBlank @Size(min = 2, max = 25)String lastName,
        @NotBlank @Pattern(
                regexp = "[0-9 ().+-]{10,}$") String phoneNumber
) {
}
