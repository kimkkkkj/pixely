package com.pixely.domain.copycheck;

import com.pixely.domain.copycheck.CopyRule.Level;
import com.pixely.domain.copycheck.dto.CopyCheckDtos.CheckResponse;
import com.pixely.domain.copycheck.dto.CopyCheckDtos.Finding;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class CopyCheckerTest {

    private final CopyChecker checker = new CopyChecker(new CopyRuleBook());

    @Test
    void positionsPointAtTheOriginalText() {
        String text = "매일 바르는 여드름   완화 크림";   // 띄어쓰기가 여러 칸이어도
        Finding f = checker.check(text).findings().get(0);
        assertThat(f.ruleId()).isEqualTo("medical-acne");
        assertThat(text.substring(f.start(), f.end())).isEqualTo(f.matched()).isEqualTo("여드름   완화");
    }

    @Test
    void overlappingRulesKeepTheStrongerOne() {
        // '여드름 진정' 은 medical-acne(금지)와 medical-soothing(금지, 더 짧음)에 모두 걸린다 → 긴 쪽 하나만
        CheckResponse r = checker.check("여드름 진정 앰플");
        assertThat(r.findings()).extracting(Finding::ruleId).containsExactly("medical-acne");
    }

    @Test
    void bannedWinsOverNeedsEvidenceOnTheSameWords() {
        // '피부과에서 사용' 은 금지(authority), 같은 자리의 다른 규칙이 있어도 금지가 남는다
        CheckResponse r = checker.check("피부과에서 사용하는 크림");
        assertThat(r.findings()).hasSize(1);
        assertThat(r.findings().get(0).level()).isEqualTo(Level.BANNED);
    }

    @Test
    void exceptionsAreNotFlagged() {
        assertThat(checker.check("패키지는 재생 플라스틱으로 만들었어요").findings()).isEmpty();
        assertThat(checker.check("진정한 아름다움").findings()).isEmpty();
        assertThat(checker.check("피부 재생 크림").findings()).extracting(Finding::ruleId).containsExactly("medical-regeneration");
    }

    @Test
    void findingsAreInTextOrderWithCounts() {
        String text = "최고의 보습감! 피부과 전문의가 추천한 여드름 완화 크림, 부작용 없이 매일.";
        CheckResponse r = checker.check(text);
        assertThat(r.findings()).extracting(Finding::ruleId)
                .containsExactly("absolute-best", "authority-expert", "medical-acne", "safety-no-side-effects");
        assertThat(r.findings()).isSortedAccordingTo((a, b) -> Integer.compare(a.start(), b.start()));
        assertThat(r.summary().banned()).isEqualTo(2);
        assertThat(r.summary().needsEvidence()).isEqualTo(2);
    }

    @Test
    void cleanCopyHasNoFindings() {
        CheckResponse r = checker.check("촉촉한 보습감으로 하루 종일 편안한 크림이에요. 자연 유래 성분을 담았어요.");
        assertThat(r.findings()).isEmpty();
        assertThat(r.summary().banned()).isZero();
        assertThat(checker.check("").findings()).isEmpty();
    }

    @Test
    void matchCoversTheWholeWord() {
        // '부작용 없' 에서 끊기지 않고 '부작용 없이' 까지 (카드 · 밑줄이 어색하지 않게)
        assertThat(checker.check("민감한 피부도 부작용 없이 매일").findings().get(0).matched()).isEqualTo("부작용 없이");
        assertThat(checker.check("자극없는 크림").findings().get(0).matched()).isEqualTo("자극없는");
    }

    @Test
    void sameExpressionTwiceIsReportedTwice() {
        assertThat(checker.check("최고의 크림, 최고의 선택").findings()).hasSize(2);
    }
}
