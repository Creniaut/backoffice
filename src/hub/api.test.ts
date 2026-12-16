import { supabase } from "../lib/supabase";
import type { FakeSupabase } from "../test/fakeSupabase";
import { fetchHubMap, HUB_MISSING, saveNodeOrder } from "./api";

vi.mock("../lib/supabase", async () => {
  const { createFakeSupabase } = await import("../test/fakeSupabase");
  return { supabase: createFakeSupabase() };
});

const fake = supabase as unknown as FakeSupabase;

beforeEach(() => fake.reset());

it("fetchHubMap explains a missing migration", async () => {
  fake.results.set("select hub_nodes", {
    data: null,
    error: { message: "relation does not exist", code: "PGRST205" },
  });
  await expect(fetchHubMap()).rejects.toThrow(HUB_MISSING);
});

it("saveNodeOrder writes each subject's rank as its position", async () => {
  fake.results.set("update hub_nodes", { data: [{ id: "kids" }], error: null });
  await saveNodeOrder(["notias", "kids"]);
  expect(fake.calls).toEqual([
    "update hub_nodes notias",
    "update hub_nodes kids",
  ]);
  expect(fake.payloads.get("update hub_nodes")).toEqual({ position: 1 });
});

it("saveNodeOrder fails when a row was not updated", async () => {
  fake.results.set("update hub_nodes", { data: [], error: null });
  await expect(saveNodeOrder(["kids"])).rejects.toThrow(
    "Aucune ligne modifiée",
  );
});
