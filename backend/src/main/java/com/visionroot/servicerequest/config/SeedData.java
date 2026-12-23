package com.visionroot.servicerequest.config;

import static com.visionroot.servicerequest.request.RequestStatus.CANCELLED;
import static com.visionroot.servicerequest.request.RequestStatus.IN_PROGRESS;
import static com.visionroot.servicerequest.request.RequestStatus.RESOLVED;

import com.visionroot.servicerequest.request.RequestCategory;
import com.visionroot.servicerequest.request.RequestPriority;
import com.visionroot.servicerequest.request.RequestStatus;
import com.visionroot.servicerequest.request.ServiceRequest;
import com.visionroot.servicerequest.request.ServiceRequestRepository;
import com.visionroot.servicerequest.request.StatusChange;
import com.visionroot.servicerequest.request.StatusChangeRepository;
import com.visionroot.servicerequest.user.Role;
import com.visionroot.servicerequest.user.User;
import com.visionroot.servicerequest.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/** Creates the first admin and an optional demo user. Existing accounts are never changed. */
@Component
@EnableConfigurationProperties(SeedProperties.class)
class SeedData implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(SeedData.class);

    private final SeedProperties properties;
    private final UserRepository users;
    private final ServiceRequestRepository requests;
    private final StatusChangeRepository statusChanges;
    private final PasswordEncoder passwordEncoder;

    SeedData(SeedProperties properties, UserRepository users, ServiceRequestRepository requests,
            StatusChangeRepository statusChanges, PasswordEncoder passwordEncoder) {
        this.properties = properties;
        this.users = users;
        this.requests = requests;
        this.statusChanges = statusChanges;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        createUser("Administrator", properties.adminEmail(), properties.adminPassword(), Role.ADMIN);
        User demo = createUser("Demo User", properties.demoEmail(), properties.demoPassword(), Role.USER);
        if (demo != null) {
            // Without a seeded admin, the demo user stands in as the one who handled the requests.
            User handler = users.findByEmail(User.normalizeEmail(properties.adminEmail())).orElse(demo);
            createDemoRequests(demo, handler);
        }
    }

    /** Returns the new user, or null when nothing was created. */
    private User createUser(String name, String email, String password, Role role) {
        if (!StringUtils.hasText(email) || !StringUtils.hasText(password)) {
            log.info("No {} account seeded: its email or password is not set", role);
            return null;
        }
        if (users.existsByEmail(User.normalizeEmail(email))) {
            return null;
        }
        log.info("Seeding the first {} account", role);
        return users.save(new User(name, email, passwordEncoder.encode(password), role));
    }

    private void createDemoRequests(User owner, User handler) {
        createRequest(owner, handler, "Cannot connect to the office VPN",
                "The VPN client times out after I enter my credentials. It worked until yesterday.",
                RequestCategory.TECHNICAL, RequestPriority.HIGH);
        createRequest(owner, handler, "Charged twice for the December invoice",
                "My card statement shows two payments for the same invoice. Please refund one of them.",
                RequestCategory.BILLING, RequestPriority.HIGH, IN_PROGRESS);
        createRequest(owner, handler, "Update the phone number on my account",
                "I have a new phone number and cannot change it from my profile page.",
                RequestCategory.ACCOUNT, RequestPriority.LOW, IN_PROGRESS, RESOLVED);
        createRequest(owner, handler, "Request a second monitor",
                "I would like a second monitor for my desk. No longer needed, as I found a spare one.",
                RequestCategory.OTHER, RequestPriority.MEDIUM, CANCELLED);
    }

    private void createRequest(User owner, User handler, String title, String description,
            RequestCategory category, RequestPriority priority, RequestStatus... transitions) {
        ServiceRequest request = new ServiceRequest(owner, title, description, category, priority);
        requests.save(request);
        for (RequestStatus next : transitions) {
            RequestStatus previous = request.getStatus();
            request.changeStatus(next);
            statusChanges.save(new StatusChange(request, previous, next, next == CANCELLED ? owner : handler,
                    null));
        }
    }
}
