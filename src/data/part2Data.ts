export interface Part2Media {
  url: string;
  alt: string;
  caption: string;
  href?: string;
  isVideo?: boolean;
}

export type Part2ViewId =
  | 'overview'
  | 'adventures-classes'
  | 'combat'
  | 'raids-ecosystem'
  | 'progression-roster'
  | 'transition'
  | 'checklist-qol';

export type TransitionSubTabId = 'ilvl' | 'accessories' | 'stone' | 'sidereal';

export interface Part2SectionNavItem {
  id: Part2ViewId;
  shortLabel: string;
  title: string;
  subtitle: string;
  badge?: string;
  keywords: string[];
}

export interface Part2SearchEntry {
  id: string;
  viewId: Part2ViewId;
  anchorId?: string;
  transitionSubTab?: TransitionSubTabId;
  sectionLabel: string;
  title: string;
  snippet: string;
  keywords: string;
}

const LEGACY_SECTION_TO_VIEW: Record<string, Part2ViewId> = {
  overview: 'overview',
  roadmap: 'overview',
  'adventures-classes': 'adventures-classes',
  adventures: 'adventures-classes',
  classes: 'adventures-classes',
  combat: 'combat',
  'raids-ecosystem': 'raids-ecosystem',
  raids: 'raids-ecosystem',
  ecosystem: 'raids-ecosystem',
  'progression-roster': 'progression-roster',
  progression: 'progression-roster',
  roster: 'progression-roster',
  transition: 'transition',
  'checklist-qol': 'checklist-qol',
};

export function resolvePart2ViewId(raw: string | null | undefined): Part2ViewId {
  if (!raw) return 'overview';
  return LEGACY_SECTION_TO_VIEW[raw] ?? 'overview';
}

export const MAXROLL_SOURCE_URL = 'https://maxroll.gg/lost-ark/news/loa-on-winter-2026-summary';

export const PART2_OG_IMAGE = 'https://assets-ng.maxroll.gg/wordpress/Part-2-Featured-Image.webp';

export const PART2_MEDIA: Record<string, Part2Media> = {
  heroBanner: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Part-2-Banner.webp',
    alt: 'Lost Ark Part 2 The Gods Collide Banner',
    caption: 'Key visual chính thức của Lost Ark Part 2: "The Gods Collide" (LOA ON Winter 2026).',
    href: MAXROLL_SOURCE_URL,
  },
  keepImproveChange: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1149-900x506.png',
    alt: 'Keep Improve Change Direction',
    caption: 'Định hướng Keep – Improve – Change cho kỷ nguyên Part 2.',
  },
  pillars: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-073649-900x500.png',
    alt: 'Main Pillars of Part 2',
    caption: '5 trụ cột cốt lõi định hình trải nghiệm Lost Ark Part 2.',
  },
  updateTrailer: {
    url: 'https://img.youtube.com/vi/dyFtFPFze9I/maxresdefault.jpg',
    alt: 'The Gods Collide Update Trailer',
    caption: 'Trailer chính thức "The Gods Collide" — mở ra chuỗi nội dung từ 23/12/2026 đến Hè 2027.',
    href: 'https://youtu.be/dyFtFPFze9I',
    isVideo: true,
  },
  part2Overview: {
    url: 'https://assets-ng.maxroll.gg/wordpress/lost_ark_part_2_featured_image.webp',
    alt: 'Lost Ark Part 2 Overview',
    caption: 'Tổng quan đại tu hệ thống trong bản chuyển giao Part 2.',
    href: MAXROLL_SOURCE_URL,
  },
  newAdventure1: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1151.png',
    alt: 'Sacria and Master of Annihilation',
    caption: 'Mạch truyện Master of Annihilation & lục địa mới Sacria.',
  },
  newAdventure2: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1152.png',
    alt: 'Sea of Aldebaran Islands',
    caption: 'Vùng biển Sea of Aldebaran với 17 hòn đảo mới & Life\'s Breath.',
  },
  newAdventure3: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1153.png',
    alt: 'Sea Fishing and Adventure Tome Part 2',
    caption: 'Horizontal Content: Adventure Tome Part 2, Sea Fishing & Sergatone.',
  },
  tracerTrailer: {
    url: 'https://img.youtube.com/vi/K7u3_xwAAds/maxresdefault.jpg',
    alt: 'New Class Tracer Trailer',
    caption: 'Video giới thiệu class mới Tracer (Global: Sagitta) — Longbow & Crossbow.',
    href: 'https://youtu.be/K7u3_xwAAds',
    isVideo: true,
  },
  combatReorg: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1154-900x497.png',
    alt: 'Combat Systems Reorganization',
    caption: 'Tái cấu trúc Ark Passive, xóa Skill Runes & tinh chỉnh Positional/Mobility.',
  },
  combatUI: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-091445-900x497.png',
    alt: 'New Combat UI',
    caption: 'Giao diện Combat UI mới: tách Shield khỏi HP, highlight Support skill & "Super Save!".',
  },
  raidDifficulties: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1155-897x506.png',
    alt: 'Raid Difficulty Changes',
    caption: 'Hệ thống độ khó Raid mới: Normal → Hard → Master → Nightmare → The First.',
  },
  charnierTrailer: {
    url: 'https://img.youtube.com/vi/Srfi-2vU9Us/maxresdefault.jpg',
    alt: 'Shadow Raid Charnier Trailer',
    caption: 'Teaser Shadow Raid 4-man: Charnier, the Grafting Puppeteer (20/01/2027).',
    href: 'https://youtu.be/Srfi-2vU9Us',
    isVideo: true,
  },
  nitakavera: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1156-900x501.png',
    alt: 'Special Raid Nitakavera',
    caption: 'Special Raid Nitakavera — đèn neon, laser và nhạc EDM (Tháng 4/2027).',
  },
  aiCompanion: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1157-900x492.png',
    alt: 'AI Companion System',
    caption: 'Hệ thống AI Companion với cộng hưởng sức mạnh 2 chiều & 6 bậc grade.',
  },
  ninevehSkin: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Nineveh-Skin-900x506.png',
    alt: 'Nineveh Companion Skin',
    caption: 'Ví dụ Companion Skin của Nineveh được hé lộ tại LOA ON Winter 2026.',
  },
  companionRaids: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1158-900x506.png',
    alt: 'Companion Raids',
    caption: 'Companion Raids: mang tối đa 3 NPC AI (DPS/Support) vào 4-man raid.',
  },
  companionExpedition: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1159-900x506.png',
    alt: 'Companion Expedition',
    caption: 'Companion Expedition (Daily, Roster-wide): leo tầng idle/AFK cả khi offline.',
  },
  adventurersRequest: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1161-900x506.png',
    alt: 'Adventurer Request',
    caption: 'Adventurer\'s Request: thay Chaos Dungeon, Kurzan Front, Chaos Gate, Ebony Cube.',
  },
  goldenCompass: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1162-900x506.png',
    alt: 'Golden Compass',
    caption: 'Golden Compass (Weekly, reset Thứ Tư): mọi content đều cộng tiến độ nổ thưởng.',
  },
  worldBoss: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1163-900x506.png',
    alt: 'World Boss',
    caption: 'World Boss liên server: 5 đội màu đua DPS chung HP, dùng dây móc (wires).',
  },
  guardianFrontier: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1165-900x506.png',
    alt: 'Guardian Frontier',
    caption: 'Guardian Frontier (Weekly, Solo + AI): 3 Guardian biến thể & Leaderboard theo class.',
  },
  peytoMembership: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1167-900x506.png',
    alt: 'Peyto Membership',
    caption: 'Peyto Membership: gom event thành 1 hệ thống tích điểm nâng hạng theo mùa.',
  },
  toypia: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1169-900x506.png',
    alt: 'Toypia Minigames',
    caption: 'Toypia: khu minigame (Tika Tuka, Survival Chess...) vào thẳng từ UI.',
  },
  progression: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1170-900x506.png',
    alt: 'Character Progression Overhaul',
    caption: 'Đại tu Progression 16 slots All-in-One UI: Polishing, Honing, Infusion, Sanctification.',
  },
  onboarding: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1171-900x506.png',
    alt: 'Onboarding and Ark Booster',
    caption: 'Ark Booster (nén story Part 1 còn 5 phút) & loạt nâng cấp QoL toàn diện.',
  },
  godRaid: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-14-36-09-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube-900x506.png',
    alt: 'God Raid Sceptrum Krater The First World',
    caption: 'Teaser God Raid đầu tiên: Krater / Sceptrum, God of Wisdom — giải đua toàn cầu The First: World.',
  },
  landOfSilence: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-14-14-41-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube-900x506.png',
    alt: 'New Continent Land of Silence',
    caption: 'Lục địa mới Land of Silence — vùng đất âm thanh biến mất, khám phá phi tuyến tính.',
  },
  petrania: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-14-18-17-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube-900x506.png',
    alt: 'Petrania Black Mountain',
    caption: 'Hành tinh Hỗn Mang Petrania — chủ đề sinh tồn & khai phá, điểm đặt chân đầu tiên: Black Mountain.',
  },
  personaNexus: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-14-20-54-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube-900x506.png',
    alt: 'Persona Nexus Mode',
    caption: 'Chế độ Persona Nexus — điều khiển AI Companion trong minigame Co-op, Hide & Seek và PvP cân bằng.',
  },
  originClasses: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-14-34-25-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube-900x506.png',
    alt: 'Origin Classes Summer 2027',
    caption: 'Origin Classes (Mùa hè 2027): tiến hóa toàn bộ 31 class / 62 playstyle, gộp Ark Grid Cores.',
  },
  rewardCriteria: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1160-900x506.png',
    alt: 'Reward Criteria Changes Combat Power',
    caption: 'Thay đổi tiêu chí thưởng: từ Item Level sang Combat Power (scale liên tục theo sức mạnh thực).',
  },
  contentSummary: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1166-900x506.png',
    alt: 'Part 2 Daily and Weekly Content Summary',
    caption: 'Tóm tắt cấu trúc vòng lặp Daily & Weekly chính thức của Lost Ark Part 2.',
  },
  toype: {
    url: 'https://assets-ng.maxroll.gg/wordpress/image-1168-900x506.png',
    alt: 'Toype Mascot',
    caption: 'Toype — sinh vật ma thuật của gia tộc Vedice, giao tiếp cảm xúc qua màu sắc.',
  },
  cashShop: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-14-08-50-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube-900x506.png',
    alt: 'F4 Cash Shop and Prestige System',
    caption: 'Đại tu F4 Cash Shop, hệ thống Prestige Grade (từ 30/12/2026) & gói Arke\'s Blessing.',
  },
  winterEvents: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-14-50-32-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube-900x506.png',
    alt: 'Winter Events and Cosmetics',
    caption: 'Chuỗi sự kiện Mùa Đông: Tracer Event (Combat Power), Shadow Raid 3 Contest, Peyto Festival & Fishing Events.',
  },
  mythSkins: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-20-50-57-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube.png',
    alt: 'Myth Legendary Skins',
    caption: 'Bộ Legendary Skin mới "Myth" kèm biến thể hiếm "Illusion Myth" (hiệu ứng ánh sáng/particles).',
  },
  arkPassRevamp: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-15-02-45-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube-900x506.png',
    alt: 'Ark Pass Revamp Aldebaran Adventure Merchant',
    caption: 'Ark Pass được làm lại thành "Aldebaran Adventure Merchant" — linh hoạt chọn quà & vượt mốc Lv.30.',
  },
  qaSection: {
    url: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-at-15-09-24-%EA%B3%B5%EC%8B%9DLive-2026-%EB%A1%9C%EC%8A%A4%ED%8A%B8%EC%95%84%ED%81%AC-%EC%9C%88%ED%84%B0-%EC%87%BC%EC%BC%80%EC%9D%B4%EC%8A%A4-_-LOST-ARK-WINTER-SHOWCASE-YouTube-900x506.png',
    alt: 'LOA ON Winter 2026 Q&A Section',
    caption: 'Phiên Q&A trực tiếp của Director về Honor System, Balance, Support, Ark Grid, 2 Gold Raids & PvP.',
  },
};

