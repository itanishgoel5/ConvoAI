package com.convoai.backend;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "sessions")
class UserSession {
    @Id
    @Column(name = "token_hash")
    String tokenHash;
    @Column(name = "user_id")
    Long userId;
    @Column(name = "expires_at")
    Instant expiresAt;
}
