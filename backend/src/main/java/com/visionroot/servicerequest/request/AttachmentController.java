package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.auth.CurrentUser;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/requests/{requestId}/attachments")
@Tag(name = "Attachments")
class AttachmentController {

    private final AttachmentService attachments;

    AttachmentController(AttachmentService attachments) {
        this.attachments = attachments;
    }

    @GetMapping
    @Operation(summary = "List the files of a request", description = "Oldest first. Owner or admin.")
    List<AttachmentResponse> list(@PathVariable long requestId, @AuthenticationPrincipal CurrentUser user) {
        return attachments.list(requestId, user);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Operation(summary = "Attach a file", description = "Owner only, while the request is PENDING or IN_PROGRESS. "
            + "PNG, JPG, PDF, DOCX, XLSX, TXT or LOG, up to 5 MB. At most 5 files per request.")
    ResponseEntity<AttachmentResponse> add(@PathVariable long requestId, @RequestPart MultipartFile file,
            @AuthenticationPrincipal CurrentUser user) throws IOException {
        AttachmentResponse added = attachments.add(requestId, file.getOriginalFilename(), file.getBytes(), user);
        return ResponseEntity.created(URI.create("/api/requests/" + requestId + "/attachments/" + added.id()))
                .body(added);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Download or view a file", description = "Owner or admin. With view=true, the browser shows "
            + "images, PDF and text files instead of saving them. Other types are always downloaded.")
    ResponseEntity<byte[]> download(@PathVariable long requestId, @PathVariable long id,
            @RequestParam(defaultValue = "false") boolean view, @AuthenticationPrincipal CurrentUser user) {
        Attachment file = attachments.get(requestId, id, user);
        // Only safe types are shown. Anything else could run its content inside the app's own address.
        boolean isShown = view && AttachmentType.isViewable(file.getContentType());
        ContentDisposition disposition = (isShown ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(file.getName(), StandardCharsets.UTF_8).build();
        MediaType type = MediaType.parseMediaType(file.getContentType());
        if (type.equals(MediaType.TEXT_PLAIN)) {
            // Otherwise browsers guess, and show accented letters wrongly.
            type = new MediaType(type, StandardCharsets.UTF_8);
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .contentType(type)
                .body(file.getContent());
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Remove a file", description = "Owner only, while the request is PENDING.")
    void remove(@PathVariable long requestId, @PathVariable long id, @AuthenticationPrincipal CurrentUser user) {
        attachments.remove(requestId, id, user);
    }
}
