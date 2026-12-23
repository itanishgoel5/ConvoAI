package com.convoai.backend;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.time.Instant;
import java.util.UUID;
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

    FileController(AppUserRepository users, UserSessionRepository sessions,
                   ChatMessageRepository messages) {
        this.users = users;
        this.sessions = sessions;
        this.messages = messages;
    }

    @PostMapping("/api/files/{peer}")
    @ResponseStatus(HttpStatus.CREATED)
    void upload(@PathVariable("peer") String peer,
                @RequestParam("file") MultipartFile file,
                @RequestHeader("Authorization") String header) throws IOException {
        Long me = userId(header);
        AppUser other = users.findByUsername(peer)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        String type = detectType(file);

        String name = UUID.randomUUID().toString();
        Files.createDirectories(folder);
        try (InputStream in = file.getInputStream()) {
            Files.copy(in, folder.resolve(name));
        }

        ChatMessage m = new ChatMessage();
        m.senderId = me;
        m.recipientId = other.id;
                String original = String.valueOf(file.getOriginalFilename());
        m.body = type.startsWith("application/")
            ? original.substring(Math.max(0, original.length() - 100)) : "";
        m.createdAt = Instant.now();
        m.fileName = name;
        m.fileType = type;
        messages.save(m);
    }

    @GetMapping("/api/attachments/{id}")
    ResponseEntity<FileSystemResource> download(@PathVariable("id") Long id,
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

    private static String detectType(MultipartFile file) throws IOException {
        try (InputStream in = file.getInputStream()) {
            String s = new String(in.readNBytes(12), StandardCharsets.ISO_8859_1);
            if (s.startsWith("\u00ff\u00d8\u00ff")) return "image/jpeg";
            if (s.startsWith("\u0089PNG")) return "image/png";
            if (s.startsWith("GIF8")) return "image/gif";
            if (s.startsWith("RIFF") && s.endsWith("WEBP")) return "image/webp";
            if (s.startsWith("ftyp", 4)) return "video/mp4";
            if (s.startsWith("\u001aE\u00df\u00a3")) return "video/webm";
                        if (s.startsWith("%PDF")) return "application/pdf";
            if (s.startsWith("PK\u0003\u0004")
                    && String.valueOf(file.getOriginalFilename()).toLowerCase().endsWith(".docx")) {
                return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            }
        }
        throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    }
}