// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  waitFor,
  fireEvent,
} from "@testing-library/react";
import { Assistant } from "./Assistant";
import { Editor } from "./Editor";
import { api, csv, shift, store } from "./core";

const client = { clientId: 1, fullName: "Demo" };
beforeEach(() => {
  store.setState({ id: 1, date: "2026-12-28" });
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
test("calendar boundaries and spreadsheet-safe text", () => {
  expect(shift("2024-03-01", -1)).toBe("2024-02-29");
  expect(csv([{ food: " =SUM(1,2)", note: 'a"b' }])).toContain(
    '"\' =SUM(1,2)","a""b"',
  );
});
test("manual retry preserves the food and its request ID", async () => {
  const save = vi
    .spyOn(api, "post")
    .mockRejectedValueOnce(Error())
    .mockResolvedValue({ data: {} });
  const close = vi.fn();
  render(<Editor client={client} kind="meal-logs" row={{}} close={close} />);
  for (const [label, value] of [
    ["Food Name", "Dosa"],
    ["Quantity", "1 piece"],
    ["Calories", "250"],
  ]) {
    fireEvent.change(screen.getByLabelText(new RegExp(label)), {
      target: { value },
    });
  }
  fireEvent.click(screen.getByText("Save meal"));
  await screen.findByRole("alert");
  fireEvent.click(screen.getByText("Save meal"));
  await waitFor(() => expect(close).toHaveBeenCalledWith(true));
  expect(save.mock.calls[0][1]).toEqual(save.mock.calls[1][1]);
  expect(save.mock.calls[1][1]).toMatchObject({
    clientId: 1,
    items: [{ foodName: "Dosa", calories: 250 }],
  });
});
test("AI preview and cancellation never submit food", async () => {
  const post = vi.spyOn(api, "post").mockResolvedValue({
    data: { items: [{ foodName: "Tea", quantity: "1 cup", calories: 50 }] },
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
  const close = vi.fn();
  render(
    <Editor
      client={client}
      kind="meal-logs"
      row={{ prompt: "one tea" }}
      close={close}
    />,
  );
  fireEvent.click(screen.getByText("Generate draft"));
  await screen.findByDisplayValue("Tea");
  fireEvent.click(screen.getByText("Cancel"));
  expect(close).toHaveBeenCalled();
  expect(post).toHaveBeenCalledTimes(1);
  expect(post.mock.calls[0][0]).toBe("ai/parse-meal");
});
test("changing clients aborts the old assistant request", () => {
  const post = vi.spyOn(api, "post").mockReturnValue(new Promise(() => {}));
  const view = render(<Assistant key={1} client={client} daily={{}} />);
  fireEvent.click(screen.getByText("Daily totals"));
  view.rerender(<Assistant key={2} client={{ fullName: "New" }} daily={{}} />);
  expect(post.mock.calls[0][2]?.signal?.aborted).toBe(true);
  expect(screen.getByText("New")).toBeTruthy();
});
test("a meal swap affects only one slot and still needs approval", async () => {
  const post = vi
    .spyOn(api, "post")
    .mockResolvedValueOnce({
      data: { portion: "2 idlis", estimatedCost: 40, calories: 200 },
    })
    .mockResolvedValueOnce({ data: {} });
  const close = vi.fn();
  render(
    <Editor
      client={client}
      kind="diet-plans"
      row={{
        planName: "Menu",
        dailyCalories: 1800,
        breakfast: "Oats",
        lunch: "Rice",
      }}
      close={close}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Breakfast" }));
  fireEvent.click(await screen.findByText("Apply"));
  expect(screen.getByDisplayValue("2 idlis")).toBeTruthy();
  expect(screen.getByDisplayValue("Rice")).toBeTruthy();
  fireEvent.click(screen.getByText("Approve plan"));
  expect(post).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByText("Approve plan"));
  await waitFor(() => expect(close).toHaveBeenCalledWith(true));
  expect(post.mock.calls[1][1]).toMatchObject({
    breakfast: "2 idlis",
    lunch: "Rice",
    dailyCalories: 1800,
    isApproved: true,
    generationType: "AI",
  });
});
