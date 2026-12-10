package com.example.nirogi.common.exception;

/**
 * Thrown when a requested entity does not exist. Mapped to HTTP 404 by
 * {@code GlobalExceptionHandler}. Use instead of returning null / empty Optional
 * from service methods that are contractually expected to find a record.
 */
public class ResourceNotFoundException extends RuntimeException {

    public ResourceNotFoundException(String message) {
        super(message);
    }

    public ResourceNotFoundException(String resource, Object id) {
        super(resource + " not found: " + id);
    }
}
