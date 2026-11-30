package com.pixely.domain.copycheck;

import com.pixely.domain.copycheck.CopyRule.Level;
import com.pixely.domain.copycheck.CopyRuleBook.CompiledRule;
import com.pixely.domain.copycheck.dto.CopyCheckDtos.CheckResponse;
import com.pixely.domain.copycheck.dto.CopyCheckDtos.Finding;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * 문구에서 규칙에 걸리는 표현을 찾는다. 위치는 원문 기준 [start, end) — 화면이 그대로 밑줄을 그을 수 있게.
 * 여러 규칙이 같은 곳에 걸리면 (금지 > 입증 필요) → 더 긴 표현 → 앞쪽 순으로 하나만 남긴다.
 */
@Service
@RequiredArgsConstructor
public class CopyChecker {

    private final CopyRuleBook ruleBook;

    public CheckResponse check(String text) {
        List<Finding> candidates = new ArrayList<>();
        for (CompiledRule c : ruleBook.rules()) {
            for (int[] s : c.find(text)) candidates.add(Finding.of(c.rule(), s[0], s[1], text.substring(s[0], s[1])));
        }
        candidates.sort(Comparator
                .comparingInt((Finding f) -> f.level() == Level.BANNED ? 0 : 1)
                .thenComparing(Comparator.comparingInt((Finding f) -> f.end() - f.start()).reversed())
                .thenComparingInt(Finding::start));

        List<Finding> kept = new ArrayList<>();
        for (Finding f : candidates) {
            boolean overlaps = kept.stream().anyMatch(k -> f.start() < k.end() && k.start() < f.end());
            if (!overlaps) kept.add(f);
        }
        kept.sort(Comparator.comparingInt(Finding::start));
        return CheckResponse.of(kept);
    }
}
