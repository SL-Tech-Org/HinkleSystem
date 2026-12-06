package org.sltech.hinkle.Customer.DataAccessLayer;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import lombok.*;
import org.sltech.hinkle.security.Role;
import java.util.UUID;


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
    @Enumerated(EnumType.STRING)
    private Role role;

}
