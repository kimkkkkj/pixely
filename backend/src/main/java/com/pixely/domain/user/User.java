package com.pixely.domain.user;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "users", uniqueConstraints = {
        @UniqueConstraint(name = "uk_users_email", columnNames = "email"),
        @UniqueConstraint(name = "uk_users_provider", columnNames = {"provider", "providerId"})})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String email;

    /** 소셜 가입자는 사용할 수 없는 무작위 해시가 들어간다 (비밀번호 로그인 불가) */
    @Column(nullable = false, length = 100)
    private String password;

    @Column(nullable = false, length = 40)
    private String nickname;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Role role;

    /** 소셜 로그인 제공자 (GOOGLE · KAKAO · NAVER). 이메일 가입자는 null */
    @Column(length = 10)
    private String provider;

    /** 제공자 쪽 사용자 고유 ID */
    @Column(length = 100)
    private String providerId;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    /** 인코딩된 비밀번호로 바꾼다 */
    public void changePassword(String encodedPassword) {
        this.password = encodedPassword;
    }
}
