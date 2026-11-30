package com.pixely.domain.user.oauth;

/** 제공자에서 받은 사용자 정보 (email 은 없을 수 있다) */
public record OAuthProfile(String providerId, String email, boolean emailVerified, String nickname) {}
