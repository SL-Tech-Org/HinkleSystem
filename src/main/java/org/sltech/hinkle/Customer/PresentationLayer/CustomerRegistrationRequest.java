package org.sltech.hinkle.Customer.PresentationLayer;

public record CustomerRegistrationRequest(String firstName,
                                          String lastName,
                                          String phoneNumber) {
}
