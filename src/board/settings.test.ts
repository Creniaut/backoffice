import { makeTicket } from "../test/fixtures";
import {
  cardShows,
  columnVisibility,
  DEFAULT_SETTINGS,
  parseSettings,
  statusChoices,
  typeChoices,
  typeRequiredFor,
  visibleColumns,
  type ProjectSettings,
} from "./settings";

const ids = (list: ReadonlyArray<{ id: string }>) => list.map((c) => c.id);

const withColumns = (
  columns: Partial<ProjectSettings["columns"]>,
): ProjectSettings => ({
  ...DEFAULT_SETTINGS,
  columns: { ...DEFAULT_SETTINGS.columns, ...columns },
});

describe("parseSettings", () => {
  it("falls back to the defaults", () =>
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS));

  it("keeps known values and drops the rest", () => {
    const parsed = parseSettings({
      columns: { blocked: "hidden", review: "nope" },
      fields: { difficulty: false, link: "x" },
      typeRequired: false,
      types: ["bug", "inconnu"],
      card: { claude: false },
    });
    expect(parsed.columns.blocked).toBe("hidden");
    expect(parsed.columns.review).toBe("always");
    expect(parsed.fields.difficulty).toBe(false);
    expect(parsed.fields.link).toBe(true);
    expect(parsed.typeRequired).toBe(false);
    expect(parsed.types).toEqual(["bug"]);
    expect(parsed.card.claude).toBe(false);
  });

  it("never leaves a project without type", () =>
    expect(parseSettings({ types: [] }).types).toEqual(DEFAULT_SETTINGS.types));
});

describe("visibleColumns", () => {
  it("shows « Bloqué » only with a blocked ticket by default", () => {
    expect(ids(visibleColumns([DEFAULT_SETTINGS], []))).not.toContain(
      "blocked",
    );
    expect(
      ids(
        visibleColumns(
          [DEFAULT_SETTINGS],
          [makeTicket(1, "notia", "blocked", 0, "x")],
        ),
      ),
    ).toContain("blocked");
  });

  it("hides a hidden column", () =>
    expect(
      ids(visibleColumns([withColumns({ review: "hidden" })], [])),
    ).not.toContain("review"));

  it("keeps the widest choice across projects", () => {
    const list = [
      withColumns({ review: "hidden" }),
      withColumns({ review: "always" }),
    ];
    expect(columnVisibility(list, "review")).toBe("always");
  });
});

describe("choices", () => {
  it("drops hidden columns but keeps the current one", () => {
    const settings = withColumns({ idea: "hidden" });
    expect(ids(statusChoices(settings))).not.toContain("idea");
    expect(ids(statusChoices(settings, "idea"))).toContain("idea");
  });

  it("offers the project types and the current one", () => {
    const settings = { ...DEFAULT_SETTINGS, types: ["bug" as const] };
    expect(ids(typeChoices(settings))).toEqual(["bug"]);
    expect(ids(typeChoices(settings, "tech"))).toEqual(["bug", "tech"]);
  });

  it("requires a type only when the field is on", () => {
    expect(typeRequiredFor(DEFAULT_SETTINGS)).toBe(true);
    expect(
      typeRequiredFor({
        ...DEFAULT_SETTINGS,
        fields: { ...DEFAULT_SETTINGS.fields, type: false },
      }),
    ).toBe(false);
  });

  it("hides a card field whose ticket field is off", () =>
    expect(
      cardShows(
        {
          ...DEFAULT_SETTINGS,
          fields: { ...DEFAULT_SETTINGS.fields, priority: false },
        },
        "priority",
      ),
    ).toBe(false));
});
