import {
  Box,
  Center,
  chakra,
  Flex,
  Heading,
  NativeSelect,
  Spinner,
  Stack,
  Tabs,
  Text,
} from "@chakra-ui/react";
import { useSearchParams } from "react-router";
import { CommonLists } from "./CommonLists";
import { LevelPicker } from "./LevelPicker";
import { Block, Toggle } from "./SettingsBlocks";
import { activeProjects } from "./projects";
import { useBoard, useLists, useSaveProjectSettings } from "./queries";
import {
  CARD_FIELDS,
  CARD_NEEDS,
  settingsFor,
  TICKET_FIELDS,
  VISIBILITIES,
  usesType,
  visibilityOf,
  type ProjectSettings,
} from "./settings";
import { FEEDBACK_PROJECT } from "./types";

function ProjectSettingsForm({
  slug,
  settings,
}: {
  slug: string;
  settings: ProjectSettings;
}) {
  const save = useSaveProjectSettings();
  const lists = useLists();
  const change = (next: ProjectSettings) =>
    save.mutate({ slug, settings: next });
  const usedTypes = lists.types.filter((t) => usesType(settings, t.id));
  const feedback = slug === FEEDBACK_PROJECT;

  return (
    <Stack gap="4">
      <Block
        title="Colonnes"
        hint="« Si non vide » : la colonne n'apparaît que si elle contient un ticket affiché."
      >
        <Stack gap="2.5">
          {lists.columns.map((column) => (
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
                  style={{ background: column.color }}
                />
                <Text fontWeight="500">{column.label}</Text>
              </Flex>
              <Box flex="1" maxW={{ sm: "360px" }} ms={{ sm: "auto" }}>
                <LevelPicker
                  label={`Affichage de ${column.label}`}
                  options={VISIBILITIES}
                  value={visibilityOf(settings, column.id)}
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
          {lists.types.map((type) => {
            const checked = usesType(settings, type.id);
            return (
              <Toggle
                key={type.id}
                label={type.label}
                checked={checked}
                disabled={
                  !settings.fields.type || (checked && usedTypes.length === 1)
                }
                onChange={(on) => {
                  const types = lists.types
                    .map((t) => t.id)
                    .filter((id) =>
                      id === type.id ? on : usesType(settings, id),
                    );
                  change({
                    ...settings,
                    types: types.length === lists.types.length ? null : types,
                  });
                }}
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
  const tab = searchParams.get("onglet") === "listes" ? "listes" : "projets";

  return (
    <Box flex="1" overflowY="auto" px="5" py="5">
      <Stack gap="4" maxW="720px" mx="auto">
        <Heading as="h1" fontFamily="heading" fontSize="22px" fontWeight="700">
          Paramètres
        </Heading>
        <Text color="app.muted" mt="-2">
          Réglages partagés par tous les membres. Chaque changement s'enregistre
          tout de suite.
        </Text>
        <Tabs.Root
          value={tab}
          onValueChange={({ value }) =>
            setSearchParams(value === "listes" ? { onglet: "listes" } : {})
          }
          variant="plain"
        >
          <Tabs.List bg="app.lane" borderRadius="10px" p="1" w="fit-content">
            <Tabs.Trigger value="projets" px="3" borderRadius="8px">
              Projets
            </Tabs.Trigger>
            <Tabs.Trigger value="listes" px="3" borderRadius="8px">
              Listes communes
            </Tabs.Trigger>
            <Tabs.Indicator bg="app.card" borderRadius="8px" />
          </Tabs.List>
        </Tabs.Root>
        {tab === "listes" ? (
          <CommonLists />
        ) : slug === null ? (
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
