package org.sltech.hinkle.service.PresentationLayer;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;

import org.junit.jupiter.api.*;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.sltech.hinkle.services.DataAccessLayer.Service;
import org.sltech.hinkle.services.DataAccessLayer.ServiceRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.net.URI;
import java.net.http.*;
import java.util.*;

@SpringBootTest(
        webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        useMainMethod = SpringBootTest.UseMainMethod.ALWAYS)
@ActiveProfiles("test")
class ServiceCreationIntegrationTest {
    @LocalServerPort int port;
    @MockitoBean FirebaseAuth firebaseAuth;
    @Autowired ServiceRepository repository;
    @Autowired JdbcTemplate jdbc;
    private final HttpClient client = HttpClient.newHttpClient();
    private String name;

    @BeforeEach
    void setup() throws Exception {
        name = "SLH-19 integration " + UUID.randomUUID();
        for (String role : List.of("OWNER", "EMPLOYEE", "CUSTOMER")) {
            FirebaseToken token = mock(FirebaseToken.class);
            when(token.getUid()).thenReturn("test-" + role);
            when(token.getClaims()).thenReturn(Map.of("role", role));
            if ("CUSTOMER".equals(role)) {
                when(token.isEmailVerified()).thenReturn(true);
            }
            when(firebaseAuth.verifyIdToken(role)).thenReturn(token);
        }
    }

    @AfterEach
    void cleanup() {
        repository.findAll().stream()
                .filter(s -> name.equals(s.getName()))
                .forEach(repository::delete);
    }

    private Optional<Service> saved() {
        return repository.findAll().stream().filter(s -> name.equals(s.getName())).findFirst();
    }

    private String payload() {
        return """
            {"name":"%s","summary":"Short summary","description":"Full description","minDuration":30,"maxDuration":60,
             "inclusions":["Rim cleaning"],"prices":[{"vehicleType":"CAR","methodType":"BY_HAND","pricingType":"Per rim","amount":4.00,"currency":"CAD"}],"imageDataUrl":null}
            """
                .formatted(name);
    }

