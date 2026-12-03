package org.sltech.hinkle.security;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.*;
import com.google.firebase.auth.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(OutputCaptureExtension.class)
class FirebaseToolsTest {
    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = " ")
    void provisioningRequiresProject(String project) {
        assertThrows(IllegalStateException.class, () -> new RoleProvisioningTool()
                .run(new String[]{"user@example.invalid", "OWNER"}, project));
    }

    @Test
    void provisioningRequiresEmailAndRole() {
        assertThrows(IllegalArgumentException.class, () -> RoleProvisioningTool.main(new String[0]));
    }

    @Test
    void initializesConfiguredProjectAndPreservesOtherClaims(CapturedOutput output) throws Exception {
        var app = mock(FirebaseApp.class);
        var auth = mock(FirebaseAuth.class);
        var credentials = mock(GoogleCredentials.class);
        var user = mock(UserRecord.class);
        String email = "customer@example.invalid";
        when(user.getEmail()).thenReturn(email);
        when(user.getUid()).thenReturn("customer-id");
        when(user.getCustomClaims()).thenReturn(Map.of("region", "CA", "role", "CUSTOMER"));
        when(auth.getUserByEmail(email)).thenReturn(user);
        try (var adc = mockStatic(GoogleCredentials.class);
             var apps = mockStatic(FirebaseApp.class);
             var clients = mockStatic(FirebaseAuth.class)) {
            adc.when(GoogleCredentials::getApplicationDefault).thenReturn(credentials);
            apps.when(() -> FirebaseApp.initializeApp(any(FirebaseOptions.class))).thenReturn(app);
            clients.when(() -> FirebaseAuth.getInstance(app)).thenReturn(auth);
            var config = new FirebaseConfig();
            ReflectionTestUtils.setField(config, "projectId", "test-project");
            assertSame(auth, config.firebaseAuth(config.firebaseApp()));
            apps.verify(() -> FirebaseApp.initializeApp(argThat((FirebaseOptions options) ->
                    "test-project".equals(options.getProjectId()))));

            RoleProvisioningTool.main(new String[]{email, "OWNER"});
            verify(auth).setCustomUserClaims("customer-id", Map.of("region", "CA", "role", "OWNER"));
            RoleVerificationTool.main(new String[]{email});
            assertTrue(output.getOut().contains("UID: customer-id"));
            assertTrue(output.getOut().contains("Role: CUSTOMER"));
            verify(app, times(2)).delete();
        }
    }
}
