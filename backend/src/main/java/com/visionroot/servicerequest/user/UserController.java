package com.visionroot.servicerequest.user;

import com.visionroot.servicerequest.common.PageResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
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

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a user",
            description = "Admin only. The password is temporary: the user must change it at the first login.")
    UserResponse create(@Valid @RequestBody NewUser newUser) {
        return users.create(newUser);
    }

    @PutMapping("/{id}/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Give a user a new temporary password",
            description = "Admin only. Logs the user out everywhere. They must change it at the next login.")
    void resetPassword(@PathVariable long id, @Valid @RequestBody PasswordReset reset) {
        users.resetPassword(id, reset);
    }

    @PatchMapping("/{id}")
    @Operation(summary = "Change a user's role, or activate or deactivate them",
            description = "Admin only. Fields left out stay the same. The last active admin cannot be removed.")
    UserResponse update(@PathVariable long id, @RequestBody UserUpdate update) {
        return users.update(id, update);
    }
}