export const PART2_NAV_SECTIONS: Part2SectionNavItem[] = [
  {
    id: 'overview',
    shortLabel: 'Tổng quan',
    title: '1. Tổng quan & Lộ trình',
    subtitle: 'Keep–Improve–Change, Timeline & Teasers',
    badge: '2026–27',
    keywords: [
      'Keep', 'Improve', 'Change', 'Happy Byung-tak Land', 'Solo Play', 'Advanced Combat', 'New Adventures',
      '23/12/2026', '20/01/2027', 'Origin Class', 'Krater', 'Sceptrum', 'The First: World', 'Land of Silence', 'Petrania', 'Black Mountain', 'Persona Nexus', 'Astrogems',
    ],
  },
  {
    id: 'adventures-classes',
    shortLabel: 'Tracer & Map',
    title: '2. Phiêu lưu & Tracer',
    subtitle: 'Sacria, Sea Fishing, Tracer & Sharpshooter',
    badge: 'NEW',
    keywords: [
      'Master of Annihilation', 'Sacria', 'Basilio', 'Sea of Aldebaran', '17 đảo', 'Life\'s Breath', 'Whale Shark', 'Sea Fishing', 'Sergatone',
      'Tracer', 'Sagitta', 'Sharpshooter', 'Celestial Bow', 'Quasar Protocol', 'Gungnir', 'Draw Action', 'Overdraw', 'Silverhawk',
    ],
  },
  {
    id: 'combat',
    shortLabel: 'Combat',
    title: '3. Combat, UI & Meta',
    subtitle: 'Ark Passive, Skill Runes, UI mới & Meta',
    keywords: [
      'Ark Passive', 'Skill Runes', 'Wealth', 'Galewind', 'Adrenaline', 'Magick Stream',
      'Stand Up', 'Spacebar', 'Super Save', 'Back Attack', 'Front Attack', 'Swiftness',
    ],
  },
  {
    id: 'raids-ecosystem',
    shortLabel: 'Raids & AI',
    title: '4. Raids & AI / Daily',
    subtitle: 'Charnier, God Raid, AI Companion & Toype',
    keywords: [
      'Charnier', 'Grafting Puppeteer', 'Thread Cutting', 'Wire Judgment', 'Wire Intercept', 'Nitakavera', 'EDM', 'Krater', 'Sceptrum', 'God of Wisdom', 'Nightmare', 'Master',
      'AI Companion', 'Nineveh', 'Expedition', 'Guardian Frontier', 'Adventurer\'s Request', 'dispatch', 'World Boss', 'Golden Compass', 'Peyto', 'Toypia', 'Toype', 'Vedice', 'Life Skills', 'Trade Skill Points', 'Combat Power', 'Reward Criteria',
    ],
  },
  {
    id: 'progression-roster',
    shortLabel: '16 Slots',
    title: '5. 16 Slots & Main/Alt',
    subtitle: 'Honing, Sanctification, Gems & 1 Main vs 6 Alt',
    keywords: [
      'Polishing', 'Refining', 'Conversion Stones', 'Flash', 'Slot-based Honing', 'Belt', 'Magick Infusion', 'Phase', 'Sanctification', 'Scripture', 'destroy', 'Gem', 'Lv.11', 'Lv.12', 'Radiant', 'Engraving', 'Cards',
      'Main', 'Alt', 'Roster', 'rat alt', 'gatekeeping', 'gold earner', 'bound gold', 'unbound gold', 'same-class',
    ],
  },
  {
    id: 'transition',
    shortLabel: 'Converter',
    title: '6. Quy đổi & Converter',
    subtitle: 'Gear Converter, Acc 67+, Stone & Sidereal',
    badge: 'TOOL',
    keywords: [
      'Converter', 'Item Level', '1770', '1785', '1815', 'Quality 67', 'Magic Infusion Scrolls',
      'Luminous Gem Shards', 'Bracelet', 'Insignia Scroll', 'Ability Stone', '9/7', '10/10', 'Sidereal', 'Elgic', 'Ella',
    ],
  },
  {
    id: 'checklist-qol',
    shortLabel: 'Checklist',
    title: '7. Checklist & QoL',
    subtitle: 'Checklist, QoL, Cash Shop, Skins & Q&A',
    badge: '10 mục',
    keywords: [
      'Checklist', 'T3 Gem', 'Bloodstones', 'Sand of Trial', 'Haal\'s Hourglass', 'Legendary Books',
      'Party Finder', 'Auto-join', 'Ark Booster', 'Skin Dyeing', 'DLSS 4.5', 'loading', '46%', 'Stronghold', 'Pet',
      'Cash Shop', 'F4', 'Prestige', 'Arke\'s Blessing', 'Azena', 'Ark Pass', 'Aldebaran Adventure Merchant', 'Myth', 'Illusion Myth', 'Winter Events', 'Q&A', 'Honor System', '2 Gold Raids',
    ],
  },
];

// SECTION 1
export const HERO_BADGES = [
  { label: 'KR Launch: 23/12/2026', tone: 'gold' as const },
  { label: 'Charnier: 20/01/2027', tone: 'crimson' as const },
  { label: 'Global Transition Guide', tone: 'cyan' as const },
];

export const KIC_CARDS = [
  {
    key: 'Keep',
    subtitle: 'Giữ vững thế mạnh cốt lõi',
    tone: 'emerald' as const,
    body: 'Giữ chất lượng cốt truyện nhưng đẩy nhanh tiến độ ra mắt story.',
    tags: ['Story Quality', 'Faster Cadence'],
  },
  {
    key: 'Improve',
    subtitle: 'Nâng cấp chiều sâu trải nghiệm',
    tone: 'cyan' as const,
    body: 'Nâng sự đa dạng gimmick trong raid; cải thiện dần các class có lối chơi na ná nhau (tránh gây sốc meta).',
    tags: ['Raid Gimmick', 'Class Identity'],
  },
  {
    key: 'Change',
    subtitle: 'Đại tu cấu trúc hệ thống',
    tone: 'gold' as const,
    body: 'Đại tu progression cho dễ hiểu, cải thiện economy để tiêu gold thấy xứng đáng, đẩy mạnh horizontal content để game không thành "raid simulator".',
    tags: ['Progression Overhaul', 'Economy', 'Horizontal Content'],
  },
];

export const FIVE_PILLARS = [
  {
    num: '01',
    title: 'Advanced Combat',
    desc: 'Tinh gọn Ark Passive, xóa Skill Runes rườm rà, nâng độ mượt và khả năng đọc thông tin giao tranh qua Combat UI mới.',
  },
  {
    num: '02',
    title: 'New Adventures',
    desc: 'Mở rộng thế giới tới Sacria, Sea of Aldebaran và hàng loạt horizontal content gắn chặt với mạch truyện thanh tẩy Chaos.',
  },
  {
    num: '03',
    title: 'Intuitiveness & Convenience',
    desc: 'Tất cả 16 ô trang bị quy về 1 UI duy nhất, bỏ bớt tài nguyên thừa, gộp 6 Life Skills thành 1 và đại tu onboarding.',
  },
  {
    num: '04',
    title: 'Solo Play thực thụ',
    desc: 'AI Companion tham chiến tới mức Master, kết hợp Guardian Frontier và Companion Expedition giúp người chơi đơn vẫn đầy đủ trải nghiệm.',
  },
  {
    num: '05',
    title: '"Happy Byung-tak Land"',
    desc: 'Mục tiêu xây dựng cộng đồng thân thiện, hợp tác hơn — giảm gatekeeping, giảm homework nặng nề và tăng động lực tương tác tích cực.',
  },
];

// SECTION 2
export interface RoadmapItem {
  date: string;
  title: string;
  badge: string;
  tone: 'gold' | 'crimson' | 'cyan' | 'emerald' | 'purple';
  summary: string;
  highlights: string[];
}

