package com.pixely.ai;

import com.pixely.global.image.ImageUtils;
import com.pixely.seed.PlaceholderImages;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import java.awt.image.BufferedImage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MockImageGenerationProviderTest {

    private static final byte[] PRODUCT = ImageUtils.toPng(PlaceholderImages.products().get(0).image());
    private static final byte[] MODEL = ImageUtils.toPng(PlaceholderImages.models().get(0).image());

    @ParameterizedTest
    @EnumSource(ShotType.class)
    void everyShotComesOutAtItsExactSize(ShotType shot) throws Exception {
        byte[] out = new MockImageGenerationProvider(0, 0).generate(new GenerationSpec(PRODUCT, MODEL, "밝게 해줘", shot));
        BufferedImage img = ImageUtils.decode(out);
        assertThat(img.getWidth()).isEqualTo(shot.width());
        assertThat(img.getHeight()).isEqualTo(shot.height());
    }

    @Test
    void productOnlyShotsWorkWithoutModel() throws Exception {
        var mock = new MockImageGenerationProvider(0, 0);
        assertThat(mock.generate(new GenerationSpec(PRODUCT, null, null, ShotType.THUMBNAIL))).isNotEmpty();
        assertThat(mock.generate(new GenerationSpec(PRODUCT, null, null, ShotType.TEXTURE))).isNotEmpty();
    }

    @Test
    void modelShotsRequireModel() {
        assertThatThrownBy(() -> new GenerationSpec(PRODUCT, null, null, ShotType.MODEL_CUT))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("연출컷");
    }

    @Test
    void productOnlyShotsDropTheModel() {
        assertThat(new GenerationSpec(PRODUCT, MODEL, null, ShotType.THUMBNAIL).hasModel()).isFalse();
        assertThat(new GenerationSpec(PRODUCT, MODEL, null, ShotType.HOW_TO).hasModel()).isTrue();
    }

    @Test
    void transparentMarginsAreTrimmed() {
        BufferedImage img = new BufferedImage(100, 80, BufferedImage.TYPE_INT_ARGB);
        var g = img.createGraphics();
        g.setColor(java.awt.Color.RED);
        g.fillRect(30, 20, 10, 15);   // 보이는 부분: (30,20) ~ (39,34)
        g.dispose();
        BufferedImage trimmed = MockImageGenerationProvider.trimTransparent(img);
        assertThat(trimmed.getWidth()).isEqualTo(10);
        assertThat(trimmed.getHeight()).isEqualTo(15);
    }

    @Test
    void promptKeywordsChangeTone() {
        assertThat(ToneAdjustment.fromPrompt("흑백으로 해주세요").mono()).isTrue();
        assertThat(ToneAdjustment.fromPrompt("화면을 밝게").brightness()).isPositive();
        assertThat(ToneAdjustment.fromPrompt("따뜻한 느낌").warmth()).isPositive();
        assertThat(ToneAdjustment.fromPrompt("주근깨를 지워줘").isNeutral()).isTrue();
    }

    @Test
    void promptDependsOnShotAndKeepsKoreanRequest() {
        String cut = PromptBuilder.forShot(ShotType.MODEL_CUT, "주근깨를 모두 지우고 화면을 밝게 해줘");
        assertThat(cut).contains("Image 2 is the MODEL").contains("Lifestyle").contains("주근깨를 모두 지우고");

        String thumb = PromptBuilder.forShot(ShotType.THUMBNAIL, null);
        assertThat(thumb).contains("thumbnail").contains("No people").contains("70% of the frame")
                .doesNotContain("MODEL").contains("(none)");
    }
}
