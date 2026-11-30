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

    /** 여러 세트의 진행 상황을 한 번에: (세트 id, 상태, 개수) — 목록 화면에서 세트마다 따로 조회하지 않도록 */
    @Query("""
            select new com.pixely.domain.generation.SetStatusCount(g.setId, g.status, count(g))
            from Generation g where g.setId in :setIds group by g.setId, g.status
            """)
    List<SetStatusCount> countStatusBySetIds(@Param("setIds") Collection<Long> setIds);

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
