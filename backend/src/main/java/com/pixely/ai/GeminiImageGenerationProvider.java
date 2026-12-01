package com.pixely.ai;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;

/**
 * Gemini 이미지 모델(나노바나나)의 generateContent 에 컷별 영어 프롬프트 + 상품 이미지(+ 모델 이미지)를 보낸다.
 * 모델: GEMINI_IMAGE_MODEL (기본 gemini-2.5-flash-image), 키: GEMINI_API_KEY
 * 응답의 inlineData(base64) 중 첫 이미지를 쓴다. 최종 규격은 워커가 맞춘다.
 * 가끔 이미지 없이 답하는 경우(finishReason NO_IMAGE 등)가 있어서 한 번 더 요청한다. 안전 차단은 다시 하지 않는다.
 */
public class GeminiImageGenerationProvider implements ImageGenerationProvider {

    private final RestClient client;
    private final String apiKey;
    private final String model;

    private static final int ATTEMPTS = 2;

    public GeminiImageGenerationProvider(String baseUrl, String apiKey, String model, int timeoutSeconds) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("AI_PROVIDER=gemini 이지만 GEMINI_API_KEY 가 비어 있습니다.");
        }
        this.apiKey = apiKey;
        this.model = model == null || model.isBlank() ? "gemini-2.5-flash-image" : model;
        HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(Math.max(10, timeoutSeconds)));
        this.client = RestClient.builder().baseUrl(baseUrl).requestFactory(factory).build();
    }

    @Override
    public String name() {
        return "gemini";
    }

    @Override
    public byte[] generate(GenerationSpec spec) {
        // 프롬프트가 "Image 1 = 상품, Image 2 = 모델" 이라 이 순서로 붙인다
        List<Map<String, Object>> parts = new ArrayList<>();
        parts.add(Map.of("text", PromptBuilder.forShot(spec.shotType(), spec.prompt())));
        parts.add(image(spec.productImage()));
        if (spec.hasModel()) parts.add(image(spec.modelImage()));

        Map<String, Object> request = Map.of(
                "contents", List.of(Map.of("role", "user", "parts", parts)),
                "generationConfig", Map.of(
                        "responseModalities", List.of("IMAGE"),
                        "imageConfig", Map.of("aspectRatio", spec.shotType().isSquare() ? "1:1" : "3:4")));
        String reason = null;
        for (int attempt = 1; attempt <= ATTEMPTS; attempt++) {
            JsonNode body;
            try {
                body = client.post()
                        .uri("/models/{model}:generateContent", model)
                        .header("x-goog-api-key", apiKey)
                        .contentType(MediaType.APPLICATION_JSON)
                        .body(request)
                        .retrieve()
                        .body(JsonNode.class);
            } catch (RestClientResponseException e) {
                throw new IllegalStateException("Gemini 호출 실패 (" + e.getStatusCode().value() + "): "
                        + abbreviate(e.getResponseBodyAsString()), e);
            }
            byte[] image = firstImage(body);
            if (image != null) return image;
            String blocked = body == null ? null : body.path("promptFeedback").path("blockReason").asText(null);
            if (blocked != null) {
                throw new IllegalStateException("Gemini 가 요청을 거절했습니다 (" + blocked + ").");
            }
            reason = body == null ? "빈 응답" : body.path("candidates").path(0).path("finishReason").asText("이미지 없음");
        }
        throw new IllegalStateException("Gemini 응답에 이미지가 없습니다 (" + reason + ").");
    }

    private static Map<String, Object> image(byte[] bytes) {
        return Map.of("inline_data", Map.of("mime_type", mimeType(bytes), "data", Base64.getEncoder().encodeToString(bytes)));
    }

    /** 응답에서 첫 이미지를 꺼낸다. 없으면 null */
    private static byte[] firstImage(JsonNode body) {
        if (body == null) return null;
        for (JsonNode part : body.path("candidates").path(0).path("content").path("parts")) {
            JsonNode inline = part.has("inlineData") ? part.get("inlineData") : part.path("inline_data");
            String data = inline.path("data").asText(null);
            if (data != null && !data.isBlank()) return Base64.getDecoder().decode(data);
        }
        return null;
    }

    static String mimeType(byte[] b) {
        if (b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8) return "image/jpeg";
        if (b.length > 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F'
                && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "image/webp";
        return "image/png";
    }

    private static String abbreviate(String s) {
        if (s == null) return "";
        return s.length() > 300 ? s.substring(0, 300) + "…" : s;
    }
}
