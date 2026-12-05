package org.sltech.hinkle.Customer.DataAccessLayer;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Email;
import lombok.*;
//import lombok.Data;
import org.checkerframework.common.aliasing.qual.Unique;
import org.sltech.hinkle.security.Role;
import org.springframework.stereotype.Indexed;

import java.util.UUID;

import static org.sltech.hinkle.security.Role.CUSTOMER;

//@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
@Getter
@Entity
@Table(name = "customer")
public class Customer {

    @Id
    @Column(name = "customer_id", nullable = false)
    private UUID customerId;

    @Column(name = "firebase_uid", nullable = false, unique = true)
    private String firebaseUid;
    private String firstName;
    private String lastName;
    private String phoneNumber;
    @Email
    private String email;
    private Role role;

}
