package org.sltech.hinkle.security;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class CurrentUserController {

    @GetMapping("/current-user")
    public CurrentUserResponse getCurrentUser(
            Authentication authentication
    ) {

        String firebaseUid = authentication.getName();

        Role role = authentication.getAuthorities()
                .stream()
                .map(authority -> authority.getAuthority())
                .filter(authority -> authority != null && authority.startsWith("ROLE_"))
                .map(authority -> authority.substring(5))
                .map(Role::valueOf)
                .findFirst()
                .orElseThrow();

        return new CurrentUserResponse(firebaseUid, role);
    }
}
