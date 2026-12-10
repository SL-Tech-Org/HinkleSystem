package db.migration;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.SingleConnectionDataSource;
import org.springframework.jdbc.datasource.init.ScriptUtils;

import java.sql.DriverManager;
import java.util.UUID;

class RetiredInteriorCleaningMigrationTest {
    private static final UUID RETIRED_ID =
            UUID.fromString("a1000000-0000-4000-8000-000000000002");

    @ParameterizedTest
    @ValueSource(booleans = {false, true})
    void deletesOnlyWhenThereAreNoAppointments(boolean hasAppointment) throws Exception {
        String url = "jdbc:h2:mem:" + UUID.randomUUID() + ";MODE=PostgreSQL";
        try (var connection = DriverManager.getConnection(url, "sa", "")) {
            var jdbc = new JdbcTemplate(new SingleConnectionDataSource(connection, true));
            jdbc.execute("""
                    CREATE TABLE offered_services (
                        service_id UUID PRIMARY KEY, active BOOLEAN NOT NULL
                    )
                    """);
            jdbc.execute("""
                    CREATE TABLE appointment_bookings (
                        service_id UUID NOT NULL REFERENCES offered_services(service_id)
                    )
                    """);
            jdbc.execute("""
                    CREATE TABLE employee_service_capacity (
                        service_id UUID NOT NULL REFERENCES offered_services(service_id)
                    )
                    """);
            jdbc.execute("""
                    CREATE TABLE service_inclusions (
                        service_id UUID NOT NULL REFERENCES offered_services(service_id) ON DELETE CASCADE
                    )
                    """);
            jdbc.execute("""
                    CREATE TABLE service_price (
                        service_id UUID NOT NULL REFERENCES offered_services(service_id) ON DELETE CASCADE
                    )
                    """);

            UUID otherService = UUID.randomUUID();
            jdbc.update("INSERT INTO offered_services VALUES (?, TRUE), (?, TRUE)",
                    RETIRED_ID, otherService);
            jdbc.update("INSERT INTO employee_service_capacity VALUES (?)", RETIRED_ID);
            jdbc.update("INSERT INTO service_inclusions VALUES (?)", RETIRED_ID);
            jdbc.update("INSERT INTO service_price VALUES (?)", RETIRED_ID);
            if (hasAppointment) {
                jdbc.update("INSERT INTO appointment_bookings VALUES (?)", RETIRED_ID);
            }

            connection.setAutoCommit(false);
            ScriptUtils.executeSqlScript(connection, new ClassPathResource(
                    "db/migration/V12__remove_retired_interior_cleaning.sql"));
            connection.commit();

            assertEquals(Boolean.TRUE, jdbc.queryForObject(
                    "SELECT active FROM offered_services WHERE service_id = ?",
                    Boolean.class, otherService));
            assertEquals(hasAppointment ? 1 : 0, count(jdbc, "offered_services"));
            assertEquals(hasAppointment ? 1 : 0, count(jdbc, "appointment_bookings"));
            assertEquals(hasAppointment ? 1 : 0, count(jdbc, "employee_service_capacity"));
            assertEquals(hasAppointment ? 1 : 0, count(jdbc, "service_inclusions"));
            assertEquals(hasAppointment ? 1 : 0, count(jdbc, "service_price"));

            if (hasAppointment) {
                assertEquals(Boolean.FALSE, jdbc.queryForObject(
                        "SELECT active FROM offered_services WHERE service_id = ?",
                        Boolean.class, RETIRED_ID));
            }
        }
    }

    private int count(JdbcTemplate jdbc, String table) {
        return jdbc.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE service_id = ?",
                Integer.class, RETIRED_ID);
    }
}