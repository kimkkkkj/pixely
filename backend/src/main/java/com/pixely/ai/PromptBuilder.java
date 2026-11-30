package com.pixely.ai;

/** 컷 종류 + 한국어 요청사항 → 이미지 생성용 영어 지시문 */
public final class PromptBuilder {

    private PromptBuilder() {}

    public static String forShot(ShotType shot, String userRequest) {
        String request = userRequest == null || userRequest.isBlank() ? "(none)" : userRequest.trim();
        String images = shot.needsModel()
                ? "Image 1 is the PRODUCT. Image 2 is the MODEL (a person)."
                : "The image is the PRODUCT.";
        String identity = shot.needsModel()
                ? "Keep the model's face, identity, hairstyle and skin tone consistent with image 2.\n"
                : "";
        return """
                Create a photorealistic, high-end e-commerce image for a Korean beauty product listing.
                %s
                %s
                Keep the product exactly as it appears in the product image: same shape, colors, label text, logo and packaging.
                %sDo not add any extra text, watermarks or additional logos.
                The seller's additional request is written in Korean below. Follow it faithfully unless it conflicts
                with the rules above:
                \"\"\"%s\"\"\"
                """.formatted(images, direction(shot), identity, request);
    }

    private static String direction(ShotType shot) {
        return switch (shot) {
            case THUMBNAIL -> """
                    Square main thumbnail: the product alone, centered, filling about 70% of the frame, on a clean
                    seamless light grey to white background with a soft natural shadow. No people, no props.""";
            case MODEL_CUT -> """
                    Lifestyle advertising shot in 3:4 portrait framing: the model naturally holding or presenting the
                    product, as in a professional commercial shoot, soft studio lighting, sharp focus on the product.""";
            case TEXTURE -> """
                    Square macro close-up of the product's texture: show the formula (cream, gel, liquid or powder) as a
                    smooth swatch or drop next to the product, shallow depth of field, clean background. No people.""";
            case HOW_TO -> """
                    How-to-use shot in 3:4 portrait framing: the model applying the product where it is meant to be used
                    (face, hands, lips or hair), with the hands and the product clearly visible.""";
        };
    }
}
