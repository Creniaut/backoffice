import { Box, Button, Flex, Text } from "@chakra-ui/react";
import { LuPlus, LuSettings2 } from "react-icons/lu";
import { openTickets } from "./format";
import { useLists } from "./queries";
import { matchesSubproject, NO_SUBPROJECT } from "./subprojects";
import type { Subproject, Ticket } from "./types";

function Chip({
  label,
  color,
  count,
  pressed,
  onClick,
}: {
  label: string;
  color?: string;
  count: number;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      size="xs"
      variant="outline"
      flexShrink="0"
      borderRadius="8px"
      fontWeight="500"
      fontSize="13px"
      aria-pressed={pressed}
      bg={pressed ? "app.accentSoft" : "app.lane"}
      color="app.ink"
      borderColor={pressed ? "app.accent" : "app.line"}
      _hover={{ borderColor: "app.accent" }}
      onClick={onClick}
    >
      {color && (
        <Box
          aria-hidden="true"
          w="8px"
          h="8px"
          borderRadius="full"
          flex="none"
          style={{ background: color }}
        />
      )}
      {label}{" "}
      <Text as="span" color="app.muted" fontVariantNumeric="tabular-nums">
        {count}
      </Text>
    </Button>
  );
}

export function SubprojectFilter({
  subprojects,
  tickets,
  current,
  onChange,
  onManage,
}: {
  subprojects: Subproject[];
  tickets: Ticket[];
  current: string | null;
  onChange: (value: string | null) => void;
  onManage: () => void;
}) {
  const open = openTickets(tickets, useLists().columns);
  const countOf = (value: string | null) =>
    open.filter((t) => matchesSubproject(t, value)).length;
  const unsorted = countOf(NO_SUBPROJECT);
  const empty = subprojects.length === 0;

  return (
    <Flex
      role="group"
      aria-label="Filtrer par sous-projet"
      align="center"
      gap="2"
      px="5"
      pb="3.5"
      overflowX="auto"
      flexShrink="0"
      css={{
        scrollbarWidth: "none",
        "&::-webkit-scrollbar": { display: "none" },
      }}
    >
      {!empty && (
        <Chip
          label="Tous"
          count={countOf(null)}
          pressed={current === null}
          onClick={() => onChange(null)}
        />
      )}
      {subprojects.map((s) => (
        <Chip
          key={s.slug}
          label={s.name}
          color={s.color}
          count={countOf(s.slug)}
          pressed={current === s.slug}
          onClick={() => onChange(current === s.slug ? null : s.slug)}
        />
      ))}
      {!empty && (unsorted > 0 || current === NO_SUBPROJECT) && (
        <Chip
          label="Sans sous-projet"
          count={unsorted}
          pressed={current === NO_SUBPROJECT}
          onClick={() =>
            onChange(current === NO_SUBPROJECT ? null : NO_SUBPROJECT)
          }
        />
      )}
      <Button
        size="xs"
        variant="ghost"
        flexShrink="0"
        color="app.muted"
        fontWeight="400"
        fontSize="13px"
        _hover={{ color: "app.ink", bg: "app.lane" }}
        onClick={onManage}
      >
        {empty ? (
          <LuPlus aria-hidden="true" />
        ) : (
          <LuSettings2 aria-hidden="true" />
        )}
        {empty ? "Ajouter des sous-projets" : "Gérer les sous-projets"}
      </Button>
    </Flex>
  );
}
