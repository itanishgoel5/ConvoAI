
package com.convoai.backend;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
class AuthController {

    record RegisterRequest(
        @NotBlank @Size(max = 40) String fullName,
        @NotBlank @Email @Size(max = 100) String email,
        @NotNull @Pattern(regexp = "[a-z0-9_]{3,30}") String username,
        @NotNull @Size(min = 8, max = 72) String password
    ) {}

    record UserResponse(
        Long id,
        String username,
        String displayName,
        String email
    ) {}

    private final AppUserRepository users;
    private final BCryptPasswordEncoder encoder =
        new BCryptPasswordEncoder();

    AuthController(AppUserRepository users) {
        this.users = users;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    UserResponse register(@Valid @RequestBody RegisterRequest request) {

        String username = request.username();
        String email = request.email().trim().toLowerCase();

        if (users.existsByUsername(username)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Username taken"
            );
        }

        if (users.existsByEmail(email)) {
            throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Email used"
            );
        }

        AppUser user = new AppUser();

        user.username = username;
        user.displayName = request.fullName().trim();
        user.email = email;
        user.passwordHash = encoder.encode(request.password());

        users.save(user);

        return new UserResponse(
            user.id,
            user.username,
            user.displayName,
            user.email
        );
    }
}
