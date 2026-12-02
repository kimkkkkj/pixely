package com.pixely;

import com.pixely.domain.user.UserRepository;
import com.pixely.domain.user.oauth.OAuthProfile;
import com.pixely.domain.user.oauth.OAuthProvider;
import com.pixely.domain.user.oauth.OAuthService;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** 구글만 키가 설정된 상태로 소셜 로그인 흐름을 확인한다 (실제 제공자 호출 없음) */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "pixely.oauth.google.client-id=test-google-id",
        "pixely.oauth.google.client-secret=test-google-secret",
        "pixely.public-base-url=http://localhost:5174",
})
class OAuthIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired OAuthService oauthService;
    @Autowired UserRepository userRepository;

    @Test
    void onlyConfiguredProvidersAreListed() throws Exception {
        mvc.perform(get("/api/auth/oauth/providers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0]").value("google"));
    }

    @Test
    void disabledProviderRedirectsBackToLoginWithMessage() throws Exception {
        mvc.perform(get("/api/auth/oauth/kakao/start"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrlPattern("http://localhost:5174/login?oauthError=*"));
    }

    @Test
    void startSetsStateCookieAndRedirectsToProvider() throws Exception {
        MvcResult r = mvc.perform(get("/api/auth/oauth/google/start").param("from", "/history"))
                .andExpect(status().is3xxRedirection()).andReturn();
        String location = r.getResponse().getRedirectedUrl();
        assertThat(location).startsWith("https://accounts.google.com/o/oauth2/v2/auth")
                .contains("client_id=test-google-id")
                .contains("redirect_uri=http://localhost:5174/api/auth/oauth/google/callback")
                .contains("state=");
        String setCookie = r.getResponse().getHeader("Set-Cookie");
        assertThat(setCookie).contains("pixely_oauth=").contains("HttpOnly").contains("SameSite=Lax");
    }

    @Test
    void callbackRejectsMismatchedOrMissingState() throws Exception {
        mvc.perform(get("/api/auth/oauth/google/callback").param("code", "c").param("state", "attacker")
                        .cookie(new Cookie("pixely_oauth", "real-state|%2Fstudio")))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrlPattern("http://localhost:5174/login?oauthError=*"));
        mvc.perform(get("/api/auth/oauth/google/callback").param("code", "c").param("state", "s"))
                .andExpect(redirectedUrlPattern("http://localhost:5174/login?oauthError=*"));
    }

    @Test
    void cancelledLoginRedirectsWithMessage() throws Exception {
        mvc.perform(get("/api/auth/oauth/google/callback").param("error", "access_denied"))
                .andExpect(redirectedUrlPattern("http://localhost:5174/login?oauthError=*"));
    }

    @Test
    void socialLoginCreatesUserOnceAndReusesIt() {
        String id = "g-" + UUID.randomUUID();
        String email = id + "@gmail.test";
        var first = oauthService.login(OAuthProvider.GOOGLE, new OAuthProfile(id, email, true, "구글 사용자"));
        var second = oauthService.login(OAuthProvider.GOOGLE, new OAuthProfile(id, email, true, "이름 바뀜"));
        assertThat(first.user().id()).isEqualTo(second.user().id());
        assertThat(first.user().nickname()).isEqualTo("구글 사용자");
        assertThat(first.accessToken()).isNotBlank();
        var saved = userRepository.findById(first.user().id()).orElseThrow();
        assertThat(saved.getProvider()).isEqualTo("GOOGLE");
        assertThat(saved.getProviderId()).isEqualTo(id);
    }

    @Test
    void socialLoginWithoutEmailGetsInternalAddress() {
        String id = UUID.randomUUID().toString().substring(0, 10);
        var res = oauthService.login(OAuthProvider.KAKAO, new OAuthProfile(id, null, false, "카"));
        assertThat(res.user().email()).isEqualTo("kakao_" + id + "@social.pixely.local");
        assertThat(res.user().nickname()).isEqualTo("Pixely 사용자");   // 2자 미만이면 기본 닉네임
    }

    @Test
    void socialLoginDoesNotTakeOverExistingEmailAccount() throws Exception {
        String email = "own" + UUID.randomUUID().toString().substring(0, 8) + "@test.com";
        mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"password123\",\"nickname\":\"주인\"}"))
                .andExpect(status().isCreated());
        assertThatThrownBy(() -> oauthService.login(OAuthProvider.NAVER, new OAuthProfile("n-1", email, true, "남")))
                .isInstanceOf(BusinessException.class)
                .hasMessage("이미 이메일로 가입된 계정이에요. 이메일과 비밀번호로 로그인해 주세요.")
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.OAUTH_EMAIL_IN_USE);
    }

    @Test
    void sameEmailFromAnotherProviderSaysWhichOneToUse() {
        String email = "both" + UUID.randomUUID().toString().substring(0, 8) + "@test.com";
        oauthService.login(OAuthProvider.NAVER, new OAuthProfile("n-" + UUID.randomUUID(), email, true, "네이버사람"));
        assertThatThrownBy(() -> oauthService.login(OAuthProvider.GOOGLE, new OAuthProfile("g-" + UUID.randomUUID(), email, true, "구글사람")))
                .isInstanceOf(BusinessException.class)
                .hasMessage("이미 네이버로 가입된 이메일이에요. 네이버로 로그인해 주세요.")
                .extracting(e -> ((BusinessException) e).getErrorCode())
                .isEqualTo(ErrorCode.OAUTH_EMAIL_IN_USE);
    }

    @Test
    void socialAccountCannotLogInWithPassword() throws Exception {
        String id = "g-" + UUID.randomUUID();
        var res = oauthService.login(OAuthProvider.GOOGLE, new OAuthProfile(id, id + "@gmail.test", true, "구글"));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + res.user().email() + "\",\"password\":\"anything123\"}"))
                .andExpect(status().isUnauthorized());
    }
}
