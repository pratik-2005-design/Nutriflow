package com.fitness.dietmanager;

import static com.fitness.dietmanager.App.*;
import static com.fitness.dietmanager.Problem.*;

import jakarta.persistence.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Transactional(isolation = Isolation.READ_COMMITTED)
class Records {

  @PersistenceContext
  EntityManager db;

  final Reports reports;

  Records(Reports reports) {
    this.reports = reports;
  }

  <T> T get(Class<T> type, Long id) {
    T value = db.find(type, id);
    if (value == null) throw new Problem(404, "Record not found.");
    Account.check(switch (value) {
      case Client c -> c.clientId;
      case MealLog m -> m.clientId;
      case DietPlan p -> p.clientId;
      case WeightLog w -> w.clientId;
      case WaterLog w -> w.clientId;
      default -> throw new Problem(403, "Access denied.");
    });
    return value;
  }

  Client lock(Long id) {
    Account.check(id);
    Client c = db.find(Client.class, id, LockModeType.PESSIMISTIC_WRITE);
    if (c == null) throw new Problem(404, "Profile not found.");
    return c;
  }

  void owner(Long current, Long proposed) {
    require(current.equals(proposed), "Profile cannot be changed.");
  }

  @GetMapping({
    "/diet-plans",
    "/meal-logs",
    "/weight-logs",
    "/water-logs",
    "/clients/{clientId}/diet-plans",
    "/clients/{clientId}/meal-logs",
  })
  Object list(
    jakarta.servlet.http.HttpServletRequest request,
    @PathVariable(required = false) Long clientId,
    @RequestParam Map<String, String> filters,
    @RequestParam(defaultValue = "0") int page,
    @RequestParam(defaultValue = "25") int size
  ) {
    require(
      page >= 0 && page <= 100000 && size > 0 && size <= 200,
      "Invalid page or size."
    );
    String path = request.getRequestURI();
    String type = switch (path.substring(path.lastIndexOf('/') + 1)) {

      case "diet-plans" -> "DietPlan";
      case "meal-logs" -> "MealLog";
      case "weight-logs" -> "WeightLog";
      case "water-logs" -> "WaterLog";
      default -> throw new Problem(404, "Unknown list.");
    };
    String order = switch (type) {

      case "DietPlan" -> "startDate desc,planId desc";
      case "MealLog" -> "mealDate desc,mealTime desc,logId desc";
      case "WeightLog" -> "recordedDate desc";
      default -> "recordedAt desc,waterId desc";
    };
    var args = new LinkedHashMap<String, Object>();
    if (filters.containsKey("clientId")) Account.check(Long.valueOf(filters.get("clientId")));
    String where = " from " + type + " r where clientId=:client";
    args.put("client", Account.current());
    if (type.equals("DietPlan")) where += switch (
      filters.getOrDefault("status", "")
    ) {
      case "active" -> " and current_date between startDate and endDate";
      case "expired" -> " and endDate<current_date";
      case "upcoming" -> " and startDate>current_date";
      default -> "";
    };
    if (type.equals("MealLog")) {
      if (filters.containsKey("date")) {
        where += " and mealDate=:day";
        args.put("day", LocalDate.parse(filters.get("date")));
      }
      if (filters.containsKey("mealType")) {
        where += " and mealType=:slot";
        args.put("slot", filters.get("mealType"));
      }
    }
    if (type.endsWith("Log")) for (String key : List.of("from", "to"))
      if (filters.containsKey(key)) {
        boolean start = key.equals("from");
        LocalDate day = LocalDate.parse(filters.get(key)).plusDays(
          start ? 0 : 1
        );
        boolean water = type.equals("WaterLog");
        where +=
          " and " +
          (water
            ? "recordedAt"
            : type.equals("MealLog")
              ? "mealDate"
              : "recordedDate") +
          (start ? ">=" : "<") +
          ":" +
          key;
        args.put(key, water ? Reports.utc(day) : day);
      }
    var count = db.createQuery("select count(r)" + where, Long.class);
    var query = db.createQuery(
      "select r" + where + " order by " + order,
      Object.class
    );
    args.forEach((k, v) -> {
      count.setParameter(k, v);
      query.setParameter(k, v);
    });
    var rows = query
      .setFirstResult(page * size)
      .setMaxResults(size)
      .getResultList();
    rows.forEach(this::decorate);
    return Map.of(
      "items",
      rows,
      "total",
      count.getSingleResult(),
      "page",
      page,
      "size",
      size
    );
  }

