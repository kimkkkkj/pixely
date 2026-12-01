package com.pixely.seed;

import com.pixely.domain.generation.GenerationRepository;
import com.pixely.domain.generation.GenerationStatus;
import com.pixely.domain.library.ImageType;
import com.pixely.domain.library.LibraryImageRepository;
import com.pixely.domain.library.LibraryService;
import com.pixely.domain.user.Role;
import com.pixely.domain.user.User;
import com.pixely.domain.user.UserRepository;
import com.pixely.global.config.PixelyProperties;
import com.pixely.global.image.ImageUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * 시작 시 1회 실행:
 * 1) 관리자 계정 생성 (ADMIN_EMAIL / ADMIN_PASSWORD). 이미 있으면 비밀번호를 ADMIN_PASSWORD 에 맞춘다
 *    + 개발용 테스트 셀러 계정 (DEV_SELLER_EMAIL / DEV_SELLER_PASSWORD 가 설정된 경우만)
 * 2) 공용 상품 샘플: classpath:seed/products (AI로 만든 가상 브랜드 상품 사진)
 *    → 없으면 코드로 그린 상품 일러스트
 * 3) 공용 모델 샘플: classpath:seed/models (AI로 만든 가상 인물 사진, 실존 인물 아님)
 *    → 없으면 코드로 그린 가상 모델 일러스트
 * 4) 서버 재시작으로 중단된 PENDING/PROCESSING 생성 건을 FAILED 로 정리
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class DataSeeder implements ApplicationRunner {

    /** classpath:seed/products/{파일}.jpg 의 제목/태그. AI로 만든 가상 브랜드(PIXELY LAB) 상품. 번호는 기획한 목록 기준 */
    static final List<String[]> PRODUCT_SEEDS = List.of(
            new String[]{"product_01_ceramide_cream", "세라마이드 장벽 크림", "스킨케어,크림,보습"},
            new String[]{"product_02_hyaluronic_serum", "히알루론산 수분 세럼", "스킨케어,세럼,수분"},
            new String[]{"product_03_hydra_toner", "하이드라 수분 토너", "스킨케어,토너,수분"},
            new String[]{"product_04_cleansing_foam", "약산성 클렌징 폼", "스킨케어,클렌징"},
            new String[]{"product_05_cica_balm", "시카 진정 밤", "스킨케어,크림,진정"},
            new String[]{"product_06_cica_ampoule", "시카 진정 앰플", "스킨케어,앰플,진정"},
            new String[]{"product_07_zinc_serum", "징크 트러블 세럼", "스킨케어,세럼,트러블"},
            new String[]{"product_08_sheet_mask", "시카 시트 마스크", "스킨케어,마스크팩,진정"},
            new String[]{"product_09_vitamin_serum", "비타민 브라이트닝 세럼", "스킨케어,세럼,미백"},
            new String[]{"product_10_tone_up_cream", "톤업 크림", "스킨케어,크림,톤업"},
            new String[]{"product_11_retinol_cream", "레티놀 나이트 크림", "스킨케어,크림,안티에이징"},
            new String[]{"product_12_eye_cream", "탄력 아이크림", "스킨케어,아이크림,안티에이징"},
            new String[]{"product_13_sun_cream", "데일리 선크림", "선케어,선크림"},
            new String[]{"product_14_sun_stick", "선스틱", "선케어,선스틱"},
            new String[]{"product_15_lip_tint", "워터 립 틴트", "메이크업,립,틴트"},
            new String[]{"product_16_matte_lipstick", "매트 립스틱", "메이크업,립,립스틱"},
            new String[]{"product_17_lip_balm", "멜팅 립 밤", "메이크업,립,밤"},
            new String[]{"product_18_glow_cushion", "글로우 쿠션", "메이크업,베이스,쿠션"},
            new String[]{"product_19_eye_palette", "4구 아이섀도 팔레트", "메이크업,아이,섀도"},
            new String[]{"product_20_mens_all_in_one", "남성 올인원 플루이드", "남성,올인원,스킨케어"},
            new String[]{"product_25_balancing_essence", "밸런싱 에센스", "스킨케어,에센스,수분"});

    /** 예전 공용 상품 샘플(실제 쇼핑몰 사진)의 제목 — 새 사진 시드가 있으면 시작할 때 지운다 */
    static final List<String> LEGACY_PRODUCT_TITLES = List.of(
            "세라마이드 장벽 보습 크림 세트", "히알루론산 수분 세럼 리필 기획", "시카 B5+ 진정 밤", "징크 테카 트러블 세럼",
            "시카 B5 밤 대용량 기획", "아쿠아 스쿠알란 수분 크림", "글루타치온 비타민 세럼 1+1", "대나무 워터 부스팅 크림",
            "워터 립 틴트 4종", "실키 립스틱", "퍼펙트 립 키트", "매트 립스틱 듀오", "글로시 립 틴트 컬렉션", "멜팅 립 밤 6종");

    /** classpath:seed/models/{파일}.jpg 의 제목/태그. 번호는 기획한 20명 기준이라 빠진 번호가 있다 */
    static final List<String[]> MODEL_SEEDS = List.of(
            new String[]{"model_02_harin", "가상 모델 · 하린", "여성,20대,시크,립,색조"},
            new String[]{"model_03_yuna", "가상 모델 · 유나", "여성,20대,러블리,블러셔"},
            new String[]{"model_04_dahye", "가상 모델 · 다혜", "여성,20대,스포티,선케어"},
            new String[]{"model_05_jiwoo", "가상 모델 · 지우", "여성,20대,미니멀,젠더리스"},
            new String[]{"model_07_soyul", "가상 모델 · 소율", "여성,30대,오피스,기능성"},
            new String[]{"model_14_jihu", "가상 모델 · 지후", "남성,20대,데일리,캐주얼"},
            new String[]{"model_16_seojun", "가상 모델 · 서준", "남성,20대,소프트,스킨케어"},
            new String[]{"model_17_minjun", "가상 모델 · 민준", "남성,30대,댄디,기능성"},
            new String[]{"model_18_jaehyun", "가상 모델 · 재현", "남성,40대,그루밍,올인원"});

    private final UserRepository userRepository;
    private final LibraryImageRepository libraryImageRepository;
    private final LibraryService libraryService;
    private final GenerationRepository generationRepository;
    private final PasswordEncoder passwordEncoder;
    private final PixelyProperties properties;

    @Value("${DEV_SELLER_EMAIL:}")
    private String devSellerEmail;

    @Value("${DEV_SELLER_PASSWORD:}")
    private String devSellerPassword;

    @Override
    public void run(ApplicationArguments args) {
        seedAdmin();
        seedDevSeller();
        seedProducts();
        seedModels();
        int stale = generationRepository.failStale(List.of(GenerationStatus.PENDING, GenerationStatus.PROCESSING),
                "서버가 재시작되어 생성이 중단되었습니다. 다시 시도해 주세요.", LocalDateTime.now());
        if (stale > 0) log.info("Marked {} interrupted generations as FAILED", stale);
    }

    /** 관리자 비밀번호는 .env 의 ADMIN_PASSWORD 가 기준: 바꾸고 다시 켜면 그 값으로 바뀐다 (화면에서 바꾸는 기능은 없다) */
    private void seedAdmin() {
        String email = properties.admin().email().trim().toLowerCase(Locale.ROOT);
        String password = properties.admin().password();
        if (password == null || password.isBlank()) {
            if (!userRepository.existsByEmail(email)) log.warn("ADMIN_PASSWORD 가 비어 있어 관리자 계정을 만들지 않았습니다.");
            return;
        }
        var existing = userRepository.findByEmail(email);
        if (existing.isPresent()) {
            User admin = existing.get();
            if (admin.getRole() == Role.ADMIN && !passwordEncoder.matches(password, admin.getPassword())) {
                admin.changePassword(passwordEncoder.encode(password));
                userRepository.save(admin);
                log.info("Admin password updated from ADMIN_PASSWORD: {}", email);
            }
            return;
        }
        userRepository.save(User.builder().email(email).password(passwordEncoder.encode(password))
                .nickname("관리자").role(Role.ADMIN).build());
        log.info("Admin account created: {}", email);
    }

    /** 로컬 테스트용 일반(셀러) 계정 — 두 값이 모두 있을 때만 생성. 운영 .env 에는 넣지 말 것 */
    private void seedDevSeller() {
        if (devSellerEmail == null || devSellerEmail.isBlank() || devSellerPassword == null || devSellerPassword.isBlank()) return;
        String email = devSellerEmail.trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmail(email)) return;
        userRepository.save(User.builder().email(email).password(passwordEncoder.encode(devSellerPassword))
                .nickname("테스트셀러").role(Role.USER).build());
        log.info("Dev seller account created: {}", email);
    }

    private void seedProducts() {
        List<String> legacy = new ArrayList<>(LEGACY_PRODUCT_TITLES);
        PlaceholderImages.products().forEach(p -> legacy.add(p.title()));
        seedPhotos(ImageType.PRODUCT, "products", PRODUCT_SEEDS, legacy, PlaceholderImages.products());
    }

    private void seedModels() {
        seedPhotos(ImageType.MODEL, "models", MODEL_SEEDS,
                PlaceholderImages.models().stream().map(PlaceholderImages.Sample::title).toList(), PlaceholderImages.models());
    }

    /**
     * classpath:seed/{folder}/{파일}.jpg 를 공용 샘플로 넣는다.
     * - 제목 기준으로 없는 것만 넣는다 → 기존 DB 에도 새 사진이 추가된다.
     * - 사진 시드가 있으면 예전 샘플(legacyTitles 와 같은 제목의 공용 샘플)은 지운다.
     *   기록은 이미지 id 만 들고 있어서, 지워진 샘플로 만든 예전 기록도 그대로 열린다.
     * - 사진이 하나도 없고 샘플도 비어 있으면 코드로 그린 일러스트로 채운다.
     */
    private void seedPhotos(ImageType type, String folder, List<String[]> seeds, List<String> legacyTitles,
                            List<PlaceholderImages.Sample> placeholders) {
        int seeded = 0;
        boolean anyFile = false;
        for (String[] seed : seeds) {
            var resource = new ClassPathResource("seed/%s/%s.jpg".formatted(folder, seed[0]));
            if (!resource.exists()) continue;
            anyFile = true;
            if (libraryImageRepository.existsByOwnerIdIsNullAndTypeAndTitle(type, seed[1])) continue;
            try (InputStream in = resource.getInputStream()) {
                libraryService.saveImage(in.readAllBytes(), type, seed[1], seed[2], null);
                seeded++;
            } catch (IOException | RuntimeException e) {
                log.warn("Skip {} seed {}: {}", folder, resource.getPath(), e.getMessage());
            }
        }
        if (anyFile) {
            int removed = libraryService.deletePublicSamples(type, legacyTitles);
            if (removed > 0) log.info("Removed {} old {} samples", removed, folder);
        } else if (libraryImageRepository.countByOwnerIdIsNullAndType(type) == 0) {
            placeholders.forEach(p -> libraryService.saveImage(ImageUtils.toPng(p.image()), type, p.title(), p.tags(), null));
            seeded = placeholders.size();
        }
        if (seeded > 0) log.info("Seeded {} public {} samples", seeded, folder);
    }
}
