package org.sltech.hinkle.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class CurrentUserControllerTest {

    private CurrentUserController controller;

    @BeforeEach
    void setUp() {
        controller = new CurrentUserController();
    }

    @ParameterizedTest
    @EnumSource(Role.class)
    void shouldReturnAuthenticatedUserUidAndRole(Role role) {

        var authentication =
                new UsernamePasswordAuthenticationToken(
                        "firebase-test-uid",
                        null,
                        List.<GrantedAuthority>of(
                                () -> null,
                                new SimpleGrantedAuthority("READ_PROFILE"),
                                new SimpleGrantedAuthority(
                                        "ROLE_" + role.name()
                                )
                        )
                );

        CurrentUserResponse response =
                controller.getCurrentUser(authentication);

        assertNotNull(response);

        assertEquals(
                "firebase-test-uid",
                response.firebaseUid()
        );

        assertEquals(
                role,
                response.role()
        );
    }
}
