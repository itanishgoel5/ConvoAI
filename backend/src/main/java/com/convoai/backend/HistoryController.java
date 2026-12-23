package com.convoai.backend;

import java.time.Instant;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class HistoryController {
        record Item(Long id, String from, String to, String text, String at, boolean read, String fileType) {}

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
                       @RequestParam(name = "seen", defaultValue = "false") boolean seen,
                       @RequestHeader("Authorization") String header) {
        UserSession s = sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(x -> x.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        AppUser me = users.findById(s.userId).orElseThrow();
        AppUser other = users.findByUsername(peer)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        List<ChatMessage> list = messages.history(me.id, other.id).reversed();

        if (seen) {
            for (ChatMessage m : list) {
                if (m.recipientId.equals(me.id) && m.readAt == null) {
                    m.readAt = Instant.now();
                    messages.save(m);
                }
            }
        }

        return list.stream()
            .map(m -> {
                boolean mine = m.senderId.equals(me.id);
                                return new Item(m.id, mine ? me.username : other.username,
                    mine ? other.username : me.username,
                    m.body, m.createdAt.toString(), m.readAt != null, m.fileType);
            })
            .toList();
    }
}