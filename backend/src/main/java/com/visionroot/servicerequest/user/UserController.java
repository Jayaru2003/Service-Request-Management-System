package com.visionroot.servicerequest.user;

import com.visionroot.servicerequest.common.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** SecurityConfig limits every endpoint here to admins. */
@RestController
@RequestMapping("/api/users")
@Tag(name = "Users")
class UserController {

    private final UserService users;

    UserController(UserService users) {
        this.users = users;
    }

    @GetMapping
    @Operation(summary = "List users", description = "Admin only. Sorted by name.")
    PageResponse<UserResponse> list(@Valid @ParameterObject UserQuery query) {
        return users.list(query);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Change a user's role, or activate or deactivate them",
            description = "Admin only. Fields left out stay the same. The last active admin cannot be removed.")
    UserResponse update(@PathVariable long id, @RequestBody UserUpdate update) {
        return users.update(id, update);
    }
}