  void decorate(Object value) {
    if (value instanceof Client c) {
      c.bmi =
        Math.round(
          (c.weightKg.doubleValue() * 100000) /
            Math.pow(c.heightCm.doubleValue(), 2)
        ) / 10.0;
      c.activePlan = active(c.clientId, today());
    }
    if (value instanceof DietPlan p) p.status = p.startDate.isAfter(today())
      ? "upcoming"
      : p.endDate.isBefore(today())
        ? "expired"
        : "active";
  }

  @GetMapping("/clients/{id}/active-plan")
  DietPlan active(
    @PathVariable Long id,
    @RequestParam(required = false) LocalDate date
  ) {
    return db
      .createQuery(
        "from DietPlan where clientId=?1 and isApproved=true and ?2 between startDate and endDate",
        DietPlan.class
      )
      .setParameter(1, id)
      .setParameter(2, date == null ? today() : date)
      .getResultStream()
      .findFirst()
      .orElse(null);
  }

  Client save(Client c, Long id) {
    c.email = c.email.strip().toLowerCase(Locale.ROOT);
    c.fullName = c.fullName.strip();
    c.clientId = id;
    require(
      lock(id).weightKg.compareTo(c.weightKg) == 0,
      "Update weight through Progress."
    );
    return db.merge(c);
  }

  DietPlan save(DietPlan p, Long id) {
    lock(p.clientId);
    require(
      p.isApproved && Set.of("AI", "MANUAL").contains(p.generationType),
      "Review and approve this plan first."
    );
    require(!p.startDate.isAfter(p.endDate), "End date precedes start.");
    if (id != null) {
      DietPlan old = get(DietPlan.class, id);
      owner(old.clientId, p.clientId);
      boolean used = coversLogs(old);
      conflict(
        used &&
          !(
            old.startDate.equals(p.startDate) &&
            old.endDate.equals(p.endDate) &&
            old.dailyCalories.equals(p.dailyCalories) &&
            same(old.proteinG, p.proteinG) &&
            same(old.fatsG, p.fatsG) &&
            same(old.carbohydratesG, p.carbohydratesG)
          ),
        "Logged dates and targets are locked. Create a new period."
      );
    }
    conflict(
      db
        .createQuery(
          "select count(p) from DietPlan p where clientId=?1 and isApproved=true and startDate<=?2 and endDate>=?3 and planId<>?4",
          Long.class
        )
        .setParameter(1, p.clientId)
        .setParameter(2, p.endDate)
        .setParameter(3, p.startDate)
        .setParameter(4, id == null ? -1L : id)
        .getSingleResult() > 0,
      "An approved plan already covers those dates."
    );
    p.planId = id;
    return db.merge(p);
  }

  boolean same(java.math.BigDecimal a, java.math.BigDecimal b) {
    return a == null ? b == null : b != null && a.compareTo(b) == 0;
  }

  MealLog save(MealLog m, Long id) {
    lock(m.clientId);
    if (id != null) {
      MealLog old = get(MealLog.class, id);
      owner(old.clientId, m.clientId);
      m.requestId = old.requestId;
      m.itemNo = old.itemNo;
    } else {
      m.requestId = UUID.randomUUID().toString();
      m.itemNo = 0;
    }
    return food(m, id);
  }

