package com.pixely.domain.set;

import com.pixely.ai.ShotType;
import com.pixely.domain.generation.Generation;
import com.pixely.domain.generation.DailyIpLimiter;
import com.pixely.domain.generation.GenerationRateLimiter;
import com.pixely.domain.generation.GenerationRepository;
import com.pixely.domain.generation.GenerationService;
import com.pixely.domain.generation.GenerationStatus;
import com.pixely.domain.library.ImageType;
import com.pixely.domain.library.LibraryImage;
import com.pixely.domain.library.LibraryImageRepository;
import com.pixely.domain.set.dto.SetDtos.CreateSetRequest;
import com.pixely.domain.set.dto.SetDtos.SetResponse;
import com.pixely.domain.set.dto.SetDtos.SetSummary;
import com.pixely.global.common.PageResponse;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import com.pixely.global.security.UserPrincipal;
import com.pixely.global.storage.StorageService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.*;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * 세트 만들기 · 조회 · 실패한 컷 다시 만들기.
 *
 * 만들기
 * 1) 같은 Idempotency-Key 로 이미 만든 세트가 있으면 그대로 돌려준다 (횟수 차감 없음, 같은 키 요청은 줄 세움)
 * 2) 컷 장수만큼 횟수를 한꺼번에 차감 — 모자라면 하나도 만들지 않는다
 * 3) 세트 + 컷을 한 트랜잭션으로 저장하고, 커밋 후에 워커 시작 (SetShotDispatcher)
 * 4) 저장이 실패하면 차감한 횟수를 되돌린다
 *
 * 다시 만들기: 실패한 컷만, 컷마다 최대 Generation.MAX_ATTEMPTS 번까지
 * 내려받기: 완성된 컷만 zip 하나로
 */
@Service
public class GenerationSetService {

    private static final Pattern REQUEST_KEY = Pattern.compile("[A-Za-z0-9_\\-:.]{1,64}");

    /** 키별 잠금을 고정 개수로 나눠 쓴다 (키마다 만들면 지워 줄 시점을 따로 관리해야 해서) */
    private static final ReentrantLock[] KEY_LOCKS = new ReentrantLock[64];

    static {
        for (int i = 0; i < KEY_LOCKS.length; i++) KEY_LOCKS[i] = new ReentrantLock();
    }

    /** created: 이번 요청으로 새로 만들었으면 true, 같은 키로 이미 있던 세트면 false */
    public record CreateResult(SetResponse set, boolean created) {}

    private final GenerationSetRepository setRepository;
    private final GenerationRepository generationRepository;
    private final LibraryImageRepository libraryRepository;
    private final GenerationService generationService;
    private final GenerationRateLimiter rateLimiter;
    private final DailyIpLimiter dailyLimiter;
    private final StorageService storage;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate tx;

    public GenerationSetService(GenerationSetRepository setRepository, GenerationRepository generationRepository,
                                LibraryImageRepository libraryRepository, GenerationService generationService,
                                GenerationRateLimiter rateLimiter, DailyIpLimiter dailyLimiter, StorageService storage,
                                ApplicationEventPublisher events, PlatformTransactionManager transactionManager) {
        this.storage = storage;
        this.setRepository = setRepository;
        this.generationRepository = generationRepository;
        this.libraryRepository = libraryRepository;
        this.generationService = generationService;
        this.rateLimiter = rateLimiter;
        this.dailyLimiter = dailyLimiter;
        this.events = events;
        this.tx = new TransactionTemplate(transactionManager);
    }

    // ───────── 만들기 ─────────

    public CreateResult create(CreateSetRequest req, String requestKey, UserPrincipal user) {
        String key = normalizeKey(requestKey);
        if (key == null) return createNew(req, null, user);
        // 같은 사용자 · 같은 키 요청은 줄을 세운다. 안 그러면 동시에 들어온 요청들이 모두 '아직 없음'을 보고
        // 각자 횟수를 차감하다가, 뒤의 요청은 기존 세트 대신 RATE_LIMITED 를 받는다.
        // (횟수 제한처럼 서버 한 대 기준. 여러 대라도 DB 유니크 제약이 세트 중복은 막는다)
        ReentrantLock lock = KEY_LOCKS[Math.floorMod(Objects.hash(user.id(), key), KEY_LOCKS.length)];
        lock.lock();
        try {
            var existing = setRepository.findByUserIdAndRequestKey(user.id(), key);
            if (existing.isPresent()) return new CreateResult(detail(existing.get()), false);
            return createNew(req, key, user);
        } finally {
            lock.unlock();
        }
    }

