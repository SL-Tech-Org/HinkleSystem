package org.sltech.hinkle.Customer.BusinessLayer.email;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.encrypt.AesGcmBytesEncryptor;
import org.springframework.security.crypto.keygen.KeyGenerators;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

@Component
public class EmailVerificationTokenCodec {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final String encryptionKey;

    public EmailVerificationTokenCodec(@Value("${hinkle.email-verification.encryption-key}") String encryptionKey) {
        this.encryptionKey = encryptionKey;
    }

    public String generateToken() {
        byte[] bytes = new byte[32];

        RANDOM.nextBytes(bytes);

        return Base64.getUrlEncoder()
                .withoutPadding()
                .encodeToString(bytes);
    }

    public String hashToken(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");

            byte[] hash = digest.digest(token.getBytes(StandardCharsets.UTF_8));

            return HexFormat.of().formatHex(hash);

        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    public String encryptActionCode(String actionCode) {
        checkEncryptionKey();

        String salt = KeyGenerators.string().generateKey();

        byte[] encrypted = AesGcmBytesEncryptor
                .withPassword(encryptionKey, salt)
                .build()
                .encrypt(actionCode.getBytes(StandardCharsets.UTF_8));

        return salt + ":" + HexFormat.of().formatHex(encrypted);
    }

    public String decryptActionCode(String encryptedActionCode) {
        checkEncryptionKey();

        String[] parts = encryptedActionCode.split(":", 2);

        byte[] decrypted = AesGcmBytesEncryptor
                .withPassword(encryptionKey, parts[0])
                .build()
                .decrypt(HexFormat.of().parseHex(parts[1]));

        return new String(decrypted, StandardCharsets.UTF_8);
    }

    private void checkEncryptionKey() {
        if (encryptionKey == null || encryptionKey.isBlank()) {
            throw new IllegalStateException("Email verification encryption key is missing");
        }
    }
}
