package com.pixely.domain.set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface GenerationSetRepository extends JpaRepository<GenerationSet, Long> {

    Optional<GenerationSet> findByUserIdAndRequestKey(Long userId, String requestKey);

    Page<GenerationSet> findByUserId(Long userId, Pageable pageable);
}
