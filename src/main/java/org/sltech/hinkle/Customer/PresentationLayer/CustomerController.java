package org.sltech.hinkle.Customer.PresentationLayer;

import jakarta.validation.Valid;
import org.sltech.hinkle.Customer.BusinessLayer.CustomerService;
import org.sltech.hinkle.Customer.BusinessLayer.email.EmailVerificationService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpHeaders;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("api/customers")
public class CustomerController {

    private CustomerService customerService;
    private final EmailVerificationService emailVerificationService;

    private CustomerController(CustomerService customerService, EmailVerificationService emailVerificationService){
        this.customerService = customerService;
        this.emailVerificationService = emailVerificationService;
    }


    @PostMapping("/register")
    public CustomerResponseDTO register(
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization,
            @Valid @RequestBody CustomerRegistrationRequest request) {

        String token = extractBearerToken(authorization);
        return customerService.registerCustomer(token, request);
    }

    @PostMapping("/email-verification")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void sendVerificationEmail(
            @RequestHeader(
                    value = HttpHeaders.AUTHORIZATION,
                    required = false
            ) String authorization,
            @RequestParam(defaultValue = "fr") String language
    ) {
        String token = extractBearerToken(authorization);

        emailVerificationService.sendVerificationEmail(
                token,
                language
        );
    }

    private String extractBearerToken(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")
                || authorization.substring(7).isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Missing bearer token");
        }

        return authorization.substring(7).trim();
    }

}
