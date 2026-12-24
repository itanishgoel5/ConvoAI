package com.convoai.backend;

import jakarta.persistence.*;

@Entity
@Table(name = "attachments")
class Attachment {
    @Id
    String id;
    @Column(name = "sender_id")
    Long senderId;
    @Column(name = "recipient_id")
    Long recipientId;
}