package org.sltech.hinkle.Customer.DataAccessLayer.email;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface CustomerEmailVerificationRepository
        extends JpaRepository<CustomerEmailVerification, String> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<CustomerEmailVerification> findByTokenHash(
            String tokenHash
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<CustomerEmailVerification> findByFirebaseUid(
            String firebaseUid
    );

    boolean existsByFirebaseUidAndEmailIgnoreCaseAndVerifiedAtIsNotNull(
            String firebaseUid,
            String email
    );
}
