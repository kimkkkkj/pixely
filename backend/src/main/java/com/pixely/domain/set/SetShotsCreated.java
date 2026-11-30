package com.pixely.domain.set;

import java.util.List;

/** 세트와 컷들이 저장됐다는 이벤트 — 트랜잭션이 커밋된 뒤에 컷마다 워커를 시작한다 (SetShotDispatcher) */
public record SetShotsCreated(Long setId, List<Long> generationIds) {}
