package com.pixely.domain.generation.dto;

import com.pixely.domain.generation.Generation;
import com.pixely.domain.library.LibraryImage;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public final class GenerationDtos {

    private GenerationDtos() {}

    public record CreateRequest(
            @NotNull(message = "상품 이미지를 선택해 주세요.") Long productImageId,
            @NotNull(message = "모델 이미지를 선택해 주세요.") Long modelImageId,
            @Size(max = 1000, message = "요청사항은 1000자 이하로 입력해 주세요.") String prompt
    ) {}

    public record ImageSummary(Long id, String title, String imageUrl) {
        public static ImageSummary of(LibraryImage i) {
            return i == null ? null : new ImageSummary(i.getId(), i.getTitle(), i.getImageUrl());
        }
    }

    public record GenerationResponse(Long id, String status, String prompt, String provider, String resultUrl,
                                     String errorMessage, LocalDateTime createdAt, LocalDateTime finishedAt,
                                     ImageSummary productImage, ImageSummary modelImage, String userEmail) {

        public static GenerationResponse of(Generation g, LibraryImage product, LibraryImage model, String userEmail) {
            return new GenerationResponse(g.getId(), g.getStatus().name(), g.getPrompt(), g.getProvider(),
                    g.getResultUrl(), g.getErrorMessage(), g.getCreatedAt(), g.getFinishedAt(),
                    ImageSummary.of(product), ImageSummary.of(model), userEmail);
        }
    }

    public record CreatedResponse(Long generationId, String status) {}
}
