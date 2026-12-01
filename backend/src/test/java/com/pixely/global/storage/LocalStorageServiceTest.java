package com.pixely.global.storage;

import com.pixely.global.config.PixelyProperties;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;

/** 하위 경로 배포(kgjdev.com/pixely)에서 브라우저에 주는 이미지 주소 */
class LocalStorageServiceTest {

    @TempDir Path dir;

    private LocalStorageService storage(String publicPath) {
        return new LocalStorageService(new PixelyProperties(null, null, null, null, publicPath,
                new PixelyProperties.Storage(dir.toString()), null, null));
    }

    @Test
    void rootDeployKeepsPlainFilesUrl() {
        LocalStorageService s = storage("");
        assertThat(s.toUrl("results/a.png")).isEqualTo("/files/results/a.png");
        assertThat(s.toKey("/files/results/a.png")).isEqualTo("results/a.png");
    }

    @Test
    void subPathDeployPrefixesUrlAndStillReadsOldUrls() {
        LocalStorageService s = storage("pixely/");   // 앞 / 없이, 뒤 / 붙여 적어도 같게
        assertThat(s.toUrl("results/a.png")).isEqualTo("/pixely/files/results/a.png");
        assertThat(s.toKey("/pixely/files/results/a.png")).isEqualTo("results/a.png");
        assertThat(s.toKey("/files/results/a.png")).isEqualTo("results/a.png");
        assertThat(s.toKey("https://elsewhere/x.png")).isNull();
    }
}
