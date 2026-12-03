package org.sltech.hinkle.security;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class OwnershipAuthorizationTest {

    private final OwnershipAuthorization ownership = new OwnershipAuthorization();

    @AfterEach
    void clearContext() {
        SecurityContextHolder.clearContext();
    }

    private void authenticate(String uid, String role) {
        var context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(new UsernamePasswordAuthenticationToken(
                uid, null, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
        SecurityContextHolder.setContext(context);
    }

    @ParameterizedTest
    @CsvSource({"customer-a,customer-a", "customer-b,customer-b"})
    void allowsOnlyTheMatchingCustomer(String requester, String storedOwner) {
        authenticate(requester, "CUSTOMER");
        assertEquals(requester, ownership.requireCustomerUid());
        assertDoesNotThrow(() -> ownership.requireCustomerOwnership(storedOwner));
    }

    @ParameterizedTest
    @CsvSource({"customer-a,customer-b", "customer-b,customer-a"})
    void rejectsCrossCustomerAccess(String requester, String storedOwner) {
        authenticate(requester, "CUSTOMER");
        assertThrows(AccessDeniedException.class,
                () -> ownership.requireCustomerOwnership(storedOwner));
    }

    @ParameterizedTest
    @NullAndEmptySource
    @ValueSource(strings = " ")
    void rejectsMissingOwnership(String storedOwner) {
        authenticate("customer-a", "CUSTOMER");
        assertThrows(AccessDeniedException.class,
                () -> ownership.requireCustomerOwnership(storedOwner));
    }

    @ParameterizedTest
    @ValueSource(strings = {"EMPLOYEE", "OWNER"})
    void staffCannotUseCustomerOnlyOwnershipChecks(String role) {
        authenticate("customer-a", role);
        assertThrows(AccessDeniedException.class,
                () -> ownership.requireCustomerOwnership("customer-a"));
    }

    @Test
    void rejectsMissingAuthentication() {
        SecurityContextHolder.clearContext();
        assertThrows(AccessDeniedException.class, ownership::requireCustomerUid);
    }

    @Test
    void rejectsUnauthenticatedToken() {
        SecurityContextHolder.getContext().setAuthentication(
                new UsernamePasswordAuthenticationToken("customer-a", null));
        assertThrows(AccessDeniedException.class, ownership::requireCustomerUid);
    }

    @Test
    void rejectsAnonymousAuthentication() {
        SecurityContextHolder.getContext().setAuthentication(new AnonymousAuthenticationToken(
                "test-key", "anonymousUser", List.of(new SimpleGrantedAuthority("ROLE_ANONYMOUS"))));
        assertThrows(AccessDeniedException.class, ownership::requireCustomerUid);
    }

    @Test
    void rejectsNonStringPrincipal() {
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                123, null, List.of(new SimpleGrantedAuthority("ROLE_CUSTOMER"))));
        assertThrows(AccessDeniedException.class, ownership::requireCustomerUid);
    }

    @Test
    void rejectsBlankCustomerUid() {
        authenticate(" ", "CUSTOMER");
        assertThrows(AccessDeniedException.class, ownership::requireCustomerUid);
    }
}
