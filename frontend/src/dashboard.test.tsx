// @vitest-environment jsdom
// @vitest-environment-options {"url":"http://127.0.0.1:5173/"}
import { expect, test, vi } from "vitest";
import { screen, fireEvent, waitFor } from "@testing-library/react";
import { api } from "./core";

test.runIf(import.meta.env.VITE_CHECK_DEMO === "true")(
  "seeded dashboard, profile, navigation and local chat",
  async () => {
    document.body.innerHTML = '<div id="root"></div>';
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    api.defaults.baseURL = "http://127.0.0.1:5173/api";
    await import("./main");
    async function login(name: string, password: string) {
      fireEvent.change(await screen.findByLabelText("Full name"), {
        target: { value: name },
      });
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: password },
      });
      fireEvent.click(screen.getByText("Sign in"));
    }
    await login("Ananya Rao", "02");
    await screen.findByText(/Incorrect name or password/);
    await login("Ananya Rao", "01");
    await screen.findByText(
      "Ananya Rao",
      { selector: "h2" },
      { timeout: 10000 },
    );
    await screen.findByText("67%", {}, { timeout: 8000 });
    expect(screen.queryByTitle("Clients")).toBeNull();
    fireEvent.click(screen.getByText("View profile"));
    await screen.findByText(/BMI 23.2/);
    for (const name of [
      "Diet Plans",
      "Meal Logs",
      "Progress",
      "Reports",
      "AI Assistant",
    ]) {
      fireEvent.click(screen.getByTitle(name));
      await screen.findByText(name, { selector: "h1" });
      await screen.findByText(
        (
          {
            "Diet Plans": /Balanced Indian menu/,
            "Meal Logs": "Greek yogurt",
            Progress: "Weight history",
            Reports: /recorded days/,
            "AI Assistant": "Daily totals",
          } as Record<string, string | RegExp>
        )[name],
        { selector: name === "Diet Plans" ? "h2" : undefined },
      );
    }
    fireEvent.click(screen.getByText("Daily totals"));
    await waitFor(() =>
      expect(screen.getByText(/Daily totals · 1340 kcal/)).toBeTruthy(),
    );
    fireEvent.click(screen.getByLabelText("Toggle theme"));
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    fireEvent.click(screen.getByLabelText("Sign out"));
    await login("Rohan Mehta", "02");
    await screen.findByText("Rohan Mehta", { selector: "h2" });
    expect(screen.queryByText(/Ananya/)).toBeNull();
    fireEvent.click(screen.getByLabelText("Sign out"));
    await screen.findByText("Sign in");
  },
  25000,
);
