package org.sltech.hinkle.vehicle.DataAccessLayer;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.security.Role;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest
@ActiveProfiles("test")
class VehicleRepositoryIntegrationTest {
    @Autowired CustomerRepository customers;
    @Autowired VehicleRepository vehicles;

    @Test
    void savesMultipleVehiclesAndReturnsOnlyTheSpecifiedOwner() {
        Customer a = customer();
        Customer b = customer();
        Vehicle civic = vehicles.saveAndFlush(new Vehicle(a, "Civic", VehicleType.CAR));
        vehicles.saveAndFlush(new Vehicle(a, "Family SUV", VehicleType.SUV));
        vehicles.saveAndFlush(new Vehicle(b, "Other truck", VehicleType.TRUCK));
        assertNotNull(civic.getVehicleId());
        var list = vehicles.findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(a.getCustomerId());
        assertEquals(2, list.size());
        assertEquals("Civic", list.getFirst().getLabel());
        assertEquals(VehicleType.SUV, list.getLast().getVehicleType());
        assertEquals(1, vehicles.findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(b.getCustomerId()).size());
        assertTrue(vehicles.findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(UUID.randomUUID()).isEmpty());
        civic.remove();
        vehicles.saveAndFlush(civic);
        assertTrue(vehicles.findByVehicleIdAndCustomer_CustomerIdAndActiveTrue(civic.getVehicleId(), a.getCustomerId()).isEmpty());
        assertEquals(1, vehicles.findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(a.getCustomerId()).size());
    }

    private Customer customer() {
        UUID id = UUID.randomUUID();
        return customers.saveAndFlush(Customer.builder().customerId(id).firebaseUid(id.toString())
                .firstName("Test").lastName("Customer").email(id + "@example.invalid")
                .role(Role.CUSTOMER).build());
    }
}
