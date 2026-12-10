package com.example.nirogi.common.exception;

/**
 * Thrown for domain/business-rule violations that are the caller's fault but are
 * not simple bean-validation errors (e.g. "member already screened today",
 * "scheme inactive"). Mapped to HTTP 409 Conflict by {@code GlobalExceptionHandler}.
 */
public class BusinessException extends RuntimeException {

    public BusinessException(String message) {
        super(message);
    }

    public BusinessException(String message, Throwable cause) {
        super(message, cause);
    }
}
