package org.sltech.hinkle.Customer.PresentationLayer;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class EmailValidationRequestDTO {

    @NotBlank
    @Email
    @Size(max = 254)
    private String email;
}
