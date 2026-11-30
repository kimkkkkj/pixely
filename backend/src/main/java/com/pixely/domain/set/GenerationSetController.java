package com.pixely.domain.set;

import com.pixely.domain.set.dto.SetDtos.CreateSetRequest;
import com.pixely.domain.set.dto.SetDtos.SetResponse;
import com.pixely.global.common.ApiResponse;
import com.pixely.global.security.UserPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sets")
@RequiredArgsConstructor
public class GenerationSetController {

    private final GenerationSetService setService;

    /** 새로 만들면 202, 같은 Idempotency-Key 로 이미 있던 세트를 돌려주면 200 */
    @PostMapping
    public ResponseEntity<ApiResponse<SetResponse>> create(@Valid @RequestBody CreateSetRequest request,
                                                           @RequestHeader(value = "Idempotency-Key", required = false) String key,
                                                           @AuthenticationPrincipal UserPrincipal principal) {
        SetResponse set = setService.create(request, key, principal);
        return ResponseEntity.status(set.created() ? HttpStatus.ACCEPTED : HttpStatus.OK).body(ApiResponse.ok(set));
    }
}
