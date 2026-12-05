package org.sltech.hinkle.Customer.BusinessLayer;

import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.PresentationLayer.CustomerRegistrationRequest;
import org.sltech.hinkle.Customer.PresentationLayer.CustomerResponseDTO;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.UUID;


public interface CustomerService {

    CustomerResponseDTO getAllCustomers();
    CustomerResponseDTO createCustomer(Customer customer);
    CustomerResponseDTO updateCustomer(UUID customerId);
    Void deleteCustomer(UUID customerId);
    CustomerResponseDTO registerCustomer(
            String firebaseIdToken,
            CustomerRegistrationRequest request
    );


}
