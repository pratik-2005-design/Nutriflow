package com.fitness.dietmanager;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;

import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(
  named = "DB_URL",
  matches = ".*/fitness_diet_test"
)
class DatabaseTest {

  @Autowired
  MockMvc api;

  @Autowired
  JdbcTemplate sql;

  @Autowired
  Reports reports;

  long client;
  org.springframework.mock.web.MockHttpSession session;

  int send(String url, String body) throws Exception {
    return api
      .perform(
        post("/api/" + url).session(session)
          .contentType("application/json")
          .content(body)
      )
      .andReturn()
      .getResponse()
      .getStatus();
  }

  String profile;

  @BeforeEach
  void create() throws Exception {
    String email = UUID.randomUUID() + "@example.test";
    profile =
      "{\"fullName\":\"Test\",\"dateOfBirth\":\"1990-01-01\",\"email\":\"" +
      email +
      "\",\"heightCm\":165,\"weightKg\":65,\"fitnessGoal\":\"Maintenance\"}";
    sql.update("insert into clients(full_name,email,date_of_birth,height_cm,weight_kg,fitness_goal) values('Test',?,'1990-01-01',165,65,'Maintenance')", email);
    client = sql.queryForObject(
      "select client_id from clients where email=?",
      Long.class,
      email
    );
    sql.update("insert into weight_logs(client_id,recorded_date,weight_kg) values(?,curdate(),65)", client);
    var login = api.perform(post("/api/login").contentType("application/json")
      .content("{\"name\":\"Test\",\"password\":\"%02d\"}".formatted(client))).andReturn();
    assertEquals(200, login.getResponse().getStatus());
    session = (org.springframework.mock.web.MockHttpSession) login.getRequest().getSession();
  }

  @AfterEach
  void clear() {
    if (client != 0) for (String table : List.of(
      "meal_logs",
      "diet_plans",
      "weight_logs",
      "clients"
    ))
      sql.update("delete from " + table + " where client_id=?", client);
  }

  @Test
  void profileDeletionAndSoleWeight() throws Exception {
    var weight = sql.queryForObject(
      "select weight_id from weight_logs where client_id=?",
      Long.class,
      client
    );
    assertEquals(
      409,
      api
        .perform(delete("/api/weight-logs/" + weight).session(session))
        .andReturn()
        .getResponse()
        .getStatus()
    );
    assertTrue(api.perform(delete("/api/clients/" + client).session(session)).andReturn().getResponse().getStatus() >= 400);
  }

  @Test
  void lateAssignmentAndServerResolution() throws Exception {
    var day = App.today();
    String food = """
    {"clientId":%d,"planId":999999,"foodName":"Oats","quantity":"0.5 cup","mealType":"Breakfast","mealDate":"%s","calories":0,"entryType":"MANUAL","isVerified":true}
    """.formatted(client, day);
    assertEquals(201, send("meal-logs", food));
    assertNull(
      sql.queryForObject(
        "select plan_id from meal_logs where client_id=?",
        Long.class,
        client
      )
    );
    assertEquals(true, reports.daily(client, day).get("hasLogs"));
    String plan = """
    {"clientId":%d,"planName":"Test","dailyCalories":2000,"startDate":"%s","endDate":"%s","generationType":"MANUAL","isApproved":true}
    """.formatted(client, day, day);
    assertEquals(400, send("diet-plans", plan.replace(":2000", ":0")));
    assertEquals(201, send("diet-plans", plan));
    assertEquals(2000, reports.daily(client, day).get("target"));
    var id = sql.queryForObject(
      "select plan_id from diet_plans where client_id=?",
      Long.class,
      client
    );
    assertEquals(
      409,
      api
        .perform(delete("/api/diet-plans/" + id).session(session))
        .andReturn()
        .getResponse()
        .getStatus()
    );
    assertEquals(201, send("meal-logs", food));
    assertEquals(
      id,
      sql.queryForObject(
        "select max(plan_id) from meal_logs where client_id=?",
        Long.class,
        client
      )
    );
  }

  @Test
  void dashboardAndWeekly() {
    assertNotNull(reports.dashboard(client));
    assertEquals(7, reports.week(client, App.today()).size());
    assertNull(reports.daily(client, App.today()).get("target"));
  }

  @Test
  void duplicateAndWeight() throws Exception {
    assertEquals(401, api.perform(get("/api/dashboard/summary")).andReturn().getResponse().getStatus());
    assertEquals(403, api.perform(get("/api/clients/" + (client+1) + "/reports").session(session)).andReturn().getResponse().getStatus());
    assertEquals(
      201,
      send(
        "weight-logs",
        "{\"clientId\":" +
          client +
          ",\"weightKg\":55,\"recordedDate\":\"2020-01-01\"}"
      )
    );
    assertEquals(
      65,
      sql.queryForObject(
        "select weight_kg from clients where client_id=?",
        Integer.class,
        client
      )
    );
  }

  @Test
  void simultaneous() throws Exception {
    String plan =
      "{\"clientId\":" +
      client +
      ",\"planName\":\"Demo\",\"dailyCalories\":1800,\"startDate\":\"2026-01-01\",\"endDate\":\"2026-02-01\",\"generationType\":\"MANUAL\",\"isApproved\":true}";
    try (var pool = Executors.newFixedThreadPool(2)) {
      var gate = new CyclicBarrier(2);
      Callable<Integer> work = () -> {
        gate.await();
        return send("diet-plans", plan);
      };
      var a = pool.submit(work);
      var b = pool.submit(work);
      assertEquals(Set.of(201, 409), new HashSet<>(List.of(a.get(), b.get())));
    }
  }

  @Test
  void retryAndRollback() throws Exception {
    String item =
      "{\"foodName\":\"Test\",\"quantity\":\"1 cup\",\"calories\":250,\"isVerified\":true,\"entryType\":\"MANUAL\"}";
    String batch =
      "{\"requestId\":\"" +
      UUID.randomUUID() +
      "\",\"clientId\":" +
      client +
      ",\"mealDate\":\"" +
      App.today() +
      "\",\"mealType\":\"Lunch\",\"items\":[" +
      item +
      ",";
    String path = "meal-logs/batch";
    assertEquals(400, send(path, batch + "{}]}"));
    assertFalse((boolean) reports.daily(client, App.today()).get("hasLogs"));
    String body = batch + item + "]}";
    assertEquals(201, send(path, body));
    assertEquals(201, send(path, body));
    assertEquals(
      409,
      send(path, body.replace("\"calories\":250", "\"calories\":251"))
    );
    assertEquals(
      500,
      ((Number) reports.daily(client, App.today()).get("calories")).intValue()
    );
  }
}
