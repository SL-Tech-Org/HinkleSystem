package org.sltech.hinkle.services;

import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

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

    record ServiceSummary(long id, String name, String summary) {}
}