package org.sltech.hinkle.Customer.BusinessLayer.email;

public interface EmailVerificationConfirmationService {
    void confirmVerification(String token);
}
