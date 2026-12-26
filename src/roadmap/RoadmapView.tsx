import {
  Badge,
  Box,
  Flex,
  Heading,
  Link,
  SimpleGrid,
  Stack,
  Text,
} from "@chakra-ui/react";
import type { ReactNode } from "react";
import {
  average,
  lastDay,
  latest,
  milestoneState,
  nextMilestone,
  series,
  shiftDay,
  WINDOW_DAYS,
  type MetricRow,
  type MilestoneState,
} from "./metrics";
import {
  BUDGET,
  MILESTONES,
  PLAN_DOC_URL,
  PLAN_STATUS,
  type BudgetTranche,
  type Milestone,
} from "./plan";

const CHART_DAYS = 28;

const STATE_LABELS: Record<MilestoneState, string> = {
  upcoming: "À venir",
  met: "Atteint",
  missed: "Raté",
  unknown: "Sans relevé",
};

function formatNumber(value: number): string {
  return value.toLocaleString("fr-FR", {
    maximumFractionDigits: value < 10 ? 1 : 0,
  });
}

function formatTotal(value: number): string {
  return value < 1000
    ? formatNumber(value)
    : `${(value / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k`;
}

function formatDay(day: string, withYear = true): string {
  return new Date(`${day}T00:00:00`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: withYear ? "numeric" : undefined,
  });
}

function formatEuros(amount: number): string {
  return `${amount.toLocaleString("fr-FR")} €`;
}

function trendLabel(current: number | null, previous: number | null) {
  if (current === null || previous === null || previous === 0) return null;
  const change = Math.round(((current - previous) / previous) * 100);
  if (change === 0) return `Stable sur ${WINDOW_DAYS} jours`;
  return `${change > 0 ? "+" : "−"}${Math.abs(change)} % sur ${WINDOW_DAYS} jours`;
}

function Card({ children }: { children: ReactNode }) {
  return (
    <Box
      p="4"
      borderRadius="lg"
      borderWidth="1px"
      borderColor="app.line"
      bg="app.card"
    >
      {children}
    </Box>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Stack as="section" gap="3">
      <Heading as="h2" fontFamily="heading" fontSize="lg" fontWeight="600">
        {title}
      </Heading>
      {children}
    </Stack>
  );
}

function Stat({
  label,
  value,
  unit,
  note,
  children,
}: {
  label: string;
  value: string;
  unit: string;
  note?: string | null;
  children?: ReactNode;
}) {
  return (
    <Card>
      <Text fontSize="sm" color="app.muted">
        {label}
      </Text>
      <Text
        fontFamily="heading"
        fontSize="3xl"
        fontWeight="700"
        lineHeight="1.15"
      >
        {value}
      </Text>
      <Text fontSize="xs" color="app.muted">
        {unit}
      </Text>
      {children}
      {note && (
        <Text fontSize="xs" color="app.muted" mt="2">
          {note}
        </Text>
      )}
    </Card>
  );
}

function VisitsChart({
  rows,
  end,
  target,
}: {
  rows: MetricRow[];
  end: string;
  target: Milestone | null;
}) {
  const start = shiftDay(end, 1 - CHART_DAYS);
  const recent = shiftDay(end, 1 - WINDOW_DAYS);
  const days = series(rows, "visits").filter((row) => row.day >= start);
  const top = Math.max(target?.target ?? 0, ...days.map((row) => row.value), 1);
  return (
    <Card>
      <Flex justify="space-between" align="baseline" gap="3" mb="4">
        <Text fontWeight="600">Visites par jour</Text>
        {target && (
          <Text fontSize="xs" color="app.muted">
            Trait : palier du {formatDay(target.day, false)},{" "}
            {formatNumber(target.target)} par jour
          </Text>
        )}
      </Flex>
      <Box
        position="relative"
        h="140px"
        role="img"
        aria-label={`Visites par jour du ${formatDay(days.at(0)?.day ?? end)} au ${formatDay(end)}`}
      >
        {target && (
          <Box
            position="absolute"
            insetX="0"
            bottom={`${(target.target / top) * 100}%`}
            borderTopWidth="1px"
            borderStyle="dashed"
            borderColor="app.muted"
          />
        )}
        <Flex position="absolute" inset="0" align="flex-end" gap="3px">
          {days.map((row) => (
            <Box
              key={row.day}
              flex="1"
              minH="2px"
              h={`${(row.value / top) * 100}%`}
              borderTopRadius="sm"
              bg={row.day >= recent ? "app.accent" : "app.accentSoft"}
              title={`${formatDay(row.day)} : ${formatNumber(row.value)} visites`}
            />
          ))}
        </Flex>
      </Box>
      <Flex justify="space-between" mt="2" fontSize="xs" color="app.muted">
        <Text>{formatDay(days.at(0)?.day ?? end, false)}</Text>
        <Text>{formatDay(end, false)}</Text>
      </Flex>
    </Card>
  );
}

