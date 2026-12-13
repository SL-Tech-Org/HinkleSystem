package org.sltech.hinkle.vehicle.BusinessLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.security.OwnershipAuthorization;
import org.sltech.hinkle.security.Role;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;
import org.sltech.hinkle.vehicle.DataAccessLayer.Vehicle;
import org.sltech.hinkle.vehicle.DataAccessLayer.VehicleRepository;
import org.sltech.hinkle.vehicle.DataMapper.VehicleResponseMapper;
import org.sltech.hinkle.vehicle.PresentationLayer.VehicleRequestDTO;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class VehicleServiceUnitTest {
    private final VehicleRepository vehicles = mock(VehicleRepository.class);
    private final CustomerRepository customers = mock(CustomerRepository.class);
    private final OwnershipAuthorization auth = mock(OwnershipAuthorization.class);
    private final VehicleServiceImpl service = new VehicleServiceImpl(vehicles, customers, auth, new VehicleResponseMapper());
    private final Customer customer = Customer.builder().customerId(UUID.randomUUID())
            .firebaseUid("customer-a").role(Role.CUSTOMER).build();

    @BeforeEach
    void setup() {
        when(auth.requireCustomerUid()).thenReturn("customer-a");
        when(customers.findByFirebaseUid("customer-a")).thenReturn(Optional.of(customer));
    }

    @Test
    void addsToVerifiedCustomerAndTrimsLabel() {
        when(vehicles.saveAndFlush(any(Vehicle.class))).thenAnswer(invocation -> invocation.getArgument(0));
        var response = service.addVehicle(new VehicleRequestDTO("  My Civic  ", "CAR"));
        var saved = ArgumentCaptor.forClass(Vehicle.class);
        verify(vehicles).saveAndFlush(saved.capture());
        assertSame(customer, saved.getValue().getCustomer());
        assertEquals("My Civic", response.label());
        assertEquals(VehicleType.CAR, response.vehicleType());
    }

    @Test
    void invalidDataNeverReachesRepository() {
        for (var request : List.of(new VehicleRequestDTO("   ", "CAR"),
                new VehicleRequestDTO("x".repeat(101), "CAR"),
                new VehicleRequestDTO("Civic", null), new VehicleRequestDTO(null, "SUV"),
                new VehicleRequestDTO("Civic", "MINIVAN"), new VehicleRequestDTO("Civic", "0"))) {
            assertEquals(400, assertThrows(ResponseStatusException.class,
                    () -> service.addVehicle(request)).getStatusCode().value());
        }
        verifyNoInteractions(vehicles);
    }

    @Test
    void retrievesOnlyAuthenticatedCustomerVehicles() {
        when(vehicles.findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(customer.getCustomerId()))
                .thenReturn(List.of(new Vehicle(customer, "Family SUV", VehicleType.SUV)));
        var list = service.getMyVehicles();
        assertEquals(1, list.size());
        assertEquals("Family SUV", list.getFirst().label());
        verify(vehicles).findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(customer.getCustomerId());
    }

    @Test
    void editsOwnedVehicleAndRemovesItWithoutDeletingItsRecord() {
        UUID id = UUID.randomUUID();
        Vehicle vehicle = new Vehicle(customer, "Civic", VehicleType.CAR);
        when(vehicles.findByVehicleIdAndCustomer_CustomerIdAndActiveTrue(id, customer.getCustomerId()))
                .thenReturn(Optional.of(vehicle));
        when(vehicles.saveAndFlush(vehicle)).thenReturn(vehicle);

        var updated = service.updateVehicle(id, new VehicleRequestDTO("  Family SUV  ", "SUV"));
        assertEquals("Family SUV", updated.label());
        assertEquals(VehicleType.SUV, vehicle.getVehicleType());
        service.removeVehicle(id);
        assertFalse(vehicle.isActive());
        verify(vehicles, times(2)).saveAndFlush(vehicle);
        verify(vehicles, never()).delete(any());
    }

    @Test
    void otherCustomersAndInactiveVehiclesCannotBeEditedOrRemoved() {
        UUID id = UUID.randomUUID();
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> service.updateVehicle(id, new VehicleRequestDTO("Changed", "CAR"))).getStatusCode().value());
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> service.removeVehicle(id)).getStatusCode().value());
        verify(vehicles, never()).saveAndFlush(any());
    }

    @Test
    void unknownCustomerProfileIsNotCreatedImplicitly() {
        when(customers.findByFirebaseUid("customer-a")).thenReturn(Optional.empty());
        assertEquals(404, assertThrows(ResponseStatusException.class, service::getMyVehicles).getStatusCode().value());
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> service.addVehicle(new VehicleRequestDTO("Civic", "CAR"))).getStatusCode().value());
        verifyNoInteractions(vehicles);
    }

    @Test
    void unauthorizedIdentityCannotReadOrWrite() {
        when(auth.requireCustomerUid()).thenThrow(new AccessDeniedException("Customer authentication required"));
        assertThrows(AccessDeniedException.class, service::getMyVehicles);
        assertThrows(AccessDeniedException.class,
                () -> service.addVehicle(new VehicleRequestDTO("Civic", "CAR")));
        verifyNoInteractions(customers, vehicles);
    }
}
