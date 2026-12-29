package com.fitness.dietmanager;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.*;
import java.math.*;
import java.time.*;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpSession;

class AiTest {

  ObjectMapper json = new ObjectMapper();

  @Test
  void timeZone() {
    assertEquals(
      LocalDateTime.parse("2026-01-31T18:30:00"),
      Reports.utc(LocalDate.parse("2026-02-01"))
    );
  }

  @Test
  void rateLimit() {
    var session = new MockHttpSession();
    for (int i = 0; i < 10; i++) Ai.limit(session);
    assertEquals(
      429,
      assertThrows(Problem.class, () -> Ai.limit(session)).status
    );
  }

  @Test
  void scaling() {
    var item = json
      .createObjectNode()
      .put("basis", 100)
      .put("unit", "g")
      .put("calories", 101);
    for (var key : "proteinG carbohydratesG fatsG fiberG sugarG".split(" "))
      item.put(key, 5);
    assertThrows(Problem.class, () -> Ai.scale(item, BigDecimal.TEN, "ml"));
    Ai.scale(item, BigDecimal.valueOf(50), "g");
    assertEquals(51, item.get("calories").asInt());
    assertEquals(2.5, item.get("proteinG").asDouble());
  }

  @Test
  void rejectsBadDraft() {
    Provider provider = mock(Provider.class);
    when(provider.generate(any(), any(), any())).thenReturn(
      json.createObjectNode()
    );
    Ai ai = new Ai(provider, null, null, json);
    var request = new Ai.Request(
      1L,
      LocalDate.now(),
      "en",
      "tea",
      null,
      null,
      null,
      null
    );
    var session = new MockHttpSession();
    session.setAttribute("account", 1L);
    assertEquals(
      503,
      assertThrows(Problem.class, () ->
        ai.draft("parse-meal", request, session)
      ).status
    );
  }
}
