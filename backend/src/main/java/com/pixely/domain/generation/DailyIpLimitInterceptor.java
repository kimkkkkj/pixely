package com.pixely.domain.generation;

import com.pixely.global.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * 만들기(POST /api/sets · /api/generations) · 다시 만들기(POST /api/sets/{id}/retry) 요청에 IP별 하루 횟수를 건다.
 * 들어올 때 한 번 차감하고, 실제로 새로 만들지 않은 요청(202 가 아닌 응답: 입력 오류 · 1분 제한 · 같은 키 재요청)은 되돌린다.
 * 관리자는 세지 않는다 (데모 결과물 만들기용).
 */
@Component
@RequiredArgsConstructor
public class DailyIpLimitInterceptor implements HandlerInterceptor {

    private static final String RESERVED = DailyIpLimitInterceptor.class.getName() + ".reserved";

    private final DailyIpLimiter limiter;

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        if (!"POST".equals(request.getMethod()) || !limiter.enabled() || isAdmin()) return true;
        limiter.reserve(request.getRemoteAddr());
        request.setAttribute(RESERVED, Boolean.TRUE);
        return true;
    }

    @Override
    public void afterCompletion(HttpServletRequest request, HttpServletResponse response, Object handler, Exception ex) {
        if (request.getAttribute(RESERVED) != null && (ex != null || response.getStatus() != HttpServletResponse.SC_ACCEPTED)) {
            limiter.release(request.getRemoteAddr());
        }
    }

    private static boolean isAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getPrincipal() instanceof UserPrincipal p && p.isAdmin();
    }
}
