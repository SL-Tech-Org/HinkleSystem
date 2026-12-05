package org.sltech.hinkle.Customer.BusinessLayer;


import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;

@ExtendWith(MockitoExtension.class)
class CustomerServiceUnitTest {

    @InjectMocks
    CustomerServiceImpl customerService;

    @Mock
    CustomerRepository repository;

}