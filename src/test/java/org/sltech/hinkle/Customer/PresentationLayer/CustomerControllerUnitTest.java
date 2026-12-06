package org.sltech.hinkle.Customer.PresentationLayer;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.sltech.hinkle.Customer.BusinessLayer.CustomerService;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;
import org.springframework.http.HttpStatus;
import static org.junit.jupiter.api.Assertions.*;

@ExtendWith(MockitoExtension.class)
class CustomerControllerUnitTest {

    @InjectMocks
    CustomerController customerController;

    @Mock
    CustomerService customerService;

    @Test
    void extractsBearerTokenAndDelegatesRegistration() {
        var request = new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555");
        var expected = new CustomerResponseDTO("Lovelace", "Ada", "ada@example.com", "555-555-5555");
        when(customerService.registerCustomer("token-value", request)).thenReturn(expected);

        var response = customerController.register("Bearer token-value", request);

        assertSame(expected, response);
        verify(customerService).registerCustomer("token-value", request);
    }

    @Test
    void trimsWhitespaceAroundBearerToken() {
        var request = new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555");
        when(customerService.registerCustomer("token-value", request))
                .thenReturn(new CustomerResponseDTO());

        customerController.register("Bearer   token-value  ", request);

        verify(customerService).registerCustomer("token-value", request);
    }


    @Test
    void rejectsNullAuthorizationHeader() {
        assertUnauthorized(null);
        // Arrange
        var request = new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555");

        // Act
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> customerController.register(null, request));

        // Assert
        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(customerService);
    }

    @Test
    void rejectsNonBearerAuthorizationHeader() {
        assertUnauthorized("Basic token-value");
        // Arrange
        var request = new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555");

        // Act
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> customerController.register("Basic token-value", request));

        // Assert
        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(customerService);
    }

////    @Test
////    void rejectsBearerHeaderWithoutToken() {
////        assertUnauthorized("Bearer   ");
////    }
////    // Arrange
////    var request = new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555");
////
////    private void assertUnauthorized(String authorization) {
////        // Act
////        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
////                () -> customerController.register(authorization,
////                        new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555")));
////        () -> customerController.register("Bearer   ", request));
////
////        // Assert
////        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
////        verifyNoInteractions(customerService);
////    }
//    @Test
//    void rejectsBearerHeaderWithoutToken() {
//        assertUnauthorized("Bearer   ");
//    }

    private void assertUnauthorized(String authorization) {
        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> customerController.register(authorization,
                        new CustomerRegistrationRequest("Ada", "Lovelace", "555-555-5555")));

        assertEquals(HttpStatus.UNAUTHORIZED, exception.getStatusCode());
        verifyNoInteractions(customerService);
    }


}