package org.sltech.hinkle.Customer.BusinessLayer.email;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.auth.UserRecord;
import org.sltech.hinkle.email.BusinessLayer.EmailService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import org.sltech.hinkle.email.BusinessLayer.EmailValidationService;
import org.sltech.hinkle.Customer.DataAccessLayer.email.CustomerEmailVerificationRepository;
import org.springframework.beans.factory.annotation.Autowired;
import java.util.function.Supplier;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;

@Service
public class EmailVerificationServiceImpl implements EmailVerificationService {

    private final FirebaseAuth firebaseAuth;
    private final EmailService emailService;
    private final EmailValidationService emailValidationService;
    private final EmailVerificationTokenService emailVerificationTokenService;
    private final CustomerEmailVerificationRepository emailVerificationRepository;
    private final Supplier<Instant> currentTime;

    private final Map<String, Instant> lastSent = new HashMap<>();

    private static final long RESEND_COOLDOWN_SECONDS = 60;

    @Autowired
    public EmailVerificationServiceImpl(
            FirebaseAuth firebaseAuth,
            EmailService emailService,
            EmailValidationService emailValidationService,
            EmailVerificationTokenService emailVerificationTokenService,
            CustomerEmailVerificationRepository emailVerificationRepository
    ) {
        this(
                firebaseAuth,
                emailService,
                emailValidationService,
                emailVerificationTokenService,
                emailVerificationRepository,
                Instant::now
        );
    }

    EmailVerificationServiceImpl(
            FirebaseAuth firebaseAuth,
            EmailService emailService,
            EmailValidationService emailValidationService,
            EmailVerificationTokenService emailVerificationTokenService,
            CustomerEmailVerificationRepository emailVerificationRepository,
            Supplier<Instant> currentTime
    ) {
        this.firebaseAuth = firebaseAuth;
        this.emailService = emailService;
        this.emailValidationService = emailValidationService;
        this.emailVerificationTokenService = emailVerificationTokenService;
        this.emailVerificationRepository = emailVerificationRepository;
        this.currentTime = currentTime;
    }

    @Override
    public void sendVerificationEmail(
            String idToken,
            String language
    ) {
        FirebaseToken token;

        try {
            token = firebaseAuth.verifyIdToken(idToken, true);
        } catch (FirebaseAuthException | IllegalArgumentException exception) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Invalid Firebase ID token"
            );
        }

        UserRecord user;

        try {
            user = firebaseAuth.getUser(token.getUid());
        } catch (FirebaseAuthException exception) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to retrieve Firebase account"
            );
        }

        if (user.isDisabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Account is disabled"
            );
        }

        Object role = user.getCustomClaims().get("role");

        if (role != null && !"CUSTOMER".equals(role)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Invalid customer account"
            );
        }

        String email = user.getEmail();

        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Account has no email address"
            );
        }

        if (!email.equalsIgnoreCase(token.getEmail())) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Please sign in again"
            );
        }

        if (user.isEmailVerified() && ("CUSTOMER".equals(role)
                || emailVerificationRepository
                .existsByFirebaseUidAndEmailIgnoreCaseAndVerifiedAtIsNotNull(
                        user.getUid(), email
                ))) {
            return;
        }
        checkResendCooldown(user.getUid());

        if (!emailValidationService.hasMailDomain(email)) {
            throw new ResponseStatusException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "Invalid email domain"
            );
        }

        String firebaseLink = null;

        if (!user.isEmailVerified()) {
            try {
                firebaseLink = firebaseAuth.generateEmailVerificationLink(email);
            } catch (FirebaseAuthException exception) {
                throw new ResponseStatusException(
                        HttpStatus.SERVICE_UNAVAILABLE,
                        "Unable to generate verification link"
                );
            }
        }

        String verificationLink =
                emailVerificationTokenService.createVerificationLink(
                        user.getUid(),
                        email,
                        firebaseLink,
                        language
                );

        boolean english = "en".equalsIgnoreCase(language);

        String subject = english
                ? "Verify your Lave-Auto Kimber account"
                : "Vérifiez votre compte Lave-Auto Kimber";

        String message = english
                ? """
          Welcome to Lave-Auto Kimber!

          Please verify your email address using the link below:

          %s

          This verification link expires in 20 minutes.

          If you did not create this account, ignore this email.

          Lave-Auto Kimber
          """.formatted(verificationLink)
                : """
          Bienvenue chez Lave-Auto Kimber!

          Veuillez vérifier votre adresse courriel à l'aide du lien suivant :

          %s

          Ce lien de vérification expire dans 20 minutes.

          Si vous n'avez pas créé ce compte, ignorez ce courriel.

          Lave-Auto Kimber
          """.formatted(verificationLink);

        emailService.sendEmail(email, subject, message);
    }

    private synchronized void checkResendCooldown(String uid) {
        Instant now = currentTime.get();

        lastSent.entrySet().removeIf(entry ->
                !entry.getValue()
                        .plusSeconds(RESEND_COOLDOWN_SECONDS)
                        .isAfter(now)
        );

        if (lastSent.containsKey(uid)) {
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Please wait before requesting another email"
            );
        }

        if (lastSent.size() >= 10000) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Email service is temporarily busy"
            );
        }

        lastSent.put(uid, now);
    }
}
