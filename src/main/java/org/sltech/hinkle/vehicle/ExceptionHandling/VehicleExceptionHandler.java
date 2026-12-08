package org.sltech.hinkle.vehicle.ExceptionHandling;

import org.sltech.hinkle.vehicle.PresentationLayer.VehicleController;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import java.util.LinkedHashMap;
import java.util.Map;

@RestControllerAdvice(assignableTypes = VehicleController.class)
public class VehicleExceptionHandler {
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
