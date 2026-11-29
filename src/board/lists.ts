import type { IconType } from "react-icons";
import {
  LuBug,
  LuFileText,
  LuFlag,
  LuMegaphone,
  LuPalette,
  LuShield,
  LuStar,
  LuTrendingUp,
  LuWrench,
} from "react-icons/lu";
import type { Board, Difficulty, Priority } from "./types";

export interface Column {
  id: string;
  label: string;
  color: string;
  closed: boolean;
  builtin: boolean;
  position: number;
}

export interface TypeDef {
  id: string;
  label: string;
  icon: string;
  position: number;
}

export interface Level<T extends string> {
  id: T;
  label: string;
}

export interface Lists {
  columns: Column[];
  types: TypeDef[];
  priorities: Level<Priority>[];
  difficulties: Level<Difficulty>[];
}

export const TYPE_ICONS: Record<string, { icon: IconType; label: string }> = {
  star: { icon: LuStar, label: "Étoile" },
  "trending-up": { icon: LuTrendingUp, label: "Flèche montante" },
  bug: { icon: LuBug, label: "Insecte" },
  wrench: { icon: LuWrench, label: "Clé" },
  megaphone: { icon: LuMegaphone, label: "Mégaphone" },
  "file-text": { icon: LuFileText, label: "Document" },
  palette: { icon: LuPalette, label: "Palette" },
  shield: { icon: LuShield, label: "Bouclier" },
  flag: { icon: LuFlag, label: "Drapeau" },
};

export const DEFAULT_LISTS: Lists = {
  columns: [
    ["idea", "Idées", "oklch(0.7 0.01 255)", false, true],
    ["todo", "À faire", "oklch(0.6 0.12 252)", false, false],
    ["doing", "En cours", "oklch(0.72 0.14 75)", false, true],
    ["blocked", "Bloqué", "oklch(0.6 0.18 25)", false, false],
    ["review", "À valider", "oklch(0.6 0.14 300)", false, false],
    ["done", "Fait", "oklch(0.62 0.12 150)", true, true],
  ].map(([id, label, color, closed, builtin], position) => ({
    id: id as string,
    label: label as string,
    color: color as string,
    closed: closed as boolean,
    builtin: builtin as boolean,
    position,
  })),
  types: [
    ["feature", "Fonctionnalité", "star"],
    ["improvement", "Amélioration", "trending-up"],
    ["bug", "Bug", "bug"],
    ["tech", "Technique", "wrench"],
  ].map(([id, label, icon], position) => ({ id, label, icon, position })),
  priorities: [
    { id: "high", label: "Haute" },
    { id: "medium", label: "Moyenne" },
    { id: "low", label: "Basse" },
  ],
  difficulties: [
    { id: "easy", label: "Facile" },
    { id: "medium", label: "Moyenne" },
    { id: "hard", label: "Difficile" },
  ],
};

export function listsOf(board: Board | undefined): Lists {
  return board?.lists ?? DEFAULT_LISTS;
}

export function closedStatuses(columns: Column[]): Set<string> {
  return new Set(columns.filter((c) => c.closed).map((c) => c.id));
}
