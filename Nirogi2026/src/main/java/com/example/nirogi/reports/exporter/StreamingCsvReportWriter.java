package com.example.nirogi.reports.exporter;

import com.opencsv.CSVWriter;

import java.io.Closeable;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;

/**
 * Writes a CSV report row-by-row directly to the HTTP {@link OutputStream}, so memory
 * stays flat regardless of row count (no ByteArrayOutputStream / full-file buffer).
 * Pair with a streaming JDBC read to export arbitrarily large datasets.
 */
public class StreamingCsvReportWriter implements Closeable {

    private final CSVWriter writer;

    public StreamingCsvReportWriter(OutputStream out, String[] headers) {
        this.writer = new CSVWriter(new OutputStreamWriter(out, StandardCharsets.UTF_8));
        this.writer.writeNext(headers);
    }

    public void writeRow(String[] values) {
        writer.writeNext(values);
    }

    public void flush() throws IOException {
        writer.flush();
    }

    @Override
    public void close() throws IOException {
        writer.close();
    }
}
