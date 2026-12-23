import { PATCH_NOTES_GROUPS_PART_A } from './patchNotesArticlesPartA';
import { PATCH_NOTES_GROUPS_PART_B } from './patchNotesArticlesPartB';
import type {
  PatchNotesBlock,
  PatchNotesGroup,
  PatchNotesNavView,
  PatchNotesViewId,
} from './patchNotesTypes';

export const PATCH_NOTES_SOURCE_URL = 'https://defildplays.github.io/Lost-Ark-Part-2-FULL-patch-notes/';
export const KR_STOVE_PATCH_URL =
  'https://lostark.game.onstove.com/News/Notice/Views/13623#anchor-1625450661453';
export const KR_STOVE_BALANCE_URL =
  'https://lostark.game.onstove.com/News/Notice/Views/13623#anchor-1797828024853';
export const KR_NOTICE_LIST_URL = 'https://lostark.game.onstove.com/News/Notice/List';
export const NA_EU_PROGRESSION_URL =
  'https://www.playlostark.com/en-us/news/articles/part-2-changes-gear-growth-systems';

export const PATCH_NOTES_HERO_IMAGE = '/patch-notes/hero.webp';

export const PATCH_NOTES_GROUPS: PatchNotesGroup[] = [
  ...PATCH_NOTES_GROUPS_PART_A,
  ...PATCH_NOTES_GROUPS_PART_B,
];

export const PATCH_NOTES_NAV_VIEWS: PatchNotesNavView[] = [
  {
    id: 'raids-gold',
    shortLabel: 'Raids & Gold',
    title: 'Raids & Gold',
    subtitle: '2 Raid/tuần, bảng Gold, Reward CP, Golden Compass',
    badge: '4 mục',
    articleCount: 4,
  },
  {
    id: 'gear-honing',
    shortLabel: 'Trang bị',
    title: 'Trang bị & Cường hóa',
    subtitle: '16 slot, Honing, Refining, Magick Infusion, Sidereal',
    badge: '5 mục',
    articleCount: 5,
  },
  {
    id: 'gems-builds',
    shortLabel: 'Gem & Build',
    title: 'Gem & Build nhân vật',
    subtitle: 'Roster Gem Lv.12, Engraving, Thẻ bài, Ark Passive',
    badge: '4 mục',
    articleCount: 4,
  },
  {
    id: 'balance',
    shortLabel: 'Balance',
    title: 'Cân bằng Class',
    subtitle: '30 class (745 dòng EN), Super Save & Trixion',
    badge: '30 class',
    articleCount: 2,
  },
  {
    id: 'story-activities',
    shortLabel: 'Cốt truyện',
    title: 'Cốt truyện & Hoạt động',
    subtitle: 'Cadarum, Sacria, Tracer, Requests, Guardian Frontier',
    badge: '7 mục',
    articleCount: 7,
  },
  {
    id: 'world-roster',
    shortLabel: 'Thế giới',
    title: 'Thế giới & Roster',
    subtitle: '17 đảo Aldebaran, Sea Fishing, Toypia, Trade Skills',
    badge: '11 mục',
    articleCount: 11,
  },
  {
    id: 'events-updates',
    shortLabel: 'Sự kiện',
    title: 'Sự kiện & Cập nhật',
    subtitle: 'Ark Booster, Hot Time, Paradise S5, DLSS 4.5, Bug fix',
    badge: '12 mục',
    articleCount: 12,
  },
];

const LEGACY_PATCH_NOTES_TAB_MAP: Record<string, PatchNotesViewId> = {
  'raids-gold': 'raids-gold',
  raids: 'raids-gold',
  gold: 'raids-gold',
  'gear-honing': 'gear-honing',
  gear: 'gear-honing',
  honing: 'gear-honing',
  'gems-builds': 'gems-builds',
  gems: 'gems-builds',
  builds: 'gems-builds',
  balance: 'balance',
  classes: 'balance',
  'class-balance': 'balance',
  'story-activities': 'story-activities',
  story: 'story-activities',
  activities: 'story-activities',
  tracer: 'story-activities',
  'world-roster': 'world-roster',
  world: 'world-roster',
  roster: 'world-roster',
  islands: 'world-roster',
  'events-updates': 'events-updates',
  events: 'events-updates',
  updates: 'events-updates',
  express: 'events-updates',
  booster: 'events-updates',
};

