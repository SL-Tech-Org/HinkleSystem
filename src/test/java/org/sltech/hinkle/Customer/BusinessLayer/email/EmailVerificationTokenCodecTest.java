package org.sltech.hinkle.Customer.BusinessLayer.email;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class EmailVerificationTokenCodecTest {

    private EmailVerificationTokenCodec tokenCodec;

    @BeforeEach
    void setUp() {
        tokenCodec = new EmailVerificationTokenCodec(
                "test-only-encryption-key"
        );
    }

    @Test
    void shouldGenerateValidToken() {

        String token = tokenCodec.generateToken();

        assertNotNull(token);
        assertEquals(43, token.length());
        assertTrue(token.matches("[A-Za-z0-9_-]{43}"));
    }

    @Test
    void shouldGenerateDifferentTokens() {

        String firstToken = tokenCodec.generateToken();
        String secondToken = tokenCodec.generateToken();

        assertNotEquals(firstToken, secondToken);
    }

    @Test
    void shouldHashTokenConsistently() {

        String token = "test-verification-token";

        String firstHash = tokenCodec.hashToken(token);
        String secondHash = tokenCodec.hashToken(token);

        assertEquals(firstHash, secondHash);
        assertEquals(64, firstHash.length());
        assertNotEquals(token, firstHash);
    }

    @Test
    void shouldProduceDifferentHashesForDifferentTokens() {

        String firstHash = tokenCodec.hashToken("first-token");
        String secondHash = tokenCodec.hashToken("second-token");

        assertNotEquals(firstHash, secondHash);
    }

    @Test
    void shouldEncryptAndDecryptActionCode() {

        String actionCode = "firebase-test-action-code";

        String encryptedCode =
                tokenCodec.encryptActionCode(actionCode);

        assertNotEquals(actionCode, encryptedCode);
        assertEquals(
                actionCode,
                tokenCodec.decryptActionCode(encryptedCode)
        );
    }

    @Test
    void shouldProduceDifferentCiphertextsForSameActionCode() {

        String actionCode = "firebase-test-action-code";

        String firstEncrypted =
                tokenCodec.encryptActionCode(actionCode);

        String secondEncrypted =
                tokenCodec.encryptActionCode(actionCode);

        assertNotEquals(firstEncrypted, secondEncrypted);

        assertEquals(
                actionCode,
                tokenCodec.decryptActionCode(firstEncrypted)
        );

        assertEquals(
                actionCode,
                tokenCodec.decryptActionCode(secondEncrypted)
        );
    }

    @Test
    void shouldRejectDecryptionWithIncorrectKey() {

        String encryptedCode =
                tokenCodec.encryptActionCode("firebase-action-code");

        EmailVerificationTokenCodec incorrectCodec =
                new EmailVerificationTokenCodec("different-test-key");

        assertThrows(
                RuntimeException.class,
                () -> incorrectCodec.decryptActionCode(encryptedCode)
        );
    }

    @Test
    void shouldRejectMissingEncryptionKey() {

        EmailVerificationTokenCodec invalidCodec =
                new EmailVerificationTokenCodec("");

        assertThrows(
                IllegalStateException.class,
                () -> invalidCodec.encryptActionCode("action-code")
        );
    }
}