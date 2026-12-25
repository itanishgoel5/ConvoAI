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
    @org.springframework.beans.factory.annotation.Autowired
    org.springframework.jdbc.core.simple.JdbcClient db;

    @GetMapping("/api/contacts")
    List<String> contacts(@RequestHeader("Authorization") String header) {
        UserSession s = sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(x -> x.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return db.sql("select u.username from users u join messages m on u.id in (m.sender_id, m.recipient_id) where ? in (m.sender_id, m.recipient_id) and u.id <> ? group by u.username order by max(m.id) desc")
            .params(s.userId, s.userId).query(String.class).list();
    }
    @GetMapping("/api/users")
    List<String> search(@RequestParam("q") String q,
                        @RequestHeader("Authorization") String header) {
        UserSession s = sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(x -> x.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
                return users.findByUsername(q.trim().toLowerCase())
            .filter(u -> !u.id.equals(s.userId))
            .map(u -> List.of(u.username))
            .orElse(List.of());
    }
}