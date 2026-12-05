package org.sltech.hinkle.Customer.PresentationLayer;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record CustomerRegistrationRequest(String firstName,
                                          String lastName,
                                          @NotBlank @Pattern(regexp = "^[0-9 ().+-]{10,11}$") String phoneNumber) {
}
