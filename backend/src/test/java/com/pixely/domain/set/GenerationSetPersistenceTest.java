package com.pixely.domain.set;

import com.pixely.ai.ShotType;
import com.pixely.domain.generation.Generation;
import com.pixely.domain.generation.GenerationRepository;
import com.pixely.domain.generation.GenerationStatus;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.TestPropertySource;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * 세트 · 컷이 실제 테이블에 저장되고 조회되는지.
 * 별도 메모리 DB 를 쓴다 — 공용 test DB 를 쓰면 이 테스트가 테이블을 새로 만들면서
 * 다른 통합 테스트가 넣어 둔 샘플 이미지를 지워 버린다.
 */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@TestPropertySource(properties = "spring.datasource.url="
        + "jdbc:h2:mem:set-persistence;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1")
class GenerationSetPersistenceTest {

    @Autowired GenerationSetRepository sets;
    @Autowired GenerationRepository generations;

    private GenerationSet set(Long userId, String key) {
        return sets.saveAndFlush(GenerationSet.builder().userId(userId).productImageId(1L).requestKey(key).build());
    }

    private Generation shot(Long setId, ShotType type, GenerationStatus status) {
        return generations.saveAndFlush(Generation.builder().userId(7L).productImageId(1L)
                .modelImageId(type.needsModel() ? 2L : null)   // 썸네일 · 텍스처는 모델 없이 저장
                .setId(setId).shotType(type).status(status).build());
    }

    @Test
    void shotsWithoutModelAreSavedAndCountedPerSet() {
        Long a = set(7L, "key-a").getId();
        Long b = set(7L, "key-b").getId();
        shot(a, ShotType.THUMBNAIL, GenerationStatus.DONE);
        shot(a, ShotType.TEXTURE, GenerationStatus.FAILED);
        shot(b, ShotType.MODEL_CUT, GenerationStatus.PROCESSING);

        List<Generation> page = generations.findBySetIdInOrderByIdAsc(List.of(a, b));
        assertThat(page).hasSize(3);
        assertThat(progressOf(page, a).status()).isEqualTo(SetStatus.PARTIAL);
        assertThat(progressOf(page, b).status()).isEqualTo(SetStatus.PROCESSING);

        List<Generation> shotsOfA = generations.findBySetIdOrderByIdAsc(a);
        assertThat(shotsOfA).extracting(Generation::getShotType).containsExactly(ShotType.THUMBNAIL, ShotType.TEXTURE);
        assertThat(shotsOfA).allSatisfy(g -> assertThat(g.getAttempt()).isEqualTo(1));
    }

    private static SetProgress progressOf(List<Generation> shots, Long setId) {
        return SetProgress.of(shots.stream().filter(g -> g.getSetId().equals(setId)).map(Generation::getStatus).toList());
    }

    @Test
    void retryResetWorksOnlyOnceAndOnlyOnFailedShots() {
        Long setId = set(7L, "key-r").getId();
        Long failed = shot(setId, ShotType.TEXTURE, GenerationStatus.FAILED).getId();
        Long done = shot(setId, ShotType.THUMBNAIL, GenerationStatus.DONE).getId();

        assertThat(generations.resetForRetry(failed, Generation.MAX_ATTEMPTS)).isEqualTo(1);
        assertThat(generations.resetForRetry(failed, Generation.MAX_ATTEMPTS)).isZero();   // 이미 PENDING
        assertThat(generations.resetForRetry(done, Generation.MAX_ATTEMPTS)).isZero();     // 완료된 컷은 그대로
        assertThat(generations.resetForRetry(failed, 1)).isZero();                          // 횟수 다 쓴 경우
    }

    @Test
    void historyListsOnlySingleGenerations() {
        Long setId = set(7L, "key-h").getId();
        shot(setId, ShotType.THUMBNAIL, GenerationStatus.DONE);
        Generation single = generations.saveAndFlush(Generation.builder().userId(7L).productImageId(1L).modelImageId(2L)
                .status(GenerationStatus.DONE).build());

        var page = generations.findByUserIdAndSetIdIsNull(7L, PageRequest.of(0, 10));
        assertThat(page.getContent()).extracting(Generation::getId).containsExactly(single.getId());
        assertThat(single.shot()).isEqualTo(ShotType.MODEL_CUT);   // 한 장짜리는 연출컷
    }

    @Test
    void sameRequestKeyCannotMakeTwoSetsForOneUser() {
        set(7L, "same");
        set(8L, "same");   // 다른 사용자는 같은 키를 써도 된다
        assertThat(sets.findByUserIdAndRequestKey(7L, "same")).isPresent();
        assertThatThrownBy(() -> set(7L, "same")).isInstanceOf(DataIntegrityViolationException.class);
    }
}
