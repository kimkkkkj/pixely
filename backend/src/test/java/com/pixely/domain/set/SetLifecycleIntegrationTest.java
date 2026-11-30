package com.pixely.domain.set;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pixely.ai.GenerationSpec;
import com.pixely.ai.ImageGenerationProvider;
import com.pixely.ai.MockImageGenerationProvider;
import com.pixely.ai.ShotType;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.pixely.global.image.ImageUtils;

import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * 세트 조회 · 목록 · 실패한 컷 다시 만들기 · zip 내려받기.
 * 텍스처 컷만 일부러 실패시키는 엔진을 쓴다 (FAIL_TEXTURE). 엔진이 다르니 DB 도 따로 쓴다.
 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = "spring.datasource.url="
        + "jdbc:h2:mem:set-retry;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1")
class SetLifecycleIntegrationTest {

    static final AtomicBoolean FAIL_TEXTURE = new AtomicBoolean();

    @TestConfiguration
    static class FlakyEngine {
        @Bean
        @Primary
        ImageGenerationProvider flakyProvider() {
            ImageGenerationProvider mock = new MockImageGenerationProvider(0, 0);
            return new ImageGenerationProvider() {
                @Override
                public String name() {
                    return "flaky";
                }

                @Override
                public byte[] generate(GenerationSpec spec) throws Exception {
                    if (FAIL_TEXTURE.get() && spec.shotType() == ShotType.TEXTURE) {
                        throw new IllegalStateException("텍스처 생성 실패 (테스트)");
                    }
                    return mock.generate(spec);
                }
            };
        }
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;

    @BeforeEach
    void reset() {
        FAIL_TEXTURE.set(false);
    }

    // ───────── helpers ─────────

    private String signup() throws Exception {
        String email = "r" + UUID.randomUUID().toString().substring(0, 8) + "@test.com";
        MvcResult r = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", email, "password", "password123", "nickname", "재시도"))))
                .andExpect(status().isCreated()).andReturn();
        return json(r).at("/data/accessToken").asText();
    }

    private JsonNode json(MvcResult r) throws Exception {
        return om.readTree(r.getResponse().getContentAsByteArray());
    }

    private long createSet(String token, String... shots) throws Exception {
        long product = json(mvc.perform(get("/api/library").param("type", "PRODUCT")).andReturn()).at("/data/content/0/id").asLong();
        Map<String, Object> body = Map.of("productImageId", product, "shots", List.of(shots));
        return json(mvc.perform(post("/api/sets").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsString(body)))
                .andExpect(status().isAccepted()).andReturn()).at("/data/id").asLong();
    }