export const ROADMAP_ITEMS: RoadmapItem[] = [
  {
    date: '23/12/2026 (KR)',
    title: 'Khởi động Part 2',
    badge: 'MAJOR LAUNCH',
    tone: 'gold',
    summary: 'Ngày mở màn kỷ nguyên "The Gods Collide" tại Hàn Quốc với hàng loạt nội dung và đại tu hệ thống.',
    highlights: [
      'Story Master of Annihilation, lục địa Sacria, vùng biển Sea of Aldebaran (17 đảo mới).',
      'Class mới Tracer (Global: Sagitta) + rework Sharpshooter.',
      'Đại tu Combat / Progression, ra mắt AI Companion, Adventurer\'s Request, Guardian Frontier Season 1.',
    ],
  },
  {
    date: '20/01/2027 (KR)',
    title: 'Shadow Raid: Charnier, the Grafting Puppeteer',
    badge: 'SHADOW RAID',
    tone: 'crimson',
    summary: '4-man Shadow Raid mới mở khóa vòng lặp trang bị endgame của Part 2.',
    highlights: [
      'Rơi Tier 5 Accessories cho slot mới.',
      'Rơi Scripture phục vụ hệ thống Sanctification (7 ô kính màu).',
    ],
  },
  {
    date: 'Tháng 2/2027 (KR)',
    title: 'Sergatone & Ranking',
    badge: 'CONTENT & SKIN',
    tone: 'cyan',
    summary: 'Mở rộng nhánh điều tra bí mật và cạnh tranh bảng xếp hạng theo từng lối chơi.',
    highlights: [
      'Mở nhánh collectible Sergatone (truy quét tổ chức bí mật đối lập phe Dawn).',
      'Mở bảng xếp hạng Guardian Frontier theo Class Engraving / Playstyle.',
      'Ra mắt skin chủ đề Sergatone / Inquisitor.',
    ],
  },
  {
    date: 'Tháng 3/2027 (KR)',
    title: 'Season 2',
    badge: 'SEASONAL',
    tone: 'emerald',
    summary: 'Cập nhật chu kỳ mùa thứ 2 cho các hoạt động lõi mới của Part 2.',
    highlights: [
      'Guardian Frontier Season 2 & Peyto Members Season 2.',
      'Thêm AI Companion mới và các Adventure Islands mới.',
    ],
  },
  {
    date: 'Tháng 4/2027 (KR)',
    title: 'Special Raid: Nitakavera',
    badge: 'EVENT RAID',
    tone: 'purple',
    summary: 'Mid-rank event raid tách khỏi main story để đội ngũ dev thử nghiệm cơ chế sáng tạo.',
    highlights: [
      'Phong cách thị giác đèn neon, laser kết hợp nhịp nhạc EDM.',
      'Tách biệt hoàn toàn khỏi tuyến cốt truyện chính.',
    ],
  },
  {
    date: 'Mùa hè 2027',
    title: 'Origin Class & God Raid: Krater (The First: World)',
    badge: 'GLOBAL SYNC',
    tone: 'gold',
    summary: 'Cột mốc lớn nhất năm 2027 với cuộc đại tu class toàn diện và raid toàn cầu đồng bộ.',
    highlights: [
      'Tái cấu trúc toàn bộ 31 class / 62 playstyle bằng Origin Class (gộp Ark Grid Cores vào Ark Passive, thêm skill mới / đổi cấu trúc Identity; giữ nguyên Astrogems và sẽ điều chỉnh bớt rườm rà sau).',
      'Ra mắt God Raid đầu tiên (Krater) phát hành đồng bộ toàn cầu cho giải đua The First: World (siết chặt chống pilot / account sharing).',
    ],
  },
  {
    date: 'Hậu Hè 2027 (Teaser)',
    title: 'Chân trời mới: Land of Silence, Petrania & Persona Nexus',
    badge: 'TEASER',
    tone: 'cyan',
    summary: 'Định hướng dài hạn mở rộng sang khám phá phi tuyến tính và chế độ nhập vai NPC.',
    highlights: [
      'Lục địa khám phá phi tuyến tính Land of Silence.',
      'Hành tinh Hỗn Mang Petrania (sinh tồn & khai phá).',
      'Chế độ Persona Nexus (đeo mặt nạ hóa thân thành NPC đánh Co-op và PvP mới).',
    ],
  },
];

// SECTION 3
export const ADVENTURE_ITEMS = [
  {
    title: 'Master of Annihilation',
    tag: 'Main Story',
    accent: 'gold' as const,
    desc: 'Tuyến truyện nối Part 1 → Part 2 (kế thừa danh hiệu Sidereal & vũ khí Decimation của Shandi), gắn trực tiếp với hệ thống AI Companion.',
  },
  {
    title: 'Sacria',
    tag: 'New Continent',
    accent: 'cyan' as const,
    desc: 'Lục địa mới, nội chiến giữa phe Dawn và Dusk, gặp trực tiếp Basilio.',
  },
  {
    title: 'Sea of Aldebaran & 17 đảo mới',
    tag: 'Sailing & Islands',
    accent: 'cyan' as const,
    desc: 'Có đảo cốt truyện cảm xúc và đảo nhẹ nhàng; 4 Adventure Islands mới (các Adventure Islands cũ của Part 1 chuyển sang đánh Solo).',
  },
  {
    title: 'Life\'s Breath',
    tag: 'Collectible',
    accent: 'emerald' as const,
    desc: 'Collectible mới thay thế Island Soul, gắn trực tiếp với mạch truyện thanh tẩy Chaos.',
  },
  {
    title: 'Adventure Tome Part 2',
    tag: 'Journal',
    accent: 'gold' as const,
    desc: 'Nhật ký hành trình thế hệ mới, chuyển Vista thành Landscape có thể chụp selfie cùng avatar.',
  },
  {
    title: 'Sea Fishing',
    tag: 'Unique Title',
    accent: 'emerald' as const,
    desc: 'Lái tàu ra khơi câu cá vào bộ sưu tập; người câu con cá to nhất toàn server giữ danh hiệu Relic độc nhất "Whale Shark" (chuyển chủ nếu bị phá kỷ lục).',
  },
  {
    title: 'Sergatone',
    tag: 'Tháng 2/2027',
    accent: 'crimson' as const,
    desc: 'Điều tra và truy quét tổ chức bí mật liên quan Twilight Priests / phe Dusk.',
  },
];

// SECTION 4
export interface ClassTabContent {
  id: string;
  label: string;
  badge: string;
  statFocus: string;
  playstyle: string;
  tone: 'cyan' | 'gold' | 'emerald';
  summary: string;
  bullets: string[];
  strengths: string[];
  considerations: string[];
}

export const TRACER_INTRO = {
  name: 'Tracer (Global: Sagitta)',
  tagline: 'Gender-unlock nữ của Sharpshooter — Pure Ranged Archer',
  highlights: [
    'Bỏ hoàn toàn cận chiến và chim Silverhawk, thuần xạ thủ tầm xa (pure ranged archer) với độ cơ động cao.',
    'Sử dụng song vũ khí Longbow & Crossbow linh hoạt theo từng combat style.',
    'Cơ chế mới Draw Action (kéo-thả dây cung có UI căn lực riêng), xoay quanh Identity skill Gungnir.',
  ],
};

export const CLASS_TABS: ClassTabContent[] = [
  {
    id: 'celestial-bow',
    label: 'Tracer: Celestial Bow (Spec)',
    badge: 'Extreme Burst',
    statFocus: 'Specialization',
    playstyle: 'Longbow • High Risk – High Reward',
    tone: 'cyan',
    summary: 'Tập trung Longbow + kéo cung đạt Overdraw Gungnir (ánh sáng xanh), chiếm 40–50% tổng DPS — lối chơi extreme burst, high risk – high reward.',
    bullets: [
      'Xoay quanh thao tác Draw Action với UI căn lực riêng để kích hoạt Overdraw Gungnir.',
      'Dồn sát thương khổng lồ vào một cửa sổ burst duy nhất (40–50% tổng DPS từ Gungnir).',
      'Hưởng lợi cực mạnh từ việc xóa Skill Runes (không còn đánh đổi Wealth vs Galewind) và Adrenaline 20s.',
    ],
    strengths: ['Trần DPS burst đỉnh cao theo cửa sổ buff', 'Hiệu ứng ánh sáng xanh & cảm giác kéo cung đã tay'],
    considerations: ['Phạt nặng nếu miss hoặc boss phase khi đang sạc Overdraw', 'Cần đọc mech tốt để giữ nhịp Gungnir'],
  },
  {
    id: 'quasar-protocol',
    label: 'Tracer: Quasar Protocol (Swift)',
    badge: 'Consistent DPS',
    statFocus: 'Swiftness',
    playstyle: 'Crossbow • Rapid-Fire',
    tone: 'gold',
    summary: 'Tập trung Crossbow chuyển hóa thành bộ Quasar skills, xả mưa tên rapid-fire liên tục — consistent DPS, thân thiện, dễ bám boss cơ động.',
    bullets: [
      'Crossbow biến đổi thành bộ Quasar skills tốc độ cao.',
      'Xả mưa tên rapid-fire ổn định liên tục, ít lệ thuộc vào một đòn đánh duy nhất.',
      'Rất hợp với môi trường boss cơ động cao và người chơi mới muốn làm quen Tracer.',
    ],
    strengths: ['Sát thương đều, sàn DPS ổn định', 'Bám boss tốt, thao tác thân thiện'],
    considerations: ['Cần giữ uptime liên tục & quản lý Spacebar kỷ luật hơn do Swiftness không còn giảm CD dodge'],
  },
  {
    id: 'sharpshooter-rework',
    label: 'Sharpshooter Rework (23/12)',
    badge: 'Hybrid Identity',
    statFocus: 'Crit / Spec / Swift',
    playstyle: 'Bow + Melee + Silverhawk',
    tone: 'emerald',
    summary: 'Cải thiện song hành để giữ bản sắc hybrid (cung + cận chiến + Silverhawk), hưởng lợi lớn từ việc xóa Skill Runes, tăng Mana & Adrenaline 20s, và sẽ tiếp tục lột xác ở Origin Class (Hè 2027).',
    bullets: [
      'Phân tách rõ bản sắc hybrid (cung + cận chiến + Silverhawk) so với thuần cung tầm xa của Tracer.',
      'Hưởng lợi trực tiếp từ gộp Wealth/Galewind/Damage vào skill & Gem.',
      'Tăng Mana Pool, Mana Regen & Adrenaline 20s giúp rotation mượt hơn rõ rệt.',
      'Sẽ tiếp tục được tái cấu trúc sâu hơn trong bản Origin Class (Mùa hè 2027).',
    ],
    strengths: ['Không bị Tracer "ăn thịt" bản sắc gameplay', 'Hưởng lợi lớn từ đợt đơn giản hóa Combat System 23/12'],
    considerations: ['Cần theo dõi thêm chi tiết Origin Class vào Hè 2027 để chốt hướng build dài hạn'],
  },
];

