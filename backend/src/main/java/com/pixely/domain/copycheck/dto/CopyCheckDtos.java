package com.pixely.domain.copycheck.dto;

import com.pixely.domain.copycheck.CopyRule;
import com.pixely.domain.copycheck.CopyRule.Level;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class CopyCheckDtos {

    private CopyCheckDtos() {}

    public static final int MAX_LENGTH = 2000;

    public record CheckRequest(
            @NotNull(message = "검수할 문구를 입력해 주세요.")
            @Size(max = MAX_LENGTH, message = "문구는 " + MAX_LENGTH + "자 이하로 입력해 주세요.") String text
    ) {}

    /** 걸린 표현 하나. start · end 는 원문 기준 [start, end) */
    public record Finding(String ruleId, String category, String categoryLabel, Level level, String levelLabel,
                          int start, int end, String matched, String reason, String basis, List<String> suggestions) {
        public static Finding of(CopyRule r, int start, int end, String matched) {
            return new Finding(r.id(), r.category().name(), r.category().label(), r.level(), r.level().label(),
                    start, end, matched, r.reason(), r.basis(), r.suggestions() == null ? List.of() : r.suggestions());
        }
    }

    public record Summary(int banned, int needsEvidence) {}

    public record CheckResponse(List<Finding> findings, Summary summary) {
        public static CheckResponse of(List<Finding> findings) {
            int banned = (int) findings.stream().filter(f -> f.level() == Level.BANNED).count();
            return new CheckResponse(findings, new Summary(banned, findings.size() - banned));
        }
    }
}