function MilestoneRow({
  milestone,
  state,
  isNext,
}: {
  milestone: Milestone;
  state: MilestoneState;
  isNext: boolean;
}) {
  return (
    <Flex
      direction={{ base: "column", md: "row" }}
      gap={{ base: "2", md: "5" }}
      p="4"
      borderRadius="lg"
      borderWidth="1px"
      borderColor={isNext ? "app.accent" : "app.line"}
      bg="app.card"
    >
      <Box flex="none" w={{ md: "190px" }}>
        <Text fontWeight="600">{formatDay(milestone.day)}</Text>
        <Text color="app.muted">
          {formatNumber(milestone.target)} visites par jour
        </Text>
        <Badge mt="2" variant={state === "upcoming" ? "outline" : "subtle"}>
          {isNext ? "Prochaine revue" : STATE_LABELS[state]}
        </Badge>
      </Box>
      <Box flex="1">
        <Text fontSize="xs" color="app.muted">
          S'il est atteint
        </Text>
        <Text>{milestone.met}</Text>
      </Box>
      <Box flex="1">
        <Text fontSize="xs" color="app.muted">
          S'il est raté
        </Text>
        <Text>{milestone.missed}</Text>
      </Box>
    </Flex>
  );
}

function TrancheCard({ tranche }: { tranche: BudgetTranche }) {
  const total = tranche.lines.reduce((sum, line) => sum + line.amount, 0);
  const optional = tranche.lines
    .filter((line) => line.optional)
    .reduce((sum, line) => sum + line.amount, 0);
  return (
    <Card>
      <Flex justify="space-between" align="baseline" gap="3">
        <Text fontWeight="600">{tranche.label}</Text>
        <Text fontFamily="heading" fontSize="xl" fontWeight="700">
          {formatEuros(total)}
        </Text>
      </Flex>
      <Text fontSize="xs" color="app.muted" mb="3">
        {tranche.condition} · dont {formatEuros(optional)} au choix
      </Text>
      <Stack gap="1.5">
        {tranche.lines.map((line) => (
          <Flex key={line.label} justify="space-between" gap="3">
            <Text color={line.optional ? "app.ink" : "app.muted"}>
              {line.label}
              {line.optional && (
                <Text as="span" color="app.accent" fontSize="xs" ms="2">
                  au choix
                </Text>
              )}
            </Text>
            <Text flex="none">{formatEuros(line.amount)}</Text>
          </Flex>
        ))}
      </Stack>
    </Card>
  );
}

export function RoadmapView({
  rows,
  today,
}: {
  rows: MetricRow[];
  today: string;
}) {
  const end = lastDay(rows, "visits");
  const next = nextMilestone(MILESTONES, today);
  const visits = end ? average(rows, "visits", end) : null;
  const before = end
    ? average(rows, "visits", shiftDay(end, -WINDOW_DAYS))
    : null;
  const games = end ? average(rows, "games-finished", end) : null;
  const returns = end ? average(rows, "returns-d1", end) : null;
  const views = latest(rows, "shorts-views-total");
  const viewsDay = lastDay(rows, "shorts-views-total");

  return (
    <Box flex="1" minH="0" overflowY="auto">
      <Stack gap="8" maxW="960px" mx="auto" px="5" py="6">
        <Box>
          <Heading as="h1" fontFamily="heading" fontSize="2xl" fontWeight="700">
            Roadmap 2027
          </Heading>
          <Text color="app.muted">
            {PLAN_STATUS}{" "}
            <Link
              href={PLAN_DOC_URL}
              target="_blank"
              rel="noreferrer"
              color="app.accent"
            >
              Document de préparation
            </Link>
          </Text>
        </Box>

        <Section
          title={end ? `Où on en est, au ${formatDay(end)}` : "Où on en est"}
        >
          {end === null ? (
            <Text color="app.muted">Aucun relevé pour l'instant.</Text>
          ) : (
            <>
              <SimpleGrid columns={{ base: 2, md: 4 }} gap="3">
                <Stat
                  label="Vues des vidéos"
                  value={views === null ? "–" : formatTotal(views)}
                  unit="au total"
                  note={viewsDay && `Relevé du ${formatDay(viewsDay, false)}`}
                />
                <Stat
                  label="Visites"
                  value={visits === null ? "–" : formatNumber(visits)}
                  unit={`par jour, sur ${WINDOW_DAYS} jours`}
                  note={trendLabel(visits, before)}
                >
                  {next && visits !== null && (
                    <Box mt="2">
                      <Box h="6px" borderRadius="full" bg="app.lane">
                        <Box
                          h="6px"
                          borderRadius="full"
                          bg="app.accent"
                          w={`${Math.min(100, (visits / next.target) * 100)}%`}
                        />
                      </Box>
                      <Text fontSize="xs" color="app.muted" mt="1">
                        Palier : {formatNumber(next.target)}
                      </Text>
                    </Box>
                  )}
                </Stat>
                <Stat
                  label="Parties finies"
                  value={games === null ? "–" : formatNumber(games)}
                  unit={`par jour, sur ${WINDOW_DAYS} jours`}
                />
                <Stat
                  label="Retours le lendemain"
                  value={returns === null ? "–" : formatNumber(returns)}
                  unit={`par jour, sur ${WINDOW_DAYS} jours`}
                />
              </SimpleGrid>
              <VisitsChart rows={rows} end={end} target={next} />
            </>
          )}
        </Section>

        <Section title="Paliers">
          <Stack gap="3">
            {MILESTONES.map((milestone) => (
              <MilestoneRow
                key={milestone.day}
                milestone={milestone}
                state={milestoneState(milestone, rows, "visits", today)}
                isNext={milestone === next}
              />
            ))}
          </Stack>
        </Section>

        <Section title="Budget">
          <SimpleGrid columns={{ base: 1, md: 2 }} gap="3">
            {BUDGET.map((tranche) => (
              <TrancheCard key={tranche.label} tranche={tranche} />
            ))}
          </SimpleGrid>
        </Section>
      </Stack>
    </Box>
  );
}
