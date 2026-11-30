package com.pixely.domain.set;

import com.pixely.domain.generation.GenerationStatus;
import com.pixely.domain.generation.SetStatusCount;

import java.util.Collection;
import java.util.HashMap;
import java.util.Map;

/**
 * 세트 진행 상황. 세트 상태를 테이블에 저장하지 않고 컷 상태로 계산하는 이유:
 * 컷 여러 장이 동시에 끝나면서 세트 한 행을 각자 고치면 서로 덮어쓸 수 있다(lost update).
 * 계산값이면 그런 경합이 생길 자리가 없고, 서버 재시작으로 컷이 FAILED 처리돼도 세트는 저절로 맞는다.
 */
public record SetProgress(int total, int done, int failed) {

    public SetProgress {
        if (total < 0 || done < 0 || failed < 0 || done + failed > total) {
            throw new IllegalArgumentException("잘못된 진행 상황: total=%d done=%d failed=%d".formatted(total, done, failed));
        }
    }

    public static SetProgress of(Collection<GenerationStatus> statuses) {
        int done = 0, failed = 0;
        for (GenerationStatus s : statuses) {
            if (s == GenerationStatus.DONE) done++;
            else if (s == GenerationStatus.FAILED) failed++;
        }
        return new SetProgress(statuses.size(), done, failed);
    }

    /** 세트별 · 상태별 개수(쿼리 결과) → 세트 id 별 진행 상황 */
    public static Map<Long, SetProgress> bySet(Collection<SetStatusCount> counts) {
        Map<Long, int[]> acc = new HashMap<>();   // [total, done, failed]
        for (SetStatusCount c : counts) {
            int[] a = acc.computeIfAbsent(c.setId(), k -> new int[3]);
            int n = Math.toIntExact(c.count());
            a[0] += n;
            if (c.status() == GenerationStatus.DONE) a[1] += n;
            else if (c.status() == GenerationStatus.FAILED) a[2] += n;
        }
        Map<Long, SetProgress> result = new HashMap<>();
        acc.forEach((setId, a) -> result.put(setId, new SetProgress(a[0], a[1], a[2])));
        return result;
    }

    /** 대기 + 진행 중 */
    public int running() {
        return total - done - failed;
    }

    public SetStatus status() {
        if (total == 0 || running() > 0) return SetStatus.PROCESSING;
        if (failed == 0) return SetStatus.DONE;
        return done == 0 ? SetStatus.FAILED : SetStatus.PARTIAL;
    }
}
