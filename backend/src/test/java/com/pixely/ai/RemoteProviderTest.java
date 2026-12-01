package com.pixely.ai;

import com.pixely.global.image.ImageUtils;
import com.pixely.seed.PlaceholderImages;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 로컬 스텁 서버로 openai / gemini / fastapi provider 의 요청 형식과 응답 처리를 검증 (실제 키 불필요) */
class RemoteProviderTest {

    private HttpServer server;
    private final AtomicReference<String> body = new AtomicReference<>();
    private final AtomicReference<String> auth = new AtomicReference<>();
    private final AtomicReference<String> path = new AtomicReference<>();
    private final AtomicReference<String> googKey = new AtomicReference<>();
    private final AtomicInteger calls = new AtomicInteger();

    private String start(int status, String contentType, byte[] response) throws Exception {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", ex -> {
            calls.incrementAndGet();
            path.set(ex.getRequestURI().getPath());
            auth.set(ex.getRequestHeaders().getFirst("Authorization"));
            googKey.set(ex.getRequestHeaders().getFirst("x-goog-api-key"));
            body.set(new String(ex.getRequestBody().readAllBytes(), StandardCharsets.ISO_8859_1));
            ex.getResponseHeaders().add("Content-Type", contentType);
            ex.sendResponseHeaders(status, response.length);
            ex.getResponseBody().write(response);
            ex.close();
        });
        server.start();
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    @AfterEach
    void stop() {
        if (server != null) server.stop(0);
    }

    private static byte[] png() {
        return ImageUtils.toPng(PlaceholderImages.products().get(0).image());
    }

    private static GenerationSpec spec(ShotType shot, String prompt) {
        return new GenerationSpec(png(), png(), prompt, shot);
    }

    @Test
    void openAiSendsTwoImagesAndDecodesB64() throws Exception {
        byte[] result = png();
        String json = "{\"data\":[{\"b64_json\":\"" + Base64.getEncoder().encodeToString(result) + "\"}]}";
        String base = start(200, "application/json", json.getBytes(StandardCharsets.UTF_8));

        byte[] out = new OpenAiImageGenerationProvider(base + "/v1", "sk-test", "gpt-image-1", 10)
                .generate(spec(ShotType.MODEL_CUT, "주근깨를 지워줘"));

        assertThat(out).isEqualTo(result);
        assertThat(path.get()).isEqualTo("/v1/images/edits");
        assertThat(auth.get()).isEqualTo("Bearer sk-test");
        assertThat(body.get()).contains("name=\"model\"").contains("gpt-image-1")
                .contains("name=\"image[]\"; filename=\"product.png\"")
                .contains("name=\"image[]\"; filename=\"model.png\"")
                .contains("1024x1536")
                .contains("Lifestyle");
    }

    @Test
    void openAiSendsOnlyProductForThumbnail() throws Exception {
        String json = "{\"data\":[{\"b64_json\":\"" + Base64.getEncoder().encodeToString(png()) + "\"}]}";
        String base = start(200, "application/json", json.getBytes(StandardCharsets.UTF_8));

        new OpenAiImageGenerationProvider(base + "/v1", "sk-test", "gpt-image-1", 10).generate(spec(ShotType.THUMBNAIL, ""));

        assertThat(body.get()).contains("filename=\"product.png\"").doesNotContain("filename=\"model.png\"")
                .contains("1024x1024").contains("thumbnail");
    }

    @Test
    void openAiErrorIsWrapped() throws Exception {
        String base = start(401, "application/json", "{\"error\":{\"message\":\"bad key\"}}".getBytes());
        assertThatThrownBy(() -> new OpenAiImageGenerationProvider(base, "sk-x", null, 10).generate(spec(ShotType.MODEL_CUT, "")))
                .hasMessageContaining("OpenAI 호출 실패 (401)");
    }

    @Test
    void openAiRequiresKey() {
        assertThatThrownBy(() -> new OpenAiImageGenerationProvider("http://x", "", "m", 10))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void geminiSendsPromptAndTwoImagesAndDecodesInlineData() throws Exception {
        byte[] result = png();
        String json = "{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"here\"},{\"inlineData\":{\"mimeType\":\"image/png\",\"data\":\""
                + Base64.getEncoder().encodeToString(result) + "\"}}]}}]}";
        String base = start(200, "application/json", json.getBytes(StandardCharsets.UTF_8));

        byte[] out = new GeminiImageGenerationProvider(base + "/v1beta", "g-test", "gemini-2.5-flash-image", 10)
                .generate(spec(ShotType.HOW_TO, "밝게"));

        assertThat(out).isEqualTo(result);
        assertThat(path.get()).isEqualTo("/v1beta/models/gemini-2.5-flash-image:generateContent");
        assertThat(googKey.get()).isEqualTo("g-test");
        assertThat(body.get()).contains("\"responseModalities\":[\"IMAGE\"]").contains("\"aspectRatio\":\"3:4\"")
                .contains("How-to-use");
        assertThat(body.get().split("\"inline_data\"", -1)).hasSize(3);   // 상품 + 모델
    }

    @Test
    void geminiSendsOnlyProductForThumbnailInSquare() throws Exception {
        String json = "{\"candidates\":[{\"content\":{\"parts\":[{\"inlineData\":{\"data\":\""
                + Base64.getEncoder().encodeToString(png()) + "\"}}]}}]}";
        String base = start(200, "application/json", json.getBytes(StandardCharsets.UTF_8));

        new GeminiImageGenerationProvider(base, "g-test", null, 10).generate(spec(ShotType.THUMBNAIL, ""));

        assertThat(path.get()).isEqualTo("/models/gemini-2.5-flash-image:generateContent");
        assertThat(body.get()).contains("\"aspectRatio\":\"1:1\"").contains("thumbnail");
        assertThat(body.get().split("\"inline_data\"", -1)).hasSize(2);   // 상품만
    }

    @Test
    void geminiBlockedIsNotRetried() throws Exception {
        String base = start(200, "application/json", "{\"promptFeedback\":{\"blockReason\":\"SAFETY\"}}".getBytes());
        assertThatThrownBy(() -> new GeminiImageGenerationProvider(base, "g", null, 10).generate(spec(ShotType.THUMBNAIL, "")))
                .hasMessageContaining("SAFETY");
        assertThat(calls.get()).isEqualTo(1);
    }

    @Test
    void geminiRetriesOnceWhenNoImage() throws Exception {
        String noImage = "{\"candidates\":[{\"finishReason\":\"NO_IMAGE\",\"content\":{\"parts\":[{\"text\":\"sorry\"}]}}]}";
        String base = start(200, "application/json", noImage.getBytes(StandardCharsets.UTF_8));
        assertThatThrownBy(() -> new GeminiImageGenerationProvider(base, "g", null, 10).generate(spec(ShotType.TEXTURE, "")))
                .hasMessageContaining("NO_IMAGE");
        assertThat(calls.get()).isEqualTo(2);
    }

    @Test
    void geminiErrorIsWrappedAndKeyRequired() throws Exception {
        String base = start(403, "application/json", "{\"error\":{\"message\":\"denied\"}}".getBytes());
        assertThatThrownBy(() -> new GeminiImageGenerationProvider(base, "g", null, 10).generate(spec(ShotType.TEXTURE, "")))
                .hasMessageContaining("Gemini 호출 실패 (403)");
        assertThatThrownBy(() -> new GeminiImageGenerationProvider("http://x", " ", null, 10))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void geminiDetectsMimeType() {
        assertThat(GeminiImageGenerationProvider.mimeType(png())).isEqualTo("image/png");
        assertThat(GeminiImageGenerationProvider.mimeType(new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0})).isEqualTo("image/jpeg");
    }

    @Test
    void fastApiPostsMultipartAndReturnsBytes() throws Exception {
        byte[] result = png();
        String base = start(200, "image/png", result);
        byte[] out = new FastApiImageGenerationProvider(base, 10).generate(spec(ShotType.HOW_TO, "밝게"));
        assertThat(out).isEqualTo(result);
        assertThat(path.get()).isEqualTo("/generate");
        assertThat(body.get()).contains("name=\"product_image\"").contains("name=\"model_image\"")
                .contains("name=\"prompt\"").contains("name=\"shot_type\"").contains("HOW_TO");
    }

    @Test
    void fastApiOmitsModelForTexture() throws Exception {
        String base = start(200, "image/png", png());
        new FastApiImageGenerationProvider(base, 10).generate(spec(ShotType.TEXTURE, ""));
        assertThat(body.get()).contains("name=\"product_image\"").doesNotContain("name=\"model_image\"").contains("TEXTURE");
    }
}
