package org.sltech.hinkle.Customer.BusinessLayer.email;

public interface EmailVerificationService {
    void sendVerificationEmail(
            String idToken,
            String language
    );
}
