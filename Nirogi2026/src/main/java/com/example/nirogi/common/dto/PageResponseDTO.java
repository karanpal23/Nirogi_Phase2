package com.example.nirogi.common.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.springframework.data.domain.Page;

import java.util.List;

/**
 * Generic paged envelope that mirrors the Angular {@code PageResponse<T>} interface
 * (content / totalElements / totalPages / page / size / hasNext / cursor?), so the
 * frontend consumes it directly. Supports both classic page/size results and keyset
 * (cursor) results - {@code cursor} is null for page-based responses.
 */
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class PageResponseDTO<T> {

    private List<T> content;
    private long totalElements;
    private int totalPages;
    private int page;
    private int size;
    private boolean hasNext;

    /** Opaque keyset cursor for the next page; null for page/size responses. */
    private String cursor;

    /** Build from a Spring Data {@link Page} (classic offset pagination). */
    public static <T> PageResponseDTO<T> of(Page<T> page) {
        return PageResponseDTO.<T>builder()
                .content(page.getContent())
                .totalElements(page.getTotalElements())
                .totalPages(page.getTotalPages())
                .page(page.getNumber())
                .size(page.getSize())
                .hasNext(page.hasNext())
                .build();
    }

    /**
     * Build a keyset (cursor) page. {@code totalElements}/{@code totalPages} are left
     * at -1 because a keyset scan deliberately avoids the COUNT query on a huge table.
     */
    public static <T> PageResponseDTO<T> keyset(List<T> content, int size, boolean hasNext, String nextCursor) {
        return PageResponseDTO.<T>builder()
                .content(content)
                .totalElements(-1)
                .totalPages(-1)
                .page(0)
                .size(size)
                .hasNext(hasNext)
                .cursor(hasNext ? nextCursor : null)
                .build();
    }
}
