package com.pixely.domain.set;

import com.pixely.domain.generation.GenerationWorker;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * 커밋이 끝난 뒤에만 워커를 시작한다.
 * 저장과 같은 트랜잭션 안에서 바로 시작하면, 워커(다른 스레드)가 아직 커밋되지 않은 컷을 못 읽을 수 있고
 * 저장이 롤백돼도 워커는 이미 돌고 있게 된다. 롤백되면 이 리스너는 아예 호출되지 않는다.
 */
@Component
@RequiredArgsConstructor
public class SetShotDispatcher {

    private final GenerationWorker worker;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onCreated(SetShotsCreated event) {
        event.generationIds().forEach(worker::process);   // process 는 @Async — 바로 돌아온다
    }
}
