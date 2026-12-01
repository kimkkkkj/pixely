package com.pixely.global.config;

import com.pixely.domain.generation.DailyIpLimitInterceptor;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Path;
import java.util.concurrent.TimeUnit;

@Configuration
@RequiredArgsConstructor
public class WebConfig implements WebMvcConfigurer {

    private final PixelyProperties properties;
    private final DailyIpLimitInterceptor dailyIpLimitInterceptor;

    /** 만들기 · 다시 만들기만 IP별 하루 횟수를 센다 (POST 만, 인터셉터 안에서 확인) */
    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(dailyIpLimitInterceptor)
                .addPathPatterns("/api/sets", "/api/sets/*/retry", "/api/generations");
    }

    /** 로컬 업로드 폴더를 /files/** 로 서빙 (LocalStorageService 와 짝) */
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String location = Path.of(properties.storage().uploadDir()).toAbsolutePath().normalize().toUri().toString();
        if (!location.endsWith("/")) location += "/";
        registry.addResourceHandler("/files/**")
                .addResourceLocations(location)
                .setCacheControl(CacheControl.maxAge(7, TimeUnit.DAYS).cachePublic());
    }
}
