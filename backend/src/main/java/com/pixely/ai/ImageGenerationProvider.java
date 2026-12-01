package com.pixely.ai;

/**
 * 상품 이미지 (+ 모델 이미지) + 요청사항 + 컷 종류 → 광고 이미지(bytes, PNG/JPEG)
 * 구현체: mock(기본), openai, gemini, fastapi — 환경변수 AI_PROVIDER 로 선택.
 * 결과 크기는 엔진마다 달라도 된다. 최종 규격(ShotType 크기)은 워커가 맞춘다.
 */
public interface ImageGenerationProvider {

    String name();

    byte[] generate(GenerationSpec spec) throws Exception;
}
