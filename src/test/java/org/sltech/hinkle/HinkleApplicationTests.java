package org.sltech.hinkle;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.jdbc.Sql;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class HinkleApplicationTests {
    @Test
    void reportsHealthyApplication(@LocalServerPort int port) throws Exception {
        var request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/actuator/health")).build();
        var response = HttpClient.newHttpClient().send(request, HttpResponse.BodyHandlers.ofString());
        assertEquals(200, response.statusCode());
        assertTrue(response.body().contains("\"UP\""));
    }

    @Test
    void canQueryDatabase(@Autowired JdbcTemplate database) {
        assertEquals(1, database.queryForObject("select 1", Integer.class));
    }
        @Test
    @Sql(statements = {
        "insert into offered_services (id, name, summary, description, active) values "
            + "(10001, 'Exterior wash', 'Body and wheels', 'Includes a hand dry.', true)",
        "insert into offered_services (id, name, summary, description, active) values "
            + "(10002, 'Interior wash', 'Seats and floors', 'Includes vacuuming.', false)"
    })
    @Sql(
        statements = "delete from offered_services where id in (10001, 10002)",
        executionPhase = Sql.ExecutionPhase.AFTER_TEST_METHOD
    )
    void listsActiveServicesWithoutSigningIn(@LocalServerPort int port) throws Exception {
        var client = HttpClient.newHttpClient();
        var list = get(client, port, "/api/services");

        assertEquals(200, list.statusCode());
        assertTrue(list.body().contains("Exterior wash"));
        assertTrue(list.body().contains("Body and wheels"));
        assertFalse(list.body().contains("Interior wash"));

        var details = get(client, port, "/api/services/10001");

        assertEquals(200, details.statusCode());
        assertTrue(details.body().contains("Includes a hand dry."));
        assertEquals(404, get(client, port, "/api/services/10002").statusCode());
        assertEquals(404, get(client, port, "/api/services/0").statusCode());
    }

    private HttpResponse<String> get(HttpClient client, int port, String path) throws Exception {
        var request = HttpRequest.newBuilder(
            URI.create("http://localhost:" + port + path)
        ).build();
        return client.send(request, HttpResponse.BodyHandlers.ofString());
    }
}
