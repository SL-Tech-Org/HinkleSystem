package org.sltech.hinkle.Employee.DataAccessLayer;

import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Positive;
import lombok.*;
import org.sltech.hinkle.security.Role;

import java.util.UUID;

@Builder
@AllArgsConstructor
@NoArgsConstructor
@Getter
@Setter
@Entity
@Table(name = "employee")
public class Employee {
    @Id
    @Column(name = "employee_id", nullable = false)
    private UUID employeeId;

    @Column(name = "firebase_uid", nullable = false, unique = true)
    private String firebaseUid;

    @Column(nullable = false, length = 30)
    private String firstName;
    @Column(nullable = false, length = 30)
    private String lastName;
    private String phoneNumber;

    @Email
    private String email;

    @Enumerated(EnumType.STRING)
    private Role role;

    private boolean isOwner = false;

    private double hourlyRate;

}