    private JsonNode getSet(String token, long id) throws Exception {
        return json(mvc.perform(get("/api/sets/" + id).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn()).at("/data");
    }

    /** 세트가 진행 중이 아닐 때까지 기다린다 */
    private JsonNode waitSettled(String token, long id) throws Exception {
        for (int i = 0; i < 150; i++) {
            JsonNode set = getSet(token, id);
            if (!set.at("/status").asText().equals("PROCESSING")) return set;
            Thread.sleep(100);
        }
        throw new AssertionError("set did not settle");
    }

    private MvcResult retry(String token, long id) throws Exception {
        return mvc.perform(post("/api/sets/" + id + "/retry").header("Authorization", "Bearer " + token)).andReturn();
    }

    private static JsonNode shot(JsonNode set, String type) {
        for (JsonNode s : set.at("/shots")) if (s.at("/shotType").asText().equals(type)) return s;
        throw new AssertionError("no shot " + type);
    }

    // ───────── tests ─────────

    @Test
    void retriesOnlyTheFailedShotUntilTheSetIsDone() throws Exception {
        String token = signup();
        FAIL_TEXTURE.set(true);
        long id = createSet(token, "THUMBNAIL", "TEXTURE");

        JsonNode set = waitSettled(token, id);
        assertThat(set.at("/status").asText()).isEqualTo("PARTIAL");
        assertThat(set.at("/progress/done").asInt()).isEqualTo(1);
        assertThat(shot(set, "TEXTURE").at("/canRetry").asBoolean()).isTrue();
        assertThat(shot(set, "TEXTURE").at("/errorMessage").asText()).contains("텍스처 생성 실패");
        String thumbnailUrl = shot(set, "THUMBNAIL").at("/resultUrl").asText();

        FAIL_TEXTURE.set(false);
        mvc.perform(post("/api/sets/" + id + "/retry").header("Authorization", "Bearer " + token))
                .andExpect(status().isAccepted());
        set = waitSettled(token, id);

        assertThat(set.at("/status").asText()).isEqualTo("DONE");
        assertThat(shot(set, "TEXTURE").at("/attempt").asInt()).isEqualTo(2);
        assertThat(shot(set, "THUMBNAIL").at("/attempt").asInt()).isEqualTo(1);            // 완료된 컷은 그대로
        assertThat(shot(set, "THUMBNAIL").at("/resultUrl").asText()).isEqualTo(thumbnailUrl);
    }

    @Test
    void aShotCanBeTriedAtMostThreeTimes() throws Exception {
        String token = signup();
        FAIL_TEXTURE.set(true);
        long id = createSet(token, "TEXTURE");
        waitSettled(token, id);
        for (int attempt = 2; attempt <= 3; attempt++) {
            assertThat(retry(token, id).getResponse().getStatus()).isEqualTo(202);
            assertThat(shot(waitSettled(token, id), "TEXTURE").at("/attempt").asInt()).isEqualTo(attempt);
        }
        assertThat(shot(getSet(token, id), "TEXTURE").at("/canRetry").asBoolean()).isFalse();
        mvc.perform(post("/api/sets/" + id + "/retry").header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RETRY_NOT_ALLOWED"));
    }

    @Test
    void nothingToRetryWhenEveryShotSucceeded() throws Exception {
        String token = signup();
        long id = createSet(token, "THUMBNAIL");
        waitSettled(token, id);
        mvc.perform(post("/api/sets/" + id + "/retry").header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RETRY_NOT_ALLOWED"));
    }

    @Test
    void simultaneousRetriesRunTheShotOnceAndChargeOnce() throws Exception {
        String token = signup();
        FAIL_TEXTURE.set(true);
        long id = createSet(token, "TEXTURE");   // 1장
        waitSettled(token, id);

        ExecutorService pool = Executors.newFixedThreadPool(3);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        for (int i = 0; i < 3; i++) {
            results.add(pool.submit(() -> {
                go.await();
                return retry(token, id).getResponse().getStatus();
            }));
        }
        go.countDown();
        List<Integer> statuses = new ArrayList<>();
        for (Future<Integer> f : results) statuses.add(f.get(20, TimeUnit.SECONDS));
        pool.shutdown();

        // 늦게 온 요청은 '이미 되돌려짐(202, 아무것도 안 함)' 또는 '다시 만들 컷 없음(409)' — 에러 500 · 429 는 없어야 한다
        assertThat(statuses).containsAnyOf(202).allMatch(s -> s == 202 || s == 409);
        assertThat(shot(waitSettled(token, id), "TEXTURE").at("/attempt").asInt()).isEqualTo(2);   // 한 번만 다시 시도
        // 1장(만들기) + 1장(다시 만들기)만 썼다면 5장 중 3장이 남아 있다 → 2장 + 1장 세트가 모두 만들어진다
        createSet(token, "THUMBNAIL", "TEXTURE");
        createSet(token, "THUMBNAIL");
    }

    @Test
    void listShowsMyNewestSetsWithCoverAndProgress() throws Exception {
        String token = signup();
        long older = createSet(token, "TEXTURE", "THUMBNAIL");
        long newer = createSet(token, "TEXTURE");
        waitSettled(token, older);
        waitSettled(token, newer);

        JsonNode page = json(mvc.perform(get("/api/sets").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn()).at("/data");
        assertThat(page.at("/totalElements").asInt()).isEqualTo(2);
        assertThat(page.at("/content/0/id").asLong()).isEqualTo(newer);
        JsonNode olderRow = page.at("/content/1");
        assertThat(olderRow.at("/status").asText()).isEqualTo("DONE");
        assertThat(olderRow.at("/progress/total").asInt()).isEqualTo(2);
        // 대표 이미지는 썸네일이 우선 (만든 순서는 텍스처가 먼저여도)
        assertThat(olderRow.at("/coverUrl").asText()).isEqualTo(shot(getSet(token, older), "THUMBNAIL").at("/resultUrl").asText());
        assertThat(olderRow.at("/productImage/title").asText()).isNotBlank();
    }

    @Test
    void otherUsersCannotSeeOrRetryMySet() throws Exception {
        String mine = signup();
        String other = signup();
        long id = createSet(mine, "THUMBNAIL");
        mvc.perform(get("/api/sets/" + id).header("Authorization", "Bearer " + other)).andExpect(status().isForbidden());
        mvc.perform(post("/api/sets/" + id + "/retry").header("Authorization", "Bearer " + other)).andExpect(status().isForbidden());
        mvc.perform(get("/api/sets/999999").header("Authorization", "Bearer " + mine)).andExpect(status().isNotFound());
        assertThat(json(mvc.perform(get("/api/sets").header("Authorization", "Bearer " + other)).andReturn())
                .at("/data/totalElements").asInt()).isZero();
        mvc.perform(get("/api/sets/" + id + "/download").header("Authorization", "Bearer " + other)).andExpect(status().isForbidden());
    }

    // ───────── zip 내려받기 ─────────

    /** zip 안 파일 이름 → 내용 (zip 에 들어 있는 순서대로) */
    private Map<String, byte[]> download(String token, long id) throws Exception {
        MvcResult r = mvc.perform(get("/api/sets/" + id + "/download").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/zip"))
                .andExpect(header().string("Content-Disposition", "attachment; filename=\"pixely-set-" + id + ".zip\""))
                .andReturn();
        Map<String, byte[]> files = new LinkedHashMap<>();
        try (ZipInputStream zip = new ZipInputStream(new ByteArrayInputStream(r.getResponse().getContentAsByteArray()))) {
            for (ZipEntry e; (e = zip.getNextEntry()) != null; ) files.put(e.getName(), zip.readAllBytes());
        }
        return files;
    }

    @Test
    void zipHasOnlyFinishedShotsAtTheirExactSize() throws Exception {
        String token = signup();
        FAIL_TEXTURE.set(true);
        long id = createSet(token, "TEXTURE", "THUMBNAIL");
        waitSettled(token, id);

        Map<String, byte[]> partial = download(token, id);
        assertThat(partial.keySet()).containsExactly("thumbnail.png");   // 실패한 텍스처는 빠진다
        BufferedImage thumb = ImageUtils.decode(partial.get("thumbnail.png"));
        assertThat(thumb.getWidth()).isEqualTo(1000);
        assertThat(thumb.getHeight()).isEqualTo(1000);

        FAIL_TEXTURE.set(false);
        retry(token, id);
        waitSettled(token, id);
        // 다시 만든 뒤에는 둘 다, 컷 순서(썸네일 → 텍스처)로
        assertThat(download(token, id).keySet()).containsExactly("thumbnail.png", "texture.png");
    }

    @Test
    void nothingToDownloadUntilAShotIsFinished() throws Exception {
        String token = signup();
        FAIL_TEXTURE.set(true);
        long id = createSet(token, "TEXTURE");
        waitSettled(token, id);
        mvc.perform(get("/api/sets/" + id + "/download").header("Authorization", "Bearer " + token))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("GENERATION_NOT_READY"));
    }
}