// SECTION 5
export const COMBAT_CHANGES = [
  {
    title: 'Ark Passive tinh gọn',
    tag: 'SYSTEM',
    tone: 'gold' as const,
    desc: 'Xóa tab Evolution, Leap và Karma; chỉ còn chọn Combat Style và chỉnh stats (Crit, Specialization, Swiftness, Prowess — xóa Domination / Endurance / Expertise).',
  },
  {
    title: 'Xóa Skill Runes',
    tag: 'MASSIVE',
    tone: 'cyan' as const,
    desc: 'Wealth, Focus, Damage gộp thẳng vào skill; Overwhelm vào Damage Gem, Galewind vào Cooldown Gem; xóa hoàn toàn utility runes (Quick Recharge, Conviction/Judgment).',
  },
  {
    title: 'Buff & Battle Items kéo dài',
    tag: 'QOL / DPS',
    tone: 'emerald' as const,
    desc: 'Class Synergy kéo dài 1.5–2x; Adrenaline & Magick Stream lên 20 giây; Dark Grenade & Corrosive Bomb stack thời gian tới 60 giây.',
  },
  {
    title: 'Mana & Positional Rebalance',
    tag: 'BALANCE',
    tone: 'gold' as const,
    desc: 'Tăng Mana Pool, Mana Regen, buff Quick Prep tripod. Bỏ bonus Crit Rate của Back Attack; giảm bonus damage Front Attack từ 20% → 10% (rebalance bù vào sát thương gốc skill).',
  },
  {
    title: 'Mobility & Stand Up',
    tag: 'SURVIVAL',
    tone: 'crimson' as const,
    desc: 'Swiftness không còn giảm CD Spacebar và Stand Up; CD mặc định của Stand Up giảm từ 30s → 22s.',
  },
  {
    title: 'Combat UI thế hệ mới',
    tag: 'UI / UX',
    tone: 'cyan' as const,
    desc: 'Thanh Shield không che HP bar; tách riêng Party Buff và tự-buff; highlight skill Support khi boss thiếu Brand hoặc team thiếu Attack Power buff; đánh dấu đồng đội thấp máu kèm thông báo "Super Save!" khi cứu kịp.',
  },
];

export const COMBAT_META_IMPACT = [
  {
    change: 'Xóa Skill Runes',
    impact: 'Buff Spec/Gauge & cast chậm (hết cảnh chọn Wealth bỏ Galewind); Piano/Spam mất RNG Quick Recharge nhưng ổn định hơn nhờ buff Mana.',
    winners: 'Spec/Gauge & Cast chậm',
    watchout: 'Piano/Spam (hết RNG Quick Recharge)',
  },
  {
    change: 'Bỏ Crit Back / giảm Front',
    impact: 'Nâng sàn (floor) cho Positional/Entropy classes; Back Attacker cần tính lại ngưỡng Crit Rate & Crit Synergy.',
    winners: 'Positional / Entropy floor',
    watchout: 'Back Attacker (tính lại Crit Rate)',
  },
  {
    change: 'Đơn giản hóa Ark Passive',
    impact: 'Balance nhanh, xóa bẫy cân bằng chéo; giảm nhẹ đất cho build dị.',
    winners: 'Meta balance & người chơi mới',
    watchout: 'Off-meta / build dị',
  },
  {
    change: 'Tách Swiftness khỏi Spacebar/Stand Up',
    impact: 'Buff sinh tồn cực lớn cho class chậm / Full Spec (Stand Up 22s); class Full Swift / Support phải quản lý Spacebar kỷ luật hơn.',
    winners: 'Class chậm / Full Spec',
    watchout: 'Full Swift / Support',
  },
];

// SECTION 6
export const RAID_DIFFICULTIES = [
  { name: 'Normal', mode: 'Solo-only', reward: 'Bound mats (nhập môn)', tone: 'emerald' as const },
  { name: 'Hard', mode: 'Solo AI hoặc Party', reward: 'Tương đương Normal hiện tại (AI chủ yếu bound)', tone: 'cyan' as const },
  { name: 'Master', mode: 'Tối đa cho AI Companion', reward: 'AI Companion rơi chủ yếu nguyên liệu bound', tone: 'gold' as const },
  { name: 'Nightmare', mode: 'Thuần Party', reward: 'Unbound & endgame đỉnh cao', tone: 'crimson' as const },
  { name: 'The First', mode: 'Sự kiện đặc biệt', reward: 'Giải đua toàn cầu & danh hiệu độc bản', tone: 'purple' as const },
];

export const CHARNIER_ENTRY = [
  { diff: 'Normal', ilvl: 1740, mode: 'Solo-only', tone: 'emerald' as const },
  { diff: 'Hard', ilvl: 1765, mode: 'Solo AI / Party', tone: 'cyan' as const },
  { diff: 'Master', ilvl: 1790, mode: 'Max AI Companion', tone: 'gold' as const },
  { diff: 'Nightmare', ilvl: 1815, mode: 'Thuần Party', tone: 'crimson' as const },
];

// SECTION 7
export const ECOSYSTEM_CARDS = [
  {
    id: 'ai-companion',
    title: 'AI Companion & Companion Raids',
    cadence: 'Core System',
    tone: 'cyan' as const,
    mediaKey: 'aiCompanion',
    summary: 'Cày thiện cảm qua Adventurer\'s Request để chiêu mộ NPC (6 bậc grade, từ Epic trở lên được đi raid).',
    bullets: [
      'Cộng hưởng sức mạnh 2 chiều: bạn tăng Combat Power → bot tăng damage; nâng level bot → bạn nhận stat (VD: +0.10% Base Attack Power).',
      'Chọn tối đa 3 bot (DPS/Support) vào 4-man raid; bot tự làm mech / Counter.',
      'Bấm tay hoặc auto-cast Awakening; xem DPS của bot ngay trong Combat Analyzer.',
      'Hỗ trợ Companion Skins (VD: Nineveh).',
    ],
  },
  {
    id: 'companion-expedition',
    title: 'Companion Expedition',
    cadence: 'Daily • Roster-wide',
    tone: 'emerald' as const,
    mediaKey: 'companionExpedition',
    summary: 'Chế độ idle/AFK cho bot tự leo tầng kiếm tài nguyên và lên cấp ngay cả khi offline.',
    bullets: [
      'Hoạt động tự động xuyên suốt cả lúc không online.',
      'Mốc phần thưởng scale trực tiếp theo Combat Power.',
    ],
  },
  {
    id: 'guardian-frontier',
    title: 'Guardian Frontier',
    cadence: 'Weekly • Per-Char • Solo + AI',
    tone: 'crimson' as const,
    mediaKey: 'guardianFrontier',
    summary: 'Đấu trường yêu cầu tăng trưởng cao nhất game. Season 1: 23/12/2026 – 17/03/2027.',
    bullets: [
      'Mỗi mùa đánh 3 Guardian biến thể đặc biệt; clear càng nhanh mở stage càng cao.',
      '3 nhánh thưởng: First-Clear, Weekly Record (chỉ cần đánh 1 lần/tuần), Leaderboard.',
      'Leaderboard chia theo từng Class Engraving / Playstyle (mở Tháng 2/2027).',
    ],
  },
  {
    id: 'adventurers-request',
    title: 'Adventurer\'s Request',
    cadence: 'Daily • Per-Char',
    tone: 'gold' as const,
    mediaKey: 'adventurersRequest',
    summary: 'Thay thế hoàn toàn Chaos Dungeon, Kurzan Front, Chaos Gate và Ebony Cube.',
    bullets: [
      '5 lần/ngày ngay trên world map, đồng thời tăng reputation mở NPC AI Companion.',
      'Làm xong 5 lần trên 1 char được trả một ít gold để instant dispatch toàn bộ dàn alt.',
    ],
  },
  {
    id: 'world-boss',
    title: 'World Boss',
    cadence: 'Weekly • Roster-wide',
    tone: 'cyan' as const,
    mediaKey: 'worldBoss',
    summary: 'Thay Field Boss; đánh liên server / liên kênh chung HP.',
    bullets: [
      'Chia ngẫu nhiên 5 đội màu đua DPS (chỉ cần đội cùng màu thắng ở kênh khác vẫn có bonus reward).',
      '16 khung giờ mỗi tuần (Thứ 6 / Chủ Nhật / Thứ 3).',
      'Có cơ chế dây móc (wires) di chuyển trong trận.',
    ],
  },
  {
    id: 'golden-compass',
    title: 'Golden Compass',
    cadence: 'Weekly • Reset Thứ Tư',
    tone: 'gold' as const,
    mediaKey: 'goldenCompass',
    summary: 'Hệ thống tích điểm thưởng hàng tuần gộp từ mọi hoạt động.',
    bullets: [
      'Mọi content đều cộng tiến độ vào Golden Compass.',
      'Chơi càng nhiều càng mở nhiều ô chọn thưởng và có tỷ lệ nổ thưởng enhanced.',
    ],
  },
  {
    id: 'peyto-toypia',
    title: 'Peyto Membership & Toypia',
    cadence: 'Seasonal • Event Hub',
    tone: 'emerald' as const,
    mediaKey: 'peytoMembership',
    summary: 'Gom toàn bộ event thành 1 hệ thống tích điểm nâng hạng theo mùa.',
    bullets: [
      'Tích hợp khu minigame Toypia (Tika Tuka, Survival Chess...) vào thẳng từ UI.',
      'Không cần chạy lòng vòng qua đảo event.',
    ],
  },
  {
    id: 'life-skills',
    title: 'Life Skills gộp 6 thành 1',
    cadence: 'Max Lv.100',
    tone: 'gold' as const,
    summary: 'Xóa bỏ sự rời rạc giữa 6 nghề sinh hoạt cũ.',
    bullets: [
      'Gộp 6 nghề thành 1 hệ thống chung tối đa Lv.100.',
      'Xóa hoàn toàn Trade Tools.',
      'Gom tài nguyên thành Trade Skill Points — làm nghề nào cũng craft được mọi thứ kể cả Fusion Mats.',
    ],
  },
];

