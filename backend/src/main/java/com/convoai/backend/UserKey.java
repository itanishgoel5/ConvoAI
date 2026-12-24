package com.convoai.backend;

import jakarta.persistence.*;

@Entity
@Table(name = "user_keys")
class UserKey {
    @Id
    @Column(name = "user_id")
    Long userId;
    @Column(name = "identity_key")
    String identityKey;
    @Column(name = "fallback_key")
    String fallbackKey;
}