    private CreateResult createNew(CreateSetRequest req, String key, UserPrincipal user) {
        List<ShotType> shots = new ArrayList<>(new LinkedHashSet<>(req.shots()));   // 중복 컷은 한 번만, 고른 순서 유지
        boolean needsModel = shots.stream().anyMatch(ShotType::needsModel);
        if (needsModel && req.modelImageId() == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "연출컷 · 사용법 컷에는 모델 이미지가 필요해요.");
        }
        LibraryImage product = generationService.requireVisible(req.productImageId(), ImageType.PRODUCT, user);
        LibraryImage model = req.modelImageId() == null ? null
                : generationService.requireVisible(req.modelImageId(), ImageType.MODEL, user);
        String prompt = req.prompt() == null || req.prompt().isBlank() ? null : req.prompt().trim();

        charge(user, shots.size());
        try {
            SetResponse set = tx.execute(status -> save(user.id(), product, model, prompt, key, shots));
            return new CreateResult(set, true);
        } catch (DataIntegrityViolationException e) {
            refund(user, shots.size());
            // 다른 서버에서 같은 키로 먼저 저장된 경우: 그 세트를 돌려준다
            if (key != null) {
                var winner = setRepository.findByUserIdAndRequestKey(user.id(), key);
                if (winner.isPresent()) return new CreateResult(detail(winner.get()), false);
            }
            throw e;
        } catch (RuntimeException e) {
            refund(user, shots.size());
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
        return SetResponse.of(set, generations, product, model);
    }

    // ───────── 조회 ─────────

    public SetResponse get(Long id, UserPrincipal user) {
        return detail(requireAccessible(id, user));
    }

    public PageResponse<SetSummary> listMine(UserPrincipal user, int page, int size) {
        Page<GenerationSet> sets = setRepository.findByUserId(user.id(), PageRequest.of(Math.max(0, page),
                Math.min(Math.max(size, 1), 50), Sort.by(Sort.Direction.DESC, "id")));
        List<Long> setIds = sets.getContent().stream().map(GenerationSet::getId).toList();
        // 한 페이지 분량의 컷 · 상품 이미지를 한 번씩만 조회
        Map<Long, List<Generation>> shotsBySet = setIds.isEmpty() ? Map.of()
                : generationRepository.findBySetIdInOrderByIdAsc(setIds).stream()
                .collect(Collectors.groupingBy(Generation::getSetId));
        Map<Long, LibraryImage> products = images(sets.getContent().stream().map(GenerationSet::getProductImageId).toList());
        return PageResponse.of(sets, s -> SetSummary.of(s, shotsBySet.getOrDefault(s.getId(), List.of()),
                products.get(s.getProductImageId())));
    }

    private SetResponse detail(GenerationSet set) {
        Map<Long, LibraryImage> imgs = images(Arrays.asList(set.getProductImageId(), set.getModelImageId()));
        return SetResponse.of(set, generationRepository.findBySetIdOrderByIdAsc(set.getId()),
                imgs.get(set.getProductImageId()), set.getModelImageId() == null ? null : imgs.get(set.getModelImageId()));
    }

    private Map<Long, LibraryImage> images(Collection<Long> ids) {
        List<Long> nonNull = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (nonNull.isEmpty()) return Map.of();
        return libraryRepository.findAllById(nonNull).stream().collect(Collectors.toMap(LibraryImage::getId, Function.identity()));
    }

    // ───────── 다시 만들기 ─────────

