package com.visionroot.servicerequest.request;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class AttachmentTypeTest {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, 0};
    private static final byte[] ZIP = {'P', 'K', 3, 4, 0};
    private static final byte[] PDF = "%PDF-1.7".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] TEXT = "Grüße".getBytes(StandardCharsets.UTF_8);

    @Test
    void acceptsFilesWhoseContentMatchesTheirName() {
        assertThat(AttachmentType.of("a.png", PNG)).contains(AttachmentType.PNG);
        assertThat(AttachmentType.of("a.JPG", JPEG)).contains(AttachmentType.JPEG);
        assertThat(AttachmentType.of("a.b.jpeg", JPEG)).contains(AttachmentType.JPEG);
        assertThat(AttachmentType.of("a.pdf", PDF)).contains(AttachmentType.PDF);
        assertThat(AttachmentType.of("a.docx", ZIP)).contains(AttachmentType.WORD);
        assertThat(AttachmentType.of("a.xlsx", ZIP)).contains(AttachmentType.EXCEL);
        assertThat(AttachmentType.of("a.log", TEXT)).contains(AttachmentType.TEXT);
    }

    @Test
    void rejectsFilesWhoseContentDoesNotMatchTheirName() {
        assertThat(AttachmentType.of("a.png", JPEG)).isEmpty();
        assertThat(AttachmentType.of("a.pdf", TEXT)).isEmpty();
        assertThat(AttachmentType.of("a.txt", PNG)).isEmpty();
        assertThat(AttachmentType.of("a.png", new byte[] {(byte) 0x89})).isEmpty();
    }

    @ParameterizedTest
    @CsvSource({"page.html", "image.svg", "run.exe", "photo.png.exe", "noextension"})
    void rejectsOtherTypes(String name) {
        assertThat(AttachmentType.of(name, TEXT)).isEmpty();
    }
}
