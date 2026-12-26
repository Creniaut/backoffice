export interface Milestone {
  day: string;
  target: number;
  met: string;
  missed: string;
}

export interface BudgetLine {
  label: string;
  amount: number;
  optional: boolean;
}

export interface BudgetTranche {
  label: string;
  condition: string;
  lines: BudgetLine[];
}

export const PLAN_STATUS = "Proposition du 24/12/2026, à valider en réunion.";

export const PLAN_DOC_URL = "https://claude.ai/artifact/QiJz4A7ZbfPJiLhZzRZw1T";

export const MILESTONES: Milestone[] = [
  {
    day: "2027-03-31",
    target: 40,
    met: "On garde le canal testé",
    missed: "On arrête ce canal et on en teste un autre",
  },
  {
    day: "2027-06-30",
    target: 80,
    met: "2e tranche entière : publicité sur le canal qui a marché, 1 mission freelance",
    missed: "2e tranche réduite aux frais fixes, aucune dépense au choix",
  },
  {
    day: "2027-09-30",
    target: 160,
    met: "À définir",
    missed: "À définir",
  },
  {
    day: "2027-12-31",
    target: 320,
    met: "À définir",
    missed: "À définir",
  },
];

export const BUDGET: BudgetTranche[] = [
  {
    label: "Janvier à juin",
    condition: "Sans condition",
    lines: [
      {
        label: "Hébergement, domaine, IA, outils",
        amount: 300,
        optional: false,
      },
      { label: "Marque à l'INPI, 4 classes", amount: 310, optional: false },
      { label: "Compte Google Play", amount: 25, optional: false },
      { label: "Publicité : test de canaux", amount: 450, optional: true },
      {
        label: "Prospection B2B : 1 déplacement",
        amount: 150,
        optional: true,
      },
    ],
  },
  {
    label: "Juillet à décembre",
    condition: "Dépenses au choix si le palier de juin est atteint",
    lines: [
      {
        label: "Hébergement, domaine, IA, outils",
        amount: 300,
        optional: false,
      },
      { label: "Banque Qonto, renouvellement", amount: 108, optional: false },
      {
        label: "Publicité : le canal qui a marché",
        amount: 900,
        optional: true,
      },
      {
        label: "Freelance design ou app, 1 mission",
        amount: 1000,
        optional: true,
      },
      {
        label: "Prospection B2B : 1 déplacement",
        amount: 150,
        optional: true,
      },
    ],
  },
];
