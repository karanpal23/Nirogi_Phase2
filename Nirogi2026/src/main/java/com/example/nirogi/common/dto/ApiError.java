package com.example.nirogi.common.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.List;

/**
 * Stable, single-shape error contract returned by {@code GlobalExceptionHandler}
 * for every failed request. The Angular {@code error.interceptor} only branches
 * on HTTP status, so adding a structured body here is backward-compatible: existing
 * clients ignore it, new screens can read {@code message} / {@code fieldErrors}.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class ApiError {

    /** Server time the error was produced (ISO-8601). */
    private Instant timestamp;

    /** HTTP status code, e.g. 400, 404, 500. */
    private int status;

    /** Short reason phrase, e.g. "Bad Request". */
    private String error;

    /** Human-readable, safe message (never a raw stack trace). */
    private String message;

    /** Request path that produced the error. */
    private String path;

    /** Correlation id for log lookup; echoed to the client for support. */
    private String traceId;

    /** Per-field validation failures, present only for 400 validation errors. */
    private List<FieldErrorItem> fieldErrors;

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FieldErrorItem {
        private String field;
        private String message;
        private Object rejectedValue;
    }
}
