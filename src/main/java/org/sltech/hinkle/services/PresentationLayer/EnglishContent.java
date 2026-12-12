package org.sltech.hinkle.services.PresentationLayer;

import jakarta.validation.constraints.Size;
import lombok.Data;
import java.util.List;

@Data
public class EnglishContent {
    @Size(max = 255)
    private String name;
    @Size(max = 255)
    private String summary;
    @Size(max = 100000)
    private String description;
    @Size(max = 100)
    private List<@Size(max = 255) String> inclusions;
}
