import {
  Box,
  Button,
  Flex,
  IconButton,
  Input,
  NativeSelect,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useState } from "react";
import { LuArrowDown, LuArrowUp, LuTrash2 } from "react-icons/lu";
import type { ListTable } from "./api";
import { ColorSwatches } from "./ColorSwatches";
import { TYPE_ICONS, type Column, type TypeDef } from "./lists";
import { PROJECT_COLORS, slugify } from "./projects";
import { useLists, useListWrites } from "./queries";
import { Block, Toggle } from "./SettingsBlocks";
import { TypeIcon } from "./TicketCard";

function LabelInput({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (value: string) => void;
}) {
  return (
    <Input
      aria-label={label}
      size="sm"
      bg="app.card"
      key={value}
      defaultValue={value}
      onBlur={(event) => {
        const next = event.target.value.trim();
        if (next && next !== value) onSave(next);
        else event.target.value = value;
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
}

function OrderButtons<
  T extends { id: string; position: number; label: string },
>({ items, index, table }: { items: T[]; index: number; table: ListTable }) {
  const { update } = useListWrites();
  const swap = (other: number) => {
    const a = items[index];
    const b = items[other];
    update.mutate({ table, id: a.id, patch: { position: b.position } });
    update.mutate({ table, id: b.id, patch: { position: a.position } });
  };
  const label = items[index].label;
  return (
    <>
      <IconButton
        aria-label={`Monter ${label}`}
        size="xs"
        variant="ghost"
        color="app.muted"
        disabled={index === 0}
        onClick={() => swap(index - 1)}
      >
        <LuArrowUp />
      </IconButton>
      <IconButton
        aria-label={`Descendre ${label}`}
        size="xs"
        variant="ghost"
        color="app.muted"
        disabled={index === items.length - 1}
        onClick={() => swap(index + 1)}
      >
        <LuArrowDown />
      </IconButton>
    </>
  );
}

function AddRow({
  label,
  existing,
  onAdd,
}: {
  label: string;
  existing: string[];
  onAdd: (label: string, key: string) => void;
}) {
  const [draft, setDraft] = useState("");
  const name = draft.trim();
  const key = slugify(name);
  const taken = existing.includes(key);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!name || !key || taken) return;
        onAdd(name, key);
        setDraft("");
      }}
    >
      <Flex gap="2" mt="3">
        <Input
          aria-label={label}
          placeholder={label}
          size="sm"
          bg="app.card"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button
          type="submit"
          size="sm"
          flex="none"
          bg="app.accent"
          color="app.accentFg"
          fontWeight="600"
          _hover={{ opacity: 0.9 }}
          disabled={!key || taken}
        >
          Ajouter
        </Button>
      </Flex>
      {taken && (
        <Text color="app.muted" fontSize="12px" mt="1">
          Ce nom existe déjà.
        </Text>
      )}
    </form>
  );
}

function StatusRow({
  column,
  index,
  columns,
}: {
  column: Column;
  index: number;
  columns: Column[];
}) {
  const { update, remove } = useListWrites();
  const patch = (value: Parameters<typeof update.mutate>[0]["patch"]) =>
    update.mutate({ table: "statuses", id: column.id, patch: value });
  return (
    <Stack
      gap="2"
      p="3"
      borderRadius="10px"
      bg="app.lane"
      aria-label={`État ${column.label}`}
      role="group"
    >
      <Flex align="center" gap="2">
        <Box
          aria-hidden="true"
          w="10px"
          h="10px"
          borderRadius="full"
          flex="none"
          style={{ background: column.color }}
        />
        <LabelInput
          label={`Nom de ${column.label}`}
          value={column.label}
          onSave={(label) => patch({ label })}
        />
        <OrderButtons items={columns} index={index} table="statuses" />
        <IconButton
          aria-label={`Supprimer ${column.label}`}
          title={
            column.builtin
              ? "État de base : il se renomme mais ne se supprime pas"
              : "Supprimer (seulement s'il n'a plus de ticket)"
          }
          size="xs"
          variant="ghost"
          color="app.muted"
          disabled={column.builtin}
          onClick={() => remove.mutate({ table: "statuses", id: column.id })}
        >
          <LuTrash2 />
        </IconButton>
      </Flex>
      <Flex align="center" gap="4" wrap="wrap">
        <ColorSwatches
          label={`Couleur de ${column.label}`}
          value={column.color}
          onChange={(color) => patch({ color })}
        />
        <Toggle
          label="Terminé (replié, hors compteurs)"
          checked={column.closed}
          onChange={(closed) => patch({ closed })}
        />
      </Flex>
    </Stack>
  );
}

