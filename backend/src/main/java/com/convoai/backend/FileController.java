package com.convoai.backend;

import java.io.*;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import org.springframework.core.io.FileSystemResource;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
class FileController {
    private final Path folder = Path.of("uploads");
    private final AppUserRepository users;
    private final UserSessionRepository sessions;
    private final ChatMessageRepository messages;
    private final AttachmentRepository attachments;

    FileController(AppUserRepository users, UserSessionRepository sessions,
                   ChatMessageRepository messages, AttachmentRepository attachments) {
        this.users = users;
        this.sessions = sessions;
        this.messages = messages;
        this.attachments = attachments;
    }

    @PostMapping("/api/secure-files/{peer}")
    Map<String, String> upload(@PathVariable("peer") String peer,
            @RequestParam("file") MultipartFile file,
            @RequestHeader("Authorization") String header) throws IOException {
        Attachment a = new Attachment();
        a.senderId = userId(header);
        a.recipientId = users.findByUsername(peer)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND)).id;
        a.id = UUID.randomUUID().toString();
        Files.createDirectories(folder);
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, folder.resolve(a.id));
        }
        attachments.save(a);
        return Map.of("id", a.id);
    }

    @GetMapping("/api/secure-files/{id}")
    ResponseEntity<FileSystemResource> download(@PathVariable("id") String id,
            @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        Attachment a = attachments.findById(id)
            .filter(x -> x.senderId.equals(me) || x.recipientId.equals(me))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_OCTET_STREAM)
            .body(new FileSystemResource(folder.resolve(a.id)));
    }

    // Old files that were sent before encryption
    @GetMapping("/api/attachments/{id}")
    ResponseEntity<FileSystemResource> old(@PathVariable("id") Long id,
            @RequestHeader("Authorization") String header) {
        Long me = userId(header);
        ChatMessage m = messages.findById(id)
            .filter(x -> x.fileName != null && (x.senderId.equals(me) || x.recipientId.equals(me)))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(m.fileType))
            .header("X-Content-Type-Options", "nosniff")
            .body(new FileSystemResource(folder.resolve(m.fileName)));
    }

    private Long userId(String header) {
        return sessions.findById(LoginController.hash(header.replace("Bearer ", "")))
            .filter(s -> s.expiresAt.isAfter(Instant.now()))
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED))
            .userId;
    }
}