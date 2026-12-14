package org.sltech.hinkle.service.BusinessLayer;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.sltech.hinkle.services.BusinessLayer.ServiceTranslation;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServicePrice;
import org.sltech.hinkle.services.PresentationLayer.EnglishContent;
import org.springframework.web.server.ResponseStatusException;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.http.HttpStatus;

class ServiceTranslationTest {
    @Test
    void translatesOnlyMissingEnglishFieldsAndKeepsManualDescription() throws Exception {
        var requestBody = new AtomicReference<String>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/translate", exchange -> {
            requestBody.set(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] body = "{\"translatedText\":[\"Exterior wash\",\"Hand wash\",\"Clean the rims\",\"Per rim\"]}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        server.start();
        try {
            var service = source();
            var translatedPrice = new ServicePrice();
            translatedPrice.setPricingType("Par jante");
            service.addServicePrice(translatedPrice);
            var manualPrice = new ServicePrice();
            manualPrice.setPricingType("Par tapis");
            manualPrice.setEnglishPricingOverride("Per floor mat");
            service.addServicePrice(manualPrice);

            var overrides = new EnglishContent();
            overrides.setDescription("My carefully worded English description");
            var result = new ServiceTranslation("http://127.0.0.1:" + server.getAddress().getPort())
                    .generate(service, overrides);
            assertEquals("Exterior wash", result.getName());
            assertEquals(overrides.getDescription(), result.getDescription());
            assertEquals(List.of("Clean the rims"), result.getInclusions());
            assertEquals("Per rim", translatedPrice.getEnglishPricingLabel());
            assertEquals("Per floor mat", manualPrice.getEnglishPricingLabel());
            assertFalse(requestBody.get().contains("Par tapis"));
            assertFalse(requestBody.get().contains("Description française"));
            assertTrue(requestBody.get().contains("\"source\":\"fr\""));
            assertTrue(requestBody.get().contains("\"target\":\"en\""));
        } finally {
            server.stop(0);
        }
    }

    @Test
    void allowsFullyManualEnglishWithoutCallingTheTranslationServer() {
        var manual = new EnglishContent();
        manual.setName("Name");
        manual.setSummary("Summary");
        manual.setDescription("Description");
        manual.setInclusions(List.of("Inclusion"));
        var result = new ServiceTranslation("http://127.0.0.1:1").generate(source(), manual);
        assertEquals(manual, result);
    }

    @Test
    void reportsFailureWhenAutomaticTranslationIsUnavailable() {
        assertThrows(ResponseStatusException.class,
                () -> new ServiceTranslation("http://127.0.0.1:1").generate(source(), null));
    }

    private Service source() {
        var service = new Service();
        service.setName("Lavage extérieur");
        service.setSummary("Lavage à la main");
        service.setDescription("Description française");
        service.setInclusions(List.of("Nettoyer les jantes"));
        return service;
    }

    @ParameterizedTest
    @NullSource
    @ValueSource(strings = {
            "{}",
            "{\"translatedText\":[\"Wash\"]}",
            "{\"translatedText\":[\"Wash\",\"Summary\",\"Description\",null]}",
            "{\"translatedText\":[\"Wash\",\"Summary\",\"Description\",\"   \"]}"
    })
    void rejectsIncompleteTranslationResponses(String json) throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/translate", exchange -> {
            try {
                exchange.getRequestBody().readAllBytes();

                if (json == null) {
                    exchange.sendResponseHeaders(204, -1);
                } else {
                    byte[] body = json.getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(200, body.length);
                    exchange.getResponseBody().write(body);
                }
            } finally {
                exchange.close();
            }
        });
        server.start();

        try {
            var translator = new ServiceTranslation(
                    "http://127.0.0.1:" + server.getAddress().getPort());

            var error = assertThrows(ResponseStatusException.class,
                    () -> translator.generate(source(), null));

            assertEquals(HttpStatus.SERVICE_UNAVAILABLE, error.getStatusCode());
        } finally {
            server.stop(0);
        }
    }
}
