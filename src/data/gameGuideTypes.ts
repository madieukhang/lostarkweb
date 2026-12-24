export type GameGuideCategoryId =
  | 'part2'
  | 'basics'
  | 'progression'
  | 'combat'
  | 'systems'
  | 'contents'
  | 'stronghold'
  | 'community'
  | 'currency';

export interface GameGuideListItem {
  text: string;
  images?: string[];
  subItems?: GameGuideListItem[];
}

export interface GameGuideTableCell {
  isHeader?: boolean;
  text: string;
  colspan?: number;
  rowspan?: number;
  images?: string[];
}

export type GameGuideBlock =
  | { type: 'heading'; level: number; id?: string; text: string }
  | { type: 'p'; text: string }
  | { type: 'note'; text: string }
  | { type: 'image'; src: string }
  | { type: 'list'; ordered: boolean; items: GameGuideListItem[] }
  | { type: 'table'; rows: GameGuideTableCell[][] };

export interface GameGuidePage {
  slug: string;
  title: string;
  krTitle: string;
  isNew: boolean;
  sourceUrl: string;
  updatedAt: string;
  blocks: GameGuideBlock[];
}

export interface GameGuideCategoryData {
  id: GameGuideCategoryId;
  title: string;
  shortLabel: string;
  krTitle: string;
  isNew: boolean;
  pages: GameGuidePage[];
}

export interface GameGuidePageMeta {
  slug: string;
  catId: GameGuideCategoryId;
  title: string;
  krTitle: string;
  isNew: boolean;
  updatedAt: string;
  sourceUrl: string;
  snippet: string;
  keywords: string;
  headingCount: number;
  imageCount: number;
}

export interface GameGuideCategoryMeta {
  id: GameGuideCategoryId;
  title: string;
  shortLabel: string;
  subtitle: string;
  krTitle: string;
  isNew: boolean;
  pageCount: number;
  defaultPageSlug: string;
}

export interface GameGuideImageOverlay {
  dims: [number, number];
  boxes: [number, number, number, number, string][];
}

export type GameGuideOverlayMap = Record<string, GameGuideImageOverlay>;
