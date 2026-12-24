package com.visionroot.servicerequest.request;

import java.util.Arrays;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Stream;

/**
 * The files people can attach. The type follows from the file name, and the first bytes must agree with it. The type
 * sent by the client is ignored, because it can say anything.
 */
enum AttachmentType {
    PNG("image/png", Set.of("png"), 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'),
    JPEG("image/jpeg", Set.of("jpg", "jpeg"), 0xFF, 0xD8, 0xFF),
    PDF("application/pdf", Set.of("pdf"), '%', 'P', 'D', 'F', '-'),
    // Office files are ZIP archives.
    WORD("application/vnd.openxmlformats-officedocument.wordprocessingml.document", Set.of("docx"),
            'P', 'K', 0x03, 0x04),
    EXCEL("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", Set.of("xlsx"),
            'P', 'K', 0x03, 0x04),
    /** Has no signature, but text never contains a zero byte. */
    TEXT("text/plain", Set.of("txt", "log")) {
        @Override
        boolean matches(byte[] content) {
            for (byte value : content) {
                if (value == 0) {
                    return false;
                }
            }
            return true;
        }
    };

    private final String contentType;
    private final Set<String> extensions;
    private final int[] signature;

    AttachmentType(String contentType, Set<String> extensions, int... signature) {
        this.contentType = contentType;
        this.extensions = extensions;
        this.signature = signature;
    }

    /** Empty when the file is not allowed, or is not what its name says. */
    static Optional<AttachmentType> of(String name, byte[] content) {
        String extension = name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        return Arrays.stream(values())
                .filter(type -> type.extensions.contains(extension) && type.matches(content))
                .findFirst();
    }

    /** Whether a browser can show the file safely. None of these types can run code inside the app. */
    static boolean isViewable(String contentType) {
        return Stream.of(PNG, JPEG, PDF, TEXT).anyMatch(type -> type.contentType.equals(contentType));
    }

    String contentType() {
        return contentType;
    }

    boolean matches(byte[] content) {
        if (content.length < signature.length) {
            return false;
        }
        for (int i = 0; i < signature.length; i++) {
            if ((content[i] & 0xFF) != signature[i]) {
                return false;
            }
        }
        return true;
    }
}
