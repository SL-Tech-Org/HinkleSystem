package org.sltech.hinkle.Customer.DataAccessLayer;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.security.Role;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import java.util.UUID;
import org.springframework.test.context.ActiveProfiles;


import static org.junit.jupiter.api.Assertions.*;

@DataJpaTest
@ActiveProfiles("test")
class CustomerRepositoryIntegrationTest {

    @Autowired
    private CustomerRepository customerRepository;

    public Customer cust1 = new Customer(UUID.randomUUID(),"firebase-customer-123","Marwa","Lemon"
            ,"+1 438-9012-9010","maroumes12@hotmail.com", Role.CUSTOMER);

    public Customer cust2 = new Customer(UUID.randomUUID(),"firebase-customer-324","Arushi","Naik"
            ,"+1 438-2008-9010","arushiNaikii09@hotmail.com", Role.CUSTOMER);

    public Customer cust3 = new Customer(UUID.randomUUID(),"firebase-customer-324","Agnesa","Verenceanu"
            ,"+1 438-2008-2003","agnesaVeren9@hotmail.com", Role.CUSTOMER);

    @Test
    void findsCustomerByFirebaseUidAfterSaving() {
        Customer customer1= customerRepository.saveAndFlush(cust1);

        var result = customerRepository.findByFirebaseUid(customer1.getFirebaseUid());

        assertTrue(result.isPresent());
        assertEquals(cust1.getCustomerId(), result.orElseThrow().getCustomerId());
        assertEquals("maroumes12@hotmail.com", result.orElseThrow().getEmail());
    }

    @Test
    void returnsEmptyWhenFirebaseUidDoesNotExist() {
        assertTrue(customerRepository.findByFirebaseUid("unknown-uid").isEmpty());
    }

    @Test
    void firebaseUidMustBeUnique() {
        customerRepository.saveAndFlush(cust2);
        customerRepository.save(cust3);



        assertThrows(RuntimeException.class, customerRepository::flush);
    }


}