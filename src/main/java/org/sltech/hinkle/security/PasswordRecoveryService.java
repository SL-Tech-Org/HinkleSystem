package org.sltech.hinkle.security;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.sltech.hinkle.email.BusinessLayer.EmailService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;
import org.springframework.web.util.UriUtils;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Service
public class PasswordRecoveryService {

    private static final Logger log = LoggerFactory.getLogger(PasswordRecoveryService.class);
    private static final Duration COOLDOWN = Duration.ofMinutes(1);
    private static final int MAX_REQUESTS_PER_MINUTE = 60;

    private final FirebaseAuth firebaseAuth;
    private final EmailService emailService;
    private final String customerBaseUrl;
    private final String staffBaseUrl;
    private final Map<String, Instant> recent = new HashMap<>();
    private Instant windowStart = Instant.now();
    private int totalRequests;

    public PasswordRecoveryService(FirebaseAuth firebaseAuth, EmailService emailService,
                                   @Value("${hinkle.customer.base-url}") String customerBaseUrl,
                                   @Value("${hinkle.staff.base-url}") String staffBaseUrl) {
        this.firebaseAuth = firebaseAuth;
        this.emailService = emailService;
        this.customerBaseUrl = customerBaseUrl;
        this.staffBaseUrl = staffBaseUrl;
    }

    // The public endpoint returns the same response for unknown, disabled and eligible users.
    public void sendResetLink(String submittedEmail, String language) {
        String email = submittedEmail.trim().toLowerCase(java.util.Locale.ROOT);
        if (!allowRequest(email)) {
            return;
        }

        try {
            UserRecord user = firebaseAuth.getUserByEmail(email);
            if (user.isDisabled() || user.getEmail() == null) {
                return;
            }

            String firebaseLink = firebaseAuth.generatePasswordResetLink(user.getEmail());
            String code = UriComponentsBuilder.fromUriString(firebaseLink)
                    .build().getQueryParams().getFirst("oobCode");
            if (code == null || !code.matches("[A-Za-z0-9_-]+")) {
                return;
            }

            Object role = user.getCustomClaims().get("role");
            boolean staff = Role.EMPLOYEE.name().equals(role) || Role.OWNER.name().equals(role);
            URI base = resetBase(staff);
            if (base == null || !"https".equalsIgnoreCase(base.getScheme()) || base.getHost() == null
                    || base.getUserInfo() != null || base.getQuery() != null
                    || base.getFragment() != null || (base.getPath() != null
                    && !base.getPath().isEmpty() && !"/".equals(base.getPath()))) {
                log.warn("Password reset skipped: invalid base URL (staff={})", staff);
                return;
            }

            boolean english = "en".equalsIgnoreCase(language);
            String resetLink = base.toString().replaceAll("/$", "")
                    + "/reset-password?lang=" + (english ? "en" : "fr")
                    + "#oobCode=" + UriUtils.encode(code, StandardCharsets.UTF_8);
            String subject = english ? "Reset your Lave-Auto Kimber password"
                    : "Réinitialisez votre mot de passe Lave-Auto Kimber";
            String message = english
                    ? "Use this link to reset your password:\n\n" + resetLink
                      + "\n\nIf you did not request this, ignore this email."
                    : "Utilisez ce lien pour réinitialiser votre mot de passe :\n\n"
                      + resetLink + "\n\nSi vous n'avez pas fait cette demande, ignorez ce courriel.";
            emailService.sendEmail(user.getEmail(), subject, message);
        } catch (FirebaseAuthException | RuntimeException ignored) {
            // Do not reveal account existence or the mail provider's response.
        }
    }

    private URI resetBase(boolean staff) {
        try {
            return staff ? staffResetBase() : URI.create(customerBaseUrl);
        } catch (IllegalArgumentException invalidUrl) {
            return null;
        }
    }

    private URI staffResetBase() {
        if (!staffBaseUrl.isBlank()) {
            return URI.create(staffBaseUrl);
        }

        URI customerBase = URI.create(customerBaseUrl);
        String host = customerBase.getHost();
        if (host != null && host.matches("(preview-[1-3]\\.)?hinkle-customer\\.duckdns\\.org")) {
            return UriComponentsBuilder.fromUri(customerBase)
                    .host(host.replace("hinkle-customer", "hinkle-staff"))
                    .build(true).toUri();
        }
        return URI.create("");
    }

    private synchronized boolean allowRequest(String email) {
        Instant now = Instant.now();
        if (!windowStart.plus(COOLDOWN).isAfter(now)) {
            windowStart = now;
            totalRequests = 0;
        }
        recent.entrySet().removeIf(entry -> !entry.getValue().plus(COOLDOWN).isAfter(now));
        if (totalRequests >= MAX_REQUESTS_PER_MINUTE || recent.containsKey(email)) {
            return false;
        }
        recent.put(email, now);
        totalRequests++;
        return true;
    }
}
