package org.sltech.hinkle.Employee.PresentationLayer;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.assertj.core.api.Assertions.assertThat;

class EmployeeRegistrationRequestValidationTest {

    private static ValidatorFactory validatorFactory;
    private static Validator validator;

    @BeforeAll
    static void createValidator() {
        // Build a Jakarta Bean Validation validator for the record annotations.
        validatorFactory = Validation.buildDefaultValidatorFactory();
        validator = validatorFactory.getValidator();
    }

    @AfterAll
    static void closeValidatorFactory() {
        // Release the validator resources after all tests finish.
        validatorFactory.close();
    }

    @Test
    void acceptsValidRequest() {
        // Arrange: names meet the 3–15 character rule and phone has 10 digits.
        EmployeeRegistrationRequest request = new EmployeeRegistrationRequest(
                "Ada",
                "Lovelace",
                "514-555-0100"
        );

        // Act: evaluate the record's validation annotations.
        Set<ConstraintViolation<EmployeeRegistrationRequest>> violations =
                validator.validate(request);

        // Assert: a valid request has no violations.
        assertThat(violations).isEmpty();
    }

    @Test
    void rejectsBlankFields() {
        // Arrange: all three fields are blank.
        EmployeeRegistrationRequest request = new EmployeeRegistrationRequest(
                " ",
                "",
                " "
        );

        // Act: validate the request.
        Set<ConstraintViolation<EmployeeRegistrationRequest>> violations =
                validator.validate(request);

        // Assert: each required field has at least one violation.
        assertThat(propertyNames(violations))
                .contains("firstName", "lastName", "phoneNumber");
    }

    @Test
    void rejectsNamesShorterThanTwoCharacters() {
        // Arrange: both names are shorter than the minimum length.
        EmployeeRegistrationRequest request = new EmployeeRegistrationRequest(
                "A",
                "L",
                "514-555-0100"
        );

        // Act + assert: both name fields violate @Size(min = 3).
        Set<ConstraintViolation<EmployeeRegistrationRequest>> violations =
                validator.validate(request);

        assertThat(propertyNames(violations))
                .contains("firstName", "lastName");
    }

    @Test
    void rejectsNamesLongerThanTwentyFiveCharacters() {
        // Arrange: both names exceed the maximum length.
        EmployeeRegistrationRequest request = new EmployeeRegistrationRequest(
                "AlexandertheGreatDontThinkSoPookieBear",
                "LonglastnamehereYeahhIminSpagnaaLolBibibou",
                "514-555-0100"
        );

        // Act + assert: both name fields violate @Size(max = 25).
        Set<ConstraintViolation<EmployeeRegistrationRequest>> violations =
                validator.validate(request);

        assertThat(propertyNames(violations))
                .contains("firstName", "lastName");
    }

    @Test
    void rejectsPhoneNumberWithTooFewDigits() {
        // Arrange: this phone number contains only nine digits.
        EmployeeRegistrationRequest request = new EmployeeRegistrationRequest(
                "Ada",
                "Lovelace",
                "514-555-010"
        );

        // Act + assert: the phone number violates the digit-count pattern.
        Set<ConstraintViolation<EmployeeRegistrationRequest>> violations =
                validator.validate(request);

        assertThat(propertyNames(violations)).contains("phoneNumber");
    }

    @Test
    void rejectsPhoneNumberWithTooManyDigits() {
        // Arrange: this phone number contains twelve digits.
        EmployeeRegistrationRequest request = new EmployeeRegistrationRequest(
                "Ada",
                "Lovelace",
                "514-555-01001999"
        );

        // Act + assert: the phone number violates the digit-count pattern.
        Set<ConstraintViolation<EmployeeRegistrationRequest>> violations =
                validator.validate(request);

        assertThat(propertyNames(violations)).contains("phoneNumber");
    }

    @Test
    void rejectsPhoneNumberWithLetters() {
        // Arrange: letters are not allowed by the phone-number pattern.
        EmployeeRegistrationRequest request = new EmployeeRegistrationRequest(
                "Ada",
                "Lovelace",
                "514-555-ABCD"
        );

        // Act + assert: the phone number violates @Pattern.
        Set<ConstraintViolation<EmployeeRegistrationRequest>> violations =
                validator.validate(request);

        assertThat(propertyNames(violations)).contains("phoneNumber");
    }

    // Convert violation property paths to names so each test can check
    // which request field failed validation.
    private Set<String> propertyNames(
            Set<ConstraintViolation<EmployeeRegistrationRequest>> violations
    ) {
        return violations.stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(java.util.stream.Collectors.toSet());
    }
}
