package com.convoai.backend;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

interface AppUserRepository extends JpaRepository<AppUser, Long> {
    boolean existsByUsername(String username);
    Optional<AppUser> findByUsername(String username);
    List<AppUser> findTop10ByUsernameStartingWith(String prefix);
        boolean existsByEmail(String email);
}