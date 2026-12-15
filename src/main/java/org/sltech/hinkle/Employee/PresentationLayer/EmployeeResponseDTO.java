package org.sltech.hinkle.Employee.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@AllArgsConstructor
@NoArgsConstructor
@Setter
@Getter
public class EmployeeResponseDTO{

    String lastName;
    String firstName;
    String email;
    String phoneNumber;
}
