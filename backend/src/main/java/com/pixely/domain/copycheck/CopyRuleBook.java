package com.pixely.domain.copycheck;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.yaml.snakeyaml.Yaml;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.regex.PatternSyntaxException;

/**
 * copy-rules.yml 을 읽어 정규식으로 컴파일한 규칙 모음.
 * 규칙 파일이 잘못돼 있으면(정규식 오류 · id 중복 · 빈 값 · 예시와 안 맞음) 서버가 켜지지 않는다
 * → 잘못된 규칙이 조용히 무시되는 일이 없다.
 */
@Component
public class CopyRuleBook {

    static final String DEFAULT_FILE = "copy-rules.yml";

    private final List<CompiledRule> rules;

    public CopyRuleBook() {
        this(DEFAULT_FILE);
    }

    CopyRuleBook(String classpathFile) {
        this.rules = load(classpathFile).stream().map(CompiledRule::compile).toList();
        validate(rules);
    }

    public List<CompiledRule> rules() {
        return rules;
    }

    /** 컴파일된 규칙: 패턴 · 예외를 정규식으로 */
    public record CompiledRule(CopyRule rule, List<Pattern> patterns, List<Pattern> except) {

        static CompiledRule compile(CopyRule r) {
            return new CompiledRule(r, compileAll(r.id(), r.patterns()), compileAll(r.id(), r.except()));
        }

        /** 이 규칙에 걸린 구간들 (예외 표현 안에 있는 건 뺀다). 원문 기준 [start, end) */
        public List<int[]> find(String text) {
            List<int[]> excluded = spans(except, text);
            List<int[]> hits = new ArrayList<>();
            for (int[] s : spans(patterns, text)) {
                boolean insideException = excluded.stream().anyMatch(e -> e[0] <= s[0] && s[1] <= e[1]);
                if (!insideException) hits.add(s);
            }
            return hits;
        }

        private static List<int[]> spans(List<Pattern> patterns, String text) {
            List<int[]> out = new ArrayList<>();
            for (Pattern p : patterns) {
                Matcher m = p.matcher(text);
                while (m.find()) {
                    if (m.end() > m.start()) out.add(new int[]{m.start(), m.end()});
                }
            }
            return out;
        }
    }

    /** 패턴 안의 공백 한 칸 = 띄어쓰기 있어도 없어도 됨. 영문은 대소문자 무시 */
    static Pattern toPattern(String source) {
        return Pattern.compile(source.replace(" ", "\\s*"), Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    }

    private static List<Pattern> compileAll(String id, List<String> sources) {
        if (sources == null) return List.of();
        List<Pattern> out = new ArrayList<>();
        for (String s : sources) {
            try {
                out.add(toPattern(s));
            } catch (PatternSyntaxException e) {
                throw new IllegalStateException("문구 규칙 '%s' 의 정규식이 잘못됐어요: %s".formatted(id, s), e);
            }
        }
        return out;
    }

    @SuppressWarnings("unchecked")
    private static List<CopyRule> load(String classpathFile) {
        ObjectMapper om = new ObjectMapper().configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, true);
        try (InputStream in = new ClassPathResource(classpathFile).getInputStream()) {
            List<Object> raw = new Yaml().load(in);
            if (raw == null || raw.isEmpty()) throw new IllegalStateException(classpathFile + " 에 규칙이 없어요.");
            return raw.stream().map(o -> om.convertValue(o, CopyRule.class)).toList();
        } catch (IOException e) {
            throw new UncheckedIOException(classpathFile + " 을 읽지 못했어요.", e);
        } catch (IllegalArgumentException e) {   // 모르는 칸 · 잘못된 category / level
            throw new IllegalStateException(classpathFile + " 형식이 잘못됐어요: " + e.getMessage(), e);
        }
    }

    private static void validate(List<CompiledRule> rules) {
        Set<String> ids = new HashSet<>();
        for (CompiledRule c : rules) {
            CopyRule r = c.rule();
            String id = r.id();
            require(id != null && !id.isBlank(), "id 가 없는 규칙이 있어요.");
            require(ids.add(id), "규칙 id '%s' 가 두 번 나와요.".formatted(id));
            require(r.category() != null && r.level() != null, "'%s' 에 category · level 이 필요해요.".formatted(id));
            require(!c.patterns().isEmpty(), "'%s' 에 patterns 가 없어요.".formatted(id));
            require(r.reason() != null && !r.reason().isBlank() && r.basis() != null && !r.basis().isBlank(),
                    "'%s' 에 reason · basis 가 필요해요.".formatted(id));
            require(r.examples() != null && r.examples().hit() != null && !r.examples().hit().isEmpty(),
                    "'%s' 에 걸려야 하는 예시(examples.hit)가 없어요.".formatted(id));
            for (String hit : r.examples().hit()) {
                require(!c.find(hit).isEmpty(), "'%s' 가 예시 '%s' 를 잡지 못해요.".formatted(id, hit));
            }
            for (String miss : Optional.ofNullable(r.examples().miss()).orElse(List.of())) {
                require(c.find(miss).isEmpty(), "'%s' 가 걸리면 안 되는 예시 '%s' 를 잡아요.".formatted(id, miss));
            }
        }
    }

    private static void require(boolean ok, String message) {
        if (!ok) throw new IllegalStateException("문구 규칙 오류: " + message);
    }
}