  MealLog food(MealLog m, Long id) {
    require(
      Boolean.TRUE.equals(m.isVerified) &&
        Set.of("MANUAL", "TEXT", "IMAGE", "LABEL").contains(m.entryType),
      "Confirm food details."
    );
    require(
      !m.quantity.strip().matches("(-.*|0+(\\.0+)?(\\s.*|[a-zA-Z].*)?)"),
      "Enter a positive portion."
    );
    require(
      Set.of("Breakfast", "Lunch", "Snacks", "Dinner").contains(m.mealType),
      "Choose a meal type."
    );
    var plan = active(m.clientId, m.mealDate);
    m.planId = plan == null ? null : plan.planId;
    m.logId = id;
    return db.merge(m);
  }

  record Batch(
    @NotNull UUID requestId,
    @NotNull Long clientId,
    @NotNull LocalDate mealDate,
    @NotBlank @Size(max = 30) String mealType,
    @NotEmpty @Size(max = 50) List<@NotNull MealLog> items
  ) {}

  @PostMapping("/meal-logs/batch")
  @ResponseStatus(HttpStatus.CREATED)
  Object batch(@Valid @RequestBody Batch b) {
    lock(b.clientId);
    String key = b.requestId.toString();
    var existing = db
      .createQuery(
        "from MealLog where requestId=?1 order by itemNo",
        MealLog.class
      )
      .setParameter(1, key)
      .getResultList();
    String error = "This request ID belongs to another submission.";
    conflict(!existing.isEmpty() && existing.size() != b.items.size(), error);
    List<Long> ids = new ArrayList<>();
    for (int i = 0; i < b.items.size(); i++) {
      MealLog m = b.items.get(i);
      m.clientId = b.clientId;
      m.mealType = b.mealType;
      m.mealDate = b.mealDate;
      m.requestId = key;
      m.itemNo = i;
      require(
        validator.validate(m).isEmpty(),
        "Check food, quantity and nutrition in row " + (i + 1)
      );
      if (existing.isEmpty()) ids.add(food(m, null).logId);
      else {
        MealLog old = existing.get(i);
        conflict(
          !Objects.equals(m.clientId, old.clientId) ||
            !m.mealDate.equals(old.mealDate) ||
            !m.mealType.equals(old.mealType) ||
            !m.foodName.equals(old.foodName) ||
            !m.quantity.equals(old.quantity) ||
            !m.calories.equals(old.calories) ||
            !same(m.proteinG, old.proteinG) ||
            !same(m.fatsG, old.fatsG) ||
            !same(m.carbohydratesG, old.carbohydratesG) ||
            !same(m.fiberG, old.fiberG) ||
            !same(m.sugarG, old.sugarG) ||
            !Objects.equals(m.notes, old.notes) ||
            !Objects.equals(m.mealTime, old.mealTime) ||
            !m.entryType.equals(old.entryType) ||
            !m.isVerified.equals(old.isVerified),
          error
        );
        ids.add(old.logId);
      }
    }
    db.flush();
    return Map.of("ids", ids, "daily", reports.daily(b.clientId, b.mealDate));
  }

  @org.springframework.beans.factory.annotation.Autowired
  jakarta.validation.Validator validator;

  WeightLog save(WeightLog w, Long id) {
    Client c = lock(w.clientId);
    if (id != null) owner(get(WeightLog.class, id).clientId, w.clientId);
    require(!w.recordedDate.isAfter(today()), "Use today or a past date.");
    w.weightId = id;
    var saved = db.merge(w);
    refreshWeight(c);
    return saved;
  }

  void refreshWeight(Client c) {
    db.flush();
    c.weightKg = db
      .createQuery(
        "select weightKg from WeightLog where clientId=?1 order by recordedDate desc",
        java.math.BigDecimal.class
      )
      .setParameter(1, c.clientId)
      .setMaxResults(1)
      .getResultStream()
      .findFirst()
      .orElseThrow(() -> new Problem(409, "Keep at least one measurement."));
  }

  WaterLog save(WaterLog w, Long id) {
    lock(w.clientId);
    if (id != null) owner(get(WaterLog.class, id).clientId, w.clientId);
    w.waterId = id;
    return db.merge(w);
  }

