package com.convoai.backend;

import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class HistoryController {
    record Item(String from, String to, String text, String at) {}

    private final AppUserRepository users;
    private final UserSessionRepository sessions;
    private final ChatMessageRepository messages;

    HistoryController(AppUserRepository users, UserSessionRepository sessions,
                      ChatMessageRepository messages) {
        this.users = users;
        this.sessions = sessions;
        this.messages = messages;
    }

    @GetMapping("/api/messages/{peer}")
    List<Item> history(@PathVariable("peer") String peer,
                       @RequestHeader("Authorization") String header) {
        UserSession s = sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(x -> x.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        AppUser me = users.findById(s.userId).orElseThrow();
        AppUser other = users.findByUsername(peer)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return messages.history(me.id, other.id).reversed().stream()
            .map(m -> m.senderId.equals(me.id)
                ? new Item(me.username, other.username, m.body, m.createdAt.toString())
                : new Item(other.username, me.username, m.body, m.createdAt.toString()))
            .toList();
    }
}