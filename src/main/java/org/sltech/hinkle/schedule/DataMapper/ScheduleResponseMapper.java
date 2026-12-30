package org.sltech.hinkle.schedule.DataMapper;

import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.appointment.DataAccessLayer.AppointmentBooking;
import org.sltech.hinkle.schedule.DataAccessLayer.Schedule;
import org.sltech.hinkle.schedule.PresentationLayer.AppointmentCustomerResponseModel;
import org.sltech.hinkle.schedule.PresentationLayer.AppointmentDetailsResponseModel;
import org.sltech.hinkle.schedule.PresentationLayer.AppointmentVehicleResponseModel;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleAppointmentResponseModel;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleServiceNameResponseModel;
import org.sltech.hinkle.schedule.PresentationLayer.ScheduleShiftResponseModel;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.vehicle.DataAccessLayer.Vehicle;
import org.springframework.stereotype.Component;

@Component
public class ScheduleResponseMapper {
    public ScheduleShiftResponseModel toShift(Schedule shift) {
        return new ScheduleShiftResponseModel(shift.getId(), shift.getEmployeeId(),
                shift.getStartsAt(), shift.getEndsAt());
    }

    public ScheduleAppointmentResponseModel toAppointment(AppointmentBooking booking, Service service, boolean conflict) {
        ScheduleServiceNameResponseModel serviceName =
                service == null
                        ? null
                        : new ScheduleServiceNameResponseModel(
                        service.getName(),
                        service.getEnglish() == null
                                ? null
                                : service.getEnglish().getName()
                );

        return new ScheduleAppointmentResponseModel(
                booking.getId(),
                booking.getAssignedEmployeeIds().stream()
                        .sorted()
                        .toList(),
                booking.getStartsAt(),
                booking.getEndsAt(),
                booking.getStatus(),
                serviceName,
                conflict
        );
    }

    public AppointmentDetailsResponseModel toDetails(
            AppointmentBooking booking, Service service, Customer customer, Vehicle vehicle) {
        AppointmentCustomerResponseModel customerDetails = customer == null ? null
                : new AppointmentCustomerResponseModel(customer.getFirstName(), customer.getLastName(),
                        customer.getEmail(), customer.getPhoneNumber());
        AppointmentVehicleResponseModel vehicleDetails = vehicle == null ? null
                : new AppointmentVehicleResponseModel(vehicle.getLabel(), vehicle.getVehicleType().name());

        return new AppointmentDetailsResponseModel(toAppointment(booking, service, false),
                customerDetails, vehicleDetails);
    }
}
