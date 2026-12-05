package org.sltech.hinkle.Customer.DataAccessLayer;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CustomerRepository extends JpaRepository<Customer,UUID> {

    Optional<Customer> findCustomerByCustomerId(UUID customerId);
    Optional<Customer> findByFirebaseUid(String firebaseUid);

}
