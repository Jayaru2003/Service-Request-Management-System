package com.visionroot.servicerequest.request;

import com.visionroot.servicerequest.auth.CurrentUser;
import com.visionroot.servicerequest.mail.Email;
import com.visionroot.servicerequest.mail.MailProperties;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;

/**
 * Tells people about changes that someone else made. The title of a request stays out of the subject, because people
 * sometimes put private details in it.
 */
@Component
class RequestEmails {

    private final UserRepository users;
    private final MailProperties mail;
    private final ApplicationEventPublisher events;

    RequestEmails(UserRepository users, MailProperties mail, ApplicationEventPublisher events) {
        this.users = users;
        this.mail = mail;
        this.events = events;
    }

    /** Tells every admin that something is waiting. */
    void created(ServiceRequest request, CurrentUser creator) {
        for (User admin : users.findByRoleAndActiveTrueOrderById(Role.ADMIN)) {
            send(admin, creator, "New service request", """
                    %s created the request "%s".""".formatted(creator.name(), request.getTitle()), request);
        }
    }

    void statusChanged(ServiceRequest request, String message, CurrentUser changedBy) {
        String status = switch (request.getStatus()) {
            case PENDING -> "pending";
            case IN_PROGRESS -> "in progress";
            case RESOLVED -> "resolved";
            case CANCELLED -> "cancelled";
        };
        String text = "Your request \"%s\" is now %s.".formatted(request.getTitle(), status);
        send(request.getUser(), changedBy, "Your request is now " + status,
                message == null ? text : text + "\n\nMessage: " + message, request);
    }

    /** An admin's comment goes to the owner, and the owner's comment to every admin. */
    void commented(ServiceRequest request, String comment, CurrentUser author) {
        String text = "%s commented on the request \"%s\":\n\n%s".formatted(
                author.name(), request.getTitle(), comment);
        if (!request.isOwnedBy(author)) {
            send(request.getUser(), author, "New comment on your request", text, request);
            return;
        }
        for (User admin : users.findByRoleAndActiveTrueOrderById(Role.ADMIN)) {
            send(admin, author, "New comment on a service request", text, request);
        }
    }

    /** Nobody is told about their own actions, and deactivated users get no email. */
    private void send(User to, CurrentUser causedBy, String subject, String text, ServiceRequest request) {
        if (!to.isActive() || to.getId().equals(causedBy.id())) {
            return;
        }
        events.publishEvent(new Email(to.getEmail(), subject, "Hello %s,\n\n%s\n\n%s\n".formatted(
                to.getName(), text, mail.link("/requests/" + request.getId()))));
    }
}
