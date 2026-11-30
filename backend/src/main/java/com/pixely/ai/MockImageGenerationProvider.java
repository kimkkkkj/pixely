package com.pixely.ai;

import com.pixely.global.image.ImageUtils;

import java.awt.*;
import java.awt.geom.AffineTransform;
import java.awt.geom.Ellipse2D;
import java.awt.geom.Point2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.util.concurrent.ThreadLocalRandom;

/**
 * API 키 없이 끝까지 동작하는 mock 합성기. 컷 종류마다 구도를 달리해서 정확한 규격 크기로 그린다.
 * - 썸네일: 밝은 배경 가운데 상품 + 바닥 그림자
 * - 연출컷: 모델 사진 위 오른쪽 아래에 상품
 * - 텍스처: 상품 가운데를 크게 확대한 클로즈업
 * - 사용법: 모델 사진 위 왼쪽 가운데(손 높이)에 상품
 * 마지막에 요청사항 키워드(밝게/따뜻/흑백 …)로 톤을 보정한다. 2~4초 지연으로 로딩 UX 를 재현.
 */
public class MockImageGenerationProvider implements ImageGenerationProvider {

    private static final Color BG_TOP = new Color(0xF7, 0xF7, 0xF8);
    private static final Color BG_BOTTOM = new Color(0xE6, 0xE8, 0xEC);

    private final long delayMinMs;
    private final long delayMaxMs;

    public MockImageGenerationProvider(long delayMinMs, long delayMaxMs) {
        this.delayMinMs = Math.max(0, delayMinMs);
        this.delayMaxMs = Math.max(this.delayMinMs, delayMaxMs);
    }

    @Override
    public String name() {
        return "mock";
    }

    @Override
    public byte[] generate(GenerationSpec spec) throws Exception {
        long delay = delayMaxMs == delayMinMs ? delayMinMs
                : ThreadLocalRandom.current().nextLong(delayMinMs, delayMaxMs + 1);
        if (delay > 0) Thread.sleep(delay);
        BufferedImage product = ImageUtils.decode(spec.productImage());
        BufferedImage model = spec.hasModel() ? ImageUtils.decode(spec.modelImage()) : null;
        return ImageUtils.toPng(compose(spec.shotType(), product, model, spec.prompt()));
    }

    public static BufferedImage compose(ShotType shot, BufferedImage product, BufferedImage model, String prompt) {
        product = trimTransparent(product);   // 투명 여백을 잘라야 크기 · 그림자 위치가 실제 상품 기준이 된다
        BufferedImage canvas = switch (shot) {
            case THUMBNAIL -> thumbnail(product, shot.width(), shot.height());
            case TEXTURE -> texture(product, shot.width(), shot.height());
            case MODEL_CUT -> onModel(product, model, shot.width(), shot.height(), 0.42, 0.50, Anchor.BOTTOM_RIGHT);
            case HOW_TO -> onModel(product, model, shot.width(), shot.height(), 0.30, 0.34, Anchor.MIDDLE_LEFT);
        };
        watermark(canvas, shot);
        ToneAdjustment.fromPrompt(prompt).apply(canvas);
        return canvas;
    }

    private enum Anchor { BOTTOM_RIGHT, MIDDLE_LEFT }

    /** 썸네일: 위아래로 은은한 회색 배경, 가운데 상품(70%), 바닥에 타원 그림자 */
    private static BufferedImage thumbnail(BufferedImage product, int w, int h) {
        BufferedImage canvas = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = canvas.createGraphics();
        ImageUtils.quality(g);
        g.setPaint(new GradientPaint(0, 0, BG_TOP, 0, h, BG_BOTTOM));
        g.fillRect(0, 0, w, h);

        double s = Math.min(w * 0.7 / product.getWidth(), h * 0.7 / product.getHeight());
        int pw = Math.max(1, (int) (product.getWidth() * s)), ph = Math.max(1, (int) (product.getHeight() * s));
        int px = (w - pw) / 2, py = (h - ph) / 2;

        // 바닥 그림자: 상품 바로 아래 납작한 타원, 가운데는 진하고 가장자리로 갈수록 사라진다
        float rx = pw * 0.5f, ry = Math.max(10f, ph * 0.06f);
        float cx = px + pw / 2f, cy = py + ph;
        AffineTransform toEllipse = new AffineTransform();
        toEllipse.translate(cx, cy);
        toEllipse.scale(rx, ry);
        g.setPaint(new RadialGradientPaint(new Point2D.Float(0, 0), 1f, new Point2D.Float(0, 0),
                new float[]{0f, 1f}, new Color[]{new Color(0, 0, 0, 60), new Color(0, 0, 0, 0)},
                MultipleGradientPaint.CycleMethod.NO_CYCLE, MultipleGradientPaint.ColorSpaceType.SRGB, toEllipse));
        g.fill(new Ellipse2D.Float(cx - rx, cy - ry, rx * 2, ry * 2));

        drawProduct(g, product, px, py, pw, ph);
        g.dispose();
        return canvas;
    }

