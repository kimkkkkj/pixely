package com.pixely.domain.generation;

import com.pixely.domain.generation.dto.GenerationDtos.*;
import com.pixely.domain.library.ImageType;
import com.pixely.domain.library.LibraryImage;
import com.pixely.domain.library.LibraryImageRepository;
import com.pixely.domain.user.User;
import com.pixely.domain.user.UserRepository;
import com.pixely.global.common.PageResponse;
import com.pixely.global.exception.BusinessException;
import com.pixely.global.exception.ErrorCode;
import com.pixely.global.security.UserPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class GenerationService {

    private final GenerationRepository generationRepository;
    private final LibraryImageRepository libraryRepository;
    private final UserRepository userRepository;
    private final GenerationWorker worker;
    private final GenerationRateLimiter rateLimiter;
    private final DailyIpLimiter dailyLimiter;

    /** 트랜잭션 밖에서 저장(즉시 커밋) 후 비동기 워커 시작 → 워커가 항상 커밋된 행을 읽음 */
    public CreatedResponse create(CreateRequest req, UserPrincipal user) {
        LibraryImage product = requireVisible(req.productImageId(), ImageType.PRODUCT, user);
        LibraryImage model = requireVisible(req.modelImageId(), ImageType.MODEL, user);
        dailyLimiter.reserve(user, 1);
        Generation generation;
        try {
            rateLimiter.acquire(user.id());
            generation = generationRepository.save(Generation.builder()
                    .userId(user.id())
                    .productImageId(product.getId())
                    .modelImageId(model.getId())
                    .prompt(req.prompt() == null ? null : req.prompt().trim())
                    .status(GenerationStatus.PENDING)
                    .build());
        } catch (RuntimeException e) {
            dailyLimiter.release(user, 1);
            throw e;
        }
        worker.process(generation.getId());
        return new CreatedResponse(generation.getId(), generation.getStatus().name());
    }

    @Transactional(readOnly = true)
    public GenerationResponse get(Long id, UserPrincipal user) {
        return toResponse(requireAccessible(id, user), false);
    }

    @Transactional(readOnly = true)
    public PageResponse<GenerationResponse> listMine(UserPrincipal user, int page, int size) {
        Page<Generation> result = generationRepository.findByUserIdAndSetIdIsNull(user.id(), pageable(page, size));
        return toPage(result, false);
    }

    @Transactional(readOnly = true)
    public PageResponse<GenerationResponse> listAll(GenerationStatus status, int page, int size) {
        Page<Generation> result = status == null
                ? generationRepository.findAll(pageable(page, size))
                : generationRepository.findByStatus(status, pageable(page, size));
        return toPage(result, true);
    }

    public Generation requireOwned(Long id, UserPrincipal user) {
        Generation g = generationRepository.findById(id).orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        if (!g.getUserId().equals(user.id())) throw new BusinessException(ErrorCode.FORBIDDEN);
        return g;
    }

    private Generation requireAccessible(Long id, UserPrincipal user) {
        Generation g = generationRepository.findById(id).orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND));
        if (!g.getUserId().equals(user.id()) && !user.isAdmin()) throw new BusinessException(ErrorCode.FORBIDDEN);
        return g;
    }

    /** 이 사용자가 쓸 수 있는(공용 샘플이거나 본인 것) 해당 종류의 이미지인지 확인 — 세트 생성에서도 사용 */
    public LibraryImage requireVisible(Long imageId, ImageType type, UserPrincipal user) {
        LibraryImage image = libraryRepository.findById(imageId)
                .orElseThrow(() -> new BusinessException(ErrorCode.NOT_FOUND, "선택한 이미지를 찾을 수 없습니다."));
        if (image.getType() != type) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, type == ImageType.PRODUCT
                    ? "상품 슬롯에는 상품 이미지를 선택해 주세요." : "모델 슬롯에는 모델 이미지를 선택해 주세요.");
        }
        if (!image.isPublicSample() && !image.getOwnerId().equals(user.id())) {
            throw new BusinessException(ErrorCode.FORBIDDEN, "다른 사용자의 이미지는 사용할 수 없습니다.");
        }
        return image;
    }

    GenerationResponse toResponse(Generation g, boolean withEmail) {
        // 모델이 없는 컷(썸네일 · 텍스처)도 있으니 null 은 빼고 조회
        List<Long> ids = Stream.of(g.getProductImageId(), g.getModelImageId()).filter(Objects::nonNull).toList();
        Map<Long, LibraryImage> images = libraryRepository.findAllById(ids)
                .stream().collect(Collectors.toMap(LibraryImage::getId, Function.identity()));
        String email = withEmail ? userRepository.findById(g.getUserId()).map(User::getEmail).orElse(null) : null;
        return GenerationResponse.of(g, images.get(g.getProductImageId()), images.get(g.getModelImageId()), email);
    }

    private PageResponse<GenerationResponse> toPage(Page<Generation> page, boolean withEmail) {
        List<Generation> items = page.getContent();
        Set<Long> imageIds = new HashSet<>();
        items.forEach(g -> {
            imageIds.add(g.getProductImageId());
            if (g.getModelImageId() != null) imageIds.add(g.getModelImageId());
        });
        Map<Long, LibraryImage> images = libraryRepository.findAllById(imageIds).stream()
                .collect(Collectors.toMap(LibraryImage::getId, Function.identity()));
        Map<Long, String> emails = withEmail
                ? userRepository.findAllById(items.stream().map(Generation::getUserId).collect(Collectors.toSet()))
                .stream().collect(Collectors.toMap(User::getId, User::getEmail))
                : Map.of();
        return PageResponse.of(page, g -> GenerationResponse.of(g, images.get(g.getProductImageId()),
                images.get(g.getModelImageId()), emails.get(g.getUserId())));
    }

    private static PageRequest pageable(int page, int size) {
        return PageRequest.of(Math.max(0, page), Math.min(Math.max(size, 1), 50), Sort.by(Sort.Direction.DESC, "id"));
    }
}
