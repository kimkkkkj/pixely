package com.pixely.domain.generation;

import com.pixely.ai.ShotType;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.ColumnDefault;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * 생성 한 건 = 결과 이미지 한 장.
 * 스튜디오에서 만든 한 장짜리(setId = null)와 세트의 컷(setId · shotType 있음)이 같은 테이블을 쓴다
 * → 워커 · AI 엔진 · 재시작 정리 · 공유를 그대로 재사용.
 */
@Entity
@Table(name = "generations", indexes = {
        @Index(name = "idx_generation_user", columnList = "userId, id"),
        @Index(name = "idx_generation_status", columnList = "status"),
        @Index(name = "idx_generation_set", columnList = "setId")
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor
@Builder
public class Generation {

    /** 다시 시도할 수 있는 최대 횟수 (첫 시도 포함) */
    public static final int MAX_ATTEMPTS = 3;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private Long productImageId;

    /** 모델이 필요 없는 컷(썸네일 · 텍스처)은 비어 있다 */
    private Long modelImageId;

    /** 세트의 컷이면 세트 id, 한 장짜리면 null */
    private Long setId;

    /** null 이면 기존 한 장짜리 = 연출컷 */
    @Enumerated(EnumType.STRING)
    @Column(length = 12)
    private ShotType shotType;

    /** 몇 번째 시도인지 (1부터). 기존 행은 DB 기본값 1 */
    @Builder.Default
    @ColumnDefault("1")
    @Column(nullable = false)
    private int attempt = 1;

    @Column(length = 1000)
    private String prompt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private GenerationStatus status;

    @Column(length = 500)
    private String resultUrl;

    @Column(length = 500)
    private String errorMessage;

    @Column(length = 20)
    private String provider;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    private LocalDateTime finishedAt;

    /** 이 생성이 그릴 컷 (한 장짜리는 연출컷) */
    public ShotType shot() {
        return shotType == null ? ShotType.MODEL_CUT : shotType;
    }

    public void startProcessing(String providerName) {
        this.status = GenerationStatus.PROCESSING;
        this.provider = providerName;
    }

    public void complete(String resultUrl) {
        this.status = GenerationStatus.DONE;
        this.resultUrl = resultUrl;
        this.errorMessage = null;
        this.finishedAt = LocalDateTime.now();
    }

    public void fail(String message) {
        this.status = GenerationStatus.FAILED;
        this.errorMessage = message == null ? null : (message.length() > 500 ? message.substring(0, 500) : message);
        this.finishedAt = LocalDateTime.now();
    }
}
