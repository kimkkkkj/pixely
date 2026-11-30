package com.pixely.domain.set;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pixely.domain.generation.Generation;
import com.pixely.domain.generation.GenerationRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.*;
import java.util.concurrent.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** POST /api/sets — test 프로필: mock 엔진, 1분에 5장 */
@SpringBootTest
@AutoConfigureMockMvc
class SetCreationIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired GenerationSetRepository sets;
    @Autowired GenerationRepository generations;

    private static final List<String> ALL = List.of("THUMBNAIL", "MODEL_CUT", "TEXTURE", "HOW_TO");

    // ───────── helpers ─────────

    private record User(String token, long id) {}

    private User signup() throws Exception {
        String email = "s" + UUID.randomUUID().toString().substring(0, 8) + "@test.com";
        MvcResult r = mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", email, "password", "password123", "nickname", "세트"))))
                .andExpect(status().isCreated()).andReturn();
        JsonNode body = json(r);
        return new User(body.at("/data/accessToken").asText(), body.at("/data/user/id").asLong());
    }

    private JsonNode json(MvcResult r) throws Exception {
        return om.readTree(r.getResponse().getContentAsByteArray());
    }

    private long libraryId(String type) throws Exception {
        return json(mvc.perform(get("/api/library").param("type", type)).andReturn()).at("/data/content/0/id").asLong();
    }

    private MockHttpServletRequestBuilder createSet(User u, List<String> shots, boolean withModel, String key) throws Exception {
        Map<String, Object> body = new HashMap<>();
        body.put("productImageId", libraryId("PRODUCT"));
        if (withModel) body.put("modelImageId", libraryId("MODEL"));
        body.put("prompt", "밝게");
        body.put("shots", shots);
        var req = post("/api/sets").header("Authorization", "Bearer " + u.token())
                .contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsString(body));
        if (key != null) req.header("Idempotency-Key", key);
        return req;
    }

    private List<Generation> waitAllFinished(long setId) throws Exception {
        for (int i = 0; i < 150; i++) {
            List<Generation> shots = generations.findBySetIdOrderByIdAsc(setId);
            if (shots.stream().allMatch(g -> g.getStatus().isFinished())) return shots;
            Thread.sleep(100);
        }
        throw new AssertionError("set did not finish");
    }

    private long setCount(User u) {
        return sets.findByUserId(u.id(), PageRequest.of(0, 50)).getTotalElements();
    }

    // ───────── tests ─────────

    @Test
    void createsOneShotPerChosenTypeAndRunsThemAfterCommit() throws Exception {
        User u = signup();
        JsonNode body = json(mvc.perform(createSet(u, ALL, true, null))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.data.created").value(true))
                .andExpect(jsonPath("$.data.progress.total").value(4))
                .andExpect(jsonPath("$.data.shots[0].shotType").value("THUMBNAIL"))
                .andExpect(jsonPath("$.data.shots[0].width").value(1000))
                .andReturn());
        long setId = body.at("/data/id").asLong();

        List<Generation> shots = waitAllFinished(setId);
        assertThat(SetProgress.of(shots.stream().map(Generation::getStatus).toList()).status()).isEqualTo(SetStatus.DONE);
        assertThat(shots).allSatisfy(g -> assertThat(g.getResultUrl()).isNotBlank());
        // 모델이 필요 없는 컷은 모델 없이 저장
        assertThat(shots).filteredOn(g -> !g.shot().needsModel()).allSatisfy(g -> assertThat(g.getModelImageId()).isNull());
        assertThat(shots).filteredOn(g -> g.shot().needsModel()).allSatisfy(g -> assertThat(g.getModelImageId()).isNotNull());
    }

    @Test
    void productOnlySetNeedsNoModel() throws Exception {
        User u = signup();
        mvc.perform(createSet(u, List.of("THUMBNAIL", "TEXTURE"), false, null))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.data.modelImageId").doesNotExist());
    }

    @Test
    void modelShotsWithoutModelAreRejectedWithoutUsingQuota() throws Exception {
        User u = signup();
        mvc.perform(createSet(u, List.of("THUMBNAIL", "MODEL_CUT"), false, null))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"));
        assertThat(setCount(u)).isZero();
        mvc.perform(createSet(u, ALL, true, null)).andExpect(status().isAccepted());   // 횟수는 그대로 남아 있다
    }

    @Test
    void quotaIsAllOrNothing() throws Exception {
        User u = signup();
        mvc.perform(createSet(u, ALL, true, null)).andExpect(status().isAccepted());               // 5장 중 4장
        mvc.perform(createSet(u, List.of("THUMBNAIL", "TEXTURE"), false, null))                    // 2장은 모자람
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("RATE_LIMITED"));
        assertThat(setCount(u)).isEqualTo(1);                                                       // 일부만 만들어지지 않음
        mvc.perform(createSet(u, List.of("TEXTURE"), false, null)).andExpect(status().isAccepted()); // 남은 1장은 그대로
    }

    @Test
    void sameKeyReturnsTheSameSetWithoutUsingQuotaAgain() throws Exception {
        User u = signup();
        long first = json(mvc.perform(createSet(u, ALL, true, "order-1")).andExpect(status().isAccepted()).andReturn())
                .at("/data/id").asLong();
        mvc.perform(createSet(u, ALL, true, "order-1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.id").value(first))
                .andExpect(jsonPath("$.data.created").value(false))
                .andExpect(jsonPath("$.data.shots.length()").value(4));
        assertThat(setCount(u)).isEqualTo(1);
        mvc.perform(createSet(u, List.of("THUMBNAIL"), false, null)).andExpect(status().isAccepted()); // 4장만 쓴 상태
    }

    @Test
    void simultaneousRequestsWithSameKeyMakeOneSet() throws Exception {
        User u = signup();
        int threads = 4;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<MvcResult>> results = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            var req = createSet(u, List.of("THUMBNAIL", "TEXTURE"), false, "same-moment");
            results.add(pool.submit(() -> {
                go.await();
                return mvc.perform(req).andReturn();
            }));
        }
        go.countDown();
        Set<Long> ids = new HashSet<>();
        List<Integer> statuses = new ArrayList<>();
        for (Future<MvcResult> f : results) {
            MvcResult r = f.get(20, TimeUnit.SECONDS);
            statuses.add(r.getResponse().getStatus());
            ids.add(json(r).at("/data/id").asLong());
        }
        pool.shutdown();

        // 하나만 새로 만들고(202) 나머지는 그 세트를 돌려받는다(200). 429 · 500 은 없어야 한다
        assertThat(statuses).containsOnly(202, 200).containsOnlyOnce(202);
        assertThat(ids).hasSize(1);
        assertThat(setCount(u)).isEqualTo(1);
        // 2장만 차감됐어야 남은 3장으로 세트를 하나 더 만들 수 있다
        mvc.perform(createSet(u, List.of("THUMBNAIL", "MODEL_CUT", "TEXTURE"), true, null)).andExpect(status().isAccepted());
    }

    @Test
    void duplicateShotsAreMadeOnce() throws Exception {
        User u = signup();
        mvc.perform(createSet(u, List.of("THUMBNAIL", "THUMBNAIL"), false, null))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.data.shots.length()").value(1));
    }

    @Test
    void badInputIsRejected() throws Exception {
        User u = signup();
        mvc.perform(createSet(u, List.of(), false, null)).andExpect(status().isBadRequest());
        mvc.perform(createSet(u, List.of("POSTER"), false, null)).andExpect(status().isBadRequest());
        mvc.perform(createSet(u, List.of("THUMBNAIL"), false, "한글 키")).andExpect(status().isBadRequest());
        mvc.perform(post("/api/sets").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnauthorized());
    }
}
