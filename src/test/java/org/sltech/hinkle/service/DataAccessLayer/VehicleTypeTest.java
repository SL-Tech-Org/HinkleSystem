package org.sltech.hinkle.service.DataAccessLayer;


import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;

import static org.junit.jupiter.api.Assertions.*;

public class VehicleTypeTest {

    @Test
    void values_shouldReturnAllVehicleTypes() {

        VehicleType[] expected = {
                VehicleType.SMALL_CAR,
                VehicleType.SUV,
                VehicleType.TRUCK
        };

        assertArrayEquals(expected, VehicleType.values());
    }

    @Test
    void valueOf_shouldReturnCorrectVehicleType() {

        assertEquals(VehicleType.SMALL_CAR,
                VehicleType.valueOf("SMALL_CAR"));

        assertEquals(VehicleType.SUV,
                VehicleType.valueOf("SUV"));

        assertEquals(VehicleType.TRUCK,
                VehicleType.valueOf("TRUCK"));
    }

    @Test
    void valueOf_whenInvalidType_shouldThrowException() {

        assertThrows(
                IllegalArgumentException.class,
                () -> VehicleType.valueOf("INVALID")
        );
    }
}