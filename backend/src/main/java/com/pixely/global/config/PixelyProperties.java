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
        String publicPath,
        Storage storage,
        Ai ai,
        OAuth oauth
) {
    /**
     * 브라우저가 보는 하위 경로 (배포: "/pixely", 로컬: "").
     * 프록시가 이 경로를 떼고 넘겨주므로 서버 안의 경로는 그대로이고, 브라우저에 주는 주소 · 쿠키 경로에만 붙인다.
     */
    public String basePath() {
        if (publicPath == null || publicPath.isBlank()) return "";
        String p = publicPath.trim().replaceAll("/+$", "");
        return p.isEmpty() ? "" : (p.startsWith("/") ? p : "/" + p);
    }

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

    public record Ai(String provider, int timeoutSeconds, int rateLimitPerMinute, int dailyImageLimitPerIp,
                     Mock mock, OpenAi openai, Gemini gemini, FastApi fastapi) {
        public record Mock(long delayMinMs, long delayMaxMs) {}
        public record OpenAi(String apiKey, String model, String baseUrl) {}
        public record Gemini(String apiKey, String model, String baseUrl) {}
        public record FastApi(String url) {}
    }
}