    private HttpResponse<String> request(String method, String path, String role, String body)
            throws Exception {
        var builder =
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                        .method(
                                method,
                                body == null
                                        ? HttpRequest.BodyPublishers.noBody()
                                        : HttpRequest.BodyPublishers.ofString(body));
        if (body != null) builder.header("Content-Type", "application/json");
        if (role != null) builder.header("Authorization", "Bearer " + role);
        return client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void ownerCreatesAndPublicCatalogAndAppointmentsSeePersistedService() throws Exception {
        var created = request("POST", "/api/services", "OWNER", payload());
        assertEquals(201, created.statusCode(), created.body());
        var s = saved().orElseThrow();
        var id = s.getId();
        assertEquals("/api/services/" + id, created.headers().firstValue("Location").orElseThrow());
        assertEquals(30, s.getMinDuration());
        assertEquals(60, s.getMaxDuration());
        assertEquals(
                1,
                jdbc.queryForObject(
                        "SELECT COUNT(*) FROM service_price WHERE service_id = ?",
                        Integer.class,
                        id));
        assertTrue(created.body().contains("Per rim"));
        assertTrue(request("GET", "/api/services", null, null).body().contains(name));
        assertTrue(
                request("GET", "/api/services/" + id, null, null).body().contains("Rim cleaning"));
        assertTrue(request("GET", "/api/services/manage", "OWNER", null).body().contains(name));
        var options = request("GET", "/api/appointments/availability/services", "CUSTOMER", null);
        assertEquals(200, options.statusCode());
        assertTrue(options.body().contains(id.toString()));
        assertTrue(options.body().contains("\"maxDuration\":60"));
    }

    @Test
    void ownerEditsAndDeactivatesServiceWithoutLosingExistingBooking() throws Exception {
        assertEquals(201, request("POST", "/api/services", "OWNER", payload()).statusCode());
        var id = saved().orElseThrow().getId();
        String path = "/api/services/" + id;
        String update = """
                {"summary":"Updated summary","description":"Updated description","minDuration":45,"maxDuration":75,
                 "inclusions":["Seat cleaning"],"prices":[{"vehicleType":"CAR","methodType":"BY_HAND",
                 "pricingType":"Per service","amount":12.50,"currency":"CAD"}]}
                """;
        for (String role : List.of("EMPLOYEE", "CUSTOMER")) {
            assertEquals(403, request("PUT", path, role, update).statusCode());
            assertEquals(403, request("PATCH", path + "/deactivate", role, null).statusCode());
            assertEquals(403, request("PATCH", path + "/activate", role, null).statusCode());
        }

        var updated = request("PUT", path, "OWNER", update);
        assertEquals(200, updated.statusCode(), updated.body());
        var details = request("GET", path, null, null);
        assertEquals(200, details.statusCode(), details.body());
        assertTrue(details.body().contains("Updated description"));
        assertTrue(details.body().contains("Seat cleaning"));
        assertTrue(details.body().contains("\"minDuration\":45"));
        assertTrue(details.body().contains("\"maxDuration\":75"));
        assertTrue(details.body().contains("\"amount\":12.50"));
        assertTrue(details.body().contains("Updated summary"));
        assertTrue(request("GET", "/api/services", null, null).body().contains("Updated summary"));

        var start = java.time.LocalDateTime.now().plusDays(1);
        jdbc.update(
                """
                INSERT INTO appointment_bookings (service_id, employee_id, starts_at, ends_at, status)
                VALUES (?, 'slh-63-test', ?, ?, 'CONFIRMED')
                """,
                id, start, start.plusMinutes(75));
        try {
            assertEquals(204, request("PATCH", path + "/deactivate", "OWNER", null).statusCode());
            assertEquals(404, request("GET", path, null, null).statusCode());
            assertFalse(request("GET", "/api/services", null, null).body().contains(id.toString()));
            var options = request("GET", "/api/appointments/availability/services", "CUSTOMER", null);
            assertEquals(200, options.statusCode(), options.body());
            assertFalse(options.body().contains(id.toString()));
            assertFalse(saved().orElseThrow().isActive());
            assertEquals(1, jdbc.queryForObject(
                    "SELECT COUNT(*) FROM appointment_bookings WHERE service_id = ? AND status = 'CONFIRMED'",
                    Integer.class, id));

            assertEquals(204, request("PATCH", path + "/activate", "OWNER", null).statusCode());
            assertTrue(saved().orElseThrow().isActive());
            assertTrue(request("GET", "/api/services", null, null).body().contains(id.toString()));
            assertTrue(request("GET", path, null, null).body().contains("Updated description"));
            var restored = request("GET", "/api/appointments/availability/services", "CUSTOMER", null);
            assertEquals(200, restored.statusCode(), restored.body());
            assertTrue(restored.body().contains(id.toString()));
        } finally {
            jdbc.update("DELETE FROM appointment_bookings WHERE service_id = ?", id);
        }
    }

    @Test
    void guestCannotCreate() throws Exception {
        assertEquals(401, request("POST", "/api/services", null, payload()).statusCode());
        assertTrue(saved().isEmpty());
    }

    @ParameterizedTest
    @ValueSource(strings = {"CUSTOMER", "EMPLOYEE"})
    void otherRolesCannotCreateOrManage(String role) throws Exception {
        assertEquals(403, request("POST", "/api/services", role, payload()).statusCode());
        assertEquals(403, request("GET", "/api/services/manage", role, null).statusCode());
        assertTrue(saved().isEmpty());
    }

    @Test
    void managementListRequiresAuthentication() throws Exception {
        assertEquals(401, request("GET", "/api/services/manage", null, null).statusCode());
    }

    @Test
    void invalidRequestsCannotCreateRows() throws Exception {
        for (String invalid :
                List.of(
                        payload().replace("4.00", "-4.00"),
                        payload().replace("4.00", "4.001"),
                        payload().replace("Short summary", " "),
                        payload().replace("\"maxDuration\":60", "\"maxDuration\":10"),
                        payload().replace("\"CAR\"", "\"MINIVAN\""),
                        payload()
                                .replace(
                                        "\"imageDataUrl\":null",
                                        "\"imageDataUrl\":\"data:image/png;base64,YWJj\""))) {
            var response = request("POST", "/api/services", "OWNER", invalid);
            assertEquals(400, response.statusCode(), response.body());
            assertTrue(saved().isEmpty());
        }
    }

    @Test
    void zeroPriceIsValid() throws Exception {
        assertEquals(
                201,
                request("POST", "/api/services", "OWNER", payload().replace("4.00", "0.00"))
                        .statusCode());
        assertTrue(saved().isPresent());
    }

    @Test
    void uploadedImageIsPublicOnlyForActiveService() throws Exception {
        var bytes = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(
                new java.awt.image.BufferedImage(2, 2, java.awt.image.BufferedImage.TYPE_INT_RGB),
                "png",
                bytes);
        String data =
                "data:image/png;base64," + Base64.getEncoder().encodeToString(bytes.toByteArray());
        var created =
                request(
                        "POST",
                        "/api/services",
                        "OWNER",
                        payload()
                                .replace(
                                        "\"imageDataUrl\":null",
                                        "\"imageDataUrl\":\"" + data + "\""));
        assertEquals(201, created.statusCode(), created.body());
        Service s = saved().orElseThrow();
        assertEquals(data, s.getImageDataUrl());
        String path = "/api/services/" + s.getId() + "/image";
        var image =
                client.send(
                        HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                                .GET()
                                .build(),
                        HttpResponse.BodyHandlers.ofByteArray());
        assertEquals(200, image.statusCode());
        assertEquals("image/png", image.headers().firstValue("Content-Type").orElseThrow());
        assertArrayEquals(bytes.toByteArray(), image.body());
        assertTrue(request("GET", "/api/services", null, null).body().contains(path));
        s.setActive(false);
        repository.saveAndFlush(s);
        assertEquals(404, request("GET", path, null, null).statusCode());
        assertFalse(request("GET", "/api/services", null, null).body().contains(name));
    }

    @Test
    void ownerCanReplaceAndRemoveImage() throws Exception {
        var bytes = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(
                new java.awt.image.BufferedImage(2, 2, java.awt.image.BufferedImage.TYPE_INT_RGB),
                "png", bytes);
        String data = "data:image/png;base64," + Base64.getEncoder().encodeToString(bytes.toByteArray());
        assertEquals(201, request("POST", "/api/services", "OWNER", payload()).statusCode());
        var id = saved().orElseThrow().getId();
        String path = "/api/services/" + id;
        String update = """
                {"summary":"Short summary","description":"Full description","minDuration":30,"maxDuration":60,
                 "inclusions":["Rim cleaning"],"prices":[{"vehicleType":"CAR","methodType":"BY_HAND",
                 "pricingType":"Per rim","amount":4.00,"currency":"CAD"}]}
                """;

        assertEquals(403, request("PUT", path, "CUSTOMER", update).statusCode());
        String replacement = update.trim().replaceFirst("}$", ",\"imageDataUrl\":\"" + data + "\"}");
        assertEquals(200, request("PUT", path, "OWNER", replacement).statusCode());
        assertEquals(data, saved().orElseThrow().getImageDataUrl());
        assertTrue(request("GET", "/api/services", null, null).body().contains(path + "/image?v="));
        assertEquals(200, request("GET", path + "/image", null, null).statusCode());

        assertEquals(200, request("PUT", path, "OWNER", update).statusCode());
        assertEquals(data, saved().orElseThrow().getImageDataUrl());
        assertEquals(400, request("PUT", path, "OWNER", replacement.replace("image/png", "image/svg+xml")).statusCode());
        assertEquals(data, saved().orElseThrow().getImageDataUrl());

        String removal = update.trim().replaceFirst("}$", ",\"removeImage\":true}");
        assertEquals(200, request("PUT", path, "OWNER", removal).statusCode());
        assertNull(saved().orElseThrow().getImageDataUrl());
        assertEquals(404, request("GET", path + "/image", null, null).statusCode());
        assertFalse(request("GET", "/api/services", null, null).body().contains(path + "/image"));
    }

    @Test
    void missingImageIs404() throws Exception {
        assertEquals(201, request("POST", "/api/services", "OWNER", payload()).statusCode());
        assertEquals(
                404,
                request(
                                "GET",
                                "/api/services/" + saved().orElseThrow().getId() + "/image",
                                null,
                                null)
                        .statusCode());
    }

    @Test
    void rejectsInvalidEditsAndReplacesPriceCombinationsOnValidEdits() throws Exception {
        assertEquals(201, request("POST", "/api/services", "OWNER", payload()).statusCode());
        var id = saved().orElseThrow().getId();
        String path = "/api/services/" + id;
        String original = request("GET", path, null, null).body();

        String update = """
            {"summary":"New summary","description":"New description",
             "minDuration":40,"maxDuration":55,"inclusions":["Window cleaning"],
             "prices":[{"vehicleType":"SUV","methodType":"BY_HAND",
                        "pricingType":"PER_UNIT","amount":25.00,"currency":"CAD"}]}
            """;

        assertEquals(401, request("PUT", path, null, update).statusCode());

        for (String invalid : List.of(
                update.replace("\"maxDuration\":55", "\"maxDuration\":10"),
                update.replace("\"amount\":25.00", "\"amount\":-1.00"))) {
            var response = request("PUT", path, "OWNER", invalid);
            assertEquals(400, response.statusCode(), response.body());
            assertEquals(original, request("GET", path, null, null).body());
        }

        var response = request("PUT", path, "OWNER", update);
        assertEquals(200, response.statusCode(), response.body());
        assertEquals(
                List.of("SUV"),
                jdbc.queryForList(
                        "SELECT vehicle_type FROM service_price WHERE service_id = ?",
                        String.class, id));

        String missingPath = "/api/services/" + UUID.randomUUID();

        assertEquals(404, request("PUT", missingPath, "OWNER", update).statusCode());

        for (String action : List.of("deactivate", "activate")) {
            assertEquals(
                    404,
                    request("PATCH", missingPath + "/" + action, "OWNER", null).statusCode());
            assertEquals(
                    401,
                    request("PATCH", path + "/" + action, null, null).statusCode());
        }

        assertTrue(saved().orElseThrow().isActive());
    }
}
