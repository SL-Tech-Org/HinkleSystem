package org.sltech.hinkle.service.PresentationLayer;

import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.ExceptionHandling.ServiceExceptionHandler;
import org.sltech.hinkle.services.PresentationLayer.ServiceController;
import org.sltech.hinkle.services.PresentationLayer.ServiceRequestModel;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpStatus;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.validation.ObjectError;
import org.springframework.web.bind.MethodArgumentNotValidException;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ServiceExceptionHandlerTest {
    @Test
    void reportsGlobalErrorsAndKeepsTheFirstMessageForEachField() throws Exception {
        var binding = new BeanPropertyBindingResult(new ServiceRequestModel(), "service");
        binding.addError(new FieldError("service", "name", "Name is required"));
        binding.addError(new FieldError("service", "name", "Second name error"));
        binding.addError(new ObjectError("service", "The service details disagree"));
        var create = ServiceController.class.getMethod("createService", ServiceRequestModel.class);
        var exception = new MethodArgumentNotValidException(new MethodParameter(create, 0), binding);

        var response = new ServiceExceptionHandler().handleValidationErrors(exception);

        assertEquals(HttpStatus.BAD_REQUEST, response.getStatusCode());
        assertEquals(
                Map.of("status", 400, "message", "Validation failed", "errors",
                        Map.of("name", "Name is required", "service", "The service details disagree")),
                response.getBody());
    }
}
