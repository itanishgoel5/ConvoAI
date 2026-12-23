package com.convoai.backend;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "messages")
class ChatMessage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @Column(name = "sender_id")
    Long senderId;
    @Column(name = "recipient_id")
    Long recipientId;
    String body;
    @Column(name = "created_at")
    Instant createdAt;
    @Column(name = "read_at")
    Instant readAt;
        @Column(name = "file_name")
    String fileName;
    @Column(name = "file_type")
    String fileType;
}