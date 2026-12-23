package com.visionroot.servicerequest.request;

import java.util.List;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/** Writes requests as a CSV file that Excel and other spreadsheets open correctly. */
final class RequestCsv {

    /** Tells Excel that the file is UTF-8. Otherwise it shows accented letters wrongly. */
    private static final String BYTE_ORDER_MARK = "\uFEFF";

    private RequestCsv() {
    }

    static String write(List<RequestResponse> requests) {
        Stream<String> header = Stream.of(line("ID", "Title", "Description", "Category", "Priority", "Status",
                "Requested by", "Email", "Created", "Updated"));
        Stream<String> lines = requests.stream().map(request -> line(
                request.id(), request.title(), request.description(), request.category(), request.priority(),
                request.status(), request.owner().name(), request.owner().email(),
                request.createdAt(), request.updatedAt()));
        return Stream.concat(header, lines).collect(Collectors.joining("", BYTE_ORDER_MARK, ""));
    }

    private static String line(Object... values) {
        return Stream.of(values).map(value -> cell(value.toString())).collect(Collectors.joining(",", "", "\r\n"));
    }

    /** A spreadsheet would run text that starts like a formula, so such text gets an apostrophe in front. */
    private static String cell(String value) {
        String safe = !value.isEmpty() && "=+-@\t\r\n".indexOf(value.charAt(0)) >= 0 ? "'" + value : value;
        return '"' + safe.replace("\"", "\"\"") + '"';
    }
}
