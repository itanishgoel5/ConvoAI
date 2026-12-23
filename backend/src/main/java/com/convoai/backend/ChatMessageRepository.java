package com.convoai.backend;

import java.util.List;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    @Query("select m from ChatMessage m where (m.senderId = :a and m.recipientId = :b) or (m.senderId = :b and m.recipientId = :a) order by m.id desc limit 50")
    List<ChatMessage> history(@Param("a") Long a, @Param("b") Long b);
}
