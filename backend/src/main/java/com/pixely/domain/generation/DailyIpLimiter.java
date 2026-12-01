package com.pixely.domain.generation;

import com.pixely.global.config.PixelyProperties;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import com.pixely.global.security.UserPrincipal;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * IP 하나가 하루(한국 시간 자정 기준)에 만들 수 있는 이미지 장수 (인메모리, 단일 인스턴스 기준).
 * 4컷 세트는 4장으로 센다 → 기본 8장이면 4컷 세트 2번. 실제 AI 엔진은 유료라 한 사람이 크레딧을 다 쓰지 못하게 막는다.
 * 모자라면 일부만 만들지 않고 통째로 거절한다. 관리자는 세지 않는다. 0 이면 끈다.
 * 실제 IP 는 FORWARD_HEADERS_STRATEGY=framework 로 앞단 Caddy 가 넘긴 X-Forwarded-For 에서 온다.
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
        this(properties.ai().dailyImageLimitPerIp(), Clock.system(KST));
    }

    DailyIpLimiter(int limit, Clock clock) {
        this.limit = limit;
        this.clock = clock;
    }

    public boolean enabled() {
        return limit > 0;
    }

    /** 지금 요청한 사람의 IP 에서 images 장을 차감. 관리자는 세지 않는다 */
    public void reserve(UserPrincipal user, int images) {
        if (!enabled() || (user != null && user.isAdmin())) return;
        reserve(clientIp(), images);
    }

    /** reserve 로 차감했지만 만들지 않은 장수를 되돌린다 */
    public void release(UserPrincipal user, int images) {
        if (!enabled() || (user != null && user.isAdmin())) return;
        release(clientIp(), images);
    }

    void reserve(String ip, int images) {
        if (!enabled() || images <= 0) return;
        rollOver();
        int[] before = {0};
        boolean[] ok = {false};
        counts.compute(ip, (k, used) -> {
            int n = used == null ? 0 : used;
            before[0] = n;
            if (n + images > limit) return used;
            ok[0] = true;
            return n + images;
        });
        if (!ok[0]) {
            int left = Math.max(0, limit - before[0]);
            throw new BusinessException(ErrorCode.RATE_LIMITED, left == 0
                    ? "오늘 만들 수 있는 이미지 %d장을 다 썼어요. 내일 다시 만들어 주세요.".formatted(limit)
                    : "오늘은 %d장 더 만들 수 있어요. 컷을 %d개 이하로 골라 주세요.".formatted(left, left));
        }
    }

    void release(String ip, int images) {
        if (!enabled() || images <= 0) return;
        counts.computeIfPresent(ip, (k, used) -> used <= images ? null : used - images);
    }

    int remaining(String ip) {
        if (!enabled()) return Integer.MAX_VALUE;
        rollOver();
        return Math.max(0, limit - counts.getOrDefault(ip, 0));
    }

    private static String clientIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            return attrs.getRequest().getRemoteAddr();
        }
        return "unknown";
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
