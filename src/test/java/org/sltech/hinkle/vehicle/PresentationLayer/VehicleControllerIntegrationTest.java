package org.sltech.hinkle.vehicle.PresentationLayer;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseToken;
import com.google.firebase.auth.UserRecord;
import tools.jackson.databind.json.JsonMapper;
import org.junit.jupiter.api.*;
import org.sltech.hinkle.Customer.DataAccessLayer.Customer;
import org.sltech.hinkle.Customer.DataAccessLayer.CustomerRepository;
import org.sltech.hinkle.security.Role;
import org.sltech.hinkle.services.DataAccessLayer.VehicleType;
import org.sltech.hinkle.vehicle.DataAccessLayer.VehicleRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

import java.net.URI;
import java.net.http.*;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        useMainMethod = SpringBootTest.UseMainMethod.ALWAYS)
@ActiveProfiles("test")
class VehicleControllerIntegrationTest {
    private static final String PATH = "/api/customers/me/vehicles";
    private static final String VALID =
            "{\"label\":\"My Civic\",\"vehicleType\":\"CAR\"}";

    @LocalServerPort int port;
    @MockitoBean FirebaseAuth firebaseAuth;
    @Autowired CustomerRepository customers;
    @Autowired VehicleRepository vehicles;
    @Autowired JdbcTemplate jdbc;

    private final HttpClient http = HttpClient.newHttpClient();

    private Customer a;
    private Customer b;
    private String missingUid;
    private UUID historyServiceId;

    @BeforeEach
    void setup() throws Exception {
        a = customer();
        b = customer();

        stubToken("A", a.getFirebaseUid(), "CUSTOMER");
        stubToken("B", b.getFirebaseUid(), "CUSTOMER");
        stubToken("OWNER", "vehicle-owner", "OWNER");
        stubToken("EMPLOYEE", "vehicle-employee", "EMPLOYEE");

        missingUid = "missing-" + UUID.randomUUID();
        stubToken("MISSING", missingUid, "CUSTOMER");
    }

    @AfterEach
    void cleanup() {
        if (missingUid != null) {
            jdbc.update(
                    "DELETE FROM customer_email_verification WHERE firebase_uid = ?",
                    missingUid
            );
        }

        var recovered = missingUid == null
                ? null
                : customers.findByFirebaseUid(missingUid).orElse(null);

        for (Customer owner : new Customer[]{a, b, recovered}) {
            if (owner != null) {
                jdbc.update(
                        "DELETE FROM appointment_bookings WHERE customer_id = ?",
                        owner.getCustomerId()
                );

                jdbc.update(
                        "DELETE FROM vehicle WHERE customer_id = ?",
                        owner.getCustomerId()
                );

                customers.deleteById(owner.getCustomerId());
            }
        }

        if (historyServiceId != null) {
            jdbc.update(
                    "DELETE FROM offered_services WHERE service_id = ?",
                    historyServiceId
            );

            historyServiceId = null;
        }
    }

    @Test
    void emptyAccountCanRegisterMultipleVehiclesAndReloadOwnList()
            throws Exception {

        assertEquals("[]", request("GET", PATH, "A", null).body());

        var created = request("POST", PATH, "A", VALID);

        assertEquals(201, created.statusCode(), created.body());

        assertEquals(
                201,
                request(
                        "POST",
                        PATH,
                        "A",
                        "{\"label\":\"Family SUV\",\"vehicleType\":\"SUV\"}"
                ).statusCode()
        );

        assertEquals(
                201,
                request(
                        "POST",
                        PATH,
                        "B",
                        "{\"label\":\"Other truck\",\"vehicleType\":\"TRUCK\"}"
                ).statusCode()
        );

        var own = vehicles
                .findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(
                        a.getCustomerId()
                );

        assertEquals(2, own.size());
        assertTrue(created.body().contains("vehicleId"));

        assertTrue(
                own.stream().anyMatch(v -> v.getVehicleType() == VehicleType.CAR)
        );

        var list = request("GET", PATH, "A", null);

        assertEquals(200, list.statusCode());
        assertTrue(list.body().contains("My Civic"));
        assertTrue(list.body().contains("Family SUV"));
        assertFalse(list.body().contains("Other truck"));
        assertFalse(list.body().contains("firebaseUid"));

        var other = request("GET", PATH, "B", null);

        assertTrue(other.body().contains("Other truck"));
        assertFalse(other.body().contains("My Civic"));
    }

    @Test
    void guestAndStaffCannotReadOrAddPersonalVehicles()
            throws Exception {

        for (String method : List.of("GET", "POST")) {
            String body = method.equals("POST") ? VALID : null;

            assertEquals(
                    401,
                    request(method, PATH, null, body).statusCode()
            );

            assertEquals(
                    403,
                    request(method, PATH, "OWNER", body).statusCode()
            );

            assertEquals(
                    403,
                    request(method, PATH, "EMPLOYEE", body).statusCode()
            );
        }

        assertTrue(
                vehicles
                        .findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(
                                a.getCustomerId()
                        )
                        .isEmpty()
        );
    }

