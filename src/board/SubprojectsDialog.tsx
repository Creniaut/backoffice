import {
  Box,
  Button,
  chakra,
  Dialog,
  Flex,
  HStack,
  Input,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useState } from "react";
import { ColorSwatches } from "./ColorSwatches";
import { NAME_WITHOUT_SLUG, PROJECT_COLORS, slugify } from "./projects";
import { useSubprojectWrites } from "./queries";
import { newSubproject, SUBPROJECT_EXISTS, subprojectsOf } from "./subprojects";
import type { Board, Project, Subproject } from "./types";

const NAME_MAX = 40;

const Label = chakra("label", {
  base: { fontSize: "13px", fontWeight: "500", color: "app.muted" },
});

const quietButton = {
  size: "xs",
  variant: "ghost",
  color: "app.muted",
  _hover: { color: "app.ink", bg: "app.lane" },
} as const;

function freeColor(subprojects: Subproject[]): string {
  const used = new Set(subprojects.map((s) => s.color));
  return PROJECT_COLORS.find((color) => !used.has(color)) ?? PROJECT_COLORS[0];
}

function NewSubprojectForm({
  project,
  subprojects,
}: {
  project: Project;
  subprojects: Subproject[];
}) {
  const { create } = useSubprojectWrites();
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const color = picked ?? freeColor(subprojects);
  const slug = slugify(name);
  const taken = slug !== "" && subprojects.some((s) => s.slug === slug);
  const error = taken
    ? SUBPROJECT_EXISTS
    : slug === "" && name.trim() !== ""
      ? NAME_WITHOUT_SLUG
      : null;
  const ready = slug !== "" && !taken;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        create.mutate(newSubproject(project.slug, name, color, subprojects), {
          onSuccess: () => {
            setName("");
            setPicked(null);
          },
        });
      }}
    >
      <Stack gap="2.5">
        <Stack gap="1">
          <Label htmlFor="new-subproject-name">Nouveau sous-projet</Label>
          <Input
            id="new-subproject-name"
            maxLength={NAME_MAX}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          {error && (
            <Text fontSize="12px" color="fg.error" role="alert">
              {error}
            </Text>
          )}
        </Stack>
        <ColorSwatches value={color} onChange={setPicked} label="Couleur" />
        <Button
          type="submit"
          alignSelf="flex-end"
          size="sm"
          bg="app.accent"
          color="app.accentFg"
          disabled={!ready}
          loading={create.isPending}
        >
          Créer
        </Button>
      </Stack>
    </form>
  );
}

function SubprojectRow({
  subproject,
  project,
  count,
}: {
  subproject: Subproject;
  project: Project;
  count: number;
}) {
  const { update, remove } = useSubprojectWrites();
  const [mode, setMode] = useState<"view" | "edit" | "delete">("view");
  const [name, setName] = useState(subproject.name);
  const [color, setColor] = useState(subproject.color);
  const inputId = `subproject-name-${subproject.slug}`;

  if (mode === "edit") {
    return (
      <Box as="li" aria-label={subproject.name} py="1.5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim() === "") return;
            update.mutate(
              { subproject, patch: { name: name.trim(), color } },
              { onSuccess: () => setMode("view") },
            );
          }}
        >
          <Stack gap="2">
            <Label htmlFor={inputId} srOnly>
              Nom du sous-projet
            </Label>
            <Input
              id={inputId}
              size="sm"
              maxLength={NAME_MAX}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <ColorSwatches
              value={color}
              onChange={setColor}
              label={`Couleur de ${subproject.name}`}
            />
            <HStack justify="flex-end" gap="2">
              <Button
                size="xs"
                variant="outline"
                type="button"
                onClick={() => setMode("view")}
              >
                Annuler
              </Button>
              <Button
                size="xs"
                type="submit"
                bg="app.accent"
                color="app.accentFg"
                disabled={name.trim() === ""}
                loading={update.isPending}
              >
                Enregistrer
              </Button>
            </HStack>
          </Stack>
        </form>
      </Box>
    );
  }

  if (mode === "delete") {
    return (
      <Box as="li" aria-label={subproject.name} py="1.5">
        <Stack gap="2">
          <Text>{`Supprimer « ${subproject.name} » ? Ses tickets restent dans ${project.name}, sans sous-projet.`}</Text>
          <HStack justify="flex-end" gap="2">
            <Button size="xs" variant="outline" onClick={() => setMode("view")}>
              Annuler
            </Button>
            <Button
              size="xs"
              colorPalette="red"
              loading={remove.isPending}
              onClick={() => remove.mutate(subproject)}
            >
              Supprimer
            </Button>
          </HStack>
        </Stack>
      </Box>
    );
  }

  return (
    <Box as="li" aria-label={subproject.name} py="1.5">
      <Flex align="center" gap="2.5">
        <Box
          aria-hidden="true"
          flexShrink="0"
          w="9px"
          h="9px"
          borderRadius="full"
          style={{ background: subproject.color }}
        />
        <Text flex="1" minW="0" truncate fontWeight="500">
          {subproject.name}
        </Text>
        <Text
          fontSize="12px"
          color="app.muted"
          fontVariantNumeric="tabular-nums"
        >
          {count > 1 ? `${count} tickets` : `${count} ticket`}
        </Text>
        <Button
          {...quietButton}
          onClick={() => {
            setName(subproject.name);
            setColor(subproject.color);
            setMode("edit");
          }}
        >
          Modifier
        </Button>
        <Button {...quietButton} onClick={() => setMode("delete")}>
          Supprimer
        </Button>
      </Flex>
    </Box>
  );
}

export function SubprojectsDialog({
  board,
  project,
  onClose,
}: {
  board: Board;
  project: Project;
  onClose: () => void;
}) {
  const subprojects = subprojectsOf(board, project.slug);
  const countOf = (slug: string) =>
    board.tickets.filter(
      (t) => t.projectSlug === project.slug && t.subprojectSlug === slug,
    ).length;

  return (
    <Dialog.Root
      open
      onOpenChange={(details) => {
        if (!details.open) onClose();
      }}
      initialFocusEl={() => document.getElementById("new-subproject-name")}
    >
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content bg="app.card" color="app.ink">
            <Dialog.Header>
              <Dialog.Title fontFamily="heading">
                {`Sous-projets de ${project.name}`}
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Stack gap="4">
                <NewSubprojectForm
                  project={project}
                  subprojects={subprojects}
                />
                {subprojects.length > 0 && (
                  <>
                    <Box h="1px" bg="app.line" />
                    <chakra.ul listStyleType="none" aria-label="Sous-projets">
                      {subprojects.map((s) => (
                        <SubprojectRow
                          key={s.slug}
                          subproject={s}
                          project={project}
                          count={countOf(s.slug)}
                        />
                      ))}
                    </chakra.ul>
                  </>
                )}
              </Stack>
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button variant="outline" type="button">
                  Fermer
                </Button>
              </Dialog.ActionTrigger>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
