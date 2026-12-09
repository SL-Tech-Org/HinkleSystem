package org.sltech.hinkle.vehicle.BusinessLayer;

import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.security.OwnershipAuthorization;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;
import org.sltech.hinkle.vehicle.DataAccessLayer.Vehicle;
import org.sltech.hinkle.vehicle.DataAccessLayer.VehicleRepository;
import org.sltech.hinkle.vehicle.DataMapper.VehicleResponseMapper;
import org.sltech.hinkle.vehicle.ExceptionHandling.CustomerProfileNotFoundException;
import org.sltech.hinkle.vehicle.PresentationLayer.VehicleRequestDTO;
import org.sltech.hinkle.vehicle.PresentationLayer.VehicleResponseDTO;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class VehicleServiceImpl implements VehicleService {
    private final VehicleRepository vehicles;
    private final CustomerRepository customers;
    private final OwnershipAuthorization authorization;
    private final VehicleResponseMapper mapper;

    public VehicleServiceImpl(VehicleRepository vehicles, CustomerRepository customers,
                              OwnershipAuthorization authorization, VehicleResponseMapper mapper) {
        this.vehicles = vehicles;
        this.customers = customers;
        this.authorization = authorization;
        this.mapper = mapper;
    }

    @Override
    @Transactional
    public VehicleResponseDTO addVehicle(VehicleRequestDTO request) {
        Customer customer = currentCustomer();
        if (request == null || request.label() == null || request.label().isBlank()
                || request.label().length() > 100 || request.vehicleType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid vehicle information.");
        }
        VehicleType type;
        try {
            type = VehicleType.valueOf(request.vehicleType());
        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid vehicle type.");
        }
        // Never take the owner from a request body or URL.
        Vehicle vehicle = new Vehicle(customer, request.label().strip(), type);
        return mapper.toResponse(vehicles.saveAndFlush(vehicle));
    }

    @Override
    @Transactional(readOnly = true)
    public List<VehicleResponseDTO> getMyVehicles() {
        Customer customer = currentCustomer();
        return vehicles.findAllByCustomer_CustomerIdOrderByLabelAscVehicleIdAsc(customer.getCustomerId())
                .stream().map(mapper::toResponse).toList();
    }

    private Customer currentCustomer() {
        String uid = authorization.requireCustomerUid();
        return customers.findByFirebaseUid(uid).orElseThrow(CustomerProfileNotFoundException::new);
    }
}
