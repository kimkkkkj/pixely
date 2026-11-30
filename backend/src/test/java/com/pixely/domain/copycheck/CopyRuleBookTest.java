package com.pixely.domain.copycheck;

import com.pixely.domain.copycheck.CopyRuleBook.CompiledRule;
import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

import java.util.List;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * 규칙 파일의 예시가 곧 테스트: 규칙마다 examples.hit 은 걸리고 miss 는 안 걸리는지.
 * 규칙을 추가할 때 예시만 적으면 이 테스트가 같이 늘어난다.
 */
class CopyRuleBookTest {

    private static final CopyRuleBook BOOK = new CopyRuleBook();

    @TestFactory
    Stream<DynamicTest> everyRuleMatchesItsOwnExamples() {
        return BOOK.rules().stream().flatMap(c -> Stream.concat(
                c.rule().examples().hit().stream().map(hit -> DynamicTest.dynamicTest(
                        c.rule().id() + " 잡아야 함: " + hit, () -> assertThat(c.find(hit)).isNotEmpty())),
                examplesMiss(c).stream().map(miss -> DynamicTest.dynamicTest(
                        c.rule().id() + " 잡으면 안 됨: " + miss, () -> assertThat(c.find(miss)).isEmpty()))));
    }

    private static List<String> examplesMiss(CompiledRule c) {
        return c.rule().examples().miss() == null ? List.of() : c.rule().examples().miss();
    }

    @Test
    void spaceInPatternMeansOptionalWhitespace() {
        var p = CopyRuleBook.toPattern("여드름 완화");
        assertThat(p.matcher("여드름완화").find()).isTrue();
        assertThat(p.matcher("여드름   완화").find()).isTrue();
        assertThat(CopyRuleBook.toPattern("before (&|and) after").matcher("BEFORE & AFTER").find()).isTrue();
    }

    @Test
    void brokenRuleFilesStopTheServer() {
        assertThatThrownBy(() -> new CopyRuleBook("copy-rules-test/bad-regex.yml"))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("정규식");
        assertThatThrownBy(() -> new CopyRuleBook("copy-rules-test/duplicate-id.yml"))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("두 번");
        assertThatThrownBy(() -> new CopyRuleBook("copy-rules-test/example-not-matched.yml"))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("잡지 못해요");
        assertThatThrownBy(() -> new CopyRuleBook("copy-rules-test/unknown-level.yml"))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("형식");
    }
}
