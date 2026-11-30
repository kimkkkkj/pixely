package com.pixely.domain.generation;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface GenerationRepository extends JpaRepository<Generation, Long> {

    Page<Generation> findByUserId(Long userId, Pageable pageable);

    /** 내 기록: 스튜디오에서 만든 한 장짜리만 (세트의 컷은 세트 화면에서) */
    Page<Generation> findByUserIdAndSetIdIsNull(Long userId, Pageable pageable);

    /** 세트의 컷들 (만든 순서) */
    List<Generation> findBySetIdOrderByIdAsc(Long setId);

    /** 세트 목록 한 페이지의 컷을 한 번에 (세트마다 따로 조회하지 않도록) */
    List<Generation> findBySetIdInOrderByIdAsc(Collection<Long> setIds);

    /**
     * 실패한 컷을 다시 시도할 수 있게 되돌린다. '아직 실패 상태이고 횟수가 남았는지' 확인과 변경을 한 문장으로 해서,
     * 같은 컷에 재시도 요청이 동시에 들어와도 한 요청만 1을 받는다 (서버가 여러 대여도 마찬가지).
     */
    @Modifying
    @Query("""
            update Generation g set g.status = com.pixely.domain.generation.GenerationStatus.PENDING,
                   g.attempt = g.attempt + 1, g.resultUrl = null, g.errorMessage = null,
                   g.finishedAt = null, g.provider = null
            where g.id = :id and g.status = com.pixely.domain.generation.GenerationStatus.FAILED
                  and g.attempt < :maxAttempts
            """)
    int resetForRetry(@Param("id") Long id, @Param("maxAttempts") int maxAttempts);

    Page<Generation> findByStatus(GenerationStatus status, Pageable pageable);

    /** 서버 재시작 등으로 중단된 작업을 FAILED 로 정리 */
    @Transactional
    @Modifying
    @Query("""
            update Generation g set g.status = com.pixely.domain.generation.GenerationStatus.FAILED,
                   g.errorMessage = :message, g.finishedAt = :now
            where g.status in :statuses
            """)
    int failStale(@Param("statuses") Collection<GenerationStatus> statuses, @Param("message") String message,
                  @Param("now") LocalDateTime now);
}
