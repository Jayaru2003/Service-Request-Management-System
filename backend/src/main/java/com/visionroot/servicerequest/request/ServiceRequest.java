package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.auth.CurrentUser;
import com.visionroot.servicerequest.common.ApiException;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.Formula;
import org.hibernate.annotations.UpdateTimestamp;

@Entity
@Table(name = "service_requests")
public class ServiceRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RequestCategory category;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RequestPriority priority;

    /** Read-only. Lets the database sort by importance instead of alphabetically. */
    @Formula("case priority when 'HIGH' then 3 when 'MEDIUM' then 2 else 1 end")
    private int priorityRank;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RequestStatus status = RequestStatus.PENDING;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, updatable = false)
    private User user;

    /** Counts the owner's edits. Unlike the version, a new status does not change it. */
    @Column(nullable = false)
    private int revision;

    /** Rejects the second of two simultaneous changes instead of silently overwriting the first. */
    @Version
    private long version;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private Instant updatedAt;

    protected ServiceRequest() {
        // Required by JPA
    }

    public ServiceRequest(User user, String title, String description, RequestCategory category,
            RequestPriority priority) {
        this.user = user;
        this.title = title;
        this.description = description;
        this.category = category;
        this.priority = priority;
    }

    /** Only a request that nobody has started working on can be edited. */
    public void edit(String title, String description, RequestCategory category, RequestPriority priority) {
        if (status != RequestStatus.PENDING) {
            throw ApiException.conflict("REQUEST_NOT_EDITABLE", "Only a pending request can be edited.");
        }
        this.title = title;
        this.description = description;
        this.category = category;
        this.priority = priority;
        revision++;
    }

    /** Refuses an edit that started from an older text, because saving it would undo the newer one. */
    public void requireRevision(int expected) {
        if (revision != expected) {
            throw ApiException.conflict("OUTDATED_EDIT", "This request was changed after you opened it.");
        }
    }

    private boolean isClosed() {
        return status != RequestStatus.PENDING && status != RequestStatus.IN_PROGRESS;
    }

    /** The only way to change the status, so the workflow cannot be bypassed. */
    public void changeStatus(RequestStatus next) {
        if (!status.canTransitionTo(next)) {
            throw ApiException.conflict("INVALID_STATUS_TRANSITION",
                    "A request cannot change from " + status + " to " + next + ".");
        }
        status = next;
    }

    /** Files can still be added while someone works on the request, because they often ask for a screenshot. */
    public void requireFilesCanBeAdded() {
        if (isClosed()) {
            throw ApiException.conflict("REQUEST_CLOSED", "Files can only be added until a request is closed.");
        }
    }

    /** Once work has started, the files stay as the admin saw them. */
    public void requireFilesCanBeRemoved() {
        if (status != RequestStatus.PENDING) {
            throw ApiException.conflict("REQUEST_NOT_EDITABLE", "Files can only be removed from a pending request.");
        }
    }

    /** Admins see every request, and users only their own. */
    boolean isVisibleTo(CurrentUser viewer) {
        return viewer.role() == Role.ADMIN || isOwnedBy(viewer);
    }

    boolean isOwnedBy(CurrentUser viewer) {
        return user.getId().equals(viewer.id());
    }

    /** Also used for someone else's request, so ids do not reveal what exists. */
    static ApiException notFound() {
        return ApiException.notFound("This request was not found.");
    }

    public Long getId() {
        return id;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public RequestCategory getCategory() {
        return category;
    }

    public RequestPriority getPriority() {
        return priority;
    }

    public RequestStatus getStatus() {
        return status;
    }

    public User getUser() {
        return user;
    }

    public int getRevision() {
        return revision;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
