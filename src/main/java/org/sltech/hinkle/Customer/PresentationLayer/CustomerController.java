package org.sltech.hinkle.Customer.PresentationLayer;

import jakarta.validation.Valid;
import org.sltech.hinkle.Customer.BusinessLayer.CustomerService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpHeaders;
import org.springframework.web.server.ResponseStatusException;
import reactor.core.publisher.Mono;

@RestController
@RequestMapping("api/customers")
public class CustomerController {

    private CustomerService customerService;

    private CustomerController(CustomerService customerService){
        this.customerService = customerService;
    }


    @PostMapping("/register")
    public CustomerResponseDTO register(
            @RequestHeader(HttpHeaders.AUTHORIZATION) String authorization,
            @Valid @RequestBody CustomerRegistrationRequest request) {

        String token = extractBearerToken(authorization);
        return customerService.registerCustomer(token, request);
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