// SECTION 8
export const PROGRESSION_ITEMS = [
  {
    title: 'Polishing (Refining)',
    badge: '100% Thành công',
    tone: 'emerald' as const,
    desc: 'Nhặt thẳng đồ (không craft, không trade/destroy). Dùng đồ trùng (duped drops) Polish tối đa 5 cấp (100% thành công, mỗi cấp +5 ilvl).',
    detail: 'Đồ Ancient mở tối đa 5 dòng option, dùng Conversion Stones reroll kèm cơ chế pity Flash (khóa vĩnh viễn dòng ở mức max dù reroll tiếp).',
  },
  {
    title: 'Slot-based Honing (8 ô bên trái)',
    badge: 'Không mất cấp khi đổi đồ',
    tone: 'gold' as const,
    desc: 'Đập vào ô (Weapon, Vambraces, 6 Armor), tách khỏi Item Level, giữ nguyên cấp Honing & Artisan\'s Energy khi thay đồ mới (riêng Belt đập từ 0).',
    detail: 'Xóa Advanced Honing, Special Honing, Quality, XP/Shards, Leapstones. Tỷ lệ cơ bản khởi điểm ngay ở mức tối đa.',
  },
  {
    title: 'Magick Infusion (8 ô bên phải)',
    badge: '6 Acc + Halidom + Sigil',
    tone: 'cyan' as const,
    desc: 'Áp dụng cho 6 Accessories + Halidom + Sigil theo cơ chế 2 lớp thân thiện.',
    detail: '(1) Roll 3 dòng option (xấu được giữ bộ cũ, tự đổi stat DPS/Support), (2) Thanh Phase (mọi lần bấm đều tích điểm lên Phase khuếch đại toàn bộ stat đang lưu).',
  },
  {
    title: 'Sanctification (Gold Sink)',
    badge: 'CẢNH BÁO VỠ ĐỒ',
    tone: 'crimson' as const,
    desc: 'Lắp Scripture từ Shadow Raid Charnier. Giao diện 7 ô kính màu: cần 4 lần thành công để kích hoạt (cộng chỉ số thẳng như Boss Damage).',
    detail: 'Ở bậc cao nếu fail 4 lần liên tiếp = vỡ đồ (destroy), đổi lại thành phẩm bậc cao trade được trên Market.',
  },
  {
    title: 'Roster-wide Skill Gems',
    badge: 'Trần Lv.11 / Lv.12',
    tone: 'gold' as const,
    desc: 'Bỏ phân biệt Damage/CD Gem; gem tradeable dùng chung cả roster (bound gem gắn trên chủ).',
    detail: 'Mở trần Lv.11 / Lv.1 Radiant (ghép 3 viên Lv.10 Brilliant) và Lv.12 / Lv.2 Radiant (ghép 2 viên Lv.11).',
  },
  {
    title: 'Engraving Slot Upgrade (Thay Ability Stone)',
    badge: '100% Thành công',
    tone: 'emerald' as const,
    desc: 'Nâng thẳng từng ô Engraving (tối đa Lv.7, 100% thành công).',
    detail: 'Mặc định mọi Engraving bắt đầu từ Relic Lv.0 (sách Legendary vô dụng, sách Relic giữ nguyên 100%).',
  },
  {
    title: 'Cards tự động',
    badge: 'Auto-Equip',
    tone: 'cyan' as const,
    desc: 'Không cần lắp bộ thủ công; game tự kích hoạt hiệu ứng mạnh nhất theo bộ sưu tập & hệ khắc chế boss.',
    detail: 'Loại bỏ hoàn toàn lỗi quên đổi bộ thẻ khi chuyển raid hoặc giữa DPS/Support.',
  },
];

// SECTION 9
export const ROSTER_TABS = [
  {
    id: 'one-main',
    label: '1 Main (Main-only)',
    subtitle: 'Trải nghiệm nhẹ nhàng, tối ưu cho người chơi tập trung 1 nhân vật',
    tone: 'cyan' as const,
    points: [
      'Hết gatekeeping nhờ AI Companion đi được tới độ khó Master.',
      'Không tốn gold để dispatch alt mỗi ngày.',
      'Hưởng lợi lớn khi phần thưởng dịch chuyển sang Roster-wide (World Boss, Companion Expedition, Golden Compass) và rút gọn còn 2 gold raid/tuần.',
      'Dồn toàn lực tài nguyên lên Gem Lv.11–12 Radiant mà không bị phân tán.',
    ],
  },
  {
    id: 'six-alt',
    label: '6 Alt (Full Roster)',
    subtitle: 'Vẫn giữ lợi thế kinh tế & tiến độ nhưng giảm cực mạnh homework',
    tone: 'gold' as const,
    points: [
      'Cắt mạnh daily homework nhờ Adventurer\'s Request instant dispatch (làm 1 char, trả ít gold xong hết alt).',
      'Xóa "thuế gem" & khai tử same-class roster nhờ Roster-wide Skill Gems.',
      'Thả rat alt đi AI Companion tự nuôi nhẹ nhàng không áp lực lobby.',
      'Vẫn giữ lợi thế tích Golden Compass nhanh, farm unbound gold từ party raid (6 gold earners + char thứ 7 trở đi nhận bound gold) và thưởng per-char từ Guardian Frontier / Paradise.',
    ],
  },
];

export const ROSTER_COMPARE_ROWS = [
  { aspect: 'Daily Homework', main: 'Rất nhẹ (5 request/ngày)', alt: 'Giảm mạnh nhờ instant dispatch bằng gold' },
  { aspect: 'Gold Raid / Tuần', main: 'Rút gọn còn 2 gold raid/tuần', alt: '6 gold earners (unbound nếu Party), char 7+ nhận bound gold' },
  { aspect: 'Gatekeeping', main: 'Hết cảnh chờ lobby tới Master nhờ AI', alt: 'Rat alt tự nuôi với AI Companion' },
  { aspect: 'Chi phí Gem', main: 'Dồn toàn lực lên Lv.11–12 Radiant', alt: 'Xóa "thuế gem" & same-class roster nhờ Roster-wide' },
  { aspect: 'Thưởng Per-Char', main: '1 bộ Guardian Frontier / Paradise', alt: 'Lợi thế nhân bản thưởng Guardian Frontier / Paradise & tích Golden Compass' },
];

// SECTION 10: GLOBAL TRANSITION TABLES (04/12/2026)
export interface RoundingTableRow {
  tier: string;
  range: string;
  result: string;
  newIlvl: string;
  highlight?: boolean;
}

export const T1_T4_ROUNDING_TABLE: RoundingTableRow[] = [
  { tier: 'T1', range: '>50 – 250', result: 'Uncommon / Rare / Epic / Legendary', newIlvl: '100 / 150 / 200 / 250' },
  { tier: 'T2', range: '>250 – 1000', result: 'Uncommon → Relic', newIlvl: '600 / 700 / 800 / 900 / 1000' },
  { tier: 'T3', range: '>1000 – 1600', result: 'Uncommon → Relic', newIlvl: '1200 / 1300 / 1400 / 1500 / 1600' },
  { tier: 'T4', range: '>1600 – 1675', result: 'Uncommon Lv.0', newIlvl: '1675' },
  { tier: 'T4', range: '>1675 – 1695', result: 'Uncommon Lv.1–4', newIlvl: '1680 – 1695' },
  { tier: 'T4', range: '>1695 – 1720', result: 'Rare Lv.0–4', newIlvl: '1700 – 1720' },
  { tier: 'T4', range: '>1720 – 1745', result: 'Epic Lv.0–4', newIlvl: '1725 – 1745' },
  { tier: 'T4', range: '>1745 – 1770', result: 'Legendary Lv.0–4', newIlvl: '1750 – 1770' },
  { tier: 'T4', range: '>1770 – 1775', result: 'Relic Lv.2', newIlvl: '1785', highlight: true },
  { tier: 'T4', range: '>1775 – 1780', result: 'Relic Lv.3', newIlvl: '1790', highlight: true },
  { tier: 'T4', range: '>1780 – 1785', result: 'Relic Lv.4', newIlvl: '1795', highlight: true },
  { tier: 'T4', range: '>1785 – 1790', result: 'Ancient Lv.0', newIlvl: '1800', highlight: true },
  { tier: 'T4', range: '>1790 – 1795', result: 'Ancient Lv.2', newIlvl: '1810', highlight: true },
  { tier: 'T4', range: '>1795 – 1800', result: 'Ancient Lv.3', newIlvl: '1815', highlight: true },
];

export const ACCESSORY_CONVERSION_ROWS = [
  { group: 'T4 Ancient — DPS Neck / Ear / Ring & Sup Neck / Ring', rolls: 'H / H / H', grade: 'Grade 1', note: 'Tính cả dòng thứ 3' },
  { group: 'T4 Ancient — DPS Neck / Ear / Ring & Sup Neck / Ring', rolls: 'H / H / M', grade: 'Grade 2', note: 'Tính cả dòng thứ 3' },
  { group: 'T4 Ancient — DPS Neck / Ear / Ring & Sup Neck / Ring', rolls: 'H / H', grade: 'Grade 3', note: '2 dòng chính' },
  { group: 'T4 Ancient — DPS Neck / Ear / Ring & Sup Neck / Ring', rolls: 'H / M hoặc M / H', grade: 'Grade 4', note: '2 dòng chính' },
  { group: 'T4 Ancient — DPS Neck / Ear / Ring & Sup Neck / Ring', rolls: 'H / L hoặc L / H', grade: 'Grade 5', note: '2 dòng chính' },
  { group: 'T4 Ancient — DPS Neck / Ear / Ring & Sup Neck / Ring', rolls: 'M / M trở xuống', grade: 'Grade 6', note: 'Giữ nguyên số lần trade' },
  { group: 'T4 Ancient — Supporter Earrings', rolls: 'H / H / H', grade: 'Grade 2–3', note: 'Tùy ngưỡng dòng 3' },
  { group: 'T4 Ancient — Supporter Earrings', rolls: 'H / H / M', grade: 'Grade 4', note: 'Tính cả dòng thứ 3' },
  { group: 'T4 Ancient — Supporter Earrings', rolls: 'H / H', grade: 'Grade 5', note: '2 dòng chính' },
  { group: 'T4 Ancient — Supporter Earrings', rolls: 'H / M trở xuống', grade: 'Grade 6', note: 'Giữ nguyên số lần trade' },
  { group: 'T4 Relic — Supporter Neck / Ring', rolls: 'H / H', grade: 'Grade 5', note: 'Quy đổi ngoại lệ Relic Sup' },
];

