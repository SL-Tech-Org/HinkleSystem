package org.sltech.hinkle.security;

import com.google.auth.oauth2.GoogleCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.UserRecord;

public class RoleVerificationTool {

    public static void main(String[] args) throws Exception {

        new RoleVerificationTool().run(
                args,
                System.getenv("FIREBASE_PROJECT_ID")
        );
    }

    void run(String[] args, String projectId) throws Exception {

        FirebaseOptions options = FirebaseOptions.builder()
                .setCredentials(
                        GoogleCredentials.getApplicationDefault()
                )
                .setProjectId(projectId)
                .build();

        FirebaseApp app = FirebaseApp.initializeApp(options);

        try {
            FirebaseAuth auth = FirebaseAuth.getInstance(app);

            for (String email : args) {

                UserRecord user = auth.getUserByEmail(email);

                System.out.println("Email: " + user.getEmail());
                System.out.println("UID: " + user.getUid());

                System.out.println("Role: "
                        + user.getCustomClaims().get("role"));

                System.out.println("Email verified: "
                        + user.isEmailVerified());

                System.out.println("--------------------");
            }
        } finally {
            app.delete();
        }
    }
}