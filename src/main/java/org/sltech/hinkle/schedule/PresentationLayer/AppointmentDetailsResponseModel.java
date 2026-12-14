package org.sltech.hinkle.schedule.PresentationLayer;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AppointmentDetailsResponseModel {
    private ScheduleAppointmentResponseModel appointment;
    private AppointmentCustomerResponseModel customer;
    private AppointmentVehicleResponseModel vehicle;
}
