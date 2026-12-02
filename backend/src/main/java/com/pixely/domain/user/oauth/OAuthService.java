package com.pixely.domain.user.oauth;

import com.pixely.domain.user.Role;
import com.pixely.domain.user.User;
import com.pixely.domain.user.UserRepository;
import com.pixely.domain.user.dto.AuthDtos.TokenResponse;
import com.pixely.domain.user.dto.AuthDtos.UserResponse;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import com.pixely.global.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;
import java.util.UUID;

/** 소셜 프로필로 로그인하거나 새로 가입시킨다 */
@Service
@RequiredArgsConstructor
public class OAuthService {

    private static final int NICKNAME_MAX = 20;

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;

    @Transactional
    public TokenResponse login(OAuthProvider provider, OAuthProfile profile) {
        User user = userRepository.findByProviderAndProviderId(provider.name(), profile.providerId())
                .orElseGet(() -> register(provider, profile));
        String token = tokenProvider.createToken(user.getId(), user.getEmail(), user.getRole());
        return new TokenResponse(token, "Bearer", tokenProvider.getExpirationSeconds(), UserResponse.from(user));
    }

    private User register(OAuthProvider provider, OAuthProfile profile) {
        String email = profile.email() == null ? null : profile.email().trim().toLowerCase(Locale.ROOT);
        if (email != null) {
            // 같은 이메일의 기존 계정에 자동으로 연결하지 않는다 (소셜 계정으로 남의 계정을 가져가는 것 방지).
            // 대신 그 계정이 어떤 방법으로 가입했는지 알려 준다
            userRepository.findByEmail(email).ifPresent(existing -> {
                throw new BusinessException(ErrorCode.OAUTH_EMAIL_IN_USE, emailInUseMessage(existing.getProvider()));
            });
        }
        if (email == null) {
            // 이메일을 주지 않는 제공자(카카오 기본 동의 항목 등): 내부용 주소를 만든다
            email = provider.key() + "_" + profile.providerId() + "@social.pixely.local";
        }
        return userRepository.save(User.builder()
                .email(email)
                .password(passwordEncoder.encode(UUID.randomUUID().toString()))   // 비밀번호 로그인 불가
                .nickname(nickname(profile.nickname()))
                .role(Role.USER)
                .provider(provider.name())
                .providerId(profile.providerId())
                .build());
    }

    /** 기존 계정의 가입 방법에 맞춘 안내. 이메일 가입이면 비밀번호 로그인을, 소셜 가입이면 그 제공자를 알려 준다 */
    static String emailInUseMessage(String existingProvider) {
        String label = OAuthProvider.from(existingProvider == null ? "" : existingProvider)
                .map(OAuthProvider::label).orElse(null);
        if (label == null) return ErrorCode.OAUTH_EMAIL_IN_USE.getMessage();
        return "이미 %s로 가입된 이메일이에요. %s로 로그인해 주세요.".formatted(label, label);
    }

    private static String nickname(String raw) {
        String n = raw == null ? "" : raw.trim();
        if (n.length() < 2) return "Pixely 사용자";
        return n.length() > NICKNAME_MAX ? n.substring(0, NICKNAME_MAX) : n;
    }
}
