package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.auth.CurrentUser;
import com.visionroot.servicerequest.common.ApiException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Files on a request. Everyone who can see the request can download them, but only its owner can change them. */
@Service
class AttachmentService {

    static final int MAX_FILES = 5;
    private static final int MAX_NAME_LENGTH = 150;

    private final AttachmentRepository attachments;
    private final ServiceRequestRepository requests;
    private final RequestEditRepository edits;

    AttachmentService(AttachmentRepository attachments, ServiceRequestRepository requests,
            RequestEditRepository edits) {
        this.attachments = attachments;
        this.requests = requests;
        this.edits = edits;
    }

    @Transactional(readOnly = true)
    public List<AttachmentResponse> list(long requestId, CurrentUser user) {
        requireVisible(requestId, user);
        return attachments.list(requestId);
    }

    @Transactional(readOnly = true)
    public Attachment get(long requestId, long id, CurrentUser user) {
        requireVisible(requestId, user);
        return attachments.findByIdAndRequestId(id, requestId).orElseThrow(AttachmentService::fileNotFound);
    }

    @Transactional
    public AttachmentResponse add(long requestId, String originalName, byte[] content, CurrentUser user) {
        ServiceRequest request = findOwnForUpdate(requestId, user);
        request.requireFilesCanBeAdded();
        if (content.length == 0) {
            throw invalidFile("This file is empty.");
        }
        String name = cleanName(originalName);
        AttachmentType type = AttachmentType.of(name, content).orElseThrow(() -> invalidFile(
                "Attach a PNG, JPG, PDF, DOCX, XLSX, TXT or LOG file, with content that matches its name."));
        if (attachments.countByRequestId(requestId) >= MAX_FILES) {
            throw ApiException.conflict("TOO_MANY_FILES", "A request can have at most " + MAX_FILES + " files.");
        }
        // Only the owner can change the files, so the owner made this edit.
        edits.save(new RequestEdit(request, EditedField.FILE, null, name, request.getUser()));
        return AttachmentResponse.from(
                attachments.saveAndFlush(new Attachment(request, name, type.contentType(), content)));
    }

    @Transactional
    public void remove(long requestId, long id, CurrentUser user) {
        ServiceRequest request = findOwnForUpdate(requestId, user);
        request.requireFilesCanBeRemoved();
        // The request is locked, so nobody else can remove the file in between.
        String name = attachments.findName(id, requestId).orElseThrow(AttachmentService::fileNotFound);
        attachments.delete(id, requestId);
        edits.save(new RequestEdit(request, EditedField.FILE, name, null, request.getUser()));
    }

    private void requireVisible(long requestId, CurrentUser user) {
        if (requests.findById(requestId).filter(request -> request.isVisibleTo(user)).isEmpty()) {
            throw ServiceRequest.notFound();
        }
    }

    /** Locks the request, so uploads at the same moment cannot exceed the limit. */
    private ServiceRequest findOwnForUpdate(long requestId, CurrentUser user) {
        ServiceRequest request = requests.findByIdForUpdate(requestId)
                .filter(found -> found.isVisibleTo(user))
                .orElseThrow(ServiceRequest::notFound);
        if (!request.isOwnedBy(user)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only the owner can change the files.");
        }
        return request;
    }

    /** Some browsers send a whole path. Control characters could break the download header. */
    private static String cleanName(String original) {
        String name = original == null ? "" : original
                .substring(Math.max(original.lastIndexOf('/'), original.lastIndexOf('\\')) + 1)
                .replaceAll("\\p{Cntrl}", "")
                .trim();
        if (name.isEmpty() || name.length() > MAX_NAME_LENGTH) {
            throw invalidFile("The file name must have 1 to " + MAX_NAME_LENGTH + " characters.");
        }
        return name;
    }

    private static ApiException invalidFile(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FILE", message);
    }

    private static ApiException fileNotFound() {
        return ApiException.notFound("This file was not found.");
    }
}
