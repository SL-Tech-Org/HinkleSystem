package org.sltech.hinkle.vehicle.ExceptionHandling;

import org.sltech.hinkle.vehicle.PresentationLayer.VehicleController;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice(assignableTypes = VehicleController.class)
public class VehicleExceptionHandler {
    @ExceptionHandler(CustomerProfileNotFoundException.class)
    public ResponseEntity<Map<String, Object>> missingProfile() {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of(
                "status", 404,
                "code", "CUSTOMER_PROFILE_MISSING",
                "message", "Please complete your customer profile."));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> validation(MethodArgumentNotValidException exception) {
        Map<String, String> errors = new LinkedHashMap<>();
        exception.getBindingResult().getFieldErrors().forEach(error ->
                errors.putIfAbsent(error.getField(), error.getDefaultMessage()));
        return ResponseEntity.badRequest().body(Map.of(
                "status", 400, "message", "Validation failed", "errors", errors));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, Object>> invalidJson() {
        return ResponseEntity.badRequest().body(Map.of(
                "status", 400, "message", "Invalid vehicle information.",
                "errors", Map.of("request", "Provide a valid label and vehicle type (Car, SUV, Truck or Pickup truck).")));
    }
}
