package org.sltech.hinkle.Customer.BusinessLayer.email;

public interface EmailVerificationTokenService {
    String createVerificationLink(
            String firebaseUid,
            String email,
            String firebaseLink,
            String language
    );
}
