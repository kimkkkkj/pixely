package com.pixely.domain.user.oauth;

import com.fasterxml.jackson.databind.JsonNode;
import com.pixely.global.config.PixelyProperties;

import java.util.Arrays;
import java.util.Optional;

/** 지원하는 소셜 로그인 제공자: 엔드포인트와 프로필 응답 해석 */
public enum OAuthProvider {

    GOOGLE("https://accounts.google.com/o/oauth2/v2/auth",
            "https://oauth2.googleapis.com/token",
            "https://openidconnect.googleapis.com/v1/userinfo",
            true) {
        @Override
        public OAuthProfile parse(JsonNode n) {
            return new OAuthProfile(text(n, "sub"), text(n, "email"),
                    n.path("email_verified").asBoolean(false), text(n, "name"));
        }
    },

    KAKAO("https://kauth.kakao.com/oauth/authorize",
            "https://kauth.kakao.com/oauth/token",
            "https://kapi.kakao.com/v2/user/me",
            false) {
        @Override
        public OAuthProfile parse(JsonNode n) {
            JsonNode account = n.path("kakao_account");
            String nickname = text(account.path("profile"), "nickname");
            if (nickname == null) nickname = text(n.path("properties"), "nickname");
            return new OAuthProfile(n.path("id").asText(null), text(account, "email"),
                    account.path("is_email_verified").asBoolean(false), nickname);
        }
    },

    NAVER("https://nid.naver.com/oauth2.0/authorize",
            "https://nid.naver.com/oauth2.0/token",
            "https://openapi.naver.com/v1/nid/me",
            true) {
        @Override
        public OAuthProfile parse(JsonNode n) {
            JsonNode r = n.path("response");
            String nickname = text(r, "nickname");
            if (nickname == null) nickname = text(r, "name");
            // 네이버는 본인 인증된 계정의 이메일만 제공한다
            return new OAuthProfile(text(r, "id"), text(r, "email"), text(r, "email") != null, nickname);
        }
    };

    final String authorizeUrl;
    final String tokenUrl;
    final String profileUrl;
    /** client secret 이 반드시 필요한가 (카카오는 콘솔에서 켰을 때만 사용) */
    final boolean secretRequired;

    OAuthProvider(String authorizeUrl, String tokenUrl, String profileUrl, boolean secretRequired) {
        this.authorizeUrl = authorizeUrl;
        this.tokenUrl = tokenUrl;
        this.profileUrl = profileUrl;
        this.secretRequired = secretRequired;
    }

    public abstract OAuthProfile parse(JsonNode profileJson);

    public String key() {
        return name().toLowerCase();
    }

    /** 화면에 보여 줄 이름 (안내 문구용) */
    public String label() {
        return switch (this) {
            case GOOGLE -> "구글";
            case KAKAO -> "카카오";
            case NAVER -> "네이버";
        };
    }

    public PixelyProperties.OAuth.Client client(PixelyProperties properties) {
        PixelyProperties.OAuth o = properties.oauth();
        if (o == null) return null;
        return switch (this) {
            case GOOGLE -> o.google();
            case KAKAO -> o.kakao();
            case NAVER -> o.naver();
        };
    }

    /** 키가 설정되어 있어야 켜진다 */
    public boolean enabled(PixelyProperties properties) {
        PixelyProperties.OAuth.Client c = client(properties);
        return c != null && c.hasId() && (!secretRequired || c.hasSecret());
    }

    public static Optional<OAuthProvider> from(String key) {
        return Arrays.stream(values()).filter(p -> p.key().equalsIgnoreCase(key)).findFirst();
    }

    private static String text(JsonNode node, String field) {
        JsonNode v = node.path(field);
        return v.isMissingNode() || v.isNull() || v.asText().isBlank() ? null : v.asText();
    }
}
