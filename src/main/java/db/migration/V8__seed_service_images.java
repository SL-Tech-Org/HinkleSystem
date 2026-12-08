package db.migration;

import org.flywaydb.core.api.migration.BaseJavaMigration;
import org.flywaydb.core.api.migration.Context;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.PreparedStatement;
import java.util.Base64;
import java.util.Locale;
import java.util.UUID;
import java.util.zip.CRC32;

public class V8__seed_service_images extends BaseJavaMigration {

    private static final String RESOURCE_PATH = "/service-images/v8/";
    private static final String[] IMAGES = {
        "exterior-wash.jpg",
        "interior-cleaning.jpg",
        "interior-exterior.jpg",
        "professional-waxing.jpg",
        "full-shampoo.jpg",
        "floor-mat-shampooing.jpg",
        "leather-cleaning-and-treatment.jpg",
        "full-interior-and-exterior-detailing.jpg",
        "salt-stain-removal.jpg",
        "engine-cleaning.jpg",
        "headlight-polishing.jpg",
        "exterior-decontamination.jpg",
        "wheel-and-tire-cleaning.jpg"
    };
    private static final String UPDATE =
            """
            UPDATE offered_services
            SET image_data_url = ?
            WHERE service_id = ? AND image_data_url IS NULL
            """;

    private static UUID serviceId(int index) {
        return UUID.fromString(
                String.format(Locale.ROOT, "a1000000-0000-4000-8000-%012d", index + 1));
    }

    private static byte[] readImage(String name) throws IOException {
        try (var stream = V8__seed_service_images.class.getResourceAsStream(RESOURCE_PATH + name)) {
            if (stream == null) {
                throw new IOException("Missing V8 service image: " + name);
            }
            byte[] image = stream.readAllBytes();
            if (image.length == 0 || image.length > 48 * 1024) {
                throw new IOException("Invalid V8 image size: " + name);
            }
            return image;
        }
    }

    @Override
    public Integer getChecksum() {
        CRC32 checksum = new CRC32();
        checksum.update("SLH19-V8-java-v1".getBytes(StandardCharsets.UTF_8));
        checksum.update(UPDATE.getBytes(StandardCharsets.UTF_8));
        try {
            for (int i = 0; i < IMAGES.length; i++) {
                checksum.update(serviceId(i).toString().getBytes(StandardCharsets.UTF_8));
                checksum.update(IMAGES[i].getBytes(StandardCharsets.UTF_8));
                checksum.update(readImage(IMAGES[i]));
            }
        } catch (IOException exception) {
            throw new IllegalStateException("Cannot validate V8 seed images", exception);
        }
        return (int) checksum.getValue();
    }

    @Override
    public void migrate(Context context) throws Exception {
        try (PreparedStatement statement = context.getConnection().prepareStatement(UPDATE)) {
            for (int i = 0; i < IMAGES.length; i++) {
                String dataUrl =
                        "data:image/jpeg;base64,"
                                + Base64.getEncoder().encodeToString(readImage(IMAGES[i]));
                statement.setString(1, dataUrl);
                statement.setObject(2, serviceId(i));
                statement.addBatch();
            }
            statement.executeBatch();
        }
    }
}
