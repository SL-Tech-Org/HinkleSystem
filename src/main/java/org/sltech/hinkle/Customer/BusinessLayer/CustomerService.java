package org.sltech.hinkle.Customer.BusinessLayer;

import org.sltech.hinkle.Customer.PresentationLayer.CustomerRegistrationRequest;
import org.sltech.hinkle.Customer.PresentationLayer.CustomerResponseDTO;


public interface CustomerService {


    CustomerResponseDTO registerCustomer(
            String firebaseIdToken,
            CustomerRegistrationRequest request
    );


}
