package com.convoai.backend;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.*;
import tools.jackson.databind.ObjectMapper;

@Component
class ChatHandler extends TextWebSocketHandler {
    record Incoming(String type, String token, String to, String text) {}
        record Outgoing(String type, String from, String to, String text, String at) {
        Outgoing(String type, String from, String to, String text) {
            this(type, from, to, text, null);
        }
    }
    record Client(Long userId, Instant expiresAt, WebSocketSession socket) {}

    private final Map<String, Client> clients = new ConcurrentHashMap<>();
    private final AppUserRepository users;
    private final UserSessionRepository sessions;
    private final ChatMessageRepository messages;
    private final ObjectMapper json;

    ChatHandler(AppUserRepository users, UserSessionRepository sessions,
                ChatMessageRepository messages, ObjectMapper json) {
        this.users = users;
        this.sessions = sessions;
        this.messages = messages;
        this.json = json;
    }

    @Override
    protected void handleTextMessage(WebSocketSession socket, TextMessage frame) throws Exception {
        Incoming in = json.readValue(frame.getPayload(), Incoming.class);

        if ("auth".equals(in.type()) && in.token() != null) {
            UserSession s = sessions.findById(LoginController.hash(in.token())).orElse(null);
            if (s == null || s.expiresAt.isBefore(Instant.now())) {
                socket.close(CloseStatus.POLICY_VIOLATION);
                return;
            }
            clients.put(socket.getId(), new Client(s.userId, s.expiresAt,
                new ConcurrentWebSocketSessionDecorator(socket, 5000, 65536)));
            return;
        }

        Client me = clients.get(socket.getId());
        if (me == null || me.expiresAt().isBefore(Instant.now())) {
            socket.close(CloseStatus.POLICY_VIOLATION);
            return;
        }

        if ("presence".equals(in.type()) && in.to() != null) {
            users.findByUsername(in.to()).ifPresent(r -> {
                boolean online = clients.values().stream().anyMatch(c -> c.userId().equals(r.id));
                send(me, new Outgoing("presence", r.username, null, online ? "online" : "offline"));
            });
            return;
        }

        if ("typing".equals(in.type()) && in.to() != null) {
            users.findByUsername(in.to()).ifPresent(r -> {
                String name = users.findById(me.userId()).orElseThrow().username;
                for (Client c : clients.values()) {
                    if (c.userId().equals(r.id)) send(c, new Outgoing("typing", name, r.username, null));
                }
            });
            return;
        }

        if (in.to() == null || in.text() == null || in.text().isBlank() || in.text().length() > 12000) return;

        AppUser recipient = users.findByUsername(in.to()).orElse(null);
        if (recipient == null) {
            send(me, new Outgoing("error", null, in.to(), "User not found"));
            return;
        }

        ChatMessage m = new ChatMessage();
        m.senderId = me.userId();
        m.recipientId = recipient.id;
        m.body = in.text();
        m.createdAt = Instant.now();
        messages.save(m);

        String from = users.findById(me.userId()).orElseThrow().username;
                Outgoing out = new Outgoing("message", from, recipient.username, m.body, m.createdAt.toString());
        for (Client c : clients.values()) {
            if (c.userId().equals(recipient.id) || c.userId().equals(me.userId())) send(c, out);
        }
    }
    @Override
    public void afterConnectionEstablished(WebSocketSession socket) {
        socket.setTextMessageSizeLimit(65536);
    }
    private void send(Client client, Outgoing out) {
        try {
            client.socket().sendMessage(new TextMessage(json.writeValueAsString(out)));
        } catch (Exception e) {
            clients.values().remove(client);
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession socket, CloseStatus status) {
        clients.remove(socket.getId());
    }
}