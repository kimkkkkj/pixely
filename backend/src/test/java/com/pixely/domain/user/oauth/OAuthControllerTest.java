package com.pixely.domain.user.oauth;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** 로그인 후 돌아갈 경로: 앱 안의 경로만 허용 (오픈 리다이렉트 방지) */
class OAuthControllerTest {

    @Test
    void safeFromKeepsInAppPaths() {
        assertThat(OAuthController.safeFrom("/history")).isEqualTo("/history");
        assertThat(OAuthController.safeFrom("/studio?generation=3")).isEqualTo("/studio?generation=3");
    }

    @Test
    void safeFromRejectsExternalOrAuthPaths() {
        assertThat(OAuthController.safeFrom(null)).isEqualTo("/studio");
        assertThat(OAuthController.safeFrom("https://evil.example")).isEqualTo("/studio");
        assertThat(OAuthController.safeFrom("//evil.example")).isEqualTo("/studio");
        assertThat(OAuthController.safeFrom("/\\evil.example")).isEqualTo("/studio");
        assertThat(OAuthController.safeFrom("/login")).isEqualTo("/studio");
    }
}
