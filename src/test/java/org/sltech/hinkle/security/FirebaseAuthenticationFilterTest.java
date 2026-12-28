package org.sltech.hinkle.security;

import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.FirebaseToken;

import jakarta.servlet.FilterChain;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.junit.jupiter.api.extension.ExtendWith;

import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FirebaseAuthenticationFilterTest {

    @Mock
    private FirebaseAuth firebaseAuth;

    @Mock
    private FirebaseToken firebaseToken;

    @Mock
    private FilterChain filterChain;

    private FirebaseAuthenticationFilter filter;

    private MockHttpServletRequest request;

    private MockHttpServletResponse response;

    @BeforeEach
    void setUp() {

        SecurityContextHolder.clearContext();

        filter = new FirebaseAuthenticationFilter(firebaseAuth);

        request = new MockHttpServletRequest();

        response = new MockHttpServletResponse();
    }

    @AfterEach
    void tearDown() {

        SecurityContextHolder.clearContext();
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "/api/customers/register",
            "/api/customers/validate-email",
            "/api/customers/email-verification",
            "/api/customers/email-verification/confirm"
    })
    void shouldDelegatePublicRegistrationRequests(String path)
            throws Exception {

        request.setMethod("POST");
        request.setServletPath(path);
        request.addHeader("Authorization", "Bearer test-token");

        filter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
        verifyNoInteractions(firebaseAuth);

        assertNull(
                SecurityContextHolder
                        .getContext()
                        .getAuthentication()
        );
    }

    @Test
    void shouldContinueWhenAuthorizationHeaderIsMissing()
            throws Exception {

        filter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);

        verifyNoInteractions(firebaseAuth);

        assertNull(
                SecurityContextHolder
                        .getContext()
                        .getAuthentication()
        );
    }

    @Test
    void shouldRejectIncorrectAuthorizationFormat()
            throws Exception {

        request.addHeader(
                "Authorization",
                "Basic invalid-token"
        );

        filter.doFilter(request, response, filterChain);

        assertEquals(401, response.getStatus());

        verifyNoInteractions(filterChain);

        verifyNoInteractions(firebaseAuth);
    }

    @Test
    void shouldRejectEmptyBearerToken()
            throws Exception {

        request.addHeader(
                "Authorization",
                "Bearer "
        );

        filter.doFilter(request, response, filterChain);

        assertEquals(401, response.getStatus());

        verifyNoInteractions(filterChain);

        verifyNoInteractions(firebaseAuth);
    }

    @Test
    void shouldRejectInvalidFirebaseToken()
            throws Exception {

        request.addHeader(
                "Authorization",
                "Bearer invalid-token"
        );

        FirebaseAuthException exception =
                mock(FirebaseAuthException.class);

        when(firebaseAuth.verifyIdToken("invalid-token"))
                .thenThrow(exception);

        filter.doFilter(request, response, filterChain);

        assertEquals(401, response.getStatus());

        assertNull(
                SecurityContextHolder
                        .getContext()
                        .getAuthentication()
        );

        verifyNoInteractions(filterChain);
    }

    @Test
    void shouldRejectMalformedFirebaseToken()
            throws Exception {

        request.addHeader(
                "Authorization",
                "Bearer malformed-token"
        );

        when(firebaseAuth.verifyIdToken("malformed-token"))
                .thenThrow(
                        new IllegalArgumentException("Invalid token")
                );

        filter.doFilter(request, response, filterChain);

        assertEquals(401, response.getStatus());

        verifyNoInteractions(filterChain);
    }

    @Test
    void shouldRejectTokenWithoutRole()
            throws Exception {

        request.addHeader(
                "Authorization",
                "Bearer valid-token"
        );

        when(firebaseAuth.verifyIdToken("valid-token"))
                .thenReturn(firebaseToken);

        when(firebaseToken.getClaims())
                .thenReturn(Map.of());

        filter.doFilter(request, response, filterChain);

        assertEquals(403, response.getStatus());

        verifyNoInteractions(filterChain);
    }

    @Test
    void shouldRejectUnknownRole()
            throws Exception {

        request.addHeader(
                "Authorization",
                "Bearer valid-token"
        );

        when(firebaseAuth.verifyIdToken("valid-token"))
                .thenReturn(firebaseToken);

        when(firebaseToken.getClaims())
                .thenReturn(
                        Map.of("role", "ADMIN")
                );

        filter.doFilter(request, response, filterChain);

        assertEquals(403, response.getStatus());

        verifyNoInteractions(filterChain);
    }

    @Test
    void shouldRejectNonStringRole()
            throws Exception {

        request.addHeader(
                "Authorization",
                "Bearer valid-token"
        );

        when(firebaseAuth.verifyIdToken("valid-token"))
                .thenReturn(firebaseToken);

        when(firebaseToken.getClaims())
                .thenReturn(
                        Map.of("role", 123)
                );

        filter.doFilter(request, response, filterChain);

        assertEquals(403, response.getStatus());

        verifyNoInteractions(filterChain);
    }

    @ParameterizedTest
    @EnumSource(Role.class)
    void shouldAuthenticateUserWithValidRole(Role role)
            throws Exception {

        if (role == Role.CUSTOMER) {
            when(firebaseToken.isEmailVerified())
                    .thenReturn(true);
        }

        request.addHeader(
                "Authorization",
                "Bearer valid-token"
        );

        when(firebaseAuth.verifyIdToken("valid-token"))
                .thenReturn(firebaseToken);

        when(firebaseToken.getUid())
                .thenReturn("test-user-uid");

        when(firebaseToken.getClaims())
                .thenReturn(
                        Map.of("role", role.name())
                );

        filter.doFilter(request, response, filterChain);

        Authentication authentication =
                SecurityContextHolder
                        .getContext()
                        .getAuthentication();

        assertNotNull(authentication);

        assertTrue(authentication.isAuthenticated());

        assertEquals(
                "test-user-uid",
                authentication.getName()
        );

        assertEquals(
                1,
                authentication.getAuthorities().size()
        );

        assertTrue(
                authentication.getAuthorities()
                        .stream()
                        .anyMatch(authority ->
                                authority.getAuthority()
                                        .equals("ROLE_" + role.name())
                        )
        );

        assertEquals(200, response.getStatus());

        verify(filterChain).doFilter(request, response);
    }

    @Test
    void shouldRejectUnverifiedCustomer() throws Exception {

        request.addHeader(
                "Authorization",
                "Bearer unverified-token"
        );

        when(firebaseAuth.verifyIdToken("unverified-token"))
                .thenReturn(firebaseToken);

        when(firebaseToken.getClaims())
                .thenReturn(Map.of("role", "CUSTOMER"));

        when(firebaseToken.isEmailVerified())
                .thenReturn(false);

        filter.doFilter(request, response, filterChain);

        assertEquals(403, response.getStatus());

        assertNull(
                SecurityContextHolder
                        .getContext()
                        .getAuthentication()
        );

        verifyNoInteractions(filterChain);
    }
}
