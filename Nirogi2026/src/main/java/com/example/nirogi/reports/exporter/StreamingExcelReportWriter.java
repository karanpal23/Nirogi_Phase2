package com.example.nirogi.reports.exporter;

import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.streaming.SXSSFSheet;
import org.apache.poi.xssf.streaming.SXSSFWorkbook;

import java.io.IOException;
import java.io.OutputStream;

/**
 * Streaming .xlsx writer built on POI {@link SXSSFWorkbook}. Only a small sliding
 * window of rows is kept in memory (the rest spill to compressed temp files), so
 * memory stays bounded for very large exports.
 *
 * <p>Because the XLSX format hard-caps a sheet at 1,048,576 rows, this writer
 * automatically rolls over to a new sheet ({@code Name}, {@code Name_2}, ...) before
 * the limit is reached, so exports beyond that ceiling don't fail.</p>
 *
 * <p>Not thread-safe; use one instance per request. Always {@link #close()} to delete
 * the temp files.</p>
 */
public class StreamingExcelReportWriter implements AutoCloseable {

    private static final int ROW_WINDOW = 100;
    /** Safe margin under the hard XLSX limit of 1,048,576 rows (incl. header). */
    private static final int MAX_ROWS_PER_SHEET = 1_000_000;

    private final SXSSFWorkbook workbook;
    private final String[] headers;
    private final String baseSheetName;

    private SXSSFSheet sheet;
    private int sheetCount = 0;
    private int rowInSheet = 0;

    public StreamingExcelReportWriter(String sheetName, String[] headers) {
        this.workbook = new SXSSFWorkbook(ROW_WINDOW);
        this.workbook.setCompressTempFiles(true);
        this.headers = headers;
        this.baseSheetName = sheetName;
        startNewSheet();
    }

    private void startNewSheet() {
        sheetCount++;
        String name = sheetCount == 1 ? baseSheetName : baseSheetName + "_" + sheetCount;
        this.sheet = workbook.createSheet(name);
        this.rowInSheet = 0;
        writeRowInternal(headers);
    }

    public void writeRow(String[] values) {
        if (rowInSheet >= MAX_ROWS_PER_SHEET) {
            startNewSheet();
        }
        writeRowInternal(values);
    }

    private void writeRowInternal(String[] values) {
        Row row = sheet.createRow(rowInSheet++);
        for (int i = 0; i < values.length; i++) {
            Cell cell = row.createCell(i);
            cell.setCellValue(values[i] == null ? "" : values[i]);
        }
    }

    /** Streams the workbook to the target output. */
    public void writeTo(OutputStream out) throws IOException {
        workbook.write(out);
    }

    @Override
    public void close() {
        // Removes the backing temp files; safe to call after writeTo.
        workbook.dispose();
    }
}
