package com.visionroot.servicerequest.common;

import java.time.Instant;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.TypeMismatchException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import tools.jackson.databind.exc.InvalidFormatException;

/** Converts every exception to {@link ApiError} without exposing internal details. */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    ResponseEntity<Object> handleApiException(ApiException ex, WebRequest request) {
        return respond(ex.getStatus(), new HttpHeaders(), ex.getCode(), ex.getMessage(), Map.of(), request);
    }

    @ExceptionHandler(AuthenticationException.class)
    ResponseEntity<Object> handleNotLoggedIn(AuthenticationException ex, WebRequest request) {
        return respond(HttpStatus.UNAUTHORIZED, new HttpHeaders(), "UNAUTHENTICATED",
                "Please log in to continue.", Map.of(), request);
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<Object> handleAccessDenied(AccessDeniedException ex, WebRequest request) {
        return respond(HttpStatus.FORBIDDEN, new HttpHeaders(), "FORBIDDEN",
                "You do not have permission to do this.", Map.of(), request);
    }

    @ExceptionHandler(CsrfException.class)
    ResponseEntity<Object> handleCsrf(CsrfException ex, WebRequest request) {
        return respond(HttpStatus.FORBIDDEN, new HttpHeaders(), "INVALID_CSRF_TOKEN",
                "Your page is out of date. Please refresh it and try again.", Map.of(), request);
    }

    @ExceptionHandler(OptimisticLockingFailureException.class)
    ResponseEntity<Object> handleSimultaneousChange(OptimisticLockingFailureException ex, WebRequest request) {
        return respond(HttpStatus.CONFLICT, new HttpHeaders(), "CONCURRENT_UPDATE",
                "Someone else just changed this. Please refresh and try again.", Map.of(), request);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<Object> handleUnexpected(Exception ex, WebRequest request) {
        log.error("Unhandled exception on {}", path(request), ex);
        return respond(HttpStatus.INTERNAL_SERVER_ERROR, new HttpHeaders(), "INTERNAL_ERROR",
                "Something went wrong. Please try again later.", Map.of(), request);
    }

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(error -> fieldErrors.putIfAbsent(error.getField(), message(error)));
        return validationFailed(fieldErrors, headers, status, request);
    }

    /** Names the field when a JSON value has the wrong type, such as an unknown priority. */
    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        if (ex.getCause() instanceof InvalidFormatException cause && !cause.getPath().isEmpty()
                && cause.getPath().getLast().getPropertyName() != null) {
            return validationFailed(
                    Map.of(cause.getPath().getLast().getPropertyName(), expected(cause.getTargetType())),
                    headers, status, request);
        }
        return super.handleHttpMessageNotReadable(ex, headers, status, request);
    }

    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(
            MaxUploadSizeExceededException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return respond(status, headers, "FILE_TOO_LARGE", "A file can be at most 5 MB.", Map.of(), request);
    }

    /** All other Spring MVC exceptions, such as malformed JSON, a bad path variable or an unknown URL. */
    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception ex, Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        HttpStatus resolved = HttpStatus.valueOf(status.value());
        String message = switch (resolved) {
            case BAD_REQUEST -> "The request is invalid.";
            case NOT_FOUND -> "The requested resource was not found.";
            case METHOD_NOT_ALLOWED -> "This method is not supported for the requested URL.";
            case UNSUPPORTED_MEDIA_TYPE -> "This content type is not supported.";
            default -> resolved.getReasonPhrase();
        };
        if (resolved.is5xxServerError()) {
            log.error("Request failed on {}", path(request), ex);
        }
        return respond(status, headers, resolved.name(), message, Map.of(), request);
    }

    private static ResponseEntity<Object> validationFailed(
            Map<String, String> fieldErrors, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return respond(status, headers, "VALIDATION_FAILED", "Some fields are invalid.", fieldErrors, request);
    }

    /** Spring's own message for a value of the wrong type contains class names, so it is replaced. */
    private static String message(FieldError error) {
        if (!error.isBindingFailure()) {
            return error.getDefaultMessage();
        }
        return expected(error.contains(TypeMismatchException.class)
                ? error.unwrap(TypeMismatchException.class).getRequiredType() : null);
    }

    private static String expected(Class<?> type) {
        if (type == null || !type.isEnum()) {
            return "Invalid value";
        }
        return Arrays.stream(type.getEnumConstants()).map(Object::toString)
                .collect(Collectors.joining(", ", "Must be one of: ", ""));
    }

    private static ResponseEntity<Object> respond(HttpStatusCode status, HttpHeaders headers, String code,
            String message, Map<String, String> fieldErrors, WebRequest request) {
        ApiError error = new ApiError(Instant.now(), status.value(), code, message, path(request), fieldErrors);
        // Always JSON, even when the client asked for another type.
        return ResponseEntity.status(status).headers(headers).contentType(MediaType.APPLICATION_JSON).body(error);
    }

    private static String path(WebRequest request) {
        return ((ServletWebRequest) request).getRequest().getRequestURI();
    }
}
