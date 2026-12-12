package org.sltech.hinkle.services.BusinessLayer;

import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServicePrice;
import org.sltech.hinkle.services.PresentationLayer.EnglishContent;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Component
public class ServiceTranslation {
    private final RestClient client;

    public ServiceTranslation(@Value("${hinkle.translation.url:http://localhost:5000}") String url) {
        var factory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(Duration.ofSeconds(90));
        client = RestClient.builder().baseUrl(url).requestFactory(factory).build();
    }

    public EnglishContent generate(Service service, EnglishContent overrides) {
        var source = new ArrayList<String>();
        source.add(service.getName());
        source.add(service.getSummary());
        source.add(service.getDescription());
        source.addAll(service.getInclusions());
        int inclusionEnd = source.size();
        var customPrices = service.getServicePrices().stream().filter(ServicePrice::hasCustomPricingLabel).toList();
        customPrices.forEach(price -> source.add(price.getPricingType()));

        var pending = new ArrayList<String>();
        var result = new ArrayList<String>();
        for (int i = 0; i < source.size(); i++) {
            String manual = i < inclusionEnd
                    ? overrideAt(overrides, i)
                    : cleanOverride(customPrices.get(i - inclusionEnd).getEnglishPricingOverride());
            result.add(manual);
            if (manual == null) pending.add(source.get(i));
        }
        if (!pending.isEmpty()) {
            List<String> translated = translate(pending);
            int next = 0;
            for (int i = 0; i < result.size(); i++) {
                if (result.get(i) == null) result.set(i, translated.get(next++));
            }
        }
        var english = new EnglishContent();
        english.setName(result.get(0));
        english.setSummary(result.get(1));
        english.setDescription(result.get(2));
        english.setInclusions(List.copyOf(result.subList(3, inclusionEnd)));
        for (int i = 0; i < customPrices.size(); i++) {
            customPrices.get(i).setEnglishPricingLabel(result.get(inclusionEnd + i));
        }
        return english;
    }

    private String overrideAt(EnglishContent content, int index) {
        if (content == null) return null;
        String value = switch (index) {
            case 0 -> content.getName();
            case 1 -> content.getSummary();
            case 2 -> content.getDescription();
            default -> content.getInclusions() != null && index - 3 < content.getInclusions().size()
                    ? content.getInclusions().get(index - 3) : null;
        };
        return cleanOverride(value);
    }

    private String cleanOverride(String value) {
        return value == null || value.isBlank() ? null : value.strip();
    }

    private List<String> translate(List<String> text) {
        try {
            var response = client.post().uri("/translate")
                    .body(Map.of("q", text, "source", "fr", "target", "en", "format", "text"))
                    .retrieve().body(TranslationResponse.class);
            if (response == null || response.translatedText() == null
                    || response.translatedText().size() != text.size()
                    || response.translatedText().stream().anyMatch(s -> s == null || s.isBlank())) {
                throw new IllegalStateException("Incomplete translation response");
            }
            return response.translatedText();
        } catch (RuntimeException exception) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "English translation is unavailable. Please retry or enter all English fields.", exception);
        }
    }

    private record TranslationResponse(List<String> translatedText) {}
}
