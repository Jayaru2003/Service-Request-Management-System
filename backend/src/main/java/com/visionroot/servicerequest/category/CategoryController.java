package com.visionroot.servicerequest.category;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** SecurityConfig limits every change to admins. */
@RestController
@RequestMapping("/api/categories")
@Tag(name = "Categories")
class CategoryController {

    private final CategoryService categories;

    CategoryController(CategoryService categories) {
        this.categories = categories;
    }

    @GetMapping
    @Operation(summary = "List categories",
            description = "Sorted by name. Includes inactive ones, because old requests can still have them.")
    List<CategoryResponse> list() {
        return categories.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a category", description = "Admin only. The server chooses the code.")
    CategoryResponse create(@Valid @RequestBody NewCategory category) {
        return categories.create(category);
    }

    @PatchMapping("/{code}")
    @Operation(summary = "Rename a category, or activate or deactivate it",
            description = "Admin only. Fields left out stay the same. The last active category cannot be deactivated.")
    CategoryResponse update(@PathVariable String code, @Valid @RequestBody CategoryUpdate update) {
        return categories.update(code, update);
    }
}
