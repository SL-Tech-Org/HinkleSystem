package org.sltech.hinkle.service.PresentationLayer;

import static org.junit.jupiter.api.Assertions.*;

import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;

import org.junit.jupiter.api.*;
import org.sltech.hinkle.services.DataAccessLayer.*;
import org.sltech.hinkle.services.PresentationLayer.*;

import java.math.BigDecimal;
import java.util.List;

class ServiceRequestModelTest {
    private ValidatorFactory factory;
    private ServiceRequestModel request;

    @BeforeEach
    void setup() {
        factory = Validation.buildDefaultValidatorFactory();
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

    @AfterEach
    void close() {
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
    void oversizedImageIsRejected() {
        request.setImageDataUrl("data:image/png;base64," + "A".repeat(1_400_000));
        assertFalse(valid());
    }

    @Test
    void validPngIsAccepted() throws Exception {
        var buffer = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(
                new java.awt.image.BufferedImage(2, 2, java.awt.image.BufferedImage.TYPE_INT_RGB),
                "png",
                buffer);
        request.setImageDataUrl(
                "data:image/png;base64,"
                        + java.util.Base64.getEncoder().encodeToString(buffer.toByteArray()));
        assertTrue(valid());
    }
}
