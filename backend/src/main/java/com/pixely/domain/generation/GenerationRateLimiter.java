package com.pixely.domain.generation;

import com.pixely.global.config.PixelyProperties;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 사용자별 1분 슬라이딩 윈도우로 만들 수 있는 이미지 장수를 제한 (단일 인스턴스 기준, 인메모리).
 * 세트 4장은 4장으로 센다. 남은 장수가 모자라면 전부 거절 → 일부만 만들고 멈추는 일이 없다.
 */
@Component
public class GenerationRateLimiter {

    private static final long WINDOW_MS = 60_000;
    private final int limit;
    private final Map<Long, Deque<Long>> history = new ConcurrentHashMap<>();

    public GenerationRateLimiter(PixelyProperties properties) {
        this.limit = properties.ai().rateLimitPerMinute();
    }

    public void acquire(Long userId) {
        acquire(userId, 1);
    }

    /** images 장을 한꺼번에 차감. 모자라면 아무것도 차감하지 않고 RATE_LIMITED */
    public void acquire(Long userId, int images) {
        if (limit <= 0) return;
        if (images > limit) {
            throw new BusinessException(ErrorCode.RATE_LIMITED,
                    "한 번에 만들 수 있는 이미지는 1분에 %d장까지예요.".formatted(limit));
        }
        long now = System.currentTimeMillis();
        Deque<Long> q = history.computeIfAbsent(userId, k -> new ArrayDeque<>());
        synchronized (q) {
            while (!q.isEmpty() && now - q.peekFirst() >= WINDOW_MS) q.pollFirst();
            if (q.size() + images > limit) {
                // 지금 만들려는 장수만큼 자리가 날 때까지 기다려야 하는 시간
                long freedAt = q.stream().skip(q.size() + images - limit - 1).findFirst().orElse(now);
                long waitSec = Math.max(1, (WINDOW_MS - (now - freedAt) + 999) / 1000);
                throw new BusinessException(ErrorCode.RATE_LIMITED,
                        "이미지는 1분에 %d장까지 만들 수 있어요. 지금 %d장 더 만들 수 있고, %d초 후 다시 시도해 주세요."
                                .formatted(limit, limit - q.size(), waitSec));
            }
            for (int i = 0; i < images; i++) q.addLast(now);
        }
    }

    /** 차감했지만 실제로 만들지 않았을 때(저장 실패 · 중복 요청) 되돌린다 */
    public void refund(Long userId, int images) {
        if (limit <= 0 || images <= 0) return;
        Deque<Long> q = history.get(userId);
        if (q == null) return;
        synchronized (q) {
            for (int i = 0; i < images && !q.isEmpty(); i++) q.pollLast();
        }
    }
}
