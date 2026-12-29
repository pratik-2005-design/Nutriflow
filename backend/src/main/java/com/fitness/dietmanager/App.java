package com.fitness.dietmanager;

import java.time.*;
import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.*;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.config.annotation.*;

@SpringBootApplication
public class App implements WebMvcConfigurer {

  static final ZoneId IST = ZoneId.of("Asia/Kolkata");

  static LocalDate today() {
    return LocalDate.now(IST);
  }

  public static void main(String[] args) {
    SpringApplication.run(App.class, args);
  }

  @org.springframework.beans.factory.annotation.Autowired
  Account account;

  public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(account).addPathPatterns("/api/**");
  }

  public void addCorsMappings(CorsRegistry registry) {
    registry
      .addMapping("/api/**")
      .allowedOrigins("http://localhost:5173", "http://127.0.0.1:5173")
      .allowedMethods("GET", "POST", "PUT", "DELETE")
      .allowCredentials(true);
  }
}

class Problem extends RuntimeException {

  final int status;

  Problem(int status, String message) {
    super(message);
    this.status = status;
  }

  static void require(boolean valid, String message) {
    if (!valid) throw new Problem(400, message);
  }

  static void conflict(boolean condition, String message) {
    if (condition) throw new Problem(409, message);
  }
}

@RestControllerAdvice
class Errors {

  @ExceptionHandler(Exception.class)
  ResponseEntity<?> error(Exception e) {
    int status = 400;
    String message = "Check the supplied values and dates.";
    Map<String, String> fields = new LinkedHashMap<>();
    if (e instanceof Problem p) {
      status = p.status;
      message = p.getMessage();
    } else if (e instanceof MaxUploadSizeExceededException) {
      status = 413;
      message = "Use an image up to 5 MB.";
    } else if (
      e instanceof DataIntegrityViolationException ||
      e instanceof jakarta.persistence.PersistenceException
    ) {
      status = 409;
      message =
        "Check for duplicate email or date, or remove dependent records first.";
    } else if (e instanceof MethodArgumentNotValidException v) {
      v.getFieldErrors().forEach(f ->
        fields.put(f.getField(), f.getDefaultMessage())
      );
    } else if (e instanceof org.springframework.dao.DataAccessException) {
      status = 503;
      message = "Database unavailable.";
    }
    return ResponseEntity.status(status).body(
      Map.of(
        "code",
        HttpStatus.valueOf(status).name(),
        "message",
        message,
        "fieldErrors",
        fields,
        "requestId",
        UUID.randomUUID()
      )
    );
  }
}