export function resolvePatchNotesViewId(raw: string | null | undefined): PatchNotesViewId {
  if (!raw) return 'raids-gold';
  return LEGACY_PATCH_NOTES_TAB_MAP[raw.trim().toLowerCase()] ?? 'raids-gold';
}

export const PATCH_NOTES_CAPS_VI: Record<number, string> = {
  0: 'Các ô trang bị mới (16 slot)',
  1: 'Cường hóa theo ô (Slot honing)',
  2: 'Vũ khí Sidereal',
  3: 'Ark Passive',
  4: 'Chỉ số Prowess',
  5: 'Buff party và buff cá nhân',
  6: 'Cảnh báo HP đồng đội',
  7: 'Hiệu ứng Support',
  8: 'Thông báo Super Save',
  9: 'Hiển thị thanh khiên',
  10: 'Ô Gem dùng chung Roster',
  11: 'Tooltip Gem Lv.11 và Lv.12',
  12: 'Gem dùng chung giữa các nhân vật',
  13: 'Kỹ năng chiến đấu (Combat Skills)',
  14: 'Ghép Gem (Gem fusion)',
  15: 'Sổ tay Engraving Manual',
  16: 'Bộ sưu tập thẻ bài',
  17: 'Danh sách endgame raid',
  18: 'Vào chế độ Companion và Party',
  19: 'Chỉ định nhân vật cày Gold',
  20: 'Thông báo nhận thưởng Gold',
  21: 'Life Crystal',
  22: 'Hệ thống Trade Skills',
  23: 'Nông trại (Farm)',
  24: 'Cấp độ Stronghold',
  25: 'Nâng cấp Pet',
  26: 'Lịch trình đảo',
  27: 'Chỉ số tàu',
  28: 'Thăng hạng thủy thủ',
  29: 'Hoạt động Guild',
  30: 'Chọn phần thưởng Guild',
  31: 'Điểm danh Guild',
  32: 'Bản đồ thế giới (World Map)',
  33: 'Giao diện Growth Management',
  34: 'Cửa hàng hợp nhất',
  35: 'Số dư Gold',
  36: 'Giao diện Thành tựu',
  37: 'Thiết lập DLSS',
  38: 'Nhiệm vụ A Guiding Light',
  39: 'Danh sách Companion',
  40: 'Sắp xếp đội hình Companion',
  41: 'Growth Potion',
  42: 'Hiệu ứng danh hiệu (Title)',
  43: 'Nâng cấp Refining trang bị',
  44: 'Chi tiết Refining',
  45: 'Accessory Tuning Stone',
  46: 'Các dòng roll đặc biệt',
  47: 'Giao diện Magick Infusion',
  48: 'Bậc hiệu ứng (Effect grades)',
  49: 'Xác nhận reroll',
  50: 'Nâng cấp Phase',
  51: 'Ring Infusion Scroll',
  52: 'Thánh quốc Sacria',
  53: 'Class mới Tracer',
  54: 'Sự kiện tăng trưởng Tracer',
  55: 'Thám hiểm cùng Companion',
  56: 'Phím tắt Expedition',
  57: 'Săn bắt (Hunts)',
  58: 'Phần thưởng Hunts',
  59: 'Khám phá (Exploration)',
  60: 'Phần thưởng Exploration',
  61: 'Cổ vật (Artifacts)',
  62: 'Nghiên cứu (Research)',
  63: 'Nâng cấp vũ trang',
  64: 'Chỉ số cộng thêm',
  65: 'Phái đi (Dispatch)',
  66: 'Requests hằng ngày',
  67: 'Story Request',
  68: 'Ebony Cube trong Request',
  69: 'Guardian Frontier',
  70: 'Kết quả hoàn thành',
  71: 'Hiệu ứng biến đổi hằng tuần',
  72: 'World Boss',
  73: 'Lịch xuất hiện Boss',
  74: 'Tập hợp Guild',
  75: 'Golden Compass',
  76: 'Phím tắt Compass',
  77: 'Chọn phần thưởng Compass',
  78: 'Peyto Members',
  79: 'Công viên Toypia',
  80: 'Minigame Toype',
  81: 'Survival Chess',
  82: 'Tika Tuka',
  83: 'Lucky Capsule',
  84: 'Nhà hát Rosalyn’s Theater',
  85: 'Vùng biển Sea of Aldebaran',
  86: 'Đảo Gold Rush Island',
  87: 'Đảo Island of Strange Wishes',
  88: 'Đảo Swell Island',
  89: 'Đảo Niheltalop’s Thoughts',
  90: 'Đảo Doordor Island',
  91: 'Đảo Fleeting Memories',
  92: 'Đảo Longevity Hot Springs',
  93: 'Đảo Abandoned Berenta',
  94: 'Đảo Voltrak Island',
  95: 'Đảo Blackkeep',
  96: 'Đảo Forest of Life',
  97: 'Đảo Mystery Island',
  98: 'Đảo Treasure Island',
  99: 'Đảo Festia',
  100: 'Đảo Shattered Traces',
  101: 'Đảo Trial Island',
  102: 'Đảo Twister Island',
  103: 'Câu cá trên biển (Sea Fishing)',
  104: 'Danh hiệu kỷ lục câu cá',
  105: 'Bộ sưu tập cá',
  106: 'Adventure Tome Part 2',
  107: 'Breath of Life',
  108: 'Island Souls',
  109: 'Ark Booster',
  110: 'Lễ hội Snowflake Festival',
  111: 'Shop Snowflake',
  112: 'Merchant Guild',
  113: 'PC Café Party Time',
  114: 'Menu nhuộm (Dye)',
  115: 'So sánh skin',
  116: 'Điều kiện vào Party',
  117: 'Nộp nhiều đơn Party cùng lúc',
  118: 'Vào Party ngay lập tức',
  119: 'Điều chỉnh zoom camera',
  120: 'Hồ sơ nhân vật',
  121: 'Menu danh hiệu',
  122: 'Menu trò chơi',
  123: 'Tự động phân rã (Auto-dismantle)',
  337: 'Ark Booster • Quà khởi đầu và hoàn thành',
  338: 'Kịch bản Kazeros',
  339: 'Mở Booster Plus cạnh minimap',
  340: 'Booster Plus • Nhiệm vụ chính và phụ',
  341: 'Booster Plus • 1 lần đổi nhân vật',
};

export function parseArticleBlocks(body: string[]): PatchNotesBlock[] {
  const blocks: PatchNotesBlock[] = [];
  let currentHeaders: string[] | null = null;
  let currentRows: string[][] = [];

  for (const line of body) {
    if (line === '.') {
      if (currentHeaders) {
        blocks.push({ type: 'table', headers: currentHeaders, rows: currentRows });
      }
      currentHeaders = null;
      currentRows = [];
      continue;
    }
    if (line.startsWith('!')) {
      if (currentHeaders) {
        blocks.push({ type: 'table', headers: currentHeaders, rows: currentRows });
      }
      currentHeaders = line.slice(1).split('|');
      currentRows = [];
      continue;
    }
    if (currentHeaders) {
      currentRows.push(line.split('|'));
    } else {
      blocks.push({ type: 'paragraph', text: line });
    }
  }

  if (currentHeaders) {
    blocks.push({ type: 'table', headers: currentHeaders, rows: currentRows });
  }

  return blocks;
}

export function findGroupByViewId(viewId: PatchNotesViewId): PatchNotesGroup {
  return PATCH_NOTES_GROUPS.find((g) => g.id === viewId) ?? PATCH_NOTES_GROUPS[0];
}
