package org.sltech.hinkle.service.DataAccessLayer;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;

public class VehicleTypeTest {

    @Test
    void values_shouldReturnAllVehicleTypes() {
        VehicleType[] expected = {
            VehicleType.CAR, VehicleType.SUV, VehicleType.TRUCK, VehicleType.PICKUP_TRUCK
        };

        assertArrayEquals(expected, VehicleType.values());
    }

    @Test
    void valueOf_shouldReturnCorrectVehicleType() {
        assertEquals(VehicleType.CAR, VehicleType.valueOf("CAR"));
        assertEquals(VehicleType.SUV, VehicleType.valueOf("SUV"));
        assertEquals(VehicleType.TRUCK, VehicleType.valueOf("TRUCK"));
        assertEquals(VehicleType.PICKUP_TRUCK, VehicleType.valueOf("PICKUP_TRUCK"));
    }

    @Test
    void valueOf_whenInvalidType_shouldThrowException() {

        assertThrows(IllegalArgumentException.class, () -> VehicleType.valueOf("INVALID"));
    }
}