export const VALID_ROLLS_INFO = {
  dps: [
    'Necklace: Outgoing Damage %, Additional Damage %',
    'Earring: Attack Power %, Weapon Power %',
    'Ring: Crit Rate %, Crit Damage %',
    'Dòng phụ (dòng 3): Flat Attack Power / Flat Weapon Power (chỉ tính cho H/H/H & H/H/M)',
  ],
  support: [
    'Necklace: Brand Power %, Serenade / Faith / Harmony Gauge Gain %',
    'Earring: Ally Attack Power Enhancement %, Weapon Power %',
    'Ring: Ally Damage Enhancement %, Attack Power Enhancement %',
    'Dòng phụ (dòng 3): Flat Weapon Power / Max HP / Status Effect (chỉ tính cho H/H/H & H/H/M)',
  ],
};

export const ABILITY_STONE_ROWS = [
  { cut: '10/10, 10/9', slots: '5 slot Lv.7', badge: 'MAX', tone: 'gold' as const },
  { cut: '9/9', slots: '4 slot Lv.7', badge: 'ELITE', tone: 'cyan' as const },
  { cut: '10/7', slots: '3 slot Lv.7', badge: 'HIGH', tone: 'cyan' as const },
  { cut: '10/6, 9/7', slots: '2 slot Lv.7', badge: 'META', tone: 'emerald' as const },
  { cut: '9/6, 7/7', slots: '1 slot Lv.7', badge: 'BASE', tone: 'zinc' as const },
];

export interface SiderealRow {
  sidereal: string;
  ilvlOld: string;
  target: string;
  newIlvl: string;
  honing: string;
  refundEnergy: string;
  refundKits: string;
  highlight?: boolean;
}

// All 20 Sidereal milestones from Evo 0 -> Evo 10 + Ella 3
export const SIDEREAL_CONVERSION_ROWS: SiderealRow[] = [
  { sidereal: 'Evo 0', ilvlOld: '1100', target: 'Elgic Lv.1', newIlvl: '1100', honing: '0', refundEnergy: '0', refundKits: '0' },
  { sidereal: 'Evo 1', ilvlOld: '1100', target: 'Elgic Lv.1', newIlvl: '1100', honing: '0', refundEnergy: 'Hoàn theo bậc (0→28)', refundKits: 'Hoàn theo bậc (0→3,310)' },
  { sidereal: 'Evo 2', ilvlOld: '1100', target: 'Elgic Lv.1', newIlvl: '1100', honing: '0', refundEnergy: 'Hoàn theo bậc (0→28)', refundKits: 'Hoàn theo bậc (0→3,310)' },
  { sidereal: 'Evo 3', ilvlOld: '1100', target: 'Elgic Lv.1', newIlvl: '1100', honing: '0', refundEnergy: 'Hoàn theo bậc (0→28)', refundKits: 'Hoàn theo bậc (0→3,310)' },
  { sidereal: 'Evo 4', ilvlOld: '1100', target: 'Elgic Lv.1', newIlvl: '1100', honing: '0', refundEnergy: 'Hoàn theo bậc (0→28)', refundKits: 'Hoàn theo bậc (0→3,310)' },
  { sidereal: 'Evo 5', ilvlOld: '1100', target: 'Elgic Lv.1', newIlvl: '1100', honing: '0', refundEnergy: '28', refundKits: '3,310' },
  { sidereal: 'Evo 6', ilvlOld: '1625', target: 'Elgic Lv.2', newIlvl: '1625', honing: '0', refundEnergy: '20', refundKits: '3,000' },
  { sidereal: 'Evo 7', ilvlOld: '1635', target: 'Elgic Lv.2', newIlvl: '1625', honing: '0', refundEnergy: '40', refundKits: '7,000' },
  { sidereal: 'Evo 6 + E1', ilvlOld: '—', target: 'Elgic Lv.2', newIlvl: '1625', honing: '9', refundEnergy: '40', refundKits: '11,500' },
  { sidereal: 'Evo 7 + E1', ilvlOld: '—', target: 'Elgic Lv.2', newIlvl: '1625', honing: '9', refundEnergy: '50*', refundKits: '15,500*' },
  { sidereal: 'Evo 6 + E2', ilvlOld: '—', target: 'Elgic Lv.2', newIlvl: '1625', honing: '9', refundEnergy: '60', refundKits: '20,000' },
  { sidereal: 'Evo 8', ilvlOld: '1645', target: 'Elgic Lv.2', newIlvl: '1625', honing: '11', refundEnergy: '70', refundKits: '12,000' },
  { sidereal: 'Evo 7 + E2', ilvlOld: '—', target: 'Elgic Lv.3', newIlvl: '1735', honing: '12', refundEnergy: '20', refundKits: '12,000' },
  { sidereal: 'Evo 7 + E3', ilvlOld: '—', target: 'Elgic Lv.3', newIlvl: '1735', honing: '14', refundEnergy: '20', refundKits: '14,500' },
  { sidereal: 'Evo 8 + E1', ilvlOld: '—', target: 'Elgic Lv.3', newIlvl: '1735', honing: '14', refundEnergy: '30', refundKits: '8,500' },
  { sidereal: 'Evo 8 + E2', ilvlOld: '—', target: 'Elgic Lv.3', newIlvl: '1735', honing: '18', refundEnergy: '50', refundKits: '17,000' },
  { sidereal: 'Evo 8 + E3', ilvlOld: '—', target: 'Elgic Lv.3', newIlvl: '1735', honing: '20', refundEnergy: '50', refundKits: '19,500' },
  { sidereal: 'Evo 9 + E2', ilvlOld: '—', target: 'Elgic Lv.3', newIlvl: '1735', honing: '22', refundEnergy: '80', refundKits: '24,000' },
  { sidereal: 'Evo 9 + E3', ilvlOld: '1800', target: 'Elgic Lv.4', newIlvl: '1840', honing: '25', refundEnergy: '20', refundKits: '10,500', highlight: true },
  { sidereal: 'Evo 10 + E3', ilvlOld: '1830', target: 'Elgic Lv.4 + Refine Lv.5', newIlvl: '1865', honing: '25', refundEnergy: 'Theo patch', refundKits: 'Theo patch', highlight: true },
];

// SECTION 11
export interface ChecklistGroup {
  id: string;
  title: string;
  tone: 'gold' | 'cyan' | 'crimson';
  items: { id: string; num: number; text: string; tip?: string }[];
}

export const CHECKLIST_GROUPS: ChecklistGroup[] = [
  {
    id: 'gems-gear',
    title: 'Gems & Trang bị',
    tone: 'gold',
    items: [
      {
        id: 'chk-1',
        num: 1,
        text: 'Ghép hết Tier 3 Gems Lv.1 và Lv.2 lên tối thiểu Lv.3 (tránh mất trắng khi hạ 2 bậc sang Brilliant Gems).',
      },
      {
        id: 'chk-2',
        num: 2,
        text: 'Imbue (mở dòng) cho mọi Tier 4 Bracelet chưa roll.',
      },
      {
        id: 'chk-3',
        num: 3,
        text: 'Kiểm tra Ability Stone ngon nhất trên từng char (ngừng tốn Pheon cắt đá mới).',
      },
      {
        id: 'chk-4',
        num: 4,
        text: 'Áp dụng Style Support từ Powerpass (nếu chưa bấm).',
      },
    ],
  },
  {
    id: 'mats-consumables',
    title: 'Tài nguyên & Consumables',
    tone: 'cyan',
    items: [
      {
        id: 'chk-5',
        num: 5,
        text: 'Đổi toàn bộ Tier 3 Honing Mats sang Tier 4 tại NPC Honing Material Exchange (T3 Honor Shards tự đổi sang Silver; T4 Mats/Shards cứ giữ để đổi sang Mats Part 2 / Exchange Tokens).',
      },
      {
        id: 'chk-6',
        num: 6,
        text: 'Uống hết Aura of Resonance & Rest Bonus Recovery Brews.',
      },
      {
        id: 'chk-7',
        num: 7,
        text: 'Chạy hết Haal\'s Hourglass tiêu sạch Sand of Trial.',
      },
      {
        id: 'chk-8',
        num: 8,
        text: 'Thanh lý sớm Legendary Engraving Books; giữ Relic Books & tích trữ Gold ("Cash is King").',
      },
    ],
  },
  {
    id: 'guild-retired',
    title: 'Guild & Content sắp xóa',
    tone: 'crimson',
    items: [
      {
        id: 'chk-9',
        num: 9,
        text: 'Phân phối hết Guild Bloodstones trong quỹ Guild.',
      },
      {
        id: 'chk-10',
        num: 10,
        text: 'Săn nốt Achievements các content sắp xóa (Chaos Dungeon, Chaos Gate, Ebony Cube, Primal Island).',
      },
    ],
  },
];

export const QOL_CARDS = [
  {
    id: 'party-finder',
    title: 'Party Finder',
    badge: 'LOBBY',
    tone: 'gold' as const,
    text: 'Xin cùng lúc 3 phòng, lọc ngưỡng Combat Power, Auto-join, hiển thị rõ tỷ lệ DPS/Support.',
  },
  {
    id: 'ark-booster',
    title: 'Ark Booster',
    badge: 'ONBOARDING',
    tone: 'cyan' as const,
    text: 'Nén story Part 1 còn 5 phút, đổi class không giới hạn trong quá trình thử nghiệm + Ark Booster Plus.',
  },
  {
    id: 'guild',
    title: 'Guild',
    badge: 'ROSTER-WIDE',
    tone: 'emerald' as const,
    text: 'Roster-wide 1-click check-in & donate, tự động tích điểm Guild.',
  },
  {
    id: 'storage-map',
    title: 'Storage & Map',
    badge: 'CONVENIENCE',
    tone: 'cyan' as const,
    text: 'Growth Management 1 tab duy nhất; 1-click chuyển nguyên liệu trùng vào Roster Storage; tab vũ khí Personal Storage thành general tab; Currency Exchange Shop tập trung; vào thẳng Adventure Island từ Worldmap.',
  },
  {
    id: 'skin-shop',
    title: 'Skin Dyeing & Shop',
    badge: 'COSMETICS',
    tone: 'gold' as const,
    text: 'Sửa lỗi lệch màu, mở 4 vùng nhuộm cho skin từ 23/12/2026, preview đồng thời áo+quần; preview outfit trước khi mở rương; Mileage (hạn 1 năm) & Prestige Tier; gộp Nineveh + Beatrice & cập nhật Azena\'s Blessing.',
  },
  {
    id: 'performance',
    title: 'Hiệu năng',
    badge: 'TECH',
    tone: 'emerald' as const,
    text: 'Hỗ trợ NVIDIA DLSS 4.5 và giảm thời gian loading tới 46%.',
  },
  {
    id: 'stronghold-pet',
    title: 'Stronghold & Pet',
    badge: 'SIMPLIFIED',
    tone: 'cyan' as const,
    text: 'Kỹ năng Stronghold tự tăng cấp; nâng bậc Pet chỉ còn tốn 1 token.',
  },
];

