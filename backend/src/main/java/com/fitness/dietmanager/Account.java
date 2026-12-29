package com.fitness.dietmanager;

import jakarta.servlet.http.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.request.*;
import org.springframework.web.servlet.*;

@RestController
@RequestMapping("/api")
class Account implements HandlerInterceptor {
  private final JdbcTemplate sql;
  Account(JdbcTemplate sql) { this.sql = sql; }

  record Credentials(String name, String password) {}

  // Local demo only. IDs remain stable when a profile is edited.
  @PostMapping("/login")
  Map<String, Long> login(@RequestBody Credentials input, HttpServletRequest request) {
    var matches = sql.queryForList(
      "select client_id from clients where lower(full_name)=lower(?)",
      Long.class, Objects.toString(input.name(), "").strip());
    for (Long id : matches) {
      if (String.format(Locale.ROOT, "%02d", id).equals(input.password())) {
        var old = request.getSession(false);
        if (old != null) old.invalidate();
        request.getSession().setAttribute("account", id);
        return Map.of("clientId", id);
      }
    }
    throw new Problem(401, "Incorrect name or password.");
  }

  @PostMapping("/logout")
  void logout(HttpSession session) { session.invalidate(); }

  static Long current() {
    var attributes = RequestContextHolder.currentRequestAttributes();
    return (Long) attributes.getAttribute("account", RequestAttributes.SCOPE_REQUEST);
  }

  static void check(Long id) {
    if (!id.equals(current())) throw new Problem(403, "Access denied.");
  }

  @Override
  public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
    response.setHeader("Cache-Control", "no-store");
    var pattern = request.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE);
    if ("/api/login".equals(pattern) || "OPTIONS".equals(request.getMethod())) return true;
    var session = request.getSession(false);
    var id = session == null ? null : (Long) session.getAttribute("account");
    var expected = request.getHeader("X-Profile");
    if (id == null || (expected != null && !id.toString().equals(expected)))
      throw new Problem(401, "Please sign in again.");
    request.setAttribute("account", id);
    if (String.valueOf(pattern).startsWith("/api/clients/")) {
      var vars = (Map<?, ?>) request.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE);
      check(Long.valueOf((String) vars.get(vars.containsKey("id") ? "id" : "clientId")));
    }
    return true;
  }
}
