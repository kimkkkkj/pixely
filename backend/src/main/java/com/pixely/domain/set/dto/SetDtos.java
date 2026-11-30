package com.pixely.domain.set.dto;

import com.pixely.ai.ShotType;
import com.pixely.domain.generation.Generation;
import com.pixely.domain.generation.GenerationStatus;
import com.pixely.domain.generation.dto.GenerationDtos.ImageSummary;
import com.pixely.domain.library.LibraryImage;
import com.pixely.domain.set.GenerationSet;
import com.pixely.domain.set.SetProgress;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;

public final class SetDtos {

    private SetDtos() {}

    public record CreateSetRequest(
            @NotNull(message = "상품 이미지를 선택해 주세요.") Long productImageId,
            Long modelImageId,
            @Size(max = 1000, message = "요청사항은 1000자 이하로 입력해 주세요.") String prompt,
            @NotEmpty(message = "만들 컷을 하나 이상 골라 주세요.") List<@NotNull ShotType> shots
    ) {}

    /** canRetry: 실패했고 아직 다시 시도할 수 있는 컷 */
    public record ShotItem(Long generationId, String shotType, String label, int width, int height,
                           String status, String resultUrl, String errorMessage, int attempt, boolean canRetry) {
        public static ShotItem of(Generation g) {
            ShotType s = g.shot();
            boolean canRetry = g.getStatus() == GenerationStatus.FAILED && g.getAttempt() < Generation.MAX_ATTEMPTS;
            return new ShotItem(g.getId(), s.name(), s.label(), s.width(), s.height(), g.getStatus().name(),
                    g.getResultUrl(), g.getErrorMessage(), g.getAttempt(), canRetry);
        }
    }

    public record Progress(int total, int done, int failed, int running) {
        public static Progress of(SetProgress p) {
            return new Progress(p.total(), p.done(), p.failed(), p.running());
        }
    }

    /** 세트 상세: 컷 전부 */
    public record SetResponse(Long id, String status, Progress progress, ImageSummary productImage,
                              ImageSummary modelImage, String prompt, LocalDateTime createdAt, List<ShotItem> shots) {
        public static SetResponse of(GenerationSet set, List<Generation> shots, LibraryImage product, LibraryImage model) {
            SetProgress p = progressOf(shots);
            return new SetResponse(set.getId(), p.status().name(), Progress.of(p), ImageSummary.of(product),
                    ImageSummary.of(model), set.getPrompt(), set.getCreatedAt(), shots.stream().map(ShotItem::of).toList());
        }
    }

    /** 세트 목록 한 줄: 대표 이미지 + 진행 상황 */
    public record SetSummary(Long id, String status, Progress progress, ImageSummary productImage, String coverUrl,
                             List<String> shotTypes, LocalDateTime createdAt) {
        public static SetSummary of(GenerationSet set, List<Generation> shots, LibraryImage product) {
            SetProgress p = progressOf(shots);
            return new SetSummary(set.getId(), p.status().name(), Progress.of(p), ImageSummary.of(product),
                    coverUrl(shots), shots.stream().map(g -> g.shot().name()).toList(), set.getCreatedAt());
        }

        /** 완성된 컷 중 썸네일 → 연출컷 → 텍스처 → 사용법 순으로 첫 번째. 아직 없으면 null */
        private static String coverUrl(List<Generation> shots) {
            return shots.stream()
                    .filter(g -> g.getStatus() == GenerationStatus.DONE && g.getResultUrl() != null)
                    .min(Comparator.comparing(Generation::shot))
                    .map(Generation::getResultUrl)
                    .orElse(null);
        }
    }

    private static SetProgress progressOf(List<Generation> shots) {
        return SetProgress.of(shots.stream().map(Generation::getStatus).toList());
    }
}
