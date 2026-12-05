package org.sltech.hinkle.security;

public record CurrentUserResponse(
        String firebaseUid,
        Role role
) {
}