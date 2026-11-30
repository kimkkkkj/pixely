package com.pixely.domain.set;

/** 세트 상태 — 컷들의 상태를 세서 계산한다 (SetProgress#status) */
public enum SetStatus {
    /** 하나라도 대기 · 진행 중 */
    PROCESSING,
    /** 전부 완료 */
    DONE,
    /** 일부 완료 + 일부 실패 */
    PARTIAL,
    /** 전부 실패 */
    FAILED
}
