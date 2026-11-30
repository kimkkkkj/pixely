package com.pixely.domain.copycheck;

import java.util.List;

/** copy-rules.yml 의 규칙 한 개 (읽은 그대로) */
public record CopyRule(
        String id,
        Category category,
        Level level,
        List<String> patterns,
        List<String> except,
        String reason,
        String basis,
        List<String> suggestions,
        Examples examples
) {

    public record Examples(List<String> hit, List<String> miss) {}

    public enum Level {
        BANNED("금지"),
        NEEDS_EVIDENCE("입증 필요");

        private final String label;

        Level(String label) {
            this.label = label;
        }

        public String label() {
            return label;
        }
    }

    public enum Category {
        MEDICAL_CLAIM("의약품 오인"),
        FUNCTIONAL_CLAIM("기능성 오인"),
        AUTHORITY_CLAIM("전문가 · 병원 추천"),
        SAFETY_CLAIM("안전성 단정"),
        ABSOLUTE_CLAIM("절대 표현"),
        CERTIFICATION_CLAIM("인증 필요"),
        MISLEADING_CLAIM("소비자 오인");

        private final String label;

        Category(String label) {
            this.label = label;
        }

        public String label() {
            return label;
        }
    }
}
