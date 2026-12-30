package org.sltech.hinkle.Customer.BusinessLayer.email;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerification;
import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerificationRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.Instant;
import java.util.Map;

@Service
public class EmailVerificationConfirmationServiceImpl
        implements EmailVerificationConfirmationService {

    private final CustomerEmailVerificationRepository repository;
    private final EmailVerificationTokenCodec tokenCodec;
    private final FirebaseAuth firebaseAuth;
    private final RestClient restClient;
    private final String firebaseApiKey;

    @Autowired
    public EmailVerificationConfirmationServiceImpl(
            CustomerEmailVerificationRepository repository,
            EmailVerificationTokenCodec tokenCodec,
            FirebaseAuth firebaseAuth,
            @Value("${firebase.web-api-key}") String firebaseApiKey
    ) {
        this(
                repository,
                tokenCodec,
                firebaseAuth,
                firebaseApiKey,
                createRestClient()
        );
    }

    EmailVerificationConfirmationServiceImpl(
            CustomerEmailVerificationRepository repository,
            EmailVerificationTokenCodec tokenCodec,
            FirebaseAuth firebaseAuth,
            String firebaseApiKey,
            RestClient restClient
    ) {
        this.repository = repository;
        this.tokenCodec = tokenCodec;
        this.firebaseAuth = firebaseAuth;
        this.firebaseApiKey = firebaseApiKey;
        this.restClient = restClient;
    }

    private static RestClient createRestClient() {

        SimpleClientHttpRequestFactory factory =
                new SimpleClientHttpRequestFactory();

        factory.setConnectTimeout(3000);
        factory.setReadTimeout(5000);

        return RestClient.builder()
                .baseUrl("https://identitytoolkit.googleapis.com/v1")
                .requestFactory(factory)
                .build();
    }

    @Override
    @Transactional
    public void confirmVerification(String token) {

        if (token == null || !token.matches("[A-Za-z0-9_-]{43}")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid verification token"
            );
        }

        CustomerEmailVerification verification =
                repository.findByTokenHash(tokenCodec.hashToken(token))
                        .orElseThrow(() -> new ResponseStatusException(
                                HttpStatus.BAD_REQUEST,
                                "Invalid verification link"
                        ));

        if (verification.getVerifiedAt() != null) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Verification link has already been used"
            );
        }

        checkExpiration(verification);

        UserRecord user = getFirebaseAccount(verification);

        checkExpiration(verification);

        if (!user.isEmailVerified()) {

            String encryptedCode = verification.getFirebaseActionCode();

            if (encryptedCode == null || encryptedCode.isBlank()) {
                throw new ResponseStatusException(
                        HttpStatus.GONE,
                        "Please request a new verification email"
                );
            }

            String actionCode;

            try {
                actionCode = tokenCodec.decryptActionCode(encryptedCode);
            } catch (RuntimeException exception) {
                throw new ResponseStatusException(
                        HttpStatus.GONE,
                        "Please request a new verification email"
                );
            }

            confirmWithFirebase(actionCode, verification);
        }

        UserRecord confirmedUser = getFirebaseAccount(verification);

        if (!confirmedUser.isEmailVerified()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Email verification could not be confirmed"
            );
        }

        verification.setVerifiedAt(Instant.now());
        verification.setFirebaseActionCode(null);

        repository.saveAndFlush(verification);
    }

    private void checkExpiration(
            CustomerEmailVerification verification
    ) {
        if (!Instant.now().isBefore(verification.getExpiresAt())) {
            throw new ResponseStatusException(
                    HttpStatus.GONE,
                    "Verification link has expired"
            );
        }
    }

    private UserRecord getFirebaseAccount(
            CustomerEmailVerification verification
    ) {
        try {
            UserRecord user =
                    firebaseAuth.getUser(verification.getFirebaseUid());

            Object role = user.getCustomClaims().get("role");

            if (user.isDisabled()
                    || !verification.getEmail().equalsIgnoreCase(user.getEmail())
                    || (role != null && !"CUSTOMER".equals(role))) {

                throw new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "Invalid verification account"
                );
            }

            return user;

        } catch (FirebaseAuthException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to retrieve Firebase account"
            );
        }
    }

    private void confirmWithFirebase(
            String actionCode,
            CustomerEmailVerification verification
    ) {
        if (firebaseApiKey == null || firebaseApiKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Firebase verification is not configured"
            );
        }

        try {
            Map<String, Object> response = restClient.post()
                    .uri(uriBuilder -> uriBuilder
                            .path("/accounts:update")
                            .queryParam("key", firebaseApiKey)
                            .build())
                    .body(Map.of("oobCode", actionCode))
                    .retrieve()
                    .body(new ParameterizedTypeReference<
                            Map<String, Object>>() {});

            if (response == null
                    || !verification.getFirebaseUid()
                    .equals(response.get("localId"))
                    || !(response.get("email") instanceof String email)
                    || !verification.getEmail().equalsIgnoreCase(email)) {

                throw new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Unexpected Firebase verification response"
                );
            }

        } catch (RestClientResponseException exception) {

            String response = exception.getResponseBodyAsString();

            if (response.contains("EXPIRED_OOB_CODE")
                    || response.contains("INVALID_OOB_CODE")) {

                throw new ResponseStatusException(
                        HttpStatus.GONE,
                        "Firebase verification link is no longer valid"
                );
            }

            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Firebase verification is temporarily unavailable"
            );

        } catch (RestClientException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to contact Firebase"
            );
        }
    }
}
