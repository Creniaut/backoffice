import {
  Box,
  Button,
  Flex,
  IconButton,
  Spinner,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";
import { useState } from "react";
import { LuTrash2 } from "react-icons/lu";
import { actorLabel, formatRelative } from "./format";
import { LinkifiedText } from "./LinkifiedText";
import {
  useAddComment,
  useCurrentEmail,
  useDeleteComment,
  useTicketComments,
} from "./queries";
import type { Member, TicketComment } from "./types";

function CommentItem({
  comment,
  members,
  mine,
  now,
  onDelete,
}: {
  comment: TicketComment;
  members: Member[];
  mine: boolean;
  now: Date;
  onDelete: () => void;
}) {
  const claude = comment.author === "claude";
  return (
    <Box
      as="li"
      bg="app.lane"
      borderRadius="10px"
      px="3"
      py="2"
      fontSize="14px"
    >
      <Flex align="center" gap="2" fontSize="13px" minH="6">
        <Text
          as="span"
          fontWeight={claude ? "500" : "600"}
          color={claude ? "app.claude" : "app.ink"}
        >
          {actorLabel(comment.author, members)}
        </Text>
        <Text as="span" color="app.muted" fontSize="12px">
          {formatRelative(comment.createdAt, now)}
        </Text>
        {mine && (
          <IconButton
            aria-label="Supprimer le commentaire"
            ms="auto"
            size="2xs"
            variant="ghost"
            color="app.muted"
            _hover={{ color: "app.ink", bg: "app.card" }}
            onClick={onDelete}
          >
            <LuTrash2 />
          </IconButton>
        )}
      </Flex>
      <LinkifiedText text={comment.body} />
    </Box>
  );
}

export function TicketComments({
  ticketId,
  members,
}: {
  ticketId: number;
  members: Member[];
}) {
  const comments = useTicketComments(ticketId);
  const me = useCurrentEmail();
  const add = useAddComment(ticketId);
  const remove = useDeleteComment(ticketId);
  const [draft, setDraft] = useState("");
  const body = draft.trim();

  const submit = () => {
    if (!body || add.isPending) return;
    add.mutate(body, { onSuccess: () => setDraft("") });
  };

  const now = new Date();
  return (
    <Stack gap="2.5">
      {comments.isPending ? (
        <Spinner size="sm" color="app.muted" />
      ) : comments.isError ? (
        <Text color="app.muted">Commentaires indisponibles.</Text>
      ) : comments.data.length === 0 ? (
        <Text color="app.muted">Aucun commentaire.</Text>
      ) : (
        <Box
          as="ul"
          listStyleType="none"
          display="flex"
          flexDirection="column"
          gap="2"
        >
          {comments.data.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              members={members}
              mine={me.data !== undefined && me.data === comment.author}
              now={now}
              onDelete={() => remove.mutate(comment.id)}
            />
          ))}
        </Box>
      )}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Stack gap="2">
          <Textarea
            aria-label="Nouveau commentaire"
            placeholder="Écrire un commentaire…"
            autoresize
            minH="64px"
            size="sm"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                submit();
              }
            }}
          />
          <Button
            type="submit"
            alignSelf="flex-end"
            size="xs"
            bg="app.accent"
            color="app.accentFg"
            fontWeight="600"
            _hover={{ opacity: 0.9 }}
            disabled={!body}
            loading={add.isPending}
          >
            Commenter
          </Button>
        </Stack>
      </form>
    </Stack>
  );
}
