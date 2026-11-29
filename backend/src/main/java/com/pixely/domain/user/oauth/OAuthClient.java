package com.pixely.domain.user.oauth;

import com.fasterxml.jackson.databind.JsonNode;
import com.pixely.global.config.PixelyProperties;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;

/** 제공자와의 HTTP 통신: 인증 URL 생성 · 코드 → 토큰 교환 · 프로필 조회 */
@Slf4j
@Component
@RequiredArgsConstructor
public class OAuthClient {

    private final PixelyProperties properties;
    private final RestClient rest = RestClient.create();

    /** 제공자 콘솔에 등록할 Redirect URI */
    public String redirectUri(OAuthProvider provider) {
        String base = properties.publicBaseUrl() == null ? "" : properties.publicBaseUrl().replaceAll("/+$", "");
        return base + "/api/auth/oauth/" + provider.key() + "/callback";
    }

    public String authorizeUrl(OAuthProvider provider, String state) {
        PixelyProperties.OAuth.Client c = provider.client(properties);
        UriComponentsBuilder b = UriComponentsBuilder.fromUriString(provider.authorizeUrl)
                .queryParam("response_type", "code")
                .queryParam("client_id", c.clientId())
                .queryParam("redirect_uri", redirectUri(provider))
                .queryParam("state", state);
        if (c.scope() != null && !c.scope().isBlank()) b.queryParam("scope", c.scope());
        if (provider == OAuthProvider.GOOGLE) b.queryParam("prompt", "select_account");
        return b.encode().build().toUriString();
    }

    public OAuthProfile fetchProfile(OAuthProvider provider, String code, String state) {
        PixelyProperties.OAuth.Client c = provider.client(properties);
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "authorization_code");
        form.add("client_id", c.clientId());
        if (c.hasSecret()) form.add("client_secret", c.clientSecret());
        form.add("code", code);
        form.add("redirect_uri", redirectUri(provider));
        if (provider == OAuthProvider.NAVER) form.add("state", state);
        try {
            JsonNode token = rest.post().uri(provider.tokenUrl)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form).retrieve().body(JsonNode.class);
            String accessToken = token == null ? null : token.path("access_token").asText(null);
            if (accessToken == null || accessToken.isBlank()) {
                log.warn("OAuth {} token exchange returned no access_token: {}", provider,
                        token == null ? "empty" : token.path("error").asText(""));
                throw new BusinessException(ErrorCode.OAUTH_FAILED);
            }
            JsonNode profile = rest.get().uri(provider.profileUrl)
                    .header("Authorization", "Bearer " + accessToken)
                    .retrieve().body(JsonNode.class);
            OAuthProfile parsed = profile == null ? null : provider.parse(profile);
            if (parsed == null || parsed.providerId() == null) throw new BusinessException(ErrorCode.OAUTH_FAILED);
            return parsed;
        } catch (RestClientException e) {
            log.warn("OAuth {} request failed: {}", provider, e.getMessage());
            throw new BusinessException(ErrorCode.OAUTH_FAILED);
        }
    }
}
