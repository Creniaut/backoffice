import { CloseButton, Input, InputGroup } from "@chakra-ui/react";
import { LuSearch } from "react-icons/lu";

export function SearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const active = value.trim() !== "";
  return (
    <InputGroup
      w={{ base: "full", sm: "220px" }}
      startElement={<LuSearch aria-hidden="true" />}
      startElementProps={{ color: active ? "app.accent" : "app.muted" }}
      endElement={
        value ? (
          <CloseButton
            size="2xs"
            aria-label="Effacer la recherche"
            color="app.muted"
            onClick={() => onChange("")}
          />
        ) : undefined
      }
    >
      <Input
        type="search"
        aria-label="Rechercher un ticket"
        placeholder="Rechercher…"
        size="sm"
        h="32px"
        borderRadius="8px"
        bg={active ? "app.accentSoft" : "app.card"}
        borderColor={active ? "app.accent" : "app.line"}
        color="app.ink"
        _placeholder={{ color: "app.muted" }}
        _hover={{ borderColor: active ? "app.accent" : "app.muted" }}
        _focusVisible={{ borderColor: "app.accent", outline: "none" }}
        css={{ "&::-webkit-search-cancel-button": { display: "none" } }}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.stopPropagation();
            onChange("");
          }
        }}
      />
    </InputGroup>
  );
}
