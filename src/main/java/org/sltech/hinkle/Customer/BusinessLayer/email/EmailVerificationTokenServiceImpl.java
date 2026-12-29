package org.sltech.hinkle.Customer.BusinessLayer.email;

import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerification;
import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerificationRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.util.UriUtils;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Service
public class EmailVerificationTokenServiceImpl
        implements EmailVerificationTokenService {

    private final CustomerEmailVerificationRepository repository;
    private final EmailVerificationTokenCodec tokenCodec;

    private final String customerBaseUrl;
    private final int expiryMinutes;

    public EmailVerificationTokenServiceImpl(
            CustomerEmailVerificationRepository repository,
            EmailVerificationTokenCodec tokenCodec,
            @Value("${hinkle.customer.base-url}") String customerBaseUrl,
            @Value("${hinkle.email-verification.expiry-minutes}") int expiryMinutes
    ) {
        this.repository = repository;
        this.tokenCodec = tokenCodec;
        this.customerBaseUrl = customerBaseUrl;
        this.expiryMinutes = expiryMinutes;
    }

    @Override
    @Transactional
    public String createVerificationLink(String firebaseUid, String email, String firebaseLink, String language) {
        String baseUrl = validateBaseUrl();

        String actionCode = firebaseLink == null
                ? null
                : extractActionCode(firebaseLink);

        CustomerEmailVerification verification = repository.findByFirebaseUid(firebaseUid).orElseGet(CustomerEmailVerification::new);

        if (verification.getVerifiedAt() != null
                && email.equalsIgnoreCase(verification.getEmail())) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email is already verified"
            );
        }

        String token = tokenCodec.generateToken();

        Instant now = Instant.now();

        verification.setFirebaseUid(firebaseUid);
        verification.setEmail(email);
        verification.setTokenHash(tokenCodec.hashToken(token));

        verification.setFirebaseActionCode(actionCode == null
                        ? null
                        : tokenCodec.encryptActionCode(actionCode)
        );

        verification.setIssuedAt(now);
        verification.setExpiresAt(now.plus(expiryMinutes, ChronoUnit.MINUTES));
        verification.setVerifiedAt(null);

        repository.saveAndFlush(verification);

        String lang = "en".equalsIgnoreCase(language) ? "en" : "fr";

        return baseUrl + "/verify-email?lang=" + lang + "#token=" + token;
    }

    private String extractActionCode(String firebaseLink) {

        try {
            var parameters = UriComponentsBuilder
                    .fromUriString(firebaseLink)
                    .build()
                    .getQueryParams();

            String mode = parameters.getFirst("mode");
            String code = parameters.getFirst("oobCode");

            if (!"verifyEmail".equals(mode) || code == null || code.isBlank()) {

                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Invalid Firebase verification link");
            }

            return UriUtils.decode(
                    code,
                    StandardCharsets.UTF_8
            );

        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to process Firebase verification link"
            );
        }
    }

    private String validateBaseUrl() {

        try {
            URI uri = URI.create(customerBaseUrl);

            boolean secure = "https".equalsIgnoreCase(uri.getScheme());

            boolean local = "http".equalsIgnoreCase(uri.getScheme())
                    && ("localhost".equalsIgnoreCase(uri.getHost())
                    || "127.0.0.1".equals(uri.getHost()));

            String path = uri.getRawPath();

            if ((!secure && !local)
                    || uri.getHost() == null
                    || uri.getUserInfo() != null
                    || uri.getQuery() != null
                    || uri.getFragment() != null
                    || (path != null && !path.isEmpty()
                    && !"/".equals(path))
                    || expiryMinutes <= 0) {

                throw new IllegalArgumentException();
            }

            return customerBaseUrl.endsWith("/")
                    ? customerBaseUrl.substring(0, customerBaseUrl.length() - 1)
                    : customerBaseUrl;

        } catch (IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Invalid email verification configuration"
            );
        }
    }
}
