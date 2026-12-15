import { supabase } from "../lib/supabase";
import type { FakeSupabase } from "../test/fakeSupabase";
import { fetchHubMap, HUB_MISSING, saveNodePosition } from "./api";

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

it("saveNodePosition writes only x and y", async () => {
  fake.results.set("update hub_nodes", { data: [{ id: "kids" }], error: null });
  await saveNodePosition("kids", 12, -3);
  expect(fake.payloads.get("update hub_nodes")).toEqual({ x: 12, y: -3 });
});

it("saveNodePosition fails when no row was updated", async () => {
  fake.results.set("update hub_nodes", { data: [], error: null });
  await expect(saveNodePosition("kids", 1, 1)).rejects.toThrow(
    "Aucune ligne modifiée",
  );
});
