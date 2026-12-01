package com.pixely.global.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.Arrays;
import java.util.List;

@ConfigurationProperties(prefix = "pixely")
public record PixelyProperties(
        Jwt jwt,
        Admin admin,
        Cors cors,
        String publicBaseUrl,
        Storage storage,
        Ai ai,
        OAuth oauth
) {
    public record Jwt(String secret, long expirationMinutes) {}

    public record Admin(String email, String password) {}

    public record Cors(String allowedOrigins) {
        public List<String> originList() {
            if (allowedOrigins == null || allowedOrigins.isBlank()) return List.of();
            return Arrays.stream(allowedOrigins.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
        }
    }

    public record Storage(String uploadDir) {}

    /** 소셜 로그인. client-id 가 비어 있는 제공자는 꺼진다 */
    public record OAuth(Client google, Client kakao, Client naver) {
        public record Client(String clientId, String clientSecret, String scope) {
            public boolean hasId() { return clientId != null && !clientId.isBlank(); }
            public boolean hasSecret() { return clientSecret != null && !clientSecret.isBlank(); }
        }
    }

    public record Ai(String provider, int timeoutSeconds, int rateLimitPerMinute, int dailyLimitPerIp,
                     Mock mock, OpenAi openai, Gemini gemini, FastApi fastapi) {
        public record Mock(long delayMinMs, long delayMaxMs) {}
        public record OpenAi(String apiKey, String model, String baseUrl) {}
        public record Gemini(String apiKey, String model, String baseUrl) {}
        public record FastApi(String url) {}
    }
}
