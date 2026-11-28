import { Box, Checkbox, Stack } from "@chakra-ui/react";
import { LuCheck } from "react-icons/lu";
import { descriptionBlocks } from "./format";
import { LinkifiedText } from "./LinkifiedText";

export function DescriptionText({
  text,
  onToggle,
}: {
  text: string;
  onToggle: (line: number) => void;
}) {
  return (
    <Stack gap="1.5" maxW="65ch">
      {descriptionBlocks(text).map((block, index) =>
        block.type === "text" ? (
          <Box key={index} pb="1">
            <LinkifiedText text={block.value} />
          </Box>
        ) : (
          <Checkbox.Root
            key={index}
            checked={block.checked}
            onCheckedChange={() => onToggle(block.line)}
            alignItems="flex-start"
            gap="2.5"
            cursor="pointer"
          >
            <Checkbox.HiddenInput />
            <Checkbox.Control
              mt="3px"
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
            <Checkbox.Label
              fontWeight="400"
              color={block.checked ? "app.muted" : "app.ink"}
              textDecoration={block.checked ? "line-through" : undefined}
            >
              <LinkifiedText text={block.label} inline />
            </Checkbox.Label>
          </Checkbox.Root>
        ),
      )}
    </Stack>
  );
}
