package com.pixely.domain.generation;

import com.pixely.global.exception.BusinessException;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DailyIpLimiterTest {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    /** 테스트에서 시간을 옮길 수 있는 시계 */
    static class MovableClock extends Clock {
        Instant now;

        MovableClock(Instant now) {
            this.now = now;
        }

        @Override
        public ZoneId getZone() {
            return KST;
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return now;
        }
    }

    private final MovableClock clock = new MovableClock(Instant.parse("2026-12-01T05:00:00Z"));   // 한국 14시

    @Test
    void allowsUpToLimitPerIpThenRejects() {
        DailyIpLimiter limiter = new DailyIpLimiter(4, clock);
        for (int i = 0; i < 4; i++) limiter.reserve("1.1.1.1");
        assertThatThrownBy(() -> limiter.reserve("1.1.1.1"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("4번");
        assertThat(limiter.remaining("1.1.1.1")).isZero();
        limiter.reserve("2.2.2.2");   // 다른 IP 는 따로 센다
        assertThat(limiter.remaining("2.2.2.2")).isEqualTo(3);
    }

    @Test
    void releaseGivesBackOne() {
        DailyIpLimiter limiter = new DailyIpLimiter(1, clock);
        limiter.reserve("1.1.1.1");
        limiter.release("1.1.1.1");
        limiter.reserve("1.1.1.1");
        assertThat(limiter.remaining("1.1.1.1")).isZero();
    }

    @Test
    void resetsAtKoreanMidnight() {
        DailyIpLimiter limiter = new DailyIpLimiter(1, clock);
        limiter.reserve("1.1.1.1");
        clock.now = Instant.parse("2026-12-01T14:59:59Z");   // 한국 23:59:59 — 아직 같은 날
        assertThatThrownBy(() -> limiter.reserve("1.1.1.1")).isInstanceOf(BusinessException.class);
        clock.now = Instant.parse("2026-12-01T15:00:00Z");   // 한국 자정
        limiter.reserve("1.1.1.1");
    }

    @Test
    void zeroMeansOff() {
        DailyIpLimiter limiter = new DailyIpLimiter(0, Clock.fixed(Instant.EPOCH, ZoneOffset.UTC));
        for (int i = 0; i < 100; i++) limiter.reserve("1.1.1.1");
        assertThat(limiter.enabled()).isFalse();
    }
}
