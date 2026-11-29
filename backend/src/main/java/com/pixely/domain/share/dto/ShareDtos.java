package com.pixely.domain.share.dto;

import java.time.LocalDateTime;

public final class ShareDtos {

    private ShareDtos() {}

    public record ShareLinkResponse(String token, String url, LocalDateTime expiresAt) {}

    public record SharedGenerationResponse(String token, Long generationId, String prompt, String resultUrl,
                                           String creatorNickname, LocalDateTime createdAt, LocalDateTime expiresAt) {}
}
