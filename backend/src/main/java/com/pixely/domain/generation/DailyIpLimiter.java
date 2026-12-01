package com.pixely.domain.generation;

import com.pixely.global.config.PixelyProperties;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * IP 하나가 하루(한국 시간 자정 기준)에 만들기 · 다시 만들기 버튼을 누를 수 있는 횟수 (인메모리, 단일 인스턴스 기준).
 * 실제 AI 엔진은 유료라 공개 데모에서 한 사람이 크레딧을 다 쓰지 못하게 막는다. 0 이면 끈다.
 * 날짜가 바뀌면 기록을 통째로 비운다 → 메모리가 계속 늘지 않는다.
 */
@Component
public class DailyIpLimiter {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private final int limit;
    private final Clock clock;
    private final Map<String, Integer> counts = new ConcurrentHashMap<>();
    private volatile LocalDate day;

    @Autowired
    public DailyIpLimiter(PixelyProperties properties) {
        this(properties.ai().dailyLimitPerIp(), Clock.system(KST));
    }

    DailyIpLimiter(int limit, Clock clock) {
        this.limit = limit;
        this.clock = clock;
    }

    public boolean enabled() {
        return limit > 0;
    }

    /** 한 번 차감. 오늘 횟수를 다 썼으면 차감하지 않고 RATE_LIMITED */
    public void reserve(String ip) {
        if (!enabled()) return;
        rollOver();
        boolean[] ok = {false};
        counts.compute(ip, (k, used) -> {
            int n = used == null ? 0 : used;
            if (n >= limit) return n;
            ok[0] = true;
            return n + 1;
        });
        if (!ok[0]) {
            throw new BusinessException(ErrorCode.RATE_LIMITED,
                    "오늘 만들 수 있는 횟수(%d번)를 다 썼어요. 내일 다시 만들어 주세요.".formatted(limit));
        }
    }

    /** 차감했지만 실제로 만들지 않았을 때(입력 오류 · 중복 요청 등) 되돌린다 */
    public void release(String ip) {
        if (!enabled()) return;
        counts.computeIfPresent(ip, (k, used) -> used <= 1 ? null : used - 1);
    }

    public int remaining(String ip) {
        if (!enabled()) return Integer.MAX_VALUE;
        rollOver();
        return Math.max(0, limit - counts.getOrDefault(ip, 0));
    }

    private void rollOver() {
        LocalDate today = LocalDate.now(clock);
        if (!today.equals(day)) {
            synchronized (this) {
                if (!today.equals(day)) {
                    counts.clear();
                    day = today;
                }
            }
        }
    }
}
