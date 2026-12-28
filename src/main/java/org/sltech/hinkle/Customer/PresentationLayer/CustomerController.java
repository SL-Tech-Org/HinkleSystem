package org.sltech.hinkle.Customer.PresentationLayer;

import jakarta.validation.Valid;
import org.sltech.hinkle.Customer.BusinessLayer.CustomerService;
import org.sltech.hinkle.Customer.BusinessLayer.email.EmailVerificationService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.HttpHeaders;
import org.springframework.web.server.ResponseStatusException;
import org.sltech.hinkle.email.BusinessLayer.EmailValidationService;
import org.sltech.hinkle.email.BusinessLayer.EmailValidationRateLimiter;
import jakarta.servlet.http.HttpServletRequest;
import org.sltech.hinkle.Customer.BusinessLayer.email.EmailVerificationConfirmationService;

@RestController
@RequestMapping("api/customers")
public class CustomerController {

    private CustomerService customerService;
    private final EmailVerificationService emailVerificationService;
    private final EmailValidationService emailValidationService;
    private final EmailValidationRateLimiter emailValidationRateLimiter;
    private final EmailVerificationConfirmationService emailVerificationConfirmationService;

    public CustomerController(CustomerService customerService,
                              EmailVerificationService emailVerificationService,
                              EmailValidationService emailValidationService,
                              EmailValidationRateLimiter emailValidationRateLimiter,
                              EmailVerificationConfirmationService emailVerificationConfirmationService) {
        this.customerService = customerService;
        this.emailVerificationService = emailVerificationService;
        this.emailValidationService = emailValidationService;
        this.emailValidationRateLimiter = emailValidationRateLimiter;
        this.emailVerificationConfirmationService = emailVerificationConfirmationService;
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
    public void sendVerificationEmail(@RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String authorization,
                                      @RequestParam(defaultValue = "fr") String language, HttpServletRequest httpRequest
    ) {
        String token = extractBearerToken(authorization);

        if (!emailValidationRateLimiter.tryAcquire(
                httpRequest.getRemoteAddr())) {

            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many email verification requests. Please try again later."
            );
        }

        emailVerificationService.sendVerificationEmail(token, language);
    }

    private String extractBearerToken(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")
                || authorization.substring(7).isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Missing bearer token");
        }

        return authorization.substring(7).trim();
    }

    @PostMapping("/validate-email")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void validateEmail(@Valid @RequestBody EmailValidationRequestDTO request, HttpServletRequest httpRequest) {

        if (!emailValidationRateLimiter.tryAcquire(httpRequest.getRemoteAddr())) {
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many email validation requests. Please try again later."
            );
        }

        if (!emailValidationService.hasMailDomain(request.getEmail())) {
            throw new ResponseStatusException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Invalid email domain"
            );
        }
    }

    @PostMapping("/email-verification/confirm")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void confirmEmailVerification(
            @Valid @RequestBody
            EmailVerificationConfirmationRequestDTO request,
            HttpServletRequest httpRequest
    ) {

        if (!emailValidationRateLimiter.tryAcquire(
                httpRequest.getRemoteAddr())) {

            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Too many verification attempts"
            );
        }

        emailVerificationConfirmationService.confirmVerification(
                request.getToken()
        );
    }

}
