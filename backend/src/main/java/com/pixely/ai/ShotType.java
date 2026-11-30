package com.pixely.ai;

import java.util.Locale;

/**
 * 상세페이지 이미지 세트를 이루는 컷 종류.
 * 크기는 결과물의 최종 규격이다. 어떤 AI 엔진을 쓰든 워커가 이 크기로 맞춰 저장한다.
 */
public enum ShotType {

    /** 깨끗한 배경 위 상품 단독 */
    THUMBNAIL(1000, 1000, false, "썸네일"),
    /** 모델이 상품을 들거나 보여 주는 연출컷 */
    MODEL_CUT(900, 1200, true, "연출컷"),
    /** 제형 · 질감 클로즈업 */
    TEXTURE(1000, 1000, false, "텍스처"),
    /** 모델이 상품을 사용하는 장면 */
    HOW_TO(900, 1200, true, "사용법");

    private final int width;
    private final int height;
    private final boolean needsModel;
    private final String label;

    ShotType(int width, int height, boolean needsModel, String label) {
        this.width = width;
        this.height = height;
        this.needsModel = needsModel;
        this.label = label;
    }

    public int width() {
        return width;
    }

    public int height() {
        return height;
    }

    public boolean needsModel() {
        return needsModel;
    }

    public String label() {
        return label;
    }

    public boolean isSquare() {
        return width == height;
    }

    /** zip 안의 파일 이름 (thumbnail.png, model-cut.png …) */
    public String fileName() {
        return name().toLowerCase(Locale.ROOT).replace('_', '-') + ".png";
    }
}
