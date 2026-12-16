package org.sltech.hinkle.services.PresentationLayer;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.sltech.hinkle.services.DataAccessLayer.Service;

import lombok.*;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.*;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ServiceRequestModel {
    @Valid
    private EnglishContent englishOverrides;
    private boolean autoTranslate;

    private static final int MAX_IMAGE_BYTES = 1024 * 1024;
    static final int MAX_IMAGE_URL_LENGTH = 23 + 4 * ((MAX_IMAGE_BYTES + 2) / 3);

    @NotBlank(message = "Service name is required")
    @Size(max = 255)
    private String name;

    @NotBlank(message = "Service summary is required")
    @Size(max = 255)
    private String summary;

    @NotBlank(message = "Service description is required")
    private String description;

    @NotNull(message = "Minimum duration is required")
    @Min(Service.MIN_DURATION_MINUTES)
    private Integer minDuration;

    @NotNull(message = "Maximum duration is required")
    @Min(Service.MIN_DURATION_MINUTES)
    private Integer maxDuration;

    @NotNull
    @Size(max = 100)
    private List<@NotBlank @Size(max = 255) String> inclusions = new ArrayList<>();

    @NotEmpty(message = "At least one price is required")
    @Size(max = 12)
    private List<@NotNull @Valid ServicePriceRequestModel> prices = new ArrayList<>();

    @Size(max = MAX_IMAGE_URL_LENGTH, message = "Service image cannot exceed 1 MB")
    private String imageDataUrl;

    @AssertTrue(message = "Maximum duration must be greater than or equal to minimum duration")
    public boolean isDurationRangeValid() {
        return minDuration == null || maxDuration == null || maxDuration >= minDuration;
    }

    @AssertTrue(message = "Duplicate vehicle and method combination")
    public boolean isPriceCombinationUnique() {
        if (prices == null) return true;
        Set<String> seen = new HashSet<>();
        for (ServicePriceRequestModel price : prices) {
            if (price != null
                    && price.getVehicleType() != null
                    && price.getMethodType() != null
                    && !seen.add(
                            price.getVehicleType().name() + ":" + price.getMethodType().name()))
                return false;
        }
        return true;
    }

    @AssertTrue(message = "Upload a valid JPG or PNG up to 1 MB and 4096 x 4096 pixels")
    public boolean isImageValid() {
        return isValidImageDataUrl(imageDataUrl);
    }

    static boolean isValidImageDataUrl(String imageDataUrl) {
        if (imageDataUrl == null || imageDataUrl.length() > MAX_IMAGE_URL_LENGTH) return true;
        boolean png = imageDataUrl.startsWith("data:image/png;base64,");
        if (!png && !imageDataUrl.startsWith("data:image/jpeg;base64,")) return false;
        try {
            byte[] bytes =
                    Base64.getDecoder()
                            .decode(imageDataUrl.substring(imageDataUrl.indexOf(',') + 1));
            if (bytes.length == 0 || bytes.length > MAX_IMAGE_BYTES) return false;
            try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(bytes))) {
                var readers = ImageIO.getImageReaders(stream);
                if (!readers.hasNext()) return false;
                var reader = readers.next();
                try {
                    reader.setInput(stream, true, true);
                    if (!(png ? "PNG" : "JPEG").equalsIgnoreCase(reader.getFormatName())
                            || reader.getWidth(0) > 4096
                            || reader.getHeight(0) > 4096) {
                        return false;
                    }
                    reader.read(0);
                    return true;
                } finally {
                    reader.dispose();
                }
            }
        } catch (IOException | RuntimeException exception) {
            return false;
        }
    }

    public ServiceRequestModel(String name, String summary, String description,
            Integer minDuration, Integer maxDuration, List<String> inclusions,
            List<ServicePriceRequestModel> prices, String imageDataUrl) {
        this.name = name;
        this.summary = summary;
        this.description = description;
        this.minDuration = minDuration;
        this.maxDuration = maxDuration;
        this.inclusions = inclusions;
        this.prices = prices;
        this.imageDataUrl = imageDataUrl;
    }
}
