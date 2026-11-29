import { Box, Checkbox, Heading, Text } from "@chakra-ui/react";
import type { ReactNode } from "react";
import { LuCheck } from "react-icons/lu";

export function Block({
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

export function Toggle({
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
