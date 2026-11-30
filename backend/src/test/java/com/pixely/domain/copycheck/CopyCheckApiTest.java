package com.pixely.domain.copycheck;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class CopyCheckApiTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;

    @Test
    void worksWithoutLogin() throws Exception {
        mvc.perform(post("/api/copy-check").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("text", "여드름 완화 크림"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.findings[0].ruleId").value("medical-acne"))
                .andExpect(jsonPath("$.data.findings[0].levelLabel").value("금지"))
                .andExpect(jsonPath("$.data.findings[0].categoryLabel").value("의약품 오인"))
                .andExpect(jsonPath("$.data.findings[0].start").value(0))
                .andExpect(jsonPath("$.data.findings[0].end").value(6))
                .andExpect(jsonPath("$.data.summary.banned").value(1));
    }

    @Test
    void tooLongOrMissingTextIsRejected() throws Exception {
        mvc.perform(post("/api/copy-check").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("text", "가".repeat(2001)))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/copy-check").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }
}
