package com.fitness.dietmanager;

import static com.fitness.dietmanager.App.*;
import static com.fitness.dietmanager.Problem.*;

import java.math.*;
import java.time.*;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
class Reports {

  final JdbcTemplate sql;

  Reports(JdbcTemplate sql) {
    this.sql = sql;
  }

  static LocalDateTime utc(LocalDate date) {
    return date
      .atStartOfDay(IST)
      .withZoneSameInstant(ZoneOffset.UTC)
      .toLocalDateTime();
  }

  @GetMapping("/dashboard/summary")
  Object dashboard(@SessionAttribute("account") Long id) {
    return Map.of("recent", sql.queryForList(
      "SELECT food_name foodName,calories,meal_date mealDate,meal_type mealType FROM meal_logs WHERE client_id=? ORDER BY updated_at DESC,meal_date DESC,meal_time DESC,log_id DESC LIMIT 6", id));
  }

  @GetMapping("/clients/{id}/daily-summary")
  Map<String, Object> daily(
    @PathVariable Long id,
    @RequestParam(required = false) LocalDate date
  ) {
    LocalDate day = date == null ? today() : date;
    var row = days(id, day, day).getFirst();
    int streak = 0;
    for (var d : sql.queryForList(
      "SELECT DISTINCT meal_date FROM meal_logs WHERE client_id=? AND meal_date<=? ORDER BY meal_date DESC",
      LocalDate.class,
      id,
      day
    )) {
      if (!day.minusDays(streak).equals(d)) break;
      streak++;
    }
    row.put("streak", streak);
    return row;
  }

  @GetMapping("/clients/{id}/weekly-summary")
  List<Map<String, Object>> week(
    @PathVariable Long id,
    @RequestParam(required = false) LocalDate endDate
  ) {
    LocalDate end = endDate == null ? today() : endDate;
    return days(id, end.minusDays(6), end);
  }

  @GetMapping("/clients/{id}/meal-distribution")
  List<Map<String, Object>> distribution(
    @PathVariable Long id,
    @RequestParam LocalDate from,
    @RequestParam LocalDate to
  ) {
    check(from, to);
    return sql.queryForList(
      "SELECT meal_type mealType,count(*) entries,sum(calories) calories FROM meal_logs WHERE client_id=? AND meal_date BETWEEN ? AND ? GROUP BY meal_type ORDER BY calories DESC",
      id,
      from,
      to
    );
  }

  @GetMapping("/clients/{id}/reports")
  Object report(
    @PathVariable Long id,
    @RequestParam LocalDate from,
    @RequestParam LocalDate to
  ) {
    var rows = days(id, from, to);
    return Map.of(
      "days",
      rows,
      "current",
      stats(rows),
      "previous",
      stats(days(id, from.minusDays(rows.size()), from.minusDays(1))),
      "distribution",
      distribution(id, from, to)
    );
  }

  Object stats(List<Map<String, Object>> rows) {
    var logged = rows
      .stream()
      .filter(r -> Boolean.TRUE.equals(r.get("hasLogs")))
      .toList();
    long total = logged
      .stream()
      .mapToLong(r -> ((Number) r.get("calories")).longValue())
      .sum();
    return Map.of(
      "recordedDays",
      logged.size(),
      "average",
      logged.isEmpty() ? 0 : Math.round((double) total / logged.size()),
      "targetReached",
      logged
        .stream()
        .filter(
          r -> r.get("progress") instanceof Number n && n.doubleValue() >= 100
        )
        .count()
    );
  }

  void check(LocalDate from, LocalDate to) {
    require(
      !from.isAfter(to) && ChronoUnit.DAYS.between(from, to) < 366,
      "Select a range of 1 to 366 days."
    );
  }

  List<Map<String, Object>> days(Long id, LocalDate from, LocalDate to) {
    check(from, to);
    if (
      sql.queryForObject(
        "SELECT count(*) FROM clients WHERE client_id=?",
        Integer.class,
        id
      ) == 0
    ) throw new Problem(404, "Profile not found.");
    var rows = sql.queryForList(
      """
      WITH RECURSIVE dates AS (SELECT CAST(? AS DATE) AS dt UNION ALL SELECT dt+INTERVAL 1 DAY FROM dates WHERE dt<?),
      meals AS (SELECT meal_date,count(*) entries,sum(calories) kcal,sum(protein_g) protein,sum(carbohydrates_g) carbs,sum(fats_g) fats,
          count(*)-count(protein_g+carbohydrates_g+fats_g) incomplete FROM meal_logs
          WHERE client_id=? AND meal_date BETWEEN ? AND ? GROUP BY meal_date),
      water AS (SELECT DATE(recorded_at+INTERVAL 330 MINUTE) dt,sum(quantity_ml) ml FROM water_logs
          WHERE client_id=? AND recorded_at>=? AND recorded_at<? GROUP BY DATE(recorded_at+INTERVAL 330 MINUTE))
      SELECT DATE_FORMAT(d.dt,'%Y-%m-%d') date,coalesce(entries,0) entries,coalesce(kcal,0) calories,
          coalesce(protein,0) proteinG,coalesce(carbs,0) carbohydratesG,coalesce(fats,0) fatsG,coalesce(incomplete,0) incomplete,
          p.daily_calories target,p.protein_g proteinTarget,p.carbohydrates_g carbohydratesTarget,p.fats_g fatsTarget,
          coalesce(w.ml,0) waterMl
      FROM dates d LEFT JOIN meals m ON m.meal_date=d.dt LEFT JOIN water w ON w.dt=d.dt
      LEFT JOIN diet_plans p ON p.client_id=? AND p.is_approved AND d.dt BETWEEN p.start_date AND p.end_date ORDER BY d.dt
      """,
      from,
      to,
      id,
      from,
      to,
      id,
      utc(from),
      utc(to.plusDays(1)),
      id
    );
    for (var row : rows) {
      row.put("hasLogs", ((Number) row.get("entries")).intValue() > 0);
      if (row.get("target") instanceof Number n && n.intValue() > 0) {
        long total = ((Number) row.get("calories")).longValue(),
          target = n.longValue();
        row.put("remaining", Math.max(target - total, 0));
        row.put("excess", Math.max(total - target, 0));
        row.put(
          "progress",
          BigDecimal.valueOf(total * 100).divide(
            BigDecimal.valueOf(target),
            1,
            RoundingMode.HALF_UP
          )
        );
      }
    }
    return rows;
  }
}
