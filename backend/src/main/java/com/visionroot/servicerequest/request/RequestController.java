package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.auth.CurrentUser;
import com.visionroot.servicerequest.common.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/requests")
@Tag(name = "Service requests")
class RequestController {

    private final RequestService requests;
    private final RequestStatistics statistics;

    RequestController(RequestService requests, RequestStatistics statistics) {
        this.requests = requests;
        this.statistics = statistics;
    }

    @GetMapping
    @Operation(summary = "List requests", description = "Admins get every request. Users get only their own.")
    PageResponse<RequestResponse> list(@Valid @ParameterObject RequestQuery query,
            @AuthenticationPrincipal CurrentUser user) {
        return requests.list(query, user);
    }

    @PostMapping
    @Operation(summary = "Create a request", description = "The status is always PENDING.")
    ResponseEntity<RequestResponse> create(@Valid @RequestBody RequestDetails details,
            @AuthenticationPrincipal CurrentUser user) {
        RequestResponse created = requests.create(details, user);
        return ResponseEntity.created(URI.create("/api/requests/" + created.id())).body(created);
    }

    /** SecurityConfig limits this endpoint to admins. */
    @GetMapping("/statistics")
    @Operation(summary = "Count requests for the dashboard charts", description = "Admin only. Covers all requests.")
    RequestStatistics.Response statistics() {
        return statistics.get();
    }

    /** SecurityConfig limits this endpoint to admins. */
    @GetMapping("/export")
    @Operation(summary = "Download requests as a CSV file",
            description = "Admin only. Takes the filters and sorting of the list. Page and limit are ignored.")
    ResponseEntity<byte[]> export(@Valid @ParameterObject RequestQuery query,
            @AuthenticationPrincipal CurrentUser user) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("requests.csv").build().toString())
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(RequestCsv.write(requests.export(query, user)).getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get a request")
    RequestResponse get(@PathVariable long id, @AuthenticationPrincipal CurrentUser user) {
        return requests.get(id, user);
    }

    @GetMapping("/{id}/history")
    @Operation(summary = "List the status changes of a request", description = "Oldest first. Owner or admin.")
    List<StatusChangeResponse> history(@PathVariable long id, @AuthenticationPrincipal CurrentUser user) {
        return requests.history(id, user);
    }

    @GetMapping("/{id}/edits")
    @Operation(summary = "List the edits of a request",
            description = "One entry per changed field or file, oldest first. Owner or admin.")
    List<RequestEditResponse> edits(@PathVariable long id, @AuthenticationPrincipal CurrentUser user) {
        return requests.edits(id, user);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Edit a request", description = "Owner only, while the request is PENDING.")
    RequestResponse edit(@PathVariable long id, @Valid @RequestBody RequestDetails details,
            @AuthenticationPrincipal CurrentUser user) {
        return requests.edit(id, details, user);
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Cancel a request",
            description = "Sets the status to CANCELLED and keeps the record. Works while PENDING or IN_PROGRESS. "
                    + "The body is optional and can hold a message, which the history shows.")
    RequestResponse cancel(@PathVariable long id, @Valid @RequestBody(required = false) Cancellation cancellation,
            @AuthenticationPrincipal CurrentUser user) {
        return requests.changeStatus(id, RequestStatus.CANCELLED,
                cancellation == null ? null : cancellation.message(), user);
    }

    /** SecurityConfig limits this endpoint to admins. */
    @PatchMapping("/{id}/status")
    @Operation(summary = "Change the status", description = "Admin only. Must follow the status workflow. "
            + "The message is optional, and the history shows it to the owner.")
    RequestResponse changeStatus(@PathVariable long id, @Valid @RequestBody StatusUpdate update,
            @AuthenticationPrincipal CurrentUser user) {
        return requests.changeStatus(id, update.status(), update.message(), user);
    }

    @GetMapping("/{id}/comments")
    @Operation(summary = "List the comments on a request", description = "Oldest first. Owner or admin.")
    List<CommentResponse> comments(@PathVariable long id, @AuthenticationPrincipal CurrentUser user) {
        return requests.comments(id, user);
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Comment on a request", description = "Owner or admin, in any status.")
    CommentResponse comment(@PathVariable long id, @Valid @RequestBody NewComment comment,
            @AuthenticationPrincipal CurrentUser user) {
        return requests.comment(id, comment, user);
    }
}
