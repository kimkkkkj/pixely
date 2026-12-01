package com.pixely.seed;

import com.pixely.domain.generation.GenerationRepository;
import com.pixely.domain.library.LibraryImageRepository;
import com.pixely.domain.library.LibraryService;
import com.pixely.domain.user.Role;
import com.pixely.domain.user.User;
import com.pixely.domain.user.UserRepository;
import com.pixely.global.config.PixelyProperties;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** 관리자 비밀번호는 ADMIN_PASSWORD 가 기준: 다시 켜면 바뀐 값으로 맞춘다 */
class AdminPasswordSyncTest {

    private final PasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final UserRepository users = mock(UserRepository.class);

    private DataSeeder seeder(String adminPassword) {
        PixelyProperties props = new PixelyProperties(null, new PixelyProperties.Admin("admin@pixely.com", adminPassword),
                null, null, null, null, null, null);
        return new DataSeeder(users, mock(LibraryImageRepository.class), mock(LibraryService.class),
                mock(GenerationRepository.class), encoder, props);
    }

    private User admin(String rawPassword) {
        return User.builder().email("admin@pixely.com").password(encoder.encode(rawPassword)).nickname("관리자").role(Role.ADMIN).build();
    }

    @Test
    void changedEnvPasswordReplacesStoredOne() {
        User admin = admin("old-pass");
        when(users.findByEmail("admin@pixely.com")).thenReturn(Optional.of(admin));

        seeder("new-pass").run(null);

        assertThat(encoder.matches("new-pass", admin.getPassword())).isTrue();
        verify(users).save(admin);
    }

    @Test
    void samePasswordIsLeftAlone() {
        User admin = admin("same-pass");
        when(users.findByEmail("admin@pixely.com")).thenReturn(Optional.of(admin));

        seeder("same-pass").run(null);

        verify(users, never()).save(any());
    }

    @Test
    void blankPasswordNeverTouchesExistingAdmin() {
        seeder(" ").run(null);
        verify(users, never()).save(any());
    }
}