// QUICK SEARCH INDEX (covers all key terms across all 7 grouped views & sub-tabs)
export const PART2_SEARCH_ENTRIES: Part2SearchEntry[] = [
  ...PART2_NAV_SECTIONS.map((s) => ({
    id: `sec-${s.id}`,
    viewId: s.id,
    sectionLabel: s.shortLabel,
    title: s.title,
    snippet: s.subtitle,
    keywords: `${s.title} ${s.shortLabel} ${s.subtitle} ${s.keywords.join(' ')}`,
  })),
  {
    id: 'kw-roadmap',
    viewId: 'overview',
    anchorId: 'roadmap',
    sectionLabel: 'Tổng quan',
    title: 'Lộ trình 2026–2027 (Vertical Timeline)',
    snippet: '23/12/2026 • Charnier 20/01/2027 • Origin Class & Krater (Hè 2027) • Land of Silence',
    keywords: 'roadmap lộ trình timeline 2026 2027 origin class krater the first world land of silence petrania persona nexus',
  },
  {
    id: 'kw-charnier',
    viewId: 'raids-ecosystem',
    anchorId: 'raids',
    sectionLabel: 'Raids & AI',
    title: 'Charnier, the Grafting Puppeteer (4-man Shadow Raid)',
    snippet: '1740 Normal / 1765 Hard / 1790 Master / 1815 Nightmare • Thread Cutting • Wire Judgment',
    keywords: 'charnier shadow raid puppet thread cutting wire judgment intercept t5 scripture 1740 1765 1790 1815',
  },
  {
    id: 'kw-ecosystem',
    viewId: 'raids-ecosystem',
    anchorId: 'ecosystem',
    sectionLabel: 'Raids & AI',
    title: 'AI Companion, Guardian Frontier & Adventurer\'s Request',
    snippet: 'Nineveh • Expedition AFK • World Boss 5 đội màu • Golden Compass • Life Skills 6→1',
    keywords: 'ai companion nineveh expedition guardian frontier adventurer request dispatch world boss golden compass peyto toypia life skills',
  },
  {
    id: 'kw-quality-67',
    viewId: 'transition',
    transitionSubTab: 'accessories',
    sectionLabel: 'Converter',
    title: 'Accessories Quality 67+ → Magic Infusion Scrolls',
    snippet: 'T3 bị xóa • <67 → Luminous Gem Shards • H/H/H Grade 1 • Sup Earrings • Bracelet Insignia Scroll',
    keywords: 'quality 67 accessories magic infusion scrolls luminous gem shards bracelet insignia grade 1 21 valid rolls',
  },
  {
    id: 'kw-sanctification',
    viewId: 'progression-roster',
    anchorId: 'progression',
    sectionLabel: '16 Slots',
    title: 'Sanctification (Gold Sink — Cảnh báo Đỏ)',
    snippet: '7 ô kính màu • 4 thành công kích hoạt • Fail 4 liên tiếp = vỡ đồ (destroy) • Tradeable',
    keywords: 'sanctification scripture gold sink destroy vỡ đồ 7 ô kính màu boss damage market trade',
  },
  {
    id: 'kw-tracer',
    viewId: 'adventures-classes',
    anchorId: 'classes',
    sectionLabel: 'Tracer & Map',
    title: 'Tracer (Sagitta) — Celestial Bow & Quasar Protocol',
    snippet: 'Longbow Overdraw Gungnir (40–50% DPS) • Crossbow Quasar rapid-fire • Sharpshooter Rework',
    keywords: 'tracer sagitta celestial bow quasar protocol gungnir draw action overdraw spec swift sharpshooter',
  },
  {
    id: 'kw-gem',
    viewId: 'progression-roster',
    anchorId: 'progression',
    sectionLabel: '16 Slots',
    title: 'Roster-wide Skill Gems (Lv.11 / Lv.12 Radiant)',
    snippet: 'Bỏ phân biệt Damage/CD Gem • Tradeable dùng chung roster • Ghép T3 Gem Lv.1–2 lên Lv.3',
    keywords: 'gem skill gems roster-wide radiant brilliant lv 11 lv 12 tier 3 lv 3',
  },
  {
    id: 'kw-roster',
    viewId: 'progression-roster',
    anchorId: 'roster',
    sectionLabel: '16 Slots',
    title: 'So sánh 1 Main vs 6 Alt (Full Roster)',
    snippet: '2 gold raid/tuần • 6 gold earners • xóa thuế gem & same-class roster • rat alt AI',
    keywords: '1 main 6 alt roster rat alt gatekeeping gold earner bound unbound same-class',
  },
  {
    id: 'kw-sidereal',
    viewId: 'transition',
    transitionSubTab: 'sidereal',
    sectionLabel: 'Converter',
    title: 'Sidereal Weapon Transfer & Refund (Evo 0 → Evo 10+E3)',
    snippet: '20 mốc đầy đủ: Elgic Lv.1–4, Refine Lv.5 (1865), hoàn Energy & Kits',
    keywords: 'sidereal ester elgic ella evo 9 evo 10 1840 1865 refund energy kits',
  },
  {
    id: 'kw-ability-stone',
    viewId: 'transition',
    transitionSubTab: 'stone',
    sectionLabel: 'Converter',
    title: 'Ability Stone Conversion → Engraving Slot Lv.7',
    snippet: '10/10, 10/9 → 5 slot • 9/9 → 4 • 10/7 → 3 • 9/7 → 2 • 7/7 → 1 (1 viên/char)',
    keywords: 'ability stone 9/7 10/10 10/9 9/9 10/7 10/6 9/6 7/7 engraving slot lv 7 relic book',
  },
  {
    id: 'kw-converter',
    viewId: 'transition',
    transitionSubTab: 'ilvl',
    sectionLabel: 'Converter',
    title: 'Bộ tính quy đổi Item Level (Part 1 → Part 2)',
    snippet: 'Nhân bản 6 món sang 16 slot • Nhảy cóc >1770 lên 1785–1815 • Check mốc Charnier',
    keywords: 'converter calculator item level ilvl 1680 1720 1770 1775 1785 1795 1815 16 slot leapfrog',
  },
  {
    id: 'kw-dlss',
    viewId: 'checklist-qol',
    sectionLabel: 'Checklist',
    title: 'Hiệu năng: NVIDIA DLSS 4.5 & giảm loading tới 46%',
    snippet: 'Party Finder Auto-join • Ark Booster 5 phút • Skin 4 vùng nhuộm',
    keywords: 'dlss 4.5 loading 46% party finder auto-join ark booster skin dyeing 4 vùng nhuộm stronghold pet',
  },
  {
    id: 'kw-whale-shark',
    viewId: 'adventures-classes',
    anchorId: 'adventures',
    sectionLabel: 'Tracer & Map',
    title: 'Sea Fishing — Danh hiệu Relic độc nhất "Whale Shark"',
    snippet: 'Lái tàu ra khơi câu cá • Chuyển chủ nếu bị phá kỷ lục server',
    keywords: 'sea fishing whale shark relic title landscape selfie life breath sacria',
  },
  {
    id: 'kw-standup',
    viewId: 'combat',
    sectionLabel: 'Combat',
    title: 'Mobility: Tách Swiftness khỏi Spacebar / Stand Up (30s → 22s)',
    snippet: 'Bỏ Crit Rate Back Attack • Front Attack 20% → 10% • Xóa Skill Runes',
    keywords: 'swiftness spacebar stand up 22s 30s back attack front attack skill runes super save',
  },
  {
    id: 'kw-god-raid',
    viewId: 'raids-ecosystem',
    anchorId: 'raids',
    sectionLabel: 'Raids & AI',
    title: 'God Raid: Krater / Sceptrum (God of Wisdom) — The First: World',
    snippet: 'Đồng bộ NA/EU, CN, RU & KR từ khoảng Tháng 2/2027 để đua toàn cầu Hè 2027',
    keywords: 'god raid krater sceptrum god of wisdom the first world race global sync february 2027',
  },
  {
    id: 'kw-post-winter',
    viewId: 'overview',
    anchorId: 'post-winter',
    sectionLabel: 'Tổng quan',
    title: 'Hậu Mùa Đông: Land of Silence, Petrania, Persona Nexus & Origin Classes',
    snippet: 'Black Mountain • Minigame/PvP điều khiển AI Companion • Tiến hóa 31 class',
    keywords: 'land of silence petrania black mountain persona nexus origin classes astrogems ark grid cores',
  },
  {
    id: 'kw-toype-summary',
    viewId: 'raids-ecosystem',
    anchorId: 'ecosystem',
    sectionLabel: 'Raids & AI',
    title: 'Reward Criteria (Combat Power), Content Summary & Toype',
    snippet: 'Scale thưởng theo Combat Power • Bảng Daily/Weekly • Linh vật gia tộc Vedice',
    keywords: 'reward criteria combat power content summary daily weekly chaos rift guardian shade toype vedice',
  },
  {
    id: 'kw-cash-shop',
    viewId: 'checklist-qol',
    anchorId: 'monetization-events',
    sectionLabel: 'Checklist',
    title: 'F4 Cash Shop, Arke\'s Blessing & Aldebaran Adventure Merchant',
    snippet: 'Prestige (hạn 1 năm từ 30/12/2026) • Gộp Nineveh + Beatrice • Ark Pass vượt Lv.30',
    keywords: 'cash shop f4 prestige lounge arke blessing nineveh beatrice azena ark pass aldebaran adventure merchant',
  },
  {
    id: 'kw-myth-skins',
    viewId: 'checklist-qol',
    anchorId: 'events-skins',
    sectionLabel: 'Checklist',
    title: 'Winter Events & Skin Legendary "Myth" / "Illusion Myth"',
    snippet: 'Tracer Event • Shadow Raid 3 Contest • Transformation • Sergaton • KR Contest',
    keywords: 'winter events peyto festival fishing events myth illusion myth legendary skins transformation hairstyles sergaton',
  },
  {
    id: 'kw-qa',
    viewId: 'checklist-qol',
    anchorId: 'director-qa',
    sectionLabel: 'Checklist',
    title: 'Tóm tắt Q&A với Director (8 chủ đề trọng tâm)',
    snippet: 'Honor System • Support • Ark Grid / Astrogems • 2 Gold Raids • Solo vs Party • PvP',
    keywords: 'qa q&a director honor system balance normalization support ark grid astrogems multi-character 2 gold raids fatigue solo economy pvp',
  },
];

