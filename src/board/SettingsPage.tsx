import {
  Box,
  Center,
  chakra,
  Checkbox,
  Flex,
  Heading,
  NativeSelect,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";
import type { ReactNode } from "react";
import { LuCheck } from "react-icons/lu";
import { useSearchParams } from "react-router";
import { LevelPicker } from "./LevelPicker";
import { activeProjects } from "./projects";
import { useBoard, useSaveProjectSettings } from "./queries";
import {
  CARD_FIELDS,
  CARD_NEEDS,
  settingsFor,
  TICKET_FIELDS,
  VISIBILITIES,
  type ProjectSettings,
} from "./settings";
import { COLUMNS, FEEDBACK_PROJECT, TYPES } from "./types";

function Block({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <Box
      as="section"
      aria-label={title}
      bg="app.card"
      borderWidth="1px"
      borderColor="app.line"
      borderRadius="12px"
      p="4"
    >
      <Heading as="h2" fontSize="15px" fontWeight="600">
        {title}
      </Heading>
      {hint && (
        <Text color="app.muted" fontSize="13px" mt="0.5">
          {hint}
        </Text>
      )}
      <Box mt="3">{children}</Box>
    </Box>
  );
}

function Toggle({
  label,
  checked,
  disabled = false,
  onChange,
}: {
  label: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Checkbox.Root
      checked={checked}
      disabled={disabled}
      onCheckedChange={({ checked: next }) => onChange(next === true)}
      gap="2.5"
      cursor={disabled ? "not-allowed" : "pointer"}
      opacity={disabled ? 0.5 : 1}
    >
      <Checkbox.HiddenInput />
      <Checkbox.Control
        w="16px"
        h="16px"
        flex="none"
        display="grid"
        placeItems="center"
        borderRadius="4px"
        borderWidth="1.5px"
        borderColor="app.line"
        bg="app.card"
        color="app.card"
        fontSize="11px"
        _checked={{ bg: "app.accent", borderColor: "app.accent" }}
        _focusVisible={{
          outline: "2px solid",
          outlineColor: "app.accent",
          outlineOffset: "2px",
        }}
      >
        <Checkbox.Indicator>
          <LuCheck strokeWidth="3" />
        </Checkbox.Indicator>
      </Checkbox.Control>
      <Checkbox.Label fontWeight="400">{label}</Checkbox.Label>
    </Checkbox.Root>
  );
}

function ProjectSettingsForm({
  slug,
  settings,
}: {
  slug: string;
  settings: ProjectSettings;
}) {
  const save = useSaveProjectSettings();
  const change = (next: ProjectSettings) =>
    save.mutate({ slug, settings: next });
  const feedback = slug === FEEDBACK_PROJECT;

  return (
    <Stack gap="4">
      <Block
        title="Colonnes"
        hint="« Si non vide » : la colonne n'apparaît que si elle contient un ticket affiché."
      >
        <Stack gap="2.5">
          {COLUMNS.map((column) => (
            <Flex
              key={column.id}
              align={{ base: "stretch", sm: "center" }}
              direction={{ base: "column", sm: "row" }}
              gap="2"
            >
              <Flex align="center" gap="2" minW="120px">
                <Box
                  aria-hidden="true"
                  w="8px"
                  h="8px"
                  borderRadius="full"
                  flex="none"
                  bg={`status.${column.id}`}
                />
                <Text fontWeight="500">{column.label}</Text>
              </Flex>
              <Box flex="1" maxW={{ sm: "360px" }} ms={{ sm: "auto" }}>
                <LevelPicker
                  label={`Affichage de ${column.label}`}
                  options={VISIBILITIES}
                  value={settings.columns[column.id]}
                  onChange={(visibility) =>
                    change({
                      ...settings,
                      columns: { ...settings.columns, [column.id]: visibility },
                    })
                  }
                />
              </Box>
            </Flex>
          ))}
        </Stack>
      </Block>

      <Block
        title="Champs du ticket"
        hint="Un champ désactivé disparaît de la carte, du détail, de « Nouveau ticket » et des filtres ; ses valeurs restent en base."
      >
        <Stack gap="2">
          {TICKET_FIELDS.map((field) => (
            <Toggle
              key={field.id}
              label={field.label}
              checked={settings.fields[field.id]}
              onChange={(on) =>
                change({
                  ...settings,
                  fields: { ...settings.fields, [field.id]: on },
                })
              }
            />
          ))}
          <Box ps="6">
            <Toggle
              label={
                feedback
                  ? "Type obligatoire à la création (les avis arrivent toujours sans type)"
                  : "Type obligatoire à la création"
              }
              checked={settings.typeRequired}
              disabled={!settings.fields.type}
              onChange={(typeRequired) => change({ ...settings, typeRequired })}
            />
          </Box>
        </Stack>
      </Block>

      <Block
        title="Types utilisés"
        hint="Les types proposés dans ce projet. Il en faut au moins un."
      >
        <Stack gap="2">
          {TYPES.map((type) => {
            const checked = settings.types.includes(type.id);
            return (
              <Toggle
                key={type.id}
                label={type.label}
                checked={checked}
                disabled={
                  !settings.fields.type ||
                  (checked && settings.types.length === 1)
                }
                onChange={(on) =>
                  change({
                    ...settings,
                    types: TYPES.map((t) => t.id).filter((id) =>
                      id === type.id ? on : settings.types.includes(id),
                    ),
                  })
                }
              />
            );
          })}
        </Stack>
      </Block>

      <Block title="Sur la carte">
        <Stack gap="2">
          {CARD_FIELDS.map((field) => {
            const needs = CARD_NEEDS[field.id];
            return (
              <Toggle
                key={field.id}
                label={field.label}
                checked={settings.card[field.id]}
                disabled={needs !== undefined && !settings.fields[needs]}
                onChange={(on) =>
                  change({
                    ...settings,
                    card: { ...settings.card, [field.id]: on },
                  })
                }
              />
            );
          })}
        </Stack>
      </Block>
    </Stack>
  );
}

export function SettingsPage() {
  const board = useBoard();
  const [searchParams, setSearchParams] = useSearchParams();

  if (board.isPending) {
    return (
      <Center flex="1">
        <Spinner color="app.muted" />
      </Center>
    );
  }
  if (board.isError) {
    return (
      <Center flex="1">
        <Text>Les paramètres n'ont pas pu être chargés.</Text>
      </Center>
    );
  }

  const projects = activeProjects(board.data.projects);
  const asked = searchParams.get("projet");
  const slug = projects.some((p) => p.slug === asked)
    ? asked
    : (projects[0]?.slug ?? null);

  return (
    <Box flex="1" overflowY="auto" px="5" py="5">
      <Stack gap="4" maxW="720px" mx="auto">
        <Heading as="h1" fontFamily="heading" fontSize="22px" fontWeight="700">
          Paramètres
        </Heading>
        <Text color="app.muted" mt="-2">
          Réglages de chaque projet, partagés par tous les membres. Chaque
          changement s'enregistre tout de suite.
        </Text>
        {slug === null ? (
          <Text color="app.muted">Aucun projet actif.</Text>
        ) : (
          <>
            <Stack gap="1.5" maxW="320px">
              <chakra.label
                htmlFor="settings-project"
                fontSize="13px"
                fontWeight="600"
                color="app.muted"
              >
                Projet
              </chakra.label>
              <NativeSelect.Root size="sm">
                <NativeSelect.Field
                  id="settings-project"
                  bg="app.card"
                  value={slug}
                  onChange={(event) =>
                    setSearchParams({ projet: event.target.value })
                  }
                >
                  {projects.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name}
                    </option>
                  ))}
                </NativeSelect.Field>
                <NativeSelect.Indicator />
              </NativeSelect.Root>
            </Stack>
            <ProjectSettingsForm
              key={slug}
              slug={slug}
              settings={settingsFor(board.data, slug)}
            />
          </>
        )}
      </Stack>
    </Box>
  );
}
