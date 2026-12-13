package org.sltech.hinkle.schedule.DataMapper;

public record Details(
        Entry appointment,
        CustomerDetails customer,
        VehicleDetails vehicle) {

}
