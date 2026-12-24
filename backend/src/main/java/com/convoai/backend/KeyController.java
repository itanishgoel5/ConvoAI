package com.convoai.backend;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class KeyController {
    record Keys(@NotBlank @Size(max = 100) String identityKey,
                @NotBlank @Size(max = 100) String fallbackKey) {}

    private final AppUserRepository users;
    private final UserSessionRepository sessions;
    private final UserKeyRepository keys;

    KeyController(AppUserRepository users, UserSessionRepository sessions, UserKeyRepository keys) {
        this.users = users;
        this.sessions = sessions;
        this.keys = keys;
    }

    @PutMapping("/api/keys")
    void publish(@Valid @RequestBody Keys body, @RequestHeader("Authorization") String header) {
        UserKey k = new UserKey();
        k.userId = userId(header);
        k.identityKey = body.identityKey();
        k.fallbackKey = body.fallbackKey();
        keys.save(k);
    }

    @GetMapping("/api/keys/{username}")
    Keys find(@PathVariable("username") String username,
              @RequestHeader("Authorization") String header) {
        userId(header);
        UserKey k = users.findByUsername(username)
            .flatMap(u -> keys.findById(u.id))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return new Keys(k.identityKey, k.fallbackKey);
    }

    private Long userId(String header) {
        return sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED))
            .userId;
    }
}