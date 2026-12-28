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
import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerificationRepository;

@Service
public class CustomerServiceImpl implements CustomerService{

    private final CustomerRepository repository;
    private final FirebaseAuth firebaseAuth;
    private static final String CUSTOMER_ROLE = "CUSTOMER";
    private final CustomerEmailVerificationRepository emailVerificationRepository;

    public CustomerServiceImpl(CustomerRepository repository, FirebaseAuth firebaseAuth, CustomerEmailVerificationRepository emailVerificationRepository) {
        this.repository = repository;
        this.firebaseAuth = firebaseAuth;
        this.emailVerificationRepository = emailVerificationRepository;
    }

    @Override
    public CustomerResponseDTO registerCustomer(
            String firebaseIdToken,
            CustomerRegistrationRequest request) {

        final FirebaseToken verifiedToken;
        final UserRecord firebaseUser;


        try {
            verifiedToken = firebaseAuth.verifyIdToken(firebaseIdToken, true);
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

        if (firebaseUser.isDisabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Account is disabled"
            );
        }

        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Firebase account has no email"
            );
        }

        if (!email.equalsIgnoreCase(verifiedToken.getEmail())) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please sign in again"
            );
        }

        if (!firebaseUser.isEmailVerified()
                || !verifiedToken.isEmailVerified()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Email verification is required"
            );
        }

        Map<String, Object> originalClaims =
                new HashMap<>(firebaseUser.getCustomClaims());
        Object currentRole = originalClaims.get("role");
        if (currentRole != null && !CUSTOMER_ROLE.equals(currentRole)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "Account already has a different role");
        }

        Customer customer = repository.findByFirebaseUid(uid).orElse(null);
        boolean needsSave = customer == null;

        if (needsSave && !emailVerificationRepository.existsByFirebaseUidAndEmailIgnoreCaseAndVerifiedAtIsNotNull(uid, email)) {

            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Email verification through Hinkle is required"
            );
        }

        if (needsSave) {
            customer = Customer.builder()
                    .customerId(UUID.randomUUID())
                    .firebaseUid(uid)
                    .firstName(request.firstName().trim())
                    .lastName(request.lastName().trim())
                    .phoneNumber(request.phoneNumber().trim())
                    .email(email)
                    .role(Role.CUSTOMER)
                    .build();

        }

        if (currentRole == null) {
            Map<String, Object> customerClaims = new HashMap<>(originalClaims);
            customerClaims.put("role", CUSTOMER_ROLE);
            try {
                // Assign Firebase access first so a role failure cannot leave a DB-only customer.
                firebaseAuth.setCustomUserClaims(uid, customerClaims);
            } catch (FirebaseAuthException exception) {
                throw new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Could not assign customer access; please retry");
            }
        }

        if (needsSave) {
            try {
                customer = repository.save(customer);
            } catch (RuntimeException saveException) {
                if (currentRole == null) {
                    try {
                        // Compensate for the Firebase update if the profile cannot be saved.
                        firebaseAuth.setCustomUserClaims(uid, originalClaims);
                    } catch (FirebaseAuthException rollbackException) {
                        saveException.addSuppressed(rollbackException);
                    }
                }
                throw new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Could not save customer profile; please retry",
                        saveException);
            }
        }
        return new CustomerResponseDTO(
                customer.getLastName(),
                customer.getFirstName(),
                customer.getEmail(),
                customer.getPhoneNumber());
    }


}
