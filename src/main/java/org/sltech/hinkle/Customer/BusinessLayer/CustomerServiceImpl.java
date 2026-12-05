package org.sltech.hinkle.Customer.BusinessLayer;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.auth.UserRecord;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.Customer.PresentationLayer.CustomerRegistrationRequest;
import org.sltech.hinkle.Customer.PresentationLayer.CustomerResponseDTO;
import org.sltech.hinkle.security.Role;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

@Service
public class CustomerServiceImpl implements CustomerService{

    private final CustomerRepository repository;
    private final FirebaseAuth firebaseAuth;
    private static final String CUSTOMER_ROLE = "CUSTOMER";

    public CustomerServiceImpl(CustomerRepository repository, FirebaseAuth firebaseAuth) {
        this.repository = repository;
        this.firebaseAuth = firebaseAuth;
    }

    @Override
    public CustomerResponseDTO registerCustomer(
            String firebaseIdToken,
            CustomerRegistrationRequest request) {

        final FirebaseToken verifiedToken;
        final UserRecord firebaseUser;


        try {
            // "false" = don't check revocation (that check needs server credentials).
            // Put "true" back once everything works.
            verifiedToken = firebaseAuth.verifyIdToken(firebaseIdToken, false);
        } catch (FirebaseAuthException exception) {
            System.err.println("STEP 1 verifyIdToken FAILED: code="
                    + exception.getAuthErrorCode()
                    + ", message=" + exception.getMessage());
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED, "Invalid Firebase ID token");
        }

        try {
            firebaseUser = firebaseAuth.getUser(verifiedToken.getUid());
        } catch (FirebaseAuthException exception) {
            System.err.println("STEP 2 getUser FAILED: code="
                    + exception.getAuthErrorCode()
                    + ", message=" + exception.getMessage());
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE, "Could not verify account; please retry");
        }

        String uid = verifiedToken.getUid();
        String email = firebaseUser.getEmail();

        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Firebase account has no email");
        }

        Object currentRole = firebaseUser.getCustomClaims().get("role");
        if (currentRole != null && !CUSTOMER_ROLE.equals(currentRole)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Account already has a different role");
        }

        Customer customer = repository.findByFirebaseUid(uid).orElse(null);

        if (customer == null) {
            customer = Customer.builder()
                    .customerId(UUID.randomUUID())
                    .firebaseUid(uid)
                    .firstName(request.firstName().trim())
                    .lastName(request.lastName().trim())
                    .phoneNumber(request.phoneNumber().trim())
                    .email(email)
                    .role(Role.CUSTOMER)
                    .build();

            customer = repository.save(customer);
        }

        if (currentRole == null) {
            try {
                Map<String, Object> claims =
                        new HashMap<>(firebaseUser.getCustomClaims());
                claims.put("role", CUSTOMER_ROLE);
                firebaseAuth.setCustomUserClaims(uid, claims);
            } catch (FirebaseAuthException exception) {
                throw new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Could not assign customer access; please retry");

            }
        }

        return new CustomerResponseDTO(
                customer.getLastName(),
                customer.getFirstName(),
                customer.getEmail(),
                customer.getPhoneNumber());
    }


}