    @Test
    void editAndRemoveAreOwnerScopedAndKeepBookingDetails()
            throws Exception {

        var json = new JsonMapper();
        var created = request("POST", PATH, "A", VALID);

        UUID id = UUID.fromString(
                json.readTree(created.body()).path("vehicleId").asText()
        );

        historyServiceId = UUID.randomUUID();

        jdbc.update("""
                INSERT INTO offered_services (
                    service_id, name, summary, description,
                    min_duration, max_duration, active
                )
                VALUES (
                    ?, 'Vehicle history test', 'Test summary',
                    'Test description', 30, 30, TRUE
                )
                """, historyServiceId);

        LocalDateTime startsAt = LocalDateTime.now().plusDays(7);

        jdbc.update(
                "INSERT INTO appointment_bookings (service_id, employee_id, starts_at, ends_at, status, customer_id, vehicle_id, vehicle_label, vehicle_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                historyServiceId,
                "vehicle-history-test",
                startsAt,
                startsAt.plusHours(1),
                "CONFIRMED",
                a.getCustomerId(),
                id,
                "My Civic",
                "CAR"
        );

        String itemPath = PATH + "/" + id;

        assertEquals(
                404,
                request(
                        "PUT",
                        itemPath,
                        "B",
                        "{\"label\":\"Stolen\",\"vehicleType\":\"SUV\"}"
                ).statusCode()
        );

        assertEquals(404, request("DELETE", itemPath, "B", null).statusCode());
        assertEquals(401, request("DELETE", itemPath, null, null).statusCode());
        assertEquals(403, request("PUT", itemPath, "OWNER", VALID).statusCode());

        var edited = request(
                "PUT",
                itemPath,
                "A",
                "{\"label\":\"New SUV\",\"vehicleType\":\"SUV\"}"
        );

        assertEquals(200, edited.statusCode(), edited.body());

        assertEquals(
                "New SUV",
                json.readTree(edited.body()).path("label").asText()
        );

        assertEquals(204, request("DELETE", itemPath, "A", null).statusCode());
        assertEquals(404, request("PUT", itemPath, "A", VALID).statusCode());
        assertEquals(404, request("DELETE", itemPath, "A", null).statusCode());

        assertEquals("[]", request("GET", PATH, "A", null).body());

        assertTrue(vehicles.findById(id).isPresent());

        assertEquals(
                "My Civic",
                jdbc.queryForObject(
                        "SELECT vehicle_label FROM appointment_bookings WHERE vehicle_id = ?",
                        String.class,
                        id
                )
        );

        assertEquals(
                "CAR",
                jdbc.queryForObject(
                        "SELECT vehicle_type FROM appointment_bookings WHERE vehicle_id = ?",
                        String.class,
                        id
                )
        );
    }

    @Test
    void missingInvalidAndObsoleteTypeAreRejectedWithoutWriting()
            throws Exception {

        for (String body : List.of(
                "{}",
                "{\"label\":\"   \",\"vehicleType\":\"CAR\"}",
                "{\"label\":\"My car\"}",
                "{\"vehicleType\":\"CAR\"}",
                VALID.replace("CAR", "MINIVAN"),
                VALID.replace("CAR", "INVALID"),
                VALID.replace("\"CAR\"", "0"),
                VALID.replace("My Civic", "x".repeat(101))
        )) {
            var response = request("POST", PATH, "A", body);

            assertEquals(400, response.statusCode(), response.body());
            assertTrue(response.body().contains("errors"), response.body());
        }

        assertTrue(
                vehicles
                        .findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(
                                a.getCustomerId()
                        )
                        .isEmpty()
        );
    }

    @Test
    void anotherCustomerCannotBeChosenThroughUrlOrRequestBody()
            throws Exception {

        String otherPath =
                "/api/customers/" + b.getCustomerId() + "/vehicles";

        assertEquals(403, request("POST", otherPath, "A", VALID).statusCode());
        assertEquals(403, request("GET", otherPath, "A", null).statusCode());

        String spoofed =
                "{\"label\":\"Spoof attempt\",\"vehicleType\":\"CAR\",\"customerId\":\""
                        + b.getCustomerId()
                        + "\",\"firebaseUid\":\""
                        + b.getFirebaseUid()
                        + "\"}";

        var result = request("POST", PATH, "A", spoofed);

        // Unknown fields may be rejected by the JSON parser or ignored.
        // Neither can change ownership.
        assertTrue(
                result.statusCode() == 400 || result.statusCode() == 201,
                result.body()
        );

        assertTrue(
                vehicles
                        .findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(
                                b.getCustomerId()
                        )
                        .isEmpty()
        );

        assertEquals(
                result.statusCode() == 201 ? 1 : 0,
                vehicles
                        .findAllByCustomer_CustomerIdAndActiveTrueOrderByLabelAscVehicleIdAsc(
                                a.getCustomerId()
                        )
                        .size()
        );
    }

