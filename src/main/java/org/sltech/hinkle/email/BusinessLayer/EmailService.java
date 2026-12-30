package org.sltech.hinkle.email.BusinessLayer;

public interface EmailService {
    void sendEmail(
            String recipientEmail,
            String subject,
            String message
    );
}
