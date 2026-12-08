package org.sltech.hinkle.Customer.PresentationLayer;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Customer.BusinessLayer.CustomerService;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CustomerControllerUnitTest {
    private static final CustomerRegistrationRequest REQUEST =
            new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555");

    @InjectMocks CustomerController customerController;
    @Mock CustomerService customerService;

    @Test
    void trimsBearerTokenAndReturnsTheRegistrationResult() {
        var expected = new CustomerResponseDTO("Lovelace", "Ada", "ada@example.com", "555-555-5555");
        when(customerService.registerCustomer("token-value", REQUEST)).thenReturn(expected);

        assertSame(expected, customerController.register("Bearer   token-value  ", REQUEST));
        verify(customerService).registerCustomer("token-value", REQUEST);
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {"Basic token-value", "Bearer", "Bearer   "})
    void rejectsMissingOrInvalidBearerTokens(String authorization) {
        var exception = assertThrows(ResponseStatusException.class,
                () -> customerController.register(authorization, REQUEST));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(customerService);
    }
}
