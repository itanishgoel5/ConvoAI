package com.convoai.backend;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class LoginController {
    record LoginRequest(String username, String password) {}
    record LoginResponse(String token, String username) {}

    private final AppUserRepository users;
    private final UserSessionRepository sessions;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    LoginController(AppUserRepository users, UserSessionRepository sessions) {
        this.users = users;
        this.sessions = sessions;
    }

    @PostMapping("/api/auth/login")
    LoginResponse login(@RequestBody LoginRequest request) {
        AppUser user = users.findByUsername(request.username())
            .filter(u -> request.password() != null && encoder.matches(request.password(), u.passwordHash))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));

        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        UserSession session = new UserSession();
        session.tokenHash = hash(token);
        session.userId = user.id;
        session.expiresAt = Instant.now().plus(Duration.ofHours(12));
        sessions.save(session);
        return new LoginResponse(token, user.username);
    }

    @GetMapping("/api/me")
    Map<String, String> me(@RequestHeader("Authorization") String header) {
        UserSession session = sessions.findById(hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return Map.of("username", users.findById(session.userId).orElseThrow().username);
    }

    static String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                .digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}

