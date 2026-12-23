export type PatchNotesViewId =
  | 'raids-gold'
  | 'gear-honing'
  | 'gems-builds'
  | 'balance'
  | 'story-activities'
  | 'world-roster'
  | 'events-updates';

export interface PatchNotesArticle {
  id: number;
  title: string;
  titleEn: string;
  pics: number[];
  body: string[];
}

export interface PatchNotesGroup {
  id: PatchNotesViewId;
  title: string;
  titleEn: string;
  articles: PatchNotesArticle[];
}

export interface PatchNotesNavView {
  id: PatchNotesViewId;
  shortLabel: string;
  title: string;
  subtitle: string;
  badge?: string;
  articleCount: number;
}

export type PatchNotesBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'table'; headers: string[]; rows: string[][] };

export type BalanceChangeTag = 'buff' | 'nerf' | 'adjustment';

/** [iconIndex, title, detail, category, tag, label] */
export type PatchNotesBalanceRow = [number, string, string, string, BalanceChangeTag, string];

export interface PatchNotesClassEntry {
  index: number;
  name: string;
  group: string;
  specs: string[];
  summary: string;
  art: string | null;
  rows: PatchNotesBalanceRow[];
}

export interface PatchNotesBalanceData {
  classes: PatchNotesClassEntry[];
  dims: [number, number][];
  ov: [number, number, number, number, string][][];
  banners: Record<string, string>;
  places: Record<string, number[][]>;
  eventLinks: Record<string, [string, string][]>;
  capsEn: string[];
}

export type PatchNotesSearchEntry =
  | {
      kind: 'article';
      id: string;
      viewId: PatchNotesViewId;
      articleId: number;
      groupLabel: string;
      title: string;
      snippet: string;
      keywords: string;
    }
  | {
      kind: 'class';
      id: string;
      viewId: 'balance';
      classIndex: number;
      groupLabel: string;
      title: string;
      snippet: string;
      keywords: string;
    };
