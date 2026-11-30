package com.pixely.domain.set;

import com.pixely.ai.ShotType;
import com.pixely.domain.generation.Generation;
import com.pixely.domain.generation.GenerationRateLimiter;
import com.pixely.domain.generation.GenerationRepository;
import com.pixely.domain.generation.GenerationService;
import com.pixely.domain.generation.GenerationStatus;
import com.pixely.domain.library.ImageType;
import com.pixely.domain.library.LibraryImage;
import com.pixely.domain.set.dto.SetDtos.CreateSetRequest;
import com.pixely.domain.set.dto.SetDtos.SetResponse;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import com.pixely.global.security.UserPrincipal;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.locks.ReentrantLock;
import java.util.regex.Pattern;

/**
 * 세트 만들기: 상품 하나로 고른 컷들을 한 번에.
 * 1) 같은 Idempotency-Key 로 이미 만든 세트가 있으면 그대로 돌려준다 (횟수 차감 없음, 같은 키 요청은 줄 세움)
 * 2) 컷 장수만큼 횟수를 한꺼번에 차감 — 모자라면 하나도 만들지 않는다
 * 3) 세트 + 컷을 한 트랜잭션으로 저장하고, 커밋 후에 워커 시작 (SetShotDispatcher)
 * 4) 저장이 실패하면 차감한 횟수를 되돌린다. 같은 키로 동시에 들어와 유니크 제약에 걸린 쪽은 먼저 만든 세트를 돌려받는다
 */
@Service
public class GenerationSetService {

    private static final Pattern REQUEST_KEY = Pattern.compile("[A-Za-z0-9_\\-:.]{1,64}");

    /** 키별 잠금을 고정 개수로 나눠 쓴다 (키마다 만들면 지워 줄 시점을 따로 관리해야 해서) */
    private static final ReentrantLock[] KEY_LOCKS = new ReentrantLock[64];

    static {
        for (int i = 0; i < KEY_LOCKS.length; i++) KEY_LOCKS[i] = new ReentrantLock();
    }

    private final GenerationSetRepository setRepository;
    private final GenerationRepository generationRepository;
    private final GenerationService generationService;
    private final GenerationRateLimiter rateLimiter;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate tx;

    public GenerationSetService(GenerationSetRepository setRepository, GenerationRepository generationRepository,
                                GenerationService generationService, GenerationRateLimiter rateLimiter,
                                ApplicationEventPublisher events, PlatformTransactionManager transactionManager) {
        this.setRepository = setRepository;
        this.generationRepository = generationRepository;
        this.generationService = generationService;
        this.rateLimiter = rateLimiter;
        this.events = events;
        this.tx = new TransactionTemplate(transactionManager);
    }

    public SetResponse create(CreateSetRequest req, String requestKey, UserPrincipal user) {
        String key = normalizeKey(requestKey);
        if (key == null) return createNew(req, null, user);
        // 같은 사용자 · 같은 키 요청은 줄을 세운다. 안 그러면 동시에 들어온 요청들이 모두 '아직 없음'을 보고
        // 각자 횟수를 차감하다가, 뒤의 요청은 기존 세트 대신 RATE_LIMITED 를 받는다.
        // (횟수 제한처럼 서버 한 대 기준. 여러 대라도 DB 유니크 제약이 세트 중복은 막는다)
        ReentrantLock lock = KEY_LOCKS[Math.floorMod(Objects.hash(user.id(), key), KEY_LOCKS.length)];
        lock.lock();
        try {
            var existing = setRepository.findByUserIdAndRequestKey(user.id(), key);
            if (existing.isPresent()) return replay(existing.get());
            return createNew(req, key, user);
        } finally {
            lock.unlock();
        }
    }

    private SetResponse createNew(CreateSetRequest req, String key, UserPrincipal user) {

        List<ShotType> shots = new ArrayList<>(new LinkedHashSet<>(req.shots()));   // 중복 컷은 한 번만, 고른 순서 유지
        boolean needsModel = shots.stream().anyMatch(ShotType::needsModel);
        if (needsModel && req.modelImageId() == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "연출컷 · 사용법 컷에는 모델 이미지가 필요해요.");
        }
        LibraryImage product = generationService.requireVisible(req.productImageId(), ImageType.PRODUCT, user);
        LibraryImage model = req.modelImageId() == null ? null
                : generationService.requireVisible(req.modelImageId(), ImageType.MODEL, user);
        String prompt = req.prompt() == null || req.prompt().isBlank() ? null : req.prompt().trim();

        rateLimiter.acquire(user.id(), shots.size());
        try {
            return tx.execute(status -> save(user.id(), product, model, prompt, key, shots));
        } catch (DataIntegrityViolationException e) {
            rateLimiter.refund(user.id(), shots.size());
            // 같은 키 요청이 동시에 들어와 먼저 저장된 쪽이 있으면 그 세트를 돌려준다
            if (key != null) {
                var winner = setRepository.findByUserIdAndRequestKey(user.id(), key);
                if (winner.isPresent()) return replay(winner.get());
            }
            throw e;
        } catch (RuntimeException e) {
            rateLimiter.refund(user.id(), shots.size());
            throw e;
        }
    }

    private SetResponse save(Long userId, LibraryImage product, LibraryImage model, String prompt, String key,
                             List<ShotType> shots) {
        GenerationSet set = setRepository.saveAndFlush(GenerationSet.builder()
                .userId(userId)
                .productImageId(product.getId())
                .modelImageId(model == null ? null : model.getId())
                .prompt(prompt)
                .requestKey(key)
                .build());
        List<Generation> generations = generationRepository.saveAll(shots.stream()
                .map(shot -> Generation.builder()
                        .userId(userId)
                        .productImageId(product.getId())
                        .modelImageId(shot.needsModel() ? model.getId() : null)
                        .prompt(prompt)
                        .setId(set.getId())
                        .shotType(shot)
                        .status(GenerationStatus.PENDING)
                        .build())
                .toList());
        events.publishEvent(new SetShotsCreated(set.getId(), generations.stream().map(Generation::getId).toList()));
        return SetResponse.of(set, generations, true);
    }

    private SetResponse replay(GenerationSet set) {
        return SetResponse.of(set, generationRepository.findBySetIdOrderByIdAsc(set.getId()), false);
    }

    /** 키는 없어도 된다. 있으면 영문 · 숫자 · - _ : . 로 64자까지 */
    static String normalizeKey(String raw) {
        if (raw == null || raw.isBlank()) return null;
        String key = raw.trim();
        if (!REQUEST_KEY.matcher(key).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "Idempotency-Key 는 영문 · 숫자 · - _ : . 로 64자까지 쓸 수 있어요.");
        }
        return key;
    }
}
