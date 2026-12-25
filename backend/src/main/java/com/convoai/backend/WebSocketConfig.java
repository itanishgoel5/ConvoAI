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
        registry.addHandler(chat, "/ws").setAllowedOriginPatterns("http://localhost:5173", "https://*.trycloudflare.com","https://*.onrender.com");
        registry.addHandler(call, "/ws/call").setAllowedOriginPatterns("http://localhost:5173", "https://*.trycloudflare.com","https://*.onrender.com");
    }
}