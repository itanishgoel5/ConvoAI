CREATE TABLE attachments (
    id VARCHAR(36) PRIMARY KEY,
    sender_id BIGINT NOT NULL REFERENCES users(id),
    recipient_id BIGINT NOT NULL REFERENCES users(id)
);