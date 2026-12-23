package com.convoai.backend;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.*;
import tools.jackson.databind.ObjectMapper;

@Component
class CallHandler extends TextWebSocketHandler {
    record Incoming(String type, String token, String to, String text) {}
    record Outgoing(String from, String text) {}
    record Client(String username, Instant expiresAt, WebSocketSession socket) {}

    private final Map<String, Client> clients = new ConcurrentHashMap<>();
    private final AppUserRepository users;
    private final UserSessionRepository sessions;
    private final ObjectMapper json;

    CallHandler(AppUserRepository users, UserSessionRepository sessions, ObjectMapper json) {
        this.users = users;
        this.sessions = sessions;
        this.json = json;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession socket) {
        socket.setTextMessageSizeLimit(65536);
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
            String name = users.findById(s.userId).orElseThrow().username;
            clients.put(socket.getId(), new Client(name, s.expiresAt,
                new ConcurrentWebSocketSessionDecorator(socket, 5000, 262144)));
            return;
        }

        Client me = clients.get(socket.getId());
        if (me == null || me.expiresAt().isBefore(Instant.now())) {
            socket.close(CloseStatus.POLICY_VIOLATION);
            return;
        }
        if (in.to() == null || in.text() == null) return;

        boolean found = false;
        for (Client c : clients.values()) {
            if (c.username().equals(in.to())) {
                send(c, new Outgoing(me.username(), in.text()));
                found = true;
            }
        }
        if (!found) send(me, new Outgoing(in.to(), "{\"kind\":\"offline\"}"));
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