// EXTRA MAXROLL SUMMARY DATA (Post-Winter Teasers, Ecosystem Recap, Monetization, Events/Skins, Q&A)
export const POST_WINTER_TEASERS = [
  {
    id: 'land-of-silence',
    title: 'Land of Silence',
    tag: 'New Continent',
    tone: 'cyan' as const,
    mediaKey: 'landOfSilence',
    desc: 'Vùng đất bí ẩn nơi âm thanh biến mất. Khác lục địa truyền thống: người chơi tự do khám phá phi tuyến tính, chọn hoạt động yêu thích và thu thập lore rải rác.',
  },
  {
    id: 'petrania',
    title: 'Petrania (Black Mountain)',
    tag: 'Survival & Exploration',
    tone: 'crimson' as const,
    mediaKey: 'petrania',
    desc: 'Hành tinh Hỗn Mang có cơ chế và nguồn sức mạnh khác biệt hoàn toàn Arkesia, theo chủ đề Khám phá & Sinh tồn. Điểm đặt chân đầu tiên là Black Mountain.',
  },
  {
    id: 'persona-nexus',
    title: 'Persona Nexus',
    tag: 'Co-op & Balanced PvP',
    tone: 'emerald' as const,
    mediaKey: 'personaNexus',
    desc: 'Điều khiển trực tiếp AI Companions tham gia các minigame cân bằng như PvP (Companion vs Companion), Hide and Seek... thay vì ép cân bằng bộ kỹ năng class gốc.',
  },
  {
    id: 'origin-classes',
    title: 'Origin Classes (Hè 2027)',
    tag: 'Class Evolution',
    tone: 'gold' as const,
    mediaKey: 'originClasses',
    desc: 'Thay vì ra class mới vào Hè 2027, dev chọn "tiến hóa" 31 class / 62 playstyle hiện có: skill mới, biến thể skill/Identity mới, gộp Ark Grid Cores & đơn giản hóa Astrogems.',
  },
];

export const REWARD_CRITERIA_AND_SUMMARY = {
  rewardCriteria: {
    title: 'Reward Criteria Changes (Item Level → Combat Power)',
    badge: 'SYSTEM SHIFT',
    mediaKey: 'rewardCriteria',
    text: 'Thay vì chia thưởng cứng theo mốc Item Level như Part 1, Part 2 chuyển sang chấm theo Character Progression (Combat Power) để phần thưởng scale liên tục theo sức mạnh thực.',
  },
  contentSummary: {
    title: 'Content Summary (Daily vs Weekly)',
    badge: 'RECAP',
    mediaKey: 'contentSummary',
    daily: ['Adventurer\'s Request (Per-Char)', 'Companion Expedition (Roster)', 'Adventure Islands (Roster)'],
    weekly: ['Endgame Raids (Per-Char)', 'Guardian Frontier (Per-Char)', 'Paradise (Per-Char)', 'World Boss (Roster)'],
    note: 'Lưu ý từ Maxroll: hiện chưa rõ số phận cuối cùng của Chaos Rift, Guardian Shade và Haal\'s Hourglass.',
  },
  toype: {
    title: 'Toype — Linh vật Toypia',
    badge: 'LORE',
    mediaKey: 'toype',
    text: 'Sinh vật ma thuật gắn với gia tộc Vedice (nguyên bản là bức vẽ của Antonio Vedice — cháu nội Alfonso Vedice — được thổi hồn bằng phép thuật). Toype không biết nói nhưng giao tiếp cảm xúc qua màu sắc.',
  },
};

export const MONETIZATION_AND_EVENTS_DATA = {
  cashShop: {
    title: 'F4 Cash Shop & Hệ thống Prestige mới',
    badge: 'FROM 30/12/2026',
    mediaKey: 'cashShop',
    points: [
      'Giao diện F4 Shop được đại tu cả hình ảnh lẫn công năng; mọi giao dịch đều tích điểm Prestige.',
      'Điểm Prestige tích từ 30/12/2026 trở đi có thời hạn hiệu lực 1 năm.',
      'Prestige Grade thưởng đặc quyền theo bậc: giảm hao mòn độ bền trang bị, ưu đãi feast độc quyền, phòng lounge party riêng & mở rộng Roster Storage.',
      'Gộp Nineveh + Beatrice thành gói Roster-wide mới: "Arke\'s Blessing". Azena\'s Blessing vẫn tính theo từng nhân vật.',
    ],
  },
  arkPass: {
    title: 'Ark Pass Revamp → "Aldebaran Adventure Merchant"',
    badge: 'BATTLE PASS',
    mediaKey: 'arkPassRevamp',
    points: [
      'Đổi tên và đơn giản hóa cấu trúc để dễ hiểu hơn.',
      'Tăng độ linh hoạt khi tự chọn phần thưởng phù hợp với nhân vật.',
      'Tiếp tục nhận thêm thưởng ngay cả khi vượt quá mốc Lv.30.',
    ],
  },
  winterEvents: {
    title: 'Chuỗi sự kiện Mùa Đông (Winter Events)',
    badge: 'EVENTS',
    mediaKey: 'winterEvents',
    items: [
      'Tracer Class Progression Event (thưởng scale theo Combat Power thay vì Item Level).',
      'Shadow Raid 3 Contest (tương tự cuộc thi Belgardin).',
      'Ark Boost+ & các sự kiện giải trí.',
      'Peyto Festival & chuỗi Fishing Events.',
    ],
  },
  skins: {
    title: 'Skins mới & Legendary Skin "Myth"',
    badge: 'COSMETICS',
    mediaKey: 'mythSkins',
    highlight: 'Bộ Legendary Skin mới "Myth" ra mắt cho mọi class kèm biến thể hiếm hơn "Illusion Myth" (bổ sung hiệu ứng phát sáng / particles đặc biệt).',
    schedule: [
      'Tháng 12: Lô Transformation Skins mới.',
      'Tháng 1: Bộ sưu tập mới & kiểu tóc (Hairstyles) mới.',
      'Tháng 2: Bộ sưu tập lấy cảm hứng từ Sergaton.',
      'Tháng 3: Skin dựa trên giải Nhì cuộc thi Skin Contest tại KR.',
    ],
  },
};

export const DIRECTOR_QA_ITEMS = [
  {
    id: 'qa-gold-fatigue',
    title: 'Giảm mệt mỏi content & phân bổ lại 2 Gold Raids',
    tag: 'ECONOMY',
    tone: 'gold' as const,
    text: 'Dù Part 2 thêm nhiều hoạt động nhưng dev muốn giảm áp lực thời gian: người chơi chỉ còn nhận gold từ 2 endgame raid/tuần thay vì 3; lượng gold từ raid thứ 3 được phân bổ sang hoạt động hằng ngày.',
  },
  {
    id: 'qa-ark-grid',
    title: 'Tương lai Ark Grid Cores & Astrogems',
    tag: 'SUMMER 2027',
    tone: 'cyan' as const,
    text: 'Ark Grid Cores sẽ gộp thẳng vào Origin Classes (Hè 2027). Astrogems vẫn được giữ lại nhưng quy trình cắt/nâng cấp sẽ được tinh giản bớt rườm rà khi Origin Classes ra mắt (chưa kịp đổi ngay trong bản mùa Đông).',
  },
  {
    id: 'qa-balance',
    title: 'Triết lý cân bằng class & Support',
    tag: 'BALANCE',
    tone: 'emerald' as const,
    text: 'Ưu tiên chuẩn hóa (normalization) cả stagger, destruction, CC immunity chứ không chỉ DPS; balance thường xuyên hơn theo endgame mới nhất. Với Support: thừa nhận lối chơi quá căng thẳng & chênh lệch lớn giữa các class Support, sẽ tinh giản nhưng vẫn giữ cảm giác tiến bộ.',
  },
  {
    id: 'qa-difficulty',
    title: 'Định hướng độ khó Raid & Solo vs Party',
    tag: 'RAIDS',
    tone: 'crimson' as const,
    text: 'Ngoài "The First", raid thường sẽ dễ thở hơn để việc mạnh lên thực sự mang lại cảm giác vượt trội. Thử thách khó giữ lại ở The First, Conquest, Leaderboards & Achievements. Companion Raid giúp tập mech trước khi vào Party và giảm phân mảnh người chơi.',
  },
  {
    id: 'qa-honor',
    title: 'Thiết kế lại Honor System',
    tag: 'COMMUNITY',
    tone: 'gold' as const,
    text: 'Thừa nhận Honor đang bị lạm dụng (honor trading), không còn đúng mục tiêu vinh danh người chơi giỏi. Sẽ làm lại để gắn trực tiếp với thành tích và phối hợp thực tế.',
  },
  {
    id: 'qa-economy',
    title: 'Triết lý kinh tế & Multi-character',
    tag: 'ROSTER',
    tone: 'cyan' as const,
    text: 'Combat Power là nền tảng chia thưởng: bậc thấp nhiều bound (vẫn đủ tiến triển), bậc cao nhiều tradable để giữ chợ mở. Không muốn ép dồn 1 char quá mức hoặc nuôi dàn alt tối thiểu chỉ để vét thưởng roster.',
  },
  {
    id: 'qa-monetization',
    title: 'Triết lý Monetization & Crystals',
    tag: 'SHOP',
    tone: 'gold' as const,
    text: 'Arke\'s Blessing và Azena trở nên hữu dụng hơn dưới hệ thống mới. Tăng nhu cầu lưu thông Royal Crystals, giảm các gói package tạo cạnh tranh trực tiếp với người chơi.',
  },
  {
    id: 'qa-pvp',
    title: 'Kế hoạch cho PvP',
    tag: 'PVP',
    tone: 'emerald' as const,
    text: 'Không có kế hoạch hồi sinh PvP truyền thống bằng class hiện tại vì bộ kỹ năng quá phức tạp để cân bằng. Thay vào đó sẽ phát triển trải nghiệm cạnh tranh có kiểm soát thông qua Persona Nexus.',
  },
];
