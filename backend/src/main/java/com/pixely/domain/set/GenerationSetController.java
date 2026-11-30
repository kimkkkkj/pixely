package com.pixely.domain.set;

import com.pixely.domain.set.GenerationSetService.CreateResult;
import com.pixely.domain.set.dto.SetDtos.CreateSetRequest;
import com.pixely.domain.set.dto.SetDtos.SetResponse;
import com.pixely.domain.set.dto.SetDtos.SetSummary;
import com.pixely.global.common.ApiResponse;
import com.pixely.global.common.PageResponse;
import com.pixely.global.security.UserPrincipal;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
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
        CreateResult result = setService.create(request, key, principal);
        return ResponseEntity.status(result.created() ? HttpStatus.ACCEPTED : HttpStatus.OK).body(ApiResponse.ok(result.set()));
    }

    @GetMapping("/{id}")
    public ApiResponse<SetResponse> get(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(setService.get(id, principal));
    }

    @GetMapping
    public ApiResponse<PageResponse<SetSummary>> list(@RequestParam(defaultValue = "0") int page,
                                                      @RequestParam(defaultValue = "12") int size,
                                                      @AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(setService.listMine(principal, page, size));
    }

    /** 완성된 컷만 zip 으로 (pixely-set-{id}.zip). 완성된 컷이 없으면 409 */
    @GetMapping("/{id}/download")
    public ResponseEntity<byte[]> download(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        SetArchive archive = setService.download(id, principal);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/zip"))
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(archive.fileName()).build().toString())
                .body(archive.bytes());
    }

    /** 실패한 컷만 다시 만든다 (202). 다시 만들 컷이 없거나 횟수를 다 썼으면 409 */
    @PostMapping("/{id}/retry")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public ApiResponse<SetResponse> retry(@PathVariable Long id, @AuthenticationPrincipal UserPrincipal principal) {
        return ApiResponse.ok(setService.retryFailed(id, principal));
    }
}