  @GetMapping("/clients/{id}")
  Client read0(@PathVariable Long id) {
    var row = get(Client.class, id);
    decorate(row);
    return row;
  }

  @PutMapping("/clients/{id}")
  Client edit0(@PathVariable Long id, @Valid @RequestBody Client value) {
    return save(value, id);
  }

  boolean coversLogs(DietPlan p) {
    return (
      db
        .createQuery(
          "select count(m) from MealLog m where clientId=?1 and (planId=?2 or mealDate between ?3 and ?4)",
          Long.class
        )
        .setParameter(1, p.clientId)
        .setParameter(2, p.planId)
        .setParameter(3, p.startDate)
        .setParameter(4, p.endDate)
        .getSingleResult() > 0
    );
  }

  @GetMapping("/diet-plans/{id}")
  DietPlan read1(@PathVariable Long id) {
    var row = get(DietPlan.class, id);
    decorate(row);
    return row;
  }

  @PostMapping("/diet-plans")
  @ResponseStatus(HttpStatus.CREATED)
  DietPlan create1(@Valid @RequestBody DietPlan value) {
    return save(value, null);
  }

  @PutMapping("/diet-plans/{id}")
  DietPlan edit1(@PathVariable Long id, @Valid @RequestBody DietPlan value) {
    return save(value, id);
  }

  @DeleteMapping("/diet-plans/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete1(@PathVariable Long id) {
    var row = get(DietPlan.class, id);
    lock(row.clientId);
    conflict(coversLogs(row), "Keep the plan covering logged meals.");
    db.remove(row);
    db.flush();
  }

  @GetMapping("/meal-logs/{id}")
  MealLog read2(@PathVariable Long id) {
    var row = get(MealLog.class, id);
    decorate(row);
    return row;
  }

  @PostMapping("/meal-logs")
  @ResponseStatus(HttpStatus.CREATED)
  MealLog create2(@Valid @RequestBody MealLog value) {
    return save(value, null);
  }

  @PutMapping("/meal-logs/{id}")
  MealLog edit2(@PathVariable Long id, @Valid @RequestBody MealLog value) {
    return save(value, id);
  }

  @DeleteMapping("/meal-logs/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete2(@PathVariable Long id) {
    var row = get(MealLog.class, id);
    db.remove(row);
    db.flush();
  }

  @GetMapping("/weight-logs/{id}")
  WeightLog read3(@PathVariable Long id) {
    var row = get(WeightLog.class, id);
    decorate(row);
    return row;
  }

  @PostMapping("/weight-logs")
  @ResponseStatus(HttpStatus.CREATED)
  WeightLog create3(@Valid @RequestBody WeightLog value) {
    return save(value, null);
  }

  @PutMapping("/weight-logs/{id}")
  WeightLog edit3(@PathVariable Long id, @Valid @RequestBody WeightLog value) {
    return save(value, id);
  }

  @DeleteMapping("/weight-logs/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete3(@PathVariable Long id) {
    var row = get(WeightLog.class, id);
    var c = lock(row.clientId);
    db.remove(row);
    db.flush();
    refreshWeight(c);
  }

  @GetMapping("/water-logs/{id}")
  WaterLog read4(@PathVariable Long id) {
    var row = get(WaterLog.class, id);
    decorate(row);
    return row;
  }

  @PostMapping("/water-logs")
  @ResponseStatus(HttpStatus.CREATED)
  WaterLog create4(@Valid @RequestBody WaterLog value) {
    return save(value, null);
  }

  @PutMapping("/water-logs/{id}")
  WaterLog edit4(@PathVariable Long id, @Valid @RequestBody WaterLog value) {
    return save(value, id);
  }

  @DeleteMapping("/water-logs/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  void delete4(@PathVariable Long id) {
    var row = get(WaterLog.class, id);
    db.remove(row);
    db.flush();
  }
}
