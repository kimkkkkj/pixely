package com.pixely.domain.set;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * 상세페이지 이미지 세트: 상품 하나로 여러 컷(썸네일 · 연출컷 …)을 한 번에 만드는 요청.
 * 컷 하나하나는 기존 generations 행(set_id 로 연결)이고, 세트 상태는 저장하지 않고 그 행들로 계산한다.
 */
@Entity
@Table(name = "generation_sets",
        uniqueConstraints = @UniqueConstraint(name = "uk_set_user_request_key", columnNames = {"userId", "requestKey"}),
        indexes = @Index(name = "idx_set_user", columnList = "userId, id"))
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class GenerationSet {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private Long productImageId;

    /** 썸네일 · 텍스처만 고르면 모델 없이 만들 수 있다 */
    private Long modelImageId;

    @Column(length = 1000)
    private String prompt;

    /** 같은 요청이 두 번 들어와도 세트를 하나만 만들기 위한 키 (Idempotency-Key 헤더) */
    @Column(length = 64)
    private String requestKey;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;
}
