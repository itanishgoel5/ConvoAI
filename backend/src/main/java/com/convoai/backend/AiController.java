package com.convoai.backend;

import java.time.Instant;
import java.util.*;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
class AiController {
    record Message(String sender, String text) {}
    record Request(boolean consent, List<Message> messages) {}

    private final UserSessionRepository sessions;
    private final RestClient ai;

    AiController(UserSessionRepository sessions) {
        this.sessions = sessions;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(5000);
        factory.setReadTimeout(200000);
        this.ai = RestClient.builder().requestFactory(factory)
            .baseUrl("http://127.0.0.1:8000").build();
    }

    @PostMapping("/api/ai/summarize")
    ResponseEntity<String> summarize(@RequestBody Request request,
            @RequestHeader("Authorization") String header) {
        sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!request.consent() || request.messages() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        try {
            String result = ai.post().uri("/ai/summarize")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("messages", request.messages()))
                .retrieve().body(String.class);
            return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(result);
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
    }
        record ReplyRequest(boolean consent, String me, String tone, List<Message> messages) {}

    @PostMapping("/api/ai/smart-reply")
    ResponseEntity<String> smartReply(@RequestBody ReplyRequest request,
            @RequestHeader("Authorization") String header) {
        sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!request.consent() || request.messages() == null
                || request.me() == null || request.tone() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        try {
            String result = ai.post().uri("/ai/smart-reply")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("me", request.me(), "tone", request.tone(), "messages", request.messages()))
                .retrieve().body(String.class);
            return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(result);
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
        
    }
        record TranslateRequest(boolean consent, String text, String language) {}

    @PostMapping("/api/ai/translate")
    ResponseEntity<String> translate(@RequestBody TranslateRequest request,
            @RequestHeader("Authorization") String header) {
        sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!request.consent() || request.text() == null || request.language() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        try {
            String result = ai.post().uri("/ai/translate")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("text", request.text(), "language", request.language()))
                .retrieve().body(String.class);
            return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(result);
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
    }
        record AskRequest(boolean consent, String question, List<Message> messages) {}

    @PostMapping("/api/ai/ask")
    ResponseEntity<String> ask(@RequestBody AskRequest request,
            @RequestHeader("Authorization") String header) {
        sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (!request.consent() || request.question() == null || request.messages() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        try {
            String result = ai.post().uri("/ai/ask")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("question", request.question(), "messages", request.messages()))
                .retrieve().body(String.class);
            return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(result);
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY);
        }
    }
}