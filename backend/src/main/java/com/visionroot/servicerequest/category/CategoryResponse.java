package com.visionroot.servicerequest.category;

record CategoryResponse(String code, String name, boolean active) {

    static CategoryResponse from(Category category) {
        return new CategoryResponse(category.getCode(), category.getName(), category.isActive());
    }
}
