package com.pixely.domain.user.oauth;

import com.pixely.domain.user.dto.AuthDtos.TokenResponse;
import com.pixely.global.common.ApiResponse;
import com.pixely.global.config.PixelyProperties;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;
import java.util.List;

/**
 * 소셜 로그인 흐름 (브라우저 이동으로 진행)
 * 1) /start    : state 를 쿠키에 저장하고 제공자 로그인 화면으로 보낸다
 * 2) /callback : state 확인 → 코드로 프로필 조회 → 가입/로그인 → 프론트 /oauth/callback#token=... 로 보낸다
 * 토큰은 URL 조각(#)으로 넘겨 서버 로그 · Referer 에 남지 않게 한다.
 */
@Slf4j
@RestController
@RequestMapping("/api/auth/oauth")
@RequiredArgsConstructor
public class OAuthController {

    private static final String COOKIE = "pixely_oauth";
    private static final String COOKIE_PATH = "/api/auth/oauth";   // 브라우저 기준으로는 앞에 하위 경로가 붙는다
    private static final SecureRandom RANDOM = new SecureRandom();

    private final PixelyProperties properties;
    private final OAuthClient client;
    private final OAuthService service;

    /** 키가 설정된(사용 가능한) 제공자 목록: ["google", "kakao", "naver"] */
    @GetMapping("/providers")
    public ApiResponse<List<String>> providers() {
        return ApiResponse.ok(Arrays.stream(OAuthProvider.values())
                .filter(p -> p.enabled(properties)).map(OAuthProvider::key).toList());
    }

    @GetMapping("/{provider}/start")
    public void start(@PathVariable String provider, @RequestParam(required = false) String from,
                      HttpServletResponse res) throws IOException {
        OAuthProvider p = OAuthProvider.from(provider).filter(x -> x.enabled(properties)).orElse(null);
        if (p == null) {
            failRedirect(res, "아직 사용할 수 없는 로그인 방식이에요.");
            return;
        }
        String state = randomState();
        String value = state + "|" + URLEncoder.encode(safeFrom(from), StandardCharsets.UTF_8);
        res.addHeader(HttpHeaders.SET_COOKIE, cookie(value, Duration.ofMinutes(10)).toString());
        res.sendRedirect(client.authorizeUrl(p, state));
    }

    @GetMapping("/{provider}/callback")
    public void callback(@PathVariable String provider,
                         @RequestParam(required = false) String code,
                         @RequestParam(required = false) String state,
                         @RequestParam(required = false) String error,
                         @CookieValue(name = COOKIE, required = false) String saved,
                         HttpServletResponse res) throws IOException {
        res.addHeader(HttpHeaders.SET_COOKIE, cookie("", Duration.ZERO).toString());   // 한 번만 쓰고 지운다
        OAuthProvider p = OAuthProvider.from(provider).filter(x -> x.enabled(properties)).orElse(null);
        if (p == null) {
            failRedirect(res, "아직 사용할 수 없는 로그인 방식이에요.");
            return;
        }
        if (error != null) {
            failRedirect(res, "로그인을 취소했어요.");
            return;
        }
        String[] parts = saved == null ? new String[0] : saved.split("\\|", 2);
        if (code == null || state == null || parts.length != 2 || !sameState(parts[0], state)) {
            failRedirect(res, "로그인 요청이 만료되었어요. 다시 시도해 주세요.");
            return;
        }
        String from = safeFrom(URLDecoder.decode(parts[1], StandardCharsets.UTF_8));
        try {
            TokenResponse token = service.login(p, client.fetchProfile(p, code, state));
            res.sendRedirect(frontBase() + "/oauth/callback#token="
                    + URLEncoder.encode(token.accessToken(), StandardCharsets.UTF_8)
                    + "&from=" + URLEncoder.encode(from, StandardCharsets.UTF_8));
        } catch (BusinessException e) {
            failRedirect(res, e.getMessage());
        } catch (RuntimeException e) {
            log.warn("OAuth {} login failed", p, e);
            failRedirect(res, ErrorCode.OAUTH_FAILED.getMessage());
        }
    }

    private void failRedirect(HttpServletResponse res, String message) throws IOException {
        res.sendRedirect(frontBase() + "/login?oauthError=" + URLEncoder.encode(message, StandardCharsets.UTF_8));
    }

    private ResponseCookie cookie(String value, Duration maxAge) {
        return ResponseCookie.from(COOKIE, value)
                .httpOnly(true)
                .secure(frontBase().startsWith("https://"))
                .sameSite("Lax")   // 제공자에서 돌아오는 최상위 이동(GET)에는 쿠키가 실린다
                .path(properties.basePath() + COOKIE_PATH)
                .maxAge(maxAge)
                .build();
    }

    private String frontBase() {
        String base = properties.publicBaseUrl();
        return base == null ? "" : base.replaceAll("/+$", "");
    }

    /** 앱 안의 경로만 허용 (외부 주소로 보내는 오픈 리다이렉트 방지) */
    static String safeFrom(String from) {
        if (from == null || !from.startsWith("/") || from.startsWith("//") || from.contains("\\")
                || from.startsWith("/login") || from.startsWith("/signup")) {
            return "/studio";
        }
        return from;
    }

    private static String randomState() {
        byte[] b = new byte[24];
        RANDOM.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    private static boolean sameState(String a, String b) {
        return MessageDigest.isEqual(a.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8));
    }
}
