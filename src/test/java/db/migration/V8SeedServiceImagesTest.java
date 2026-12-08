package db.migration;

import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Base64;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class V8SeedServiceImagesTest {
    private static final String IMAGE_ROOT = "service-images/v8/";
    private static final String FIRST_IMAGE = IMAGE_ROOT + "exterior-wash.jpg";
    private static final String USER_IMAGE = "data:image/jpeg;base64,user-upload";

    @Test
    void seedsOnlyKnownServicesWithNoImageAndCanRunAgain() throws Exception {
        try (Connection connection = DriverManager.getConnection("jdbc:h2:mem:");
                var statement = connection.createStatement()) {
            statement.execute("CREATE TABLE offered_services (service_id UUID PRIMARY KEY, image_data_url TEXT)");
            for (int number = 1; number <= 13; number++) {
                insertService(connection, serviceId(number), number == 2 ? USER_IMAGE : null);
            }
            UUID unrelatedService = UUID.randomUUID();
            insertService(connection, unrelatedService, null);

            var migration = new V8__seed_service_images();
            var context = mock(Context.class);
            when(context.getConnection()).thenReturn(connection);

            migration.migrate(context);
            migration.migrate(context);

            assertEquals(imageDataUrl("exterior-wash.jpg"), findImage(connection, serviceId(1)));
            assertEquals(USER_IMAGE, findImage(connection, serviceId(2)));
            assertEquals(imageDataUrl("wheel-and-tire-cleaning.jpg"), findImage(connection, serviceId(13)));
            assertNull(findImage(connection, unrelatedService));
            try (var seeded = statement.executeQuery(
                    "SELECT COUNT(*) FROM offered_services WHERE image_data_url IS NOT NULL")) {
                assertTrue(seeded.next());
                assertEquals(13, seeded.getInt(1));
            }
        }
    }

    @Test
    void checksumIsStableAndIncludesImageContents() throws Exception {
        var migration = new V8__seed_service_images();
        Integer checksum = migration.getChecksum();

        assertNotNull(checksum);
        assertEquals(checksum, new V8__seed_service_images().getChecksum());
        byte[] differentImage;
        try (var image = getClass().getClassLoader().getResourceAsStream(
                IMAGE_ROOT + "interior-cleaning.jpg")) {
            differentImage = image.readAllBytes();
        }
        assertNotEquals(checksum, migrationWithFirstImage(differentImage).getChecksum());
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, 0, 48 * 1024 + 1})
    void refusesToValidateMissingEmptyOrOversizedImages(int byteCount) throws Exception {
        byte[] image = byteCount < 0 ? null : new byte[byteCount];
        var migration = migrationWithFirstImage(image);

        var error = assertThrows(IllegalStateException.class, migration::getChecksum);

        assertInstanceOf(IOException.class, error.getCause());
        assertTrue(error.getCause().getMessage().contains("exterior-wash.jpg"));
    }

    private BaseJavaMigration migrationWithFirstImage(byte[] replacement) throws Exception {
        Class<?> migration = V8__seed_service_images.class;
        String bytecodePath = "/" + migration.getName().replace('.', '/') + ".class";
        byte[] bytecode;
        try (var resource = migration.getResourceAsStream(bytecodePath)) {
            bytecode = resource.readAllBytes();
        }
        // Limit resource substitution to this migration instance. The Flyway types still
        // come from the normal test class loader.
        var loader = new ClassLoader(migration.getClassLoader()) {
            @Override
            protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
                if (!name.equals(migration.getName())) {
                    return super.loadClass(name, resolve);
                }
                Class<?> loaded = findLoadedClass(name);
                if (loaded == null) {
                    loaded = defineClass(name, bytecode, 0, bytecode.length, migration.getProtectionDomain());
                }
                if (resolve) {
                    resolveClass(loaded);
                }
                return loaded;
            }

            @Override
            public InputStream getResourceAsStream(String name) {
                if (!FIRST_IMAGE.equals(name)) {
                    return super.getResourceAsStream(name);
                }
                return replacement == null ? null : new ByteArrayInputStream(replacement);
            }
        };
        return (BaseJavaMigration) loader.loadClass(migration.getName())
                .getConstructor().newInstance();
    }

    private static UUID serviceId(int number) {
        return UUID.fromString(String.format(java.util.Locale.ROOT,
                "a1000000-0000-4000-8000-%012d", number));
    }

    private static void insertService(Connection connection, UUID id, String image) throws Exception {
        try (var insert = connection.prepareStatement("INSERT INTO offered_services VALUES (?, ?)")) {
            insert.setObject(1, id);
            insert.setString(2, image);
            insert.executeUpdate();
        }
    }

    private static String findImage(Connection connection, UUID id) throws Exception {
        try (var select = connection.prepareStatement(
                "SELECT image_data_url FROM offered_services WHERE service_id = ?")) {
            select.setObject(1, id);
            try (var row = select.executeQuery()) {
                assertTrue(row.next());
                return row.getString(1);
            }
        }
    }

    private String imageDataUrl(String file) throws IOException {
        try (var image = getClass().getClassLoader().getResourceAsStream(IMAGE_ROOT + file)) {
            return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(image.readAllBytes());
        }
    }
}
