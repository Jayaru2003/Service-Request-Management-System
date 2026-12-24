package com.visionroot.servicerequest.category;

import com.visionroot.servicerequest.common.ApiException;
import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Category management. SecurityConfig restricts who can change them. */
@Service
class CategoryService {

    private final CategoryRepository categories;

    CategoryService(CategoryRepository categories) {
        this.categories = categories;
    }

    @Transactional(readOnly = true)
    public List<CategoryResponse> list() {
        return categories.findAllByName().stream().map(CategoryResponse::from).toList();
    }

    @Transactional
    public CategoryResponse create(NewCategory category) {
        return save(new Category(categories.nextCode(), category.name().trim()));
    }

    @Transactional
    public CategoryResponse update(String code, CategoryUpdate update) {
        if (update.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Send a name, active, or both.");
        }
        if (Boolean.FALSE.equals(update.active())) {
            requireAnotherActive(code);
        }
        Category category = categories.findByCodeForUpdate(code)
                .orElseThrow(() -> ApiException.notFound("This category was not found."));
        if (update.name() != null) {
            category.setName(update.name().trim());
        }
        if (update.active() != null) {
            category.setActive(update.active());
        }
        return save(category);
    }

    /** The name is the only thing that can clash. The database compares names without regard to case. */
    private CategoryResponse save(Category category) {
        try {
            return CategoryResponse.from(categories.saveAndFlush(category));
        } catch (DataIntegrityViolationException ex) {
            throw ApiException.conflict("CATEGORY_NAME_TAKEN", "A category with this name already exists.");
        }
    }

    /** Locks the active ones first, so two admins cannot deactivate the last two at the same moment. */
    private void requireAnotherActive(String code) {
        List<Category> active = categories.findActiveForUpdate();
        if (active.size() == 1 && active.getFirst().getCode().equals(code)) {
            throw ApiException.conflict("LAST_CATEGORY",
                    "The last active category cannot be deactivated, because every request needs one.");
        }
    }
}
