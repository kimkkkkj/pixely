package com.pixely;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableAsync;

import javax.imageio.ImageIO;

@EnableAsync
@ConfigurationPropertiesScan
// 로그인은 JWT 필터가 직접 처리한다 → Spring 기본 메모리 사용자(“Using generated security password”)는 만들지 않는다
@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
public class PixelyApplication {

    public static void main(String[] args) {
        // WebP 등 classpath 의 ImageIO 플러그인을 확실하게 등록
        ImageIO.scanForPlugins();
        SpringApplication.run(PixelyApplication.class, args);
    }
}
