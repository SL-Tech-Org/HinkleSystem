package org.sltech.hinkle.service.PresentationLayer;

import static org.junit.jupiter.api.Assertions.*;

import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;

import org.junit.jupiter.api.*;
import org.sltech.hinkle.services.DataAccessLayer.*;
import org.sltech.hinkle.services.PresentationLayer.*;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.util.Base64;
import java.util.Set;
import java.util.stream.Collectors;

import javax.imageio.ImageIO;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import java.util.List;

class ServiceRequestModelTest {
    private static ValidatorFactory factory;
    private ServiceRequestModel request;

    @BeforeAll
    static void createValidatorFactory() {
        factory = Validation.buildDefaultValidatorFactory();
    }

    @BeforeEach
    void setup() {
        request =
                new ServiceRequestModel(
                        "Name",
                        "Summary",
                        "Description",
                        30,
                        60,
                        List.of("Wheel cleaning"),
                        List.of(price("4.00")),
                        null);
    }

    @AfterAll
    static void close() {
        factory.close();
    }

    private ServicePriceRequestModel price(String amount) {
        return new ServicePriceRequestModel(
                VehicleType.CAR, MethodType.BY_HAND, "Per rim", new BigDecimal(amount), "CAD");
    }

    private boolean valid() {
        return factory.getValidator().validate(request).isEmpty();
    }

    @Test
    void validAndZeroAreAccepted() {
        assertTrue(valid());
        request.setPrices(List.of(price("0.00")));
        assertTrue(valid());
    }

    @Test
    void blankNameIsRejected() {
        request.setName(" ");
        assertFalse(valid());
    }

    @Test
    void missingSummaryIsRejected() {
        request.setSummary(null);
        assertFalse(valid());
    }

    @Test
    void blankDescriptionIsRejected() {
        request.setDescription(" ");
        assertFalse(valid());
    }

    @Test
    void missingDurationIsRejected() {
        request.setMinDuration(null);
        assertFalse(valid());
    }

    @Test
    void negativeDurationIsRejected() {
        request.setMinDuration(-1);
        assertFalse(valid());
    }

    @Test
    void reversedRangeIsRejected() {
        request.setMaxDuration(20);
        assertFalse(valid());
    }

    @Test
    void equalDurationsAreAccepted() {
        request.setMaxDuration(30);
        assertTrue(valid());
    }

    @Test
    void negativePriceIsRejected() {
        request.setPrices(List.of(price("-1.00")));
        assertFalse(valid());
    }

    @Test
    void excessPrecisionIsRejected() {
        request.setPrices(List.of(price("1.001")));
        assertFalse(valid());
    }

    @Test
    void missingPricesAreRejected() {
        request.setPrices(List.of());
        assertFalse(valid());
    }

    @Test
    void duplicatePricesAreRejected() {
        request.setPrices(List.of(price("4"), price("5")));
        assertFalse(valid());
    }

    @Test
    void nullPriceIsRejected() {
        request.setPrices(java.util.Collections.singletonList(null));
        assertFalse(valid());
    }

    @Test
    void unsupportedCurrencyIsRejected() {
        var p = price("4");
        p.setCurrency("USD");
        request.setPrices(List.of(p));
        assertFalse(valid());
    }

    @Test
    void blankInclusionIsRejected() {
        request.setInclusions(List.of(" "));
        assertFalse(valid());
    }

    @Test
    void fakePngIsRejected() {
        request.setImageDataUrl("data:image/png;base64,YWJj");
        assertFalse(valid());
    }

    @Test
    void unsupportedImageIsRejected() {
        request.setImageDataUrl("data:image/svg+xml;base64,YWJj");
        assertFalse(valid());
    }

    @Test
    void updateRejectsInvalidReplacementAndConflictingRemoval() {
        var update = new ServiceUpdateRequestModel();
        update.setSummary("Summary");
        update.setDescription("Description");
        update.setInclusions(List.of());
        update.setPrices(List.of());
        assertTrue(factory.getValidator().validate(update).isEmpty());

        update.setImageDataUrl("data:image/svg+xml;base64,YWJj");
        assertTrue(factory.getValidator().validate(update).stream()
                .anyMatch(v -> v.getPropertyPath().toString().equals("imageValid")));

        update.setImageDataUrl(null);
        update.setRemoveImage(true);
        assertTrue(factory.getValidator().validate(update).isEmpty());

        update.setImageDataUrl("anything");
        assertTrue(factory.getValidator().validate(update).stream()
                .anyMatch(v -> v.getPropertyPath().toString().equals("imageChangeValid")));
    }

    @Test
    void oversizedImageIsRejected() {
        request.setImageDataUrl("data:image/png;base64," + "A".repeat(1_400_000));
        assertFalse(valid());
    }

    @Test
    void missingMaximumDurationOnlyReportsTheRequiredField() {
        request.setMaxDuration(null);
        assertEquals(Set.of("maxDuration"), invalidProperties());
    }

    @Test
    void nullPriceListOnlyReportsTheRequiredField() {
        request.setPrices(null);
        assertEquals(Set.of("prices"), invalidProperties());
    }

    @Test
    void reportsIncompletePriceEntriesWithoutTreatingThemAsDuplicates() {
        var missingVehicle = price("4");
        missingVehicle.setVehicleType(null);
        var missingMethod = price("5");
        missingMethod.setMethodType(null);
        request.setPrices(List.of(missingVehicle, missingMethod));

        assertEquals(Set.of("prices[0].vehicleType", "prices[1].methodType"), invalidProperties());
    }

    @ParameterizedTest
    @ValueSource(strings = {"png", "jpeg"})
    void acceptsDecodableImages(String format) throws IOException {
        request.setImageDataUrl(encodedImage(format, 2, 2));
        assertTrue(valid());
    }

    @ParameterizedTest
    @ValueSource(strings = {"data:image/png;base64,", "data:image/png;base64,!", "data:image/png;base64,iVBORw0KGgo="})
    void rejectsEmptyOrCorruptImageData(String dataUrl) {
        request.setImageDataUrl(dataUrl);
        assertEquals(Set.of("imageValid"), invalidProperties());
    }

    @Test
    void rejectsImageWhenItsDeclaredTypeDiffersFromItsContents() throws IOException {
        request.setImageDataUrl(encodedImage("png", 2, 2).replace("image/png", "image/jpeg"));
        assertEquals(Set.of("imageValid"), invalidProperties());
    }

    @Test
    void rejectsDecodedFileOverOneMiBEvenWithinTheEncodedLengthLimit() {
        byte[] bytes = new byte[1024 * 1024 + 1];
        request.setImageDataUrl("data:image/jpeg;base64," + Base64.getEncoder().encodeToString(bytes));
        assertEquals(Set.of("imageValid"), invalidProperties());
    }

    @ParameterizedTest
    @ValueSource(booleans = {true, false})
    void rejectsEitherDimensionOver4096(boolean tooWide) throws IOException {
        request.setImageDataUrl(encodedImage("png", tooWide ? 4097 : 1, tooWide ? 1 : 4097));
        assertEquals(Set.of("imageValid"), invalidProperties());
    }

    private Set<String> invalidProperties() {
        return factory.getValidator().validate(request).stream()
                .map(violation -> violation.getPropertyPath().toString())
                .collect(Collectors.toSet());
    }

    private static String encodedImage(String format, int width, int height) throws IOException {
        var image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        var bytes = new ByteArrayOutputStream();
        assertTrue(ImageIO.write(image, format, bytes));
        return "data:image/" + format + ";base64," + Base64.getEncoder().encodeToString(bytes.toByteArray());
    }
}
