package com.convoai.backend;

import java.time.Instant;
import java.util.*;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

interface UnreadRepository extends Repository<ChatMessage, Long> {
    @Query("select u.username, count(m) from ChatMessage m, AppUser u where u.id = m.senderId and m.recipientId = :me and m.readAt is null group by u.username")
    List<Object[]> count(@Param("me") Long me);

    @Transactional
    @Modifying
    @Query("update ChatMessage m set m.readAt = :now where m.recipientId = :me and m.readAt is null and m.senderId = (select u.id from AppUser u where u.username = :peer)")
    void markRead(@Param("me") Long me, @Param("peer") String peer, @Param("now") Instant now);
}

@RestController
class UnreadController {
    private final UnreadRepository unread;
    private final UserSessionRepository sessions;

    UnreadController(UnreadRepository unread, UserSessionRepository sessions) {
        this.unread = unread;
        this.sessions = sessions;
    }

    @GetMapping("/api/unread")
    Map<String, Long> count(@RequestHeader("Authorization") String header) {
        Map<String, Long> result = new HashMap<>();
        for (Object[] row : unread.count(userId(header))) {
            result.put((String) row[0], (Long) row[1]);
        }
        return result;
    }

    @PostMapping("/api/unread/{peer}")
    void markRead(@PathVariable("peer") String peer, @RequestHeader("Authorization") String header) {
        unread.markRead(userId(header), peer, Instant.now());
    }

    private Long userId(String header) {
        return sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED))
            .userId;
    }
}