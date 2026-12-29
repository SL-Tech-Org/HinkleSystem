package org.sltech.hinkle.Customer.PresentationLayer;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class EmailVerificationConfirmationRequestDTO {

    @NotBlank
    @Pattern(regexp = "^[A-Za-z0-9_-]{43}$")
    private String token;
}
