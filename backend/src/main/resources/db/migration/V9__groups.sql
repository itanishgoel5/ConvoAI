CREATE TABLE chat_groups (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(40) NOT NULL
);
CREATE TABLE group_members (
    group_id BIGINT NOT NULL REFERENCES chat_groups(id),
    user_id BIGINT NOT NULL REFERENCES users(id),
    PRIMARY KEY (group_id, user_id)
);
CREATE TABLE group_messages (
    id BIGSERIAL PRIMARY KEY,
    group_id BIGINT NOT NULL REFERENCES chat_groups(id),
    sender_id BIGINT NOT NULL REFERENCES users(id),
    recipient_id BIGINT NOT NULL REFERENCES users(id),
    body VARCHAR(12000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);