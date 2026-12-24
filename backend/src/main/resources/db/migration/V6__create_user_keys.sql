CREATE TABLE user_keys (
    user_id BIGINT PRIMARY KEY REFERENCES users(id),
    identity_key VARCHAR(100) NOT NULL,
    fallback_key VARCHAR(100) NOT NULL
);