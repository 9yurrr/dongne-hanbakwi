export interface SnapshotMeta {
  schema: number;
  region: { id: string; slug: string; name: string };
  edition: string;
  editionLabel: string;
  methodologyVersion: string | null;
  window: { from: string; to: string } | null;
  source: string;
  sourceLine: string;
  disclaimer: string;
  generatedAt: string;
  panel: {
    modelId: string;
    name: string;
    label: string;
    provider: string;
    weight: number;
  }[];
  groups: { id: string; name: string; line: string }[];
  categories: { key: string; name: string; short: string; group: string }[];
  counts: { categories: number; apiCallsThisRun: number };
  note: string;
}

export interface AiModelMention {
  modelId: string;
  label: string;
  mentions: number;
  meanRank: number | null;
}

export interface WeeklyTrend {
  available: boolean;
  latestWeek: string | null;
  prevWeek?: string | null;
  latestAi?: number;
  prevAi?: number | null;
  delta?: number | null;
  summary: string;
}

export interface Place {
  cardNo: number;
  id: string;
  slug: string;
  name: string;
  aiCount: number;
  aiOutOf: number;
  aiModels: AiModelMention[];
  mentions: number;
  citations: { domain: string; count: number }[];
  citedAnswers: number;
  weekly: WeeklyTrend;
  entityUrl: string;
  localUrl: string;
}

export interface Category {
  key: string;
  name: string;
  short: string;
  group: string;
  published: boolean;
  weeksMeasured: number | null;
  question: { slug: string; text: string; url: string };
  genrankUrl: string;
  genrankCategoryUrl: string;
  entityTotal: number;
  answeredModels: number;
  panelSize: number;
  window: { from: string; to: string } | null;
  places: Place[];
}

export interface Snapshot {
  meta: SnapshotMeta;
  categories: Category[];
  missing: { key: string; error: string }[];
}
