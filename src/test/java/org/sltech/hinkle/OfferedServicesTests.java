package org.sltech.hinkle;

import com.google.firebase.auth.FirebaseAuth;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.context.jdbc.Sql;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class OfferedServicesTests {

    @MockitoBean
    private FirebaseAuth firebaseAuth;

    @Test
    @Sql(statements = {
             "INSERT INTO service (service_id, name, description, service_status) "
                    + "VALUES ('00000000-0000-4000-8000-000000000001', "
                    + "'SLH-17 active test service', 'Active summary', 'ACTIVE')",

             "INSERT INTO service (service_id, name, description, service_status) "
                    + "VALUES ('00000000-0000-4000-8000-000000000002', "
                    + "'SLH-17 inactive test service', 'Inactive summary', 'INACTIVE')"
    })
    @Sql(
            statements = "DELETE FROM service WHERE name IN "
                           + "('SLH-17 active test service', 'SLH-17 inactive test service')",
            executionPhase = Sql.ExecutionPhase.AFTER_TEST_METHOD
    )
    void guestsCanBrowseOnlyActiveServices(@LocalServerPort int port) throws Exception {

        var request = HttpRequest.newBuilder(

                URI.create("http://localhost:" + port + "/api/services")
        ).header("Accept", "application/json").GET().build();

        var response = HttpClient.newHttpClient().send(

                request, HttpResponse.BodyHandlers.ofString()
        );

        assertEquals(200, response.statusCode());
        assertTrue(response.body().contains("SLH-17 active test service"));
        assertTrue(response.body().contains("Active summary"));
        assertFalse(response.body().contains("SLH-17 inactive test service"));
    }
}