package org.sltech.hinkle.Customer.PresentationLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Customer.BusinessLayer.CustomerService;

@ExtendWith(MockitoExtension.class)
class CustomerControllerUnitTest {

    @InjectMocks
    CustomerController customerController;

    @Mock
    CustomerService customerService;

    @BeforeEach
    void setUp() {
    }

}