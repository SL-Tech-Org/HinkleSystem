package org.sltech.hinkle.Customer.PresentationLayer;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;


public record CustomerRegistrationRequest(
        @NotBlank @Size(min = 3, max = 15)String firstName,
                                          @NotBlank @Size(min = 3, max = 15)String lastName,
        @NotBlank @Pattern(
                regexp = "^(?=(?:\\D*\\d){10,11}\\D*$)[0-9 ().+-]+$") String phoneNumber)  {
}
