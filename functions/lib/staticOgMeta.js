const LEGACY_PART2_TAB_MAP = {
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

const PART2_TAB_META = {
  overview: {
    title: 'Lost Ark Part 2: "The Gods Collide" — Tổng hợp LOA ON Winter 2026',
    description:
      'Định hướng Keep–Improve–Change, 5 Trụ cột cốt lõi & lộ trình 2026–2027 (KR Launch 23/12/2026, Charnier 20/01/2027, Origin Class & God Raid Krater Hè 2027).',
    themeColor: '#D4AF37',
    image: 'https://assets-ng.maxroll.gg/wordpress/Part-2-Featured-Image.webp',
  },
  'adventures-classes': {
    title: 'Part 2 — Class mới Tracer (Sagitta), Sacria & Sea Fishing',
    description:
      'Khám phá lục địa Sacria, 17 đảo Sea of Aldebaran, danh hiệu Relic "Whale Shark", class thuần cung Tracer (Celestial Bow / Quasar Protocol) & Sharpshooter Rework.',
    themeColor: '#38BDF8',
    image: 'https://img.youtube.com/vi/K7u3_xwAAds/maxresdefault.jpg',
  },
  combat: {
    title: 'Part 2 — Cải tổ Combat, Xóa Skill Runes & Combat UI mới',
    description:
      'Tinh gọn Ark Passive, xóa Skill Runes, Stand Up 30s → 22s, bỏ Crit Back Attack, Front Attack 20% → 10%, Combat UI "Super Save!" & bảng tác động Meta.',
    themeColor: '#F59E0B',
    image: 'https://assets-ng.maxroll.gg/wordpress/Screenshot-2026-12-19-091445-900x497.png',
  },
  'raids-ecosystem': {
    title: 'Part 2 — Shadow Raid Charnier, Nitakavera & AI Companion',
    description:
      'Charnier 4-man (1740 / 1765 / 1790 / 1815), Event Raid EDM Nitakavera, God Raid Krater, AI Companion đi raid tới Master, Guardian Frontier & Adventurer\'s Request.',
    themeColor: '#EF4444',
    image: 'https://img.youtube.com/vi/Srfi-2vU9Us/maxresdefault.jpg',
  },
  'progression-roster': {
    title: 'Part 2 — Đại tu 16 Slots, Sanctification & 1 Main vs 6 Alt',
    description:
      'Polishing, Slot-based Honing, Magick Infusion, cảnh báo vỡ đồ Sanctification, Roster-wide Gems Lv.11–12 Radiant, Engraving Lv.7 & chiến lược 1 Main vs 6 Alt.',
    themeColor: '#D4AF37',
    image: 'https://assets-ng.maxroll.gg/wordpress/image-1170-900x506.png',
  },
  transition: {
    title: 'Part 2 — Gear Converter 16 Slot & Bảng Quy Đổi Global',
    description:
      'Công cụ tính quy đổi Item Level (mốc nhảy cóc >1770 → 1785–1815 & check Charnier), Accessories Quality 67+, T4 Bracelet, Ability Stone & 20 mốc Sidereal Weapon.',
    themeColor: '#38BDF8',
    image: 'https://assets-ng.maxroll.gg/wordpress/lost_ark_part_2_featured_image.webp',
  },
  'checklist-qol': {
    title: 'Part 2 — Checklist 10 mục chuẩn bị Global & Kho QoL Part 2',
    description:
      'Checklist tương tác lưu trình duyệt (T3 Gems, Bracelet, Bloodstones, Sand of Trial...) cùng tổng hợp QoL: Party Finder Auto-join, Ark Booster 5 phút, DLSS 4.5 & giảm 46% loading.',
    themeColor: '#10B981',
    image: 'https://assets-ng.maxroll.gg/wordpress/image-1171-900x506.png',
  },
};

const TRANSITION_HERO_IMAGE =
  'https://images.ctfassets.net/umhrp0op95v1/7ibH8ToPWSkVNaHBZHAxUW/b6c50e8a524270c26f41be2ef1fa9840/LA_Blog_SS_10_1920.jpg';

const LEGACY_TRANSITION_TAB_MAP = {
  overview: 'overview',
  timeline: 'overview',
  dates: 'overview',
  'before-transition': 'before-transition',
  before: 'before-transition',
  checklist: 'before-transition',
  prepare: 'before-transition',
  'transfer-matrix': 'transfer-matrix',
  transfer: 'transfer-matrix',
  matrix: 'transfer-matrix',
  changes: 'transfer-matrix',
  'optout-platform': 'optout-platform',
  optout: 'optout-platform',
  'opt-out': 'optout-platform',
  stove: 'optout-platform',
  platform: 'optout-platform',
  faq: 'faq',
};

const TRANSITION_TAB_META = {
  overview: {
    title: 'Lost Ark Transition: Key Dates & What to Expect (Amazon → Smilegate)',
    description:
      '5 mốc thời gian quan trọng (PT/UTC/VN): 30/12 tắt mua RC, 11/01 hạn hủy Opt-Out, 13/01 đóng Store, 17–18/01 bảo trì chuyển giao & 20/01/2027 mở lại cùng Part 2.',
    themeColor: '#38BDF8',
  },
  'before-transition': {
    title: 'Transition — Chuẩn bị & Checklist 7 bước trước bảo trì 17/01 PT',
    description:
      'Quy tắc Royal Crystals theo region, Steam Subscriptions/Aura/Azena, 4 loại quà miễn phí Product Inventory bắt buộc nhận & checklist tương tác lưu trình duyệt.',
    themeColor: '#F59E0B',
  },
  'transfer-matrix': {
    title: 'Transition — Gì thay đổi, giữ nguyên & KHÔNG được chuyển?',
    description:
      'Đối chiếu chi tiết What Changes, What Stays the Same, danh sách không chuyển (mail text, memos, quiz, chat, IP, support tickets) & dữ liệu phụ được giữ lại.',
    themeColor: '#EF4444',
  },
  'optout-platform': {
    title: 'Transition — Opt-Out, Hạn chấp nhận ToS 24 tháng & Nền tảng STOVE',
    description:
      'Hậu quả & cách hủy Opt-Out trước 11/01/2027 (help.playlostark.com), lịch chấp nhận ToS 12+12 tháng, kế thừa Guild Leader & dùng chung tiến độ Steam + STOVE.',
    themeColor: '#D4AF37',
  },
  faq: {
    title: 'Transition — Toàn bộ 34 câu FAQ chính thức (tiếng Việt)',
    description:
      'Dịch đầy đủ 34 câu hỏi đáp từ PlayLostArk.com kèm bộ lọc theo chủ đề & tìm kiếm nhanh: Auction House, refund, RC, ban/penalty, tên trùng, Steam & STOVE.',
    themeColor: '#10B981',
  },
};

const LEGACY_PATCH_NOTES_TAB_MAP = {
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

const PATCH_NOTES_TAB_META = {
  'raids-gold': {
    title: 'Patch Notes Part 2 — Raids & Gold, Reward CP & Golden Compass',
    description:
      'Giới hạn 2 raid nhận Gold/nhân vật, bảng Gold Belgardin / Serca / Horizon Cathedral (Companion & Party), Reward CP 9 bậc & Golden Compass (KR 23/12/2026).',
    themeColor: '#10B981',
  },
  'gear-honing': {
    title: 'Patch Notes Part 2 — Trang bị 16 slot, Honing, Refining & Sidereal',
    description:
      'Bảng chuyển đổi T4 từng món, quy đổi phụ kiện & bracelet, Slot Honing +25, Refining, Magick Infusion & hoàn trả Sidereal / Ella.',
    themeColor: '#D4AF37',
  },
  'gems-builds': {
    title: 'Patch Notes Part 2 — Roster Gem Lv.12, Engraving, Thẻ bài & Ark Passive',
    description:
      'Bảng hiệu ứng Gem Lv.11–12 (Radiant Lv.1–2), Ability Stone → 5 ô Engraving Lv.7, Light of Salvation, Karma, Prowess & thay đổi chỉ số chiến đấu.',
    themeColor: '#38BDF8',
  },
  balance: {
    title: 'Patch Notes Part 2 — Class Balance 30 Class (745 dòng EN) & Trixion',
    description:
      'Bộ lọc tương tác cho toàn bộ 30 class (Skills, Ark Passive, Ark Grid, Supports only), Hyper Awakening +80%, Super Save & Trixion mới.',
    themeColor: '#F59E0B',
  },
  'story-activities': {
    title: 'Patch Notes Part 2 — Cadarum, Sacria, Tracer & Guardian Frontier',
    description:
      'Class mới Tracer (Female Gunner), Companion Expedition, Adventurer Requests (Alt+A), Guardian Frontier 15 màn & World Boss 40 người.',
    themeColor: '#8B5CF6',
  },
  'world-roster': {
    title: 'Patch Notes Part 2 — 17 đảo Aldebaran, Sea Fishing & Trade Skills',
    description:
      'Sea of Aldebaran, Adventure Islands, tàu & thủy thủ (Pirate Coins 20:1), Sea Fishing, Adventure Tome Part 2, Toypia, Pets & Guild activity.',
    themeColor: '#14B8A6',
  },
  'events-updates': {
    title: 'Patch Notes Part 2 — Ark Booster, Hot Time, Paradise S5 & DLSS 4.5',
    description:
      'Ark Booster miễn phí (<1725) & Booster Plus (1700–1740), Snowflake Festival, Hot Time, Paradise Season 5, giảm 18–46% loading & Bug fixes.',
    themeColor: '#EF4444',
  },
};

function normalizePath(pathname) {
  const raw = String(pathname || '/');
  if (raw.length > 1 && raw.endsWith('/')) {
    return raw.slice(0, -1);
  }
  return raw;
}

export function resolveStaticPreviewMeta(url) {
  const rawPath = url?.pathname || '/';
  if (rawPath.startsWith('/api/') || /\.[a-z0-9]{1,8}$/i.test(rawPath)) {
    return null;
  }

  const pathname = normalizePath(rawPath).toLowerCase();

  if (pathname === '/part2' || pathname === '/loa-on-2026') {
    const rawTab = (url.searchParams.get('tab') || '').trim().toLowerCase();
    const tabKey = LEGACY_PART2_TAB_MAP[rawTab] || 'overview';
    const tabMeta = PART2_TAB_META[tabKey];

    return {
      title: tabMeta.title,
      description: tabMeta.description,
      themeColor: tabMeta.themeColor,
      image: tabMeta.image,
      twitterCard: 'summary_large_image',
      siteName: 'LA General · Part 2 Hub',
      url: url.toString(),
    };
  }

  if (pathname === '/transition' || pathname === '/transition-key-dates') {
    const rawTab = (url.searchParams.get('tab') || '').trim().toLowerCase();
    const tabKey = LEGACY_TRANSITION_TAB_MAP[rawTab] || 'overview';
    const tabMeta = TRANSITION_TAB_META[tabKey];

    return {
      title: tabMeta.title,
      description: tabMeta.description,
      themeColor: tabMeta.themeColor,
      image: TRANSITION_HERO_IMAGE,
      twitterCard: 'summary_large_image',
      siteName: 'LA General · Transition Hub',
      url: url.toString(),
    };
  }

  if (pathname === '/patch-notes' || pathname === '/part2-patch-notes') {
    const rawTab = (url.searchParams.get('tab') || '').trim().toLowerCase();
    const tabKey = LEGACY_PATCH_NOTES_TAB_MAP[rawTab] || 'raids-gold';
    const tabMeta = PATCH_NOTES_TAB_META[tabKey];

    return {
      title: tabMeta.title,
      description: tabMeta.description,
      themeColor: tabMeta.themeColor,
      image: `${url.origin}/patch-notes/hero.webp`,
      twitterCard: 'summary_large_image',
      siteName: 'LA General · Patch Notes Hub',
      url: url.toString(),
    };
  }

  if (pathname === '/stats') {
    return {
      title: 'LA General — Thống kê cộng đồng Lost Ark',
      description:
        'Tổng quan số liệu Blacklist, Watchlist, Whitelist, Trusted, tỷ lệ bằng chứng & phân bố theo server Lost Ark.',
      themeColor: '#8b5cf6',
      image: `${url.origin}/og-image.png`,
      twitterCard: 'summary_large_image',
      siteName: 'LA General',
      url: url.toString(),
    };
  }

  return null;
}
