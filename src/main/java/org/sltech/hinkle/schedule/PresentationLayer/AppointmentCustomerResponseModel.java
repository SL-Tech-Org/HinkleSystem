package org.sltech.hinkle.schedule.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AppointmentCustomerResponseModel {
    private String firstName;
    private String lastName;
    private String email;
    private String phoneNumber;
}
