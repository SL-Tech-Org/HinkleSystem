package org.sltech.hinkle.services.ExceptionHandling;

import org.sltech.hinkle.services.PresentationLayer.ServiceController;
import org.springframework.http.*;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice(assignableTypes = ServiceController.class)
public class ServiceExceptionHandler {
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidationErrors(
            MethodArgumentNotValidException exception) {
        Map<String, String> errors = new LinkedHashMap<>();
        exception
                .getBindingResult()
                .getFieldErrors()
                .forEach(error -> errors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        exception
                .getBindingResult()
                .getGlobalErrors()
                .forEach(
                        error ->
                                errors.putIfAbsent(
                                        error.getObjectName(), error.getDefaultMessage()));
        return ResponseEntity.badRequest()
                .body(Map.of("status", 400, "message", "Validation failed", "errors", errors));
    }

//    @ExceptionHandler(HttpMessageNotReadableException.class)
//    public ResponseEntity<Map<String, Object>> handleInvalidJson() {
//        return ResponseEntity.badRequest()
//                .body(
//                        Map.of(
//                                "status",
//                                400,
//                                "message",
//                                "Invalid service request",
//                                "errors",
//                                Map.of(
//                                        "request",
//                                        "Check the required fields, vehicle type, cleaning method and numeric values.")));
//    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidJson(
            HttpMessageNotReadableException exception) {

        exception.printStackTrace();

        return ResponseEntity.badRequest()
                .body(Map.of(
                        "status", 400,
                        "message", "Invalid request body",
                        "details", exception.getMostSpecificCause().getMessage()
                ));
    }
}
