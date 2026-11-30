package com.pixely.ai;

import java.util.Objects;

/**
 * AI 엔진에 넘기는 생성 요청 한 건.
 * 모델이 필요 없는 컷(썸네일 · 텍스처)이면 모델 이미지는 버린다 → 엔진은 needsModel 만 보고 판단하면 된다.
 */
public record GenerationSpec(byte[] productImage, byte[] modelImage, String prompt, ShotType shotType) {

    public GenerationSpec {
        Objects.requireNonNull(productImage, "productImage");
        Objects.requireNonNull(shotType, "shotType");
        if (!shotType.needsModel()) {
            modelImage = null;
        } else if (modelImage == null) {
            throw new IllegalArgumentException("%s 컷에는 모델 이미지가 필요합니다.".formatted(shotType.label()));
        }
    }

    public boolean hasModel() {
        return modelImage != null;
    }
}
