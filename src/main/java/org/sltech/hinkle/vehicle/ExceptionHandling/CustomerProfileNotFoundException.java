package org.sltech.hinkle.vehicle.ExceptionHandling;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

public class CustomerProfileNotFoundException extends ResponseStatusException {
    public CustomerProfileNotFoundException() {
        super(HttpStatus.NOT_FOUND, "Customer profile not found.");
    }
}
