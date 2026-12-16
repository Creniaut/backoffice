import { supabase } from "../lib/supabase";
import type { FakeSupabase } from "../test/fakeSupabase";
import { fetchHubMap, HUB_MISSING } from "./api";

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
