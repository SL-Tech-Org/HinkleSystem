package org.sltech.hinkle.Customer.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CustomerResponseDTO {

    String lastName;
    String firstName;
    String email;
    String phoneNumber;
}
