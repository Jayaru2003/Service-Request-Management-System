package com.visionroot.servicerequest.category;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** What a request is about. Requests refer to the code, so a new name also applies to old requests. */
@Entity
@Table(name = "categories")
public class Category {

    @Id
    private String code;

    @Column(nullable = false)
    private String name;

    /** Inactive categories stay on old requests, but cannot be chosen any more. */
    @Column(nullable = false)
    private boolean active = true;

    protected Category() {
        // Required by JPA
    }

    public Category(String code, String name) {
        this.code = code;
        this.name = name;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public boolean isActive() {
        return active;
    }

    public void setActive(boolean active) {
        this.active = active;
    }
}
