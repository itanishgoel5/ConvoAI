package com.convoai.backend;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.*;

@Configuration
@EnableWebSocket
class WebSocketConfig implements WebSocketConfigurer {
    private final ChatHandler chat;
    private final CallHandler call;

    WebSocketConfig(ChatHandler chat, CallHandler call) {
        this.chat = chat;
        this.call = call;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(chat, "/ws").setAllowedOrigins("http://localhost:5173");
        registry.addHandler(call, "/ws/call").setAllowedOrigins("http://localhost:5173");
    }
}