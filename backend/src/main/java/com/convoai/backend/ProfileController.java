package com.convoai.backend;

import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class ProfileController {
    record Profile(String displayName, String about, String photo) {}

    private final JdbcClient db;
    private final UserSessionRepository sessions;

    ProfileController(JdbcClient db, UserSessionRepository sessions) {
        this.db = db;
        this.sessions = sessions;
    }

    @GetMapping("/api/profile/{username}")
    Profile find(@PathVariable("username") String username, @RequestHeader("Authorization") String header) {
        userId(header);
        return db.sql("select display_name, about, photo from users where username = ?")
            .param(username)
            .query((rs, n) -> new Profile(rs.getString(1), rs.getString(2), rs.getString(3)))
            .optional()
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @PutMapping("/api/profile")
    void save(@RequestBody Profile p, @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        boolean badPhoto = p.photo() != null && (p.photo().length() > 60000
            || !p.photo().matches("data:image/jpeg;base64,[A-Za-z0-9+/=]+"));
        if (badPhoto || (p.displayName() != null && p.displayName().length() > 40)
                || (p.about() != null && p.about().length() > 140)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        db.sql("update users set display_name = ?, about = ?, photo = ? where id = ?")
            .params(p.displayName(), p.about(), p.photo(), me).update();
    }

    private Long userId(String header) {
        return sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED))
            .userId;
    }
}