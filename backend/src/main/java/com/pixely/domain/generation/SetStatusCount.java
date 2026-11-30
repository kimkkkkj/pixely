package com.pixely.domain.generation;

/** 세트별 · 상태별 컷 개수 (GenerationRepository#countStatusBySetIds 결과 한 줄) */
public record SetStatusCount(Long setId, GenerationStatus status, long count) {}
