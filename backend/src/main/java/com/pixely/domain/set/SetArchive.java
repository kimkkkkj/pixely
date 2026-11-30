package com.pixely.domain.set;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Map;
import java.util.zip.Deflater;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/** 세트 zip 파일 (이름 + 내용) */
public record SetArchive(String fileName, byte[] bytes) {

    /** files: zip 안 파일 이름 → 내용 (넣은 순서대로). PNG 는 이미 압축돼 있어 다시 압축하지 않는다 */
    public static SetArchive zip(String fileName, Map<String, byte[]> files) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(out)) {
            zip.setLevel(Deflater.NO_COMPRESSION);
            for (var file : files.entrySet()) {
                zip.putNextEntry(new ZipEntry(file.getKey()));
                zip.write(file.getValue());
                zip.closeEntry();
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return new SetArchive(fileName, out.toByteArray());
    }
}