    /** 텍스처: 상품 가운데 45% 영역을 꽉 차게 확대 + 가장자리 비네팅 */
    private static BufferedImage texture(BufferedImage product, int w, int h) {
        BufferedImage flat = new BufferedImage(product.getWidth(), product.getHeight(), BufferedImage.TYPE_INT_ARGB);
        Graphics2D fg = flat.createGraphics();
        fg.setColor(BG_TOP);   // 투명 PNG 는 밝은 배경 위에서 확대
        fg.fillRect(0, 0, flat.getWidth(), flat.getHeight());
        fg.drawImage(product, 0, 0, null);
        fg.dispose();

        int cw = Math.max(1, (int) (product.getWidth() * 0.45)), ch = Math.max(1, (int) (product.getHeight() * 0.45));
        BufferedImage center = flat.getSubimage((product.getWidth() - cw) / 2, (product.getHeight() - ch) / 2, cw, ch);
        BufferedImage canvas = ImageUtils.cover(center, w, h);

        Graphics2D g = canvas.createGraphics();
        ImageUtils.quality(g);
        g.setPaint(new RadialGradientPaint(new Point(w / 2, h / 2), Math.max(w, h) * 0.75f,
                new float[]{0.55f, 1f}, new Color[]{new Color(0, 0, 0, 0), new Color(0, 0, 0, 80)}));
        g.fillRect(0, 0, w, h);
        g.dispose();
        return canvas;
    }

    /** 연출컷 · 사용법: 모델 사진을 규격 크기로 채우고 상품을 지정 위치에 그림자와 함께 */
    private static BufferedImage onModel(BufferedImage product, BufferedImage model, int w, int h,
                                         double maxW, double maxH, Anchor anchor) {
        BufferedImage canvas = ImageUtils.cover(model, w, h);
        Graphics2D g = canvas.createGraphics();
        ImageUtils.quality(g);

        // 상단 좌측 은은한 라이트 + 하단 비네팅 (광고 컷 느낌)
        g.setPaint(new RadialGradientPaint(new Point(w / 5, h / 6), Math.max(w, h) * 0.7f,
                new float[]{0f, 1f}, new Color[]{new Color(255, 255, 255, 46), new Color(255, 255, 255, 0)}));
        g.fillRect(0, 0, w, h);
        g.setPaint(new GradientPaint(0, h * 0.55f, new Color(0, 0, 0, 0), 0, h, new Color(0, 0, 0, 70)));
        g.fillRect(0, (int) (h * 0.55), w, h - (int) (h * 0.55));

        double s = Math.min(w * maxW / product.getWidth(), h * maxH / product.getHeight());
        int pw = Math.max(1, (int) (product.getWidth() * s)), ph = Math.max(1, (int) (product.getHeight() * s));
        int margin = (int) (Math.min(w, h) * 0.06);
        int px = anchor == Anchor.BOTTOM_RIGHT ? w - pw - margin : margin * 2;
        int py = anchor == Anchor.BOTTOM_RIGHT ? h - ph - margin : (int) (h * 0.48) - ph / 2;
        drawProductWithShadow(g, product, px, py, pw, ph, margin);
        g.dispose();
        return canvas;
    }

    private static void drawProductWithShadow(Graphics2D g, BufferedImage product, int px, int py, int pw, int ph, int margin) {
        BufferedImage p = ImageUtils.scale(ImageUtils.toArgb(product), pw, ph);
        boolean alpha = ImageUtils.hasAlpha(product);
        float radius = alpha ? 0 : Math.min(pw, ph) * 0.08f;
        int pad = Math.max(8, margin / 2);
        BufferedImage shadow = softShadow(p, alpha ? null : new RoundRectangle2D.Float(0, 0, pw, ph, radius * 2, radius * 2), pad);
        g.drawImage(shadow, px - pad + margin / 8, py - pad + margin / 4, null);
        drawScaled(g, p, alpha, px, py);
    }

