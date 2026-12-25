package com.convoai.backend;

import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class DeleteController {
    private final ChatMessageRepository messages;
    private final UserSessionRepository sessions;

    DeleteController(ChatMessageRepository messages, UserSessionRepository sessions) {
        this.messages = messages;
        this.sessions = sessions;
    }

    @DeleteMapping("/api/messages/{id}")
    void delete(@PathVariable("id") Long id, @RequestHeader("Authorization") String header) {
        Long me = sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED))
            .userId;
        ChatMessage m = messages.findById(id)
            .filter(x -> x.senderId.equals(me))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        messages.delete(m);
    }
}