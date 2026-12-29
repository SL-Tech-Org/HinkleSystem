package org.sltech.hinkle.email.BusinessLayer;

public interface EmailValidationRateLimiter {
    boolean tryAcquire(String ipAddress);
}
