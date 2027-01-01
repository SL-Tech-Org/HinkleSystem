package org.sltech.hinkle.security;

import org.junit.jupiter.api.Test;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class PasswordRecoveryControllerTest {

    @Test
    void delegatesTheResetRequestWithoutReturningAccountInformation() {
        var service = mock(PasswordRecoveryService.class);
        var controller = new PasswordRecoveryController(service);

        controller.requestReset(new PasswordRecoveryController.Request("customer@example.com"), "fr");

        verify(service).sendResetLink("customer@example.com", "fr");
    }
}
