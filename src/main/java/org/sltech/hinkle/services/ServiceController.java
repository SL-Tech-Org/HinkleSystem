package org.sltech.hinkle.services;

import java.util.List;

import static org.springframework.http.HttpStatus.NOT_FOUND;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/services")
class ServiceController {
    private final JdbcTemplate database;

    ServiceController(JdbcTemplate database) {
        this.database = database;
    }

    @GetMapping
    List<ServiceSummary> list() {
        return database.query(
            "select id, name, summary from offered_services where active = true order by name, id",
            (row, index) -> new ServiceSummary(
                row.getLong("id"), row.getString("name"), row.getString("summary")
            )
        );
    }

    @GetMapping("/{id}")
    ServiceDetails details(@PathVariable("id") long id) {
        return database.query(
            "select name, description from offered_services where id = ? and active = true",
            (row, index) -> new ServiceDetails(
                row.getString("name"), row.getString("description")
            ),
            id
        ).stream().findFirst().orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
    }

    record ServiceSummary(long id, String name, String summary) {}
    record ServiceDetails(String name, String description) {}
}