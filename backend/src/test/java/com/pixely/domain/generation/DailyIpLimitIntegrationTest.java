package com.pixely.domain.generation;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** IP별 하루 이미지 장수: 같은 IP 는 계정이 달라도 같이 세고, 새로 만들지 않은 요청은 세지 않고, 관리자는 제외 */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:daily-ip;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE;DB_CLOSE_DELAY=-1",
        "pixely.ai.daily-image-limit-per-ip=2",
        "pixely.ai.rate-limit-per-minute=100"})
class DailyIpLimitIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;

    private JsonNode json(MvcResult r) throws Exception {
        return om.readTree(r.getResponse().getContentAsByteArray());
    }

    private String signup() throws Exception {
        String email = "d" + UUID.randomUUID().toString().substring(0, 8) + "@test.com";
        return json(mvc.perform(post("/api/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", email, "password", "password123", "nickname", "하루제한"))))
                .andReturn()).at("/data/accessToken").asText();
    }

    private String adminToken() throws Exception {
        return json(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("email", "admin@pixely.com", "password", "admin-test-pass"))))
                .andReturn()).at("/data/accessToken").asText();
    }

    private MockHttpServletRequestBuilder createSet(String token, String ip, String key, List<String> shots) throws Exception {
        long product = json(mvc.perform(get("/api/library").param("type", "PRODUCT")).andReturn()).at("/data/content/0/id").asLong();
        return post("/api/sets").header("Authorization", "Bearer " + token).header("Idempotency-Key", key)
                .with(r -> {
                    r.setRemoteAddr(ip);
                    return r;
                })
                .contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("productImageId", product, "shots", shots)));
    }

    @Test
    void sameIpSharesTheDailyLimitAcrossAccounts() throws Exception {
        String a = signup();
        String b = signup();
        String ip = "10.0.0.1";
        // 입력 오류는 세지 않는다
        mvc.perform(createSet(a, ip, UUID.randomUUID().toString(), List.of())).andExpect(status().isBadRequest());

        mvc.perform(createSet(a, ip, UUID.randomUUID().toString(), List.of("THUMBNAIL"))).andExpect(status().isAccepted());
        mvc.perform(createSet(b, ip, UUID.randomUUID().toString(), List.of("THUMBNAIL"))).andExpect(status().isAccepted());
        mvc.perform(createSet(a, ip, UUID.randomUUID().toString(), List.of("THUMBNAIL")))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message").value("오늘 만들 수 있는 이미지 2장을 다 썼어요. 내일 다시 만들어 주세요."));

        // 다른 IP 는 따로
        mvc.perform(createSet(a, "10.0.0.2", UUID.randomUUID().toString(), List.of("THUMBNAIL"))).andExpect(status().isAccepted());
    }

    @Test
    void replayWithSameKeyIsNotCounted() throws Exception {
        String a = signup();
        String ip = "10.0.0.3";
        String key = UUID.randomUUID().toString();
        mvc.perform(createSet(a, ip, key, List.of("THUMBNAIL"))).andExpect(status().isAccepted());
        mvc.perform(createSet(a, ip, key, List.of("THUMBNAIL"))).andExpect(status().isOk());   // 같은 세트를 돌려줄 뿐
        mvc.perform(createSet(a, ip, UUID.randomUUID().toString(), List.of("THUMBNAIL"))).andExpect(status().isAccepted());
        mvc.perform(createSet(a, ip, UUID.randomUUID().toString(), List.of("THUMBNAIL"))).andExpect(status().isTooManyRequests());
    }

    @Test
    void setCountsEachShotAndIsRejectedWholeWhenNotEnoughLeft() throws Exception {
        String a = signup();
        String ip = "10.0.0.5";
        mvc.perform(createSet(a, ip, UUID.randomUUID().toString(), List.of("THUMBNAIL"))).andExpect(status().isAccepted());
        // 1장 남았는데 2컷 세트 → 통째로 거절, 남은 장수를 알려 준다
        mvc.perform(createSet(a, ip, UUID.randomUUID().toString(), List.of("THUMBNAIL", "TEXTURE")))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message").value("오늘은 1장 더 만들 수 있어요. 컷을 1개 이하로 골라 주세요."));
        mvc.perform(createSet(a, ip, UUID.randomUUID().toString(), List.of("TEXTURE"))).andExpect(status().isAccepted());
    }

    @Test
    void adminIsNotLimited() throws Exception {
        String admin = adminToken();
        for (int i = 0; i < 3; i++) {
            mvc.perform(createSet(admin, "10.0.0.4", UUID.randomUUID().toString(), List.of("THUMBNAIL"))).andExpect(status().isAccepted());
        }
    }
}
