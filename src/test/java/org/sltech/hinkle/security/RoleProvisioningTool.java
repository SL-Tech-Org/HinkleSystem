package org.sltech.hinkle.security;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.UserRecord;

import java.util.HashMap;
import java.util.Map;

public class RoleProvisioningTool {

    public static void main(String[] args) throws Exception {

        new RoleProvisioningTool().run(args, System.getenv("FIREBASE_PROJECT_ID"));
    }

    void run(String[] args, String projectId) throws Exception {
        if (args.length != 2) {
            throw new IllegalArgumentException(
                    "Usage: RoleProvisioningTool <email> <role>"
            );
        }

        String email = args[0];
        Role role = Role.valueOf(args[1]);



        if (projectId == null || projectId.isBlank()) {
            throw new IllegalStateException(
                    "FIREBASE_PROJECT_ID is missing"
            );
        }

        FirebaseOptions options = FirebaseOptions.builder()
                .setCredentials(
                        GoogleCredentials.getApplicationDefault()
                )
                .setProjectId(projectId)
                .build();

        FirebaseApp app = FirebaseApp.initializeApp(options);

        try {
            FirebaseAuth auth = FirebaseAuth.getInstance(app);

            UserRecord user = auth.getUserByEmail(email);

            Map<String, Object> claims =
                    new HashMap<>(user.getCustomClaims());

            claims.put("role", role.name());

            auth.setCustomUserClaims(user.getUid(), claims);

            System.out.println(
                    "Successfully assigned role: " + role.name()
            );

        } finally {
            app.delete();
        }
    }
}
