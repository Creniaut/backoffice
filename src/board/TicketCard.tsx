import { Box, Flex, Heading, Text } from "@chakra-ui/react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { LuGauge, LuImage, LuMessageSquare, LuSparkles } from "react-icons/lu";
import { cardStyle } from "./cardStyle";
import { formatRelative, linkLabel } from "./format";
import { createElement } from "react";
import { TYPE_ICONS } from "./lists";
import { MemberAvatar } from "./MemberAvatar";
import { useLists } from "./queries";
import { cardShows, DEFAULT_SETTINGS, type ProjectSettings } from "./settings";
import {
  type Difficulty,
  type Member,
  type Priority,
  type Project,
  type Subproject,
  type Ticket,
  type TicketType,
} from "./types";

const tagStyle = {
  align: "center",
  gap: "1",
  h: "20px",
  px: "2",
  borderRadius: "full",
  fontSize: "11.5px",
  lineHeight: "1",
  whiteSpace: "nowrap",
} as const;

export function TypeIcon({ icon }: { icon: string }) {
  return createElement((TYPE_ICONS[icon] ?? TYPE_ICONS.star).icon, {
    "aria-hidden": true,
  });
}

export function TypeTag({ type }: { type: TicketType }) {
  const def = useLists().types.find((t) => t.id === type);
  const label = def?.label ?? type;
  return (
    <Flex
      align="center"
      gap="1"
      flex="none"
      fontSize="12px"
      fontWeight="500"
      color="app.muted"
      aria-label={`Type : ${label}`}
      title={`Type : ${label}`}
    >
      <TypeIcon icon={def?.icon ?? ""} />
      <Text as="span" aria-hidden="true">
        {label}
      </Text>
    </Flex>
  );
}

export function PriorityTag({ priority }: { priority: Priority }) {
  const label =
    useLists().priorities.find((p) => p.id === priority)?.label ?? "";
  const name = `Priorité ${label.toLowerCase()}`;
  return (
    <Flex
      {...tagStyle}
      fontWeight="600"
      bg={`priority.${priority}Soft`}
      color={`priority.${priority}`}
      aria-label={name}
      title={name}
    >
      <Box
        aria-hidden="true"
        w="6px"
        h="6px"
        borderRadius="full"
        flex="none"
        bg="currentColor"
      />
      <Text as="span" aria-hidden="true">
        {label}
      </Text>
    </Flex>
  );
}

export function DifficultyTag({ difficulty }: { difficulty: Difficulty }) {
  const label =
    useLists().difficulties.find((d) => d.id === difficulty)?.label ?? "";
  const name = `Difficulté ${label.toLowerCase()}`;
  return (
    <Flex
      {...tagStyle}
      borderWidth="1px"
      borderColor="app.line"
      color="app.muted"
      fontWeight="500"
      aria-label={name}
      title={name}
    >
      <LuGauge aria-hidden="true" />
      <Text as="span" aria-hidden="true">
        {label}
      </Text>
    </Flex>
  );
}

interface CardProps {
  ticket: Ticket;
  project: Project | undefined;
  subproject?: Subproject;
  assignee: Member | null;
  settings?: ProjectSettings;
}

export function ProjectTag({
  project,
  subproject,
  short = false,
}: {
  project: Project | undefined;
  subproject?: Subproject;
  short?: boolean;
}) {
  const name = project?.name ?? "Sans projet";
  const path = subproject ? `${name} › ${subproject.name}` : name;
  return (
    <Flex
      align="center"
      gap="1.5"
      fontSize="12px"
      color="app.muted"
      fontWeight="500"
      minW="0"
      title={path}
    >
      <Box
        aria-hidden="true"
        w="7px"
        h="7px"
        borderRadius="2px"
        flex="none"
        style={{ background: subproject?.color ?? project?.color ?? "gray" }}
      />
      <Text as="span" truncate>
        {short && subproject ? subproject.name : path}
      </Text>
    </Flex>
  );
}

