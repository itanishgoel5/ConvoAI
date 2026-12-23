package com.convoai.backend;

import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class UserController {
    private final AppUserRepository users;
    private final UserSessionRepository sessions;

    UserController(AppUserRepository users, UserSessionRepository sessions) {
        this.users = users;
        this.sessions = sessions;
    }

    @GetMapping("/api/users")
    List<String> search(@RequestParam("q") String q,
                        @RequestHeader("Authorization") String header) {
        UserSession s = sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(x -> x.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return users.findTop10ByUsernameStartingWith(q).stream()
            .filter(u -> !u.id.equals(s.userId))
            .map(u -> u.username)
            .toList();
    }
}