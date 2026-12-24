package com.convoai.backend;

import org.springframework.data.jpa.repository.JpaRepository;

interface UserKeyRepository extends JpaRepository<UserKey, Long> {}