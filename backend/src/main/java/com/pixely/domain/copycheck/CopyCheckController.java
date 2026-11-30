package com.pixely.domain.copycheck;

import com.pixely.domain.copycheck.dto.CopyCheckDtos.CheckRequest;
import com.pixely.domain.copycheck.dto.CopyCheckDtos.CheckResponse;
import com.pixely.global.common.ApiResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/** 상세페이지 문구 검수 — 로그인 없이 쓸 수 있다 (SecurityConfig) */
@RestController
@RequestMapping("/api/copy-check")
@RequiredArgsConstructor
public class CopyCheckController {

    private final CopyChecker checker;

    @PostMapping
    public ApiResponse<CheckResponse> check(@Valid @RequestBody CheckRequest request) {
        return ApiResponse.ok(checker.check(request.text()));
    }
}
