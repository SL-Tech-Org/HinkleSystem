package org.sltech.hinkle.services.PresentationLayer;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.sltech.hinkle.services.DataAccessLayer.Service;

import lombok.Getter;
import lombok.Setter;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Getter
@Setter
public class ServiceUpdateRequestModel {
    @Valid
    private EnglishContent englishOverrides;
    private boolean autoTranslate;

    @Size(max = ServiceRequestModel.MAX_IMAGE_URL_LENGTH, message = "Service image cannot exceed 1 MB")
    private String imageDataUrl;
    private boolean removeImage;

    @AssertTrue(message = "Upload a valid JPG or PNG up to 1 MB and 4096 x 4096 pixels")
    public boolean isImageValid() {
        return ServiceRequestModel.isValidImageDataUrl(imageDataUrl);
    }

    @AssertTrue(message = "Choose either a replacement image or removal")
    public boolean isImageChangeValid() {
        return !removeImage || imageDataUrl == null;
    }

    @NotBlank(message = "Service summary is required")
    @Size(max = 255)
    private String summary;

    @NotBlank(message = "Service description is required")
    private String description;

    @Min(Service.MIN_DURATION_MINUTES)
    private Integer minDuration;

    @Min(Service.MIN_DURATION_MINUTES)
    private Integer maxDuration;

    @NotNull
    @Size(max = 100)
    private List<@NotBlank @Size(max = 255) String> inclusions = new ArrayList<>();

    @NotNull
    @Size(max = 12)
    private List<@NotNull @Valid ServicePriceRequestModel> prices = new ArrayList<>();

    @AssertTrue(message = "Provide both durations or leave both empty. Maximum must be at least the minimum.")
    public boolean isDurationRangeValid() {
        return minDuration == null ? maxDuration == null : maxDuration != null && maxDuration >= minDuration;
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
}