function TypeRow({
  type,
  index,
  types,
}: {
  type: TypeDef;
  index: number;
  types: TypeDef[];
}) {
  const { update, remove } = useListWrites();
  return (
    <Flex
      align="center"
      gap="2"
      p="2"
      borderRadius="10px"
      bg="app.lane"
      role="group"
      aria-label={`Type ${type.label}`}
    >
      <Box color="app.muted" flex="none" aria-hidden="true">
        <TypeIcon icon={type.icon} />
      </Box>
      <LabelInput
        label={`Nom de ${type.label}`}
        value={type.label}
        onSave={(label) =>
          update.mutate({
            table: "ticket_types",
            id: type.id,
            patch: { label },
          })
        }
      />
      <NativeSelect.Root size="sm" w="150px" flex="none">
        <NativeSelect.Field
          aria-label={`Icône de ${type.label}`}
          bg="app.card"
          value={type.icon}
          onChange={(event) =>
            update.mutate({
              table: "ticket_types",
              id: type.id,
              patch: { icon: event.target.value },
            })
          }
        >
          {Object.entries(TYPE_ICONS).map(([id, { label }]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </NativeSelect.Field>
        <NativeSelect.Indicator />
      </NativeSelect.Root>
      <OrderButtons items={types} index={index} table="ticket_types" />
      <IconButton
        aria-label={`Supprimer ${type.label}`}
        title="Supprimer (seulement s'il n'a plus de ticket)"
        size="xs"
        variant="ghost"
        color="app.muted"
        disabled={types.length === 1}
        onClick={() => remove.mutate({ table: "ticket_types", id: type.id })}
      >
        <LuTrash2 />
      </IconButton>
    </Flex>
  );
}

const nextPosition = (items: { position: number }[]) =>
  Math.max(-1, ...items.map((i) => i.position)) + 1;

export function CommonLists() {
  const lists = useLists();
  const { create, relabel } = useListWrites();

  return (
    <Stack gap="4">
      <Block
        title="États"
        hint="Les colonnes du tableau, communes à tous les projets. Chaque projet choisit ensuite lesquelles il affiche. Un état ne se supprime que s'il n'a plus de ticket ; Idées, En cours et Fait se renomment mais restent."
      >
        <Stack gap="2">
          {lists.columns.map((column, index) => (
            <StatusRow
              key={column.id}
              column={column}
              index={index}
              columns={lists.columns}
            />
          ))}
        </Stack>
        <AddRow
          label="Nouvel état"
          existing={lists.columns.map((c) => c.id)}
          onAdd={(label, key) =>
            create.mutate({
              table: "statuses",
              item: {
                id: key,
                label,
                color: PROJECT_COLORS[0],
                closed: false,
                position: nextPosition(lists.columns),
              },
            })
          }
        />
      </Block>

      <Block
        title="Types"
        hint="Un type ne se supprime que s'il n'a plus de ticket. Chaque projet choisit les types qu'il utilise."
      >
        <Stack gap="2">
          {lists.types.map((type, index) => (
            <TypeRow
              key={type.id}
              type={type}
              index={index}
              types={lists.types}
            />
          ))}
        </Stack>
        <AddRow
          label="Nouveau type"
          existing={lists.types.map((t) => t.id)}
          onAdd={(label, key) =>
            create.mutate({
              table: "ticket_types",
              item: {
                id: key,
                label,
                icon: "star",
                position: nextPosition(lists.types),
              },
            })
          }
        />
      </Block>

      <Block
        title="Priorité et difficulté"
        hint="Trois niveaux chacune, dans cet ordre : on peut les renommer."
      >
        <Flex gap="6" wrap="wrap">
          {(
            [
              ["priority", "Priorité", lists.priorities],
              ["difficulty", "Difficulté", lists.difficulties],
            ] as const
          ).map(([kind, title, levels]) => (
            <Stack key={kind} gap="2" flex="1" minW="200px">
              <Text fontSize="13px" fontWeight="600" color="app.muted">
                {title}
              </Text>
              {levels.map((level) => (
                <LabelInput
                  key={level.id}
                  label={`${title} : ${level.label}`}
                  value={level.label}
                  onSave={(label) =>
                    relabel.mutate({ kind, key: level.id, label })
                  }
                />
              ))}
            </Stack>
          ))}
        </Flex>
      </Block>
    </Stack>
  );
}