    private static void drawProduct(Graphics2D g, BufferedImage product, int px, int py, int pw, int ph) {
        drawScaled(g, ImageUtils.scale(ImageUtils.toArgb(product), pw, ph), ImageUtils.hasAlpha(product), px, py);
    }

    /** 투명 PNG 는 그대로, 사각 사진은 둥근 모서리 + 흰 테두리 (p 는 이미 그릴 크기로 줄인 이미지) */
    private static void drawScaled(Graphics2D g, BufferedImage p, boolean alpha, int px, int py) {
        int pw = p.getWidth(), ph = p.getHeight();
        if (alpha) {
            g.drawImage(p, px, py, null);
            return;
        }
        float radius = Math.min(pw, ph) * 0.08f;
        Shape clip = new RoundRectangle2D.Float(px, py, pw, ph, radius * 2, radius * 2);
        g.setClip(clip);
        g.drawImage(p, px, py, null);
        g.setClip(null);
        g.setStroke(new BasicStroke(Math.max(2f, pw / 90f)));
        g.setColor(new Color(255, 255, 255, 220));
        g.draw(clip);
    }

    /** 투명 PNG 의 빈 여백을 잘라 낸다. 알파가 없거나 전부 투명하면 그대로 */
    static BufferedImage trimTransparent(BufferedImage img) {
        if (!ImageUtils.hasAlpha(img)) return img;
        int w = img.getWidth(), h = img.getHeight();
        int[] px = img.getRGB(0, 0, w, h, null, 0, w);
        int minX = w, minY = h, maxX = -1, maxY = -1;
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                if ((px[y * w + x] >>> 24) > 8) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }
        if (maxX < 0) return img;
        return img.getSubimage(minX, minY, maxX - minX + 1, maxY - minY + 1);
    }

    /** mock 결과임을 알리는 작은 표시 (컷 종류 포함) */
    private static void watermark(BufferedImage canvas, ShotType shot) {
        int w = canvas.getWidth(), h = canvas.getHeight();
        int margin = (int) (Math.min(w, h) * 0.06);
        Graphics2D g = canvas.createGraphics();
        ImageUtils.quality(g);
        g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, Math.max(12, w / 45)));
        boolean light = shot == ShotType.THUMBNAIL;
        g.setColor(light ? new Color(0, 0, 0, 90) : new Color(255, 255, 255, 150));
        g.drawString("PIXELY · MOCK · " + shot.name(), margin, h - margin);
        g.dispose();
    }

    /** shape 가 null 이면 이미지 알파를 실루엣으로 사용 */
    private static BufferedImage softShadow(BufferedImage src, Shape shape, int pad) {
        int w = src.getWidth() + pad * 2, h = src.getHeight() + pad * 2;
        BufferedImage mask = new BufferedImage(w, h, BufferedImage.TYPE_INT_ARGB);
        Graphics2D g = mask.createGraphics();
        ImageUtils.quality(g);
        if (shape == null) {
            int[] px = src.getRGB(0, 0, src.getWidth(), src.getHeight(), null, 0, src.getWidth());
            for (int i = 0; i < px.length; i++) {
                int a = (px[i] >>> 24) & 0xff;
                px[i] = ((int) (a * 0.42) << 24);
            }
            mask.setRGB(pad, pad, src.getWidth(), src.getHeight(), px, 0, src.getWidth());
        } else {
            g.setColor(new Color(0, 0, 0, 107));
            g.translate(pad, pad);
            g.fill(shape);
        }
        g.dispose();
        return blur(mask);
    }

    /** 1/10 로 줄였다가 다시 키우면 가우시안에 가까운 블러가 된다 */
    private static BufferedImage blur(BufferedImage img) {
        int w = img.getWidth(), h = img.getHeight();
        int sw = Math.max(1, w / 10), sh = Math.max(1, h / 10);
        return ImageUtils.scale(ImageUtils.scale(img, sw, sh), w, h);
    }
}
