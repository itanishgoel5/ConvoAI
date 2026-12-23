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
        @NotNull @Pattern(regexp = "[a-z0-9_]{3,30}") String username,
        @NotNull @Size(min = 8, max = 72) String password) {}
    record UserResponse(Long id, String username) {}

    private final AppUserRepository users;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    AuthController(AppUserRepository users) {
        this.users = users;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    UserResponse register(@Valid @RequestBody RegisterRequest request) {
        if (users.existsByUsername(request.username())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username taken");
        }
        AppUser user = new AppUser();
        user.username = request.username();
        user.passwordHash = encoder.encode(request.password());
        users.save(user);
        return new UserResponse(user.id, user.username);
    }
}
