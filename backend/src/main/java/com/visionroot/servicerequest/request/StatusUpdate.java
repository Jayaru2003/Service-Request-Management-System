package com.visionroot.servicerequest.request;

import jakarta.validation.constraints.NotNull;

record StatusUpdate(@NotNull(message = "Status is required") RequestStatus status) {
}
