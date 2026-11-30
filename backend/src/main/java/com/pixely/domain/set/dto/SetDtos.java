package com.pixely.domain.set.dto;

import com.pixely.ai.ShotType;
import com.pixely.domain.generation.Generation;
import com.pixely.domain.set.GenerationSet;
import com.pixely.domain.set.SetProgress;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

public final class SetDtos {

    private SetDtos() {}

    public record CreateSetRequest(
            @NotNull(message = "상품 이미지를 선택해 주세요.") Long productImageId,
            Long modelImageId,
            @Size(max = 1000, message = "요청사항은 1000자 이하로 입력해 주세요.") String prompt,
            @NotEmpty(message = "만들 컷을 하나 이상 골라 주세요.") List<@NotNull ShotType> shots
    ) {}

    public record ShotItem(Long generationId, String shotType, String label, int width, int height,
                           String status, String resultUrl, String errorMessage, int attempt) {
        public static ShotItem of(Generation g) {
            ShotType s = g.shot();
            return new ShotItem(g.getId(), s.name(), s.label(), s.width(), s.height(), g.getStatus().name(),
                    g.getResultUrl(), g.getErrorMessage(), g.getAttempt());
        }
    }

    public record Progress(int total, int done, int failed, int running) {
        public static Progress of(SetProgress p) {
            return new Progress(p.total(), p.done(), p.failed(), p.running());
        }
    }

    /** created: 이번 요청으로 새로 만들었으면 true, 같은 키로 이미 있던 세트를 돌려준 거면 false */
    public record SetResponse(Long id, String status, Progress progress, Long productImageId, Long modelImageId,
                              String prompt, LocalDateTime createdAt, List<ShotItem> shots, boolean created) {
        public static SetResponse of(GenerationSet set, List<Generation> shots, boolean created) {
            SetProgress p = SetProgress.of(shots.stream().map(Generation::getStatus).toList());
            return new SetResponse(set.getId(), p.status().name(), Progress.of(p), set.getProductImageId(),
                    set.getModelImageId(), set.getPrompt(), set.getCreatedAt(),
                    shots.stream().map(ShotItem::of).toList(), created);
        }
    }
}