export function TicketNumber({ id }: { id: number }) {
  return (
    <Text
      as="span"
      flex="none"
      fontSize="12px"
      color="app.muted"
      fontVariantNumeric="tabular-nums"
      title={`Ticket n° ${id}`}
    >
      {`#${id}`}
    </Text>
  );
}

export function CardContent({
  ticket,
  project,
  subproject,
  assignee,
  settings = DEFAULT_SETTINGS,
}: CardProps) {
  const shows = (field: Parameters<typeof cardShows>[1]) =>
    cardShows(settings, field);
  const counts = settings.card.counts;
  const closed = useLists().columns.some(
    (c) => c.id === ticket.status && c.closed,
  );
  return (
    <>
      <Flex align="center" justify="space-between" gap="2">
        <Flex align="center" wrap="wrap" columnGap="2.5" rowGap="0.5" minW="0">
          <ProjectTag project={project} subproject={subproject} short />
          {ticket.type && shows("type") && <TypeTag type={ticket.type} />}
        </Flex>
        <TicketNumber id={ticket.id} />
      </Flex>
      <Heading
        as="h3"
        fontFamily="body"
        fontSize="14px"
        fontWeight="500"
        lineHeight="1.35"
        color={closed ? "app.muted" : "app.ink"}
        overflowWrap="anywhere"
      >
        {ticket.title}
      </Heading>
      <Flex
        align="center"
        wrap="wrap"
        rowGap="1"
        columnGap="2"
        minH="24px"
        fontSize="12px"
        color="app.muted"
      >
        {shows("assignee") && <MemberAvatar member={assignee} />}
        {ticket.priority && shows("priority") && (
          <PriorityTag priority={ticket.priority} />
        )}
        {ticket.difficulty && shows("difficulty") && (
          <DifficultyTag difficulty={ticket.difficulty} />
        )}
        {ticket.link && shows("link") && <Text>{linkLabel(ticket.link)}</Text>}
        {counts && settings.fields.images && ticket.imageCount > 0 && (
          <Flex
            align="center"
            gap="1"
            aria-label={`${ticket.imageCount} image${ticket.imageCount > 1 ? "s" : ""}`}
          >
            <LuImage aria-hidden="true" />
            <Text as="span" aria-hidden="true">
              {ticket.imageCount}
            </Text>
          </Flex>
        )}
        {counts && settings.fields.comments && ticket.commentCount > 0 && (
          <Flex
            align="center"
            gap="1"
            aria-label={`${ticket.commentCount} commentaire${ticket.commentCount > 1 ? "s" : ""}`}
          >
            <LuMessageSquare aria-hidden="true" />
            <Text as="span" aria-hidden="true">
              {ticket.commentCount}
            </Text>
          </Flex>
        )}
        {ticket.lastActor === "claude" && shows("claude") && (
          <Flex
            ms="auto"
            align="center"
            gap="1"
            color="app.claude"
            fontWeight="500"
            title="Dernière modification par Claude"
          >
            <LuSparkles aria-hidden="true" />
            <Text as="span">{`Claude · ${formatRelative(ticket.updatedAt, new Date())}`}</Text>
          </Flex>
        )}
      </Flex>
    </>
  );
}

export function TicketCard({
  onOpen,
  selected = false,
  ...props
}: CardProps & { onOpen: (id: number) => void; selected?: boolean }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: props.ticket.id,
    data: { status: props.ticket.status },
  });

  return (
    <Box
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      {...cardStyle}
      aria-current={selected || undefined}
      cursor="grab"
      opacity={isDragging ? 0.4 : 1}
      borderColor={selected ? "app.accent" : "transparent"}
      _hover={{ borderColor: selected ? "app.accent" : "app.line" }}
      _focusVisible={{
        outline: "2px solid",
        outlineColor: "app.accent",
        outlineOffset: "2px",
      }}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      onClick={() => onOpen(props.ticket.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onOpen(props.ticket.id);
      }}
    >
      <CardContent {...props} />
    </Box>
  );
}