    /**
     * 실패한 컷만 다시 만든다. 다시 만들 수 있는 컷 수만큼 횟수를 차감하고,
     * 컷을 되돌리는 건 '실패 상태일 때만' 조건이 붙은 UPDATE 한 문장 → 동시에 두 번 눌러도 한 번만 다시 만든다.
     * 다른 요청에 밀려 되돌리지 못한 컷만큼은 횟수를 돌려준다.
     */
    public SetResponse retryFailed(Long id, UserPrincipal user) {
        GenerationSet set = requireOwned(id, user);
        List<Generation> shots = generationRepository.findBySetIdOrderByIdAsc(set.getId());
        List<Generation> failed = shots.stream().filter(g -> g.getStatus() == GenerationStatus.FAILED).toList();
        List<Long> candidates = failed.stream()
                .filter(g -> g.getAttempt() < Generation.MAX_ATTEMPTS).map(Generation::getId).toList();
        if (candidates.isEmpty()) {
            throw new BusinessException(ErrorCode.RETRY_NOT_ALLOWED, failed.isEmpty()
                    ? "실패한 컷이 없어요."
                    : "같은 컷은 %d번까지만 만들 수 있어요.".formatted(Generation.MAX_ATTEMPTS));
        }

        charge(user, candidates.size());
        List<Long> reset;
        try {
            reset = tx.execute(status -> {
                List<Long> won = candidates.stream()
                        .filter(gid -> generationRepository.resetForRetry(gid, Generation.MAX_ATTEMPTS) == 1)
                        .toList();
                if (!won.isEmpty()) events.publishEvent(new SetShotsCreated(set.getId(), won));
                return won;
            });
        } catch (RuntimeException e) {
            refund(user, candidates.size());
            throw e;
        }
        refund(user, candidates.size() - reset.size());
        return detail(set);
    }

    /** 1분 제한과 IP당 하루 제한을 함께 차감한다. 하나라도 모자라면 아무것도 차감하지 않는다 */
    private void charge(UserPrincipal user, int images) {
        dailyLimiter.reserve(user, images);
        try {
            rateLimiter.acquire(user.id(), images);
        } catch (RuntimeException e) {
            dailyLimiter.release(user, images);
            throw e;
        }
    }

    private void refund(UserPrincipal user, int images) {
        rateLimiter.refund(user.id(), images);
        dailyLimiter.release(user, images);
    }

    // ───────── 내려받기 ─────────

    /**
     * 완성된 컷만 zip 하나로 (thumbnail.png, model-cut.png …). 컷은 저장할 때 이미 규격 크기라 그대로 넣는다.
     * 파일을 전부 읽은 뒤에 zip 을 만든다 → 중간에 파일이 없어도 깨진 zip 대신 에러 응답이 나간다.
     */
    public SetArchive download(Long id, UserPrincipal user) {
        GenerationSet set = requireAccessible(id, user);
        List<Generation> done = generationRepository.findBySetIdOrderByIdAsc(set.getId()).stream()
                .filter(g -> g.getStatus() == GenerationStatus.DONE && g.getResultUrl() != null)
                .sorted(Comparator.comparing(Generation::shot))
                .toList();
        if (done.isEmpty()) {
            throw new BusinessException(ErrorCode.GENERATION_NOT_READY, "완성된 컷이 아직 없어요.");
        }
        Map<String, byte[]> files = new LinkedHashMap<>();
        for (Generation g : done) {
            String key = storage.toKey(g.getResultUrl());
            if (key == null) throw new BusinessException(ErrorCode.STORAGE_ERROR);
            files.put(g.shot().fileName(), storage.load(key));
        }
        return SetArchive.zip("pixely-set-%d.zip".formatted(set.getId()), files);
    }

    // ───────── 권한 ─────────

    private GenerationSet requireOwned(Long id, UserPrincipal user) {
        GenerationSet set = setRepository.findById(id).orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        if (!set.getUserId().equals(user.id())) throw new BusinessException(ErrorCode.FORBIDDEN);
        return set;
    }

    /** 본인 또는 관리자 */
    private GenerationSet requireAccessible(Long id, UserPrincipal user) {
        GenerationSet set = setRepository.findById(id).orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        if (!set.getUserId().equals(user.id()) && !user.isAdmin()) throw new BusinessException(ErrorCode.FORBIDDEN);
        return set;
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
