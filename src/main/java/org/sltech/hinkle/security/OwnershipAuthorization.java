package org.sltech.hinkle.security;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** Customer-only record authorization, in addition to endpoint role checks. */
@Component
public class OwnershipAuthorization {

    public boolean isCustomer() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return authentication != null && authentication.isAuthenticated()
                && authentication.getAuthorities().stream().anyMatch(
                        authority -> "ROLE_CUSTOMER".equals(authority.getAuthority()));
    }

    /** Use this verified UID to scope customer queries and assign new records. */
    public String requireCustomerUid() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()
                || authentication instanceof AnonymousAuthenticationToken
                || !(authentication.getPrincipal() instanceof String uid)
                || uid.isBlank()
                || authentication.getAuthorities().stream().noneMatch(
                        authority -> "ROLE_CUSTOMER".equals(authority.getAuthority()))) {
            throw new AccessDeniedException("Customer authentication required");
        }
        return uid;
    }

    /** Pass only the owner UID retrieved from trusted persistent data. */
    public void requireCustomerOwnership(String storedOwnerFirebaseUid) {
        String customerUid = requireCustomerUid();
        if (!customerUid.equals(storedOwnerFirebaseUid)) {
            throw new AccessDeniedException("Customer resource access denied");
        }
    }
}