    @Test
    void missingProfileDoesNotCreateVehicle() throws Exception {
        var json = new JsonMapper();

        for (String method : List.of("GET", "POST")) {
            var response = request(
                    method,
                    PATH,
                    "MISSING",
                    method.equals("POST") ? VALID : null
            );

            assertEquals(404, response.statusCode());

            assertEquals(
                    "CUSTOMER_PROFILE_MISSING",
                    json.readTree(response.body()).path("code").asText()
            );
        }

        assertTrue(customers.findByFirebaseUid(missingUid).isEmpty());
    }

    @Test
    void completesExistingFirebaseProfileOnceAndPreservesItsSavedVehicles()
            throws Exception {

        String register = "/api/customers/register";

        String profile = """
                {"firstName":"Test","lastName":"Customer","phoneNumber":"5145550123"}
                """;

        String email = missingUid + "@example.invalid";

        var token = mock(FirebaseToken.class);

        when(token.getUid()).thenReturn(missingUid);
        when(token.getEmail()).thenReturn(email);
        when(token.isEmailVerified()).thenReturn(true);

        when(firebaseAuth.verifyIdToken("MISSING", true))
                .thenReturn(token);

        var user = mock(UserRecord.class);

        when(user.getEmail()).thenReturn(email);
        when(user.isEmailVerified()).thenReturn(true);
        when(user.getCustomClaims())
                .thenReturn(Map.of("role", "CUSTOMER"));

        when(firebaseAuth.getUser(missingUid)).thenReturn(user);

        String tokenHash =
                UUID.randomUUID().toString().replace("-", "")
                        + UUID.randomUUID().toString().replace("-", "");

        jdbc.update("""
                INSERT INTO customer_email_verification (
                    firebase_uid,
                    email,
                    token_hash,
                    issued_at,
                    expires_at,
                    verified_at
                )
                VALUES (
                    ?, ?, ?,
                    CURRENT_TIMESTAMP,
                    CURRENT_TIMESTAMP + INTERVAL '20' MINUTE,
                    CURRENT_TIMESTAMP
                )
                """,
                missingUid,
                email,
                tokenHash
        );

        assertEquals(
                404,
                request("GET", PATH, "MISSING", null).statusCode()
        );

        assertEquals(
                400,
                request(
                        "POST",
                        register,
                        "MISSING",
                        profile.replace("5145550123", "123")
                ).statusCode()
        );

        assertTrue(customers.findByFirebaseUid(missingUid).isEmpty());

        var completed = request(
                "POST",
                register,
                "MISSING",
                profile
        );

        assertEquals(200, completed.statusCode(), completed.body());

        var recovered = customers.findByFirebaseUid(missingUid).orElseThrow();

        assertEquals("Test", recovered.getFirstName());
        assertEquals("5145550123", recovered.getPhoneNumber());

        assertEquals(
                "[]",
                request("GET", PATH, "MISSING", null).body()
        );

        var added = request("POST", PATH, "MISSING", VALID);

        assertEquals(201, added.statusCode(), added.body());

        var retried = request(
                "POST",
                register,
                "MISSING",
                profile.replace("Test", "Changed")
        );

        assertEquals(200, retried.statusCode(), retried.body());

        var unchanged = customers.findByFirebaseUid(missingUid).orElseThrow();

        assertEquals(recovered.getCustomerId(), unchanged.getCustomerId());
        assertEquals("Test", unchanged.getFirstName());

        var own = request("GET", PATH, "MISSING", null);

        assertEquals(200, own.statusCode());

        var json = new JsonMapper();

        assertEquals(
                json.readTree(added.body()),
                json.readTree(own.body()).get(0)
        );

        assertEquals(
                "[]",
                request("GET", PATH, "B", null).body()
        );

        verify(firebaseAuth, never())
                .setCustomUserClaims(eq(missingUid), any());
    }

    private Customer customer() {
        UUID id = UUID.randomUUID();

        return customers.saveAndFlush(
                Customer.builder()
                        .customerId(id)
                        .firebaseUid(id.toString())
                        .firstName("Test")
                        .lastName("Customer")
                        .email(id + "@example.invalid")
                        .role(Role.CUSTOMER)
                        .build()
        );
    }

    private void stubToken(String token, String uid, String role)
            throws Exception {

        FirebaseToken value = mock(FirebaseToken.class);

        when(value.getUid()).thenReturn(uid);
        when(value.getClaims()).thenReturn(Map.of("role", role));

        if ("CUSTOMER".equals(role)) {
            when(value.isEmailVerified()).thenReturn(true);
        }

        when(firebaseAuth.verifyIdToken(token)).thenReturn(value);
    }

    private HttpResponse<String> request(
            String method,
            String path,
            String token,
            String body
    ) throws Exception {

        var builder = HttpRequest.newBuilder(
                        URI.create("http://localhost:" + port + path)
                )
                .method(
                        method,
                        body == null
                                ? HttpRequest.BodyPublishers.noBody()
                                : HttpRequest.BodyPublishers.ofString(body)
                );

        if (body != null) {
            builder.header("Content-Type", "application/json");
        }

        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }

        return http.send(
                builder.build(),
                HttpResponse.BodyHandlers.ofString()
        );
    }
}