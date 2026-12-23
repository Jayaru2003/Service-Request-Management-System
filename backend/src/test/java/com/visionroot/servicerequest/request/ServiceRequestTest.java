package com.visionroot.servicerequest.request;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.visionroot.servicerequest.common.ApiException;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class ServiceRequestTest {

    private static final Map<RequestStatus, Set<RequestStatus>> ALLOWED = Map.of(
            RequestStatus.PENDING, Set.of(RequestStatus.IN_PROGRESS, RequestStatus.CANCELLED),
            RequestStatus.IN_PROGRESS, Set.of(RequestStatus.RESOLVED, RequestStatus.CANCELLED),
            RequestStatus.RESOLVED, Set.of(),
            RequestStatus.CANCELLED, Set.of());

    @Test
    void everyStatusPairFollowsTheWorkflow() {
        for (RequestStatus from : RequestStatus.values()) {
            for (RequestStatus to : RequestStatus.values()) {
                assertThat(from.canTransitionTo(to)).as("%s -> %s", from, to)
                        .isEqualTo(ALLOWED.get(from).contains(to));
            }
        }
    }

    @Test
    void invalidTransitionIsRejectedAndKeepsTheStatus() {
        ServiceRequest request = new ServiceRequest(null, "Title", "Description",
                RequestCategory.OTHER, RequestPriority.LOW);

        assertThatThrownBy(() -> request.changeStatus(RequestStatus.RESOLVED))
                .isInstanceOfSatisfying(ApiException.class,
                        ex -> assertThat(ex.getCode()).isEqualTo("INVALID_STATUS_TRANSITION"));
        assertThat(request.getStatus()).isEqualTo(RequestStatus.PENDING);
    }
}
