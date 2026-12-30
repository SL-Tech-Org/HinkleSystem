package org.sltech.hinkle.Customer.DataAccessLayer.email;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Table(name = "customer_email_verification")
@Getter
@Setter
@NoArgsConstructor
public class CustomerEmailVerification {

    @Id
    @Column(name = "firebase_uid", length = 128, nullable = false)
    private String firebaseUid;

    @Column(nullable = false, length = 254)
    private String email;

    @Column(name = "token_hash", nullable = false,
            unique = true, length = 64)
    private String tokenHash;

    @Column(name = "firebase_action_code", columnDefinition = "TEXT")
    private String firebaseActionCode;

    @Column(name = "issued_at", nullable = false)
    private Instant issuedAt;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "verified_at")
    private Instant verifiedAt;
}
