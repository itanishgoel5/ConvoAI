package com.convoai.backend;

import jakarta.persistence.*;

@Entity
@Table(name = "users")
class AppUser {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    String username;
    @Column(name = "password_hash")
    String passwordHash;
        @Column(name = "display_name")
    String displayName;
    String email;
}
