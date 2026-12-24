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

const LEGACY_GAME_GUIDE_CAT_MAP = {
  part2: 'part2',
  basics: 'basics',
  basic: 'basics',
  progression: 'progression',
  growth: 'progression',
  gear: 'progression',
  combat: 'combat',
  systems: 'systems',
  system: 'systems',
  contents: 'contents',
  content: 'contents',
  stronghold: 'stronghold',
  estate: 'stronghold',
  community: 'community',
  currency: 'currency',
  shop: 'currency',
};

const GAME_GUIDE_CAT_META = {
  part2: {
    title: 'Game Guide Part 2 — Tóm tắt thay đổi & Hệ thống mới (KR Official)',
    description:
      'Bản dịch tiếng Việt đầy đủ 71 trang Smilegate KR GameGuide (9 danh mục): tóm tắt chuyển đổi Part 2, Refining (연마), 16 slot, Magick Infusion, Ark Grid & Companion.',
    themeColor: '#6366F1',
  },
  basics: {
    title: 'Game Guide Part 2 — Hướng dẫn cơ bản & Ark Booster (8 trang)',
    description:
      'Ark Booster, điều khiển cơ bản, giao diện HUD, màn hình chọn nhân vật, hồ sơ nhân vật, di chuyển nhanh, tiện ích & nhiệm vụ.',
    themeColor: '#38BDF8',
  },
  progression: {
    title: 'Game Guide Part 2 — Tăng trưởng, Refining (연마), Honing & Ark Grid',
    description:
      'Đủ 11 hướng dẫn cốt lõi: Growth Management, Trang bị 16 slot, Refining (연마), Slot Honing, Magick Infusion, Engraving, Gem, Ark Grid, Ark Passive, Companion & Cards.',
    themeColor: '#D4AF37',
  },
  combat: {
    title: 'Game Guide Part 2 — Chiến đấu, Prowess, Combat Analyzer & Trixion',
    description:
      'Cơ chế chiến đấu Part 2, chỉ số Combat Stats (Prowess), thông tin & thiết lập kỹ năng, Combat Analyzer và phòng tập Trixion.',
    themeColor: '#F59E0B',
  },
  systems: {
    title: 'Game Guide Part 2 — Hệ thống, World Map, Golden Compass & Market',
    description:
      '13 trang hệ thống: World Map, Golden Compass, Avatar & Stylebook, nhuộm skin, nhạc phổ, Selfie, kho đồ, Market/Auction House, Pet, Trophy & Triport.',
    themeColor: '#14B8A6',
  },
  contents: {
    title: 'Game Guide Part 2 — Hoạt động, Raids, Guardian Frontier & Sea Fishing',
    description:
      '14 trang hoạt động: Adventurer Requests, Companion Expedition, Guardian Frontier, World Boss, Peyto Members, Toypia, Trade Skills, Sailing, Sea Fishing, Paradise & Raids.',
    themeColor: '#EF4444',
  },
  stronghold: {
    title: 'Game Guide Part 2 — Stronghold / Lãnh địa Roster (5 trang)',
    description:
      'Khởi đầu Stronghold, hệ thống chính (chế tạo, phái cử, nông trại), trang trí lãnh địa, cộng đồng & khu vui chơi.',
    themeColor: '#10B981',
  },
  community: {
    title: 'Game Guide Part 2 — Cộng đồng, Guild, Party/Raid Setup & Mail',
    description:
      '8 trang cộng đồng: Guild Part 2, Bạn bè, thiết lập Party & Raid, tương tác, hòm thư, LOATalk/Chat, giao dịch cá nhân & báo cáo.',
    themeColor: '#8B5CF6',
  },
  currency: {
    title: 'Game Guide Part 2 — Tiền tệ, Pheon, Aldebaran Merchant & Yoz\'s Jar',
    description:
      'Hướng dẫn các loại tiền tệ Part 2, cơ chế Pheon, thương hội Aldebaran Merchant Guild và Yoz\'s Jar.',
    themeColor: '#EAB308',
  },
};

const GAME_GUIDE_PAGE_MAP = {
  'changes-summary': ['part2', 'Tóm tắt các thay đổi'],
  '변경 사항 요약': ['part2', 'Tóm tắt các thay đổi'],
  'new-systems': ['part2', 'Hệ thống mới'],
  '신규 시스템': ['part2', 'Hệ thống mới'],
  'ark-booster': ['basics', 'Ark Booster'],
  '아크 부스터': ['basics', 'Ark Booster'],
  'basic-controls': ['basics', 'Hướng dẫn điều khiển cơ bản'],
  '기본 조작 방법': ['basics', 'Hướng dẫn điều khiển cơ bản'],
  'game-hud': ['basics', 'Giao diện trò chơi (HUD)'],
  '게임 화면': ['basics', 'Giao diện trò chơi (HUD)'],
  'character-select': ['basics', 'Màn hình chọn nhân vật'],
  '캐릭터 선택 화면': ['basics', 'Màn hình chọn nhân vật'],
  'character-profile': ['basics', 'Thông tin nhân vật'],
  '캐릭터 정보': ['basics', 'Thông tin nhân vật'],
  'travel-convenience': ['basics', 'Hệ thống di chuyển tiện ích'],
  '이동 편의 시스템': ['basics', 'Hệ thống di chuyển tiện ích'],
  'convenience-systems': ['basics', 'Hệ thống tiện ích'],
  '편의 시스템': ['basics', 'Hệ thống tiện ích'],
  quests: ['basics', 'Nhiệm vụ (Quest)'],
  퀘스트: ['basics', 'Nhiệm vụ (Quest)'],
  'growth-management': ['progression', 'Quản lý Tăng trưởng'],
  '성장 관리': ['progression', 'Quản lý Tăng trưởng'],
  equipment: ['progression', 'Trang bị'],
  장비: ['progression', 'Trang bị'],
  refining: ['progression', 'Tinh luyện (Refining)'],
  연마: ['progression', 'Tinh luyện (Refining)'],
  honing: ['progression', 'Cường hóa (Honing)'],
  재련: ['progression', 'Cường hóa (Honing)'],
  'magick-infusion': ['progression', 'Truyền Ma Lực (Magick Infusion)'],
  '마력 주입': ['progression', 'Truyền Ma Lực (Magick Infusion)'],
  engravings: ['progression', 'Khắc ấn (Engraving)'],
  각인: ['progression', 'Khắc ấn (Engraving)'],
  gems: ['progression', 'Ngọc (Gem)'],
  보석: ['progression', 'Ngọc (Gem)'],
  'ark-grid': ['progression', 'Ark Grid'],
  '아크 그리드': ['progression', 'Ark Grid'],
  'ark-passive': ['progression', 'Ark Passive'],
  '아크 패시브': ['progression', 'Ark Passive'],
  companions: ['progression', 'Đồng hành (Companion)'],
  동료: ['progression', 'Đồng hành (Companion)'],
  cards: ['progression', 'Thẻ bài (Cards)'],
  카드: ['progression', 'Thẻ bài (Cards)'],
  'combat-basics': ['combat', 'Cơ chế Chiến đấu'],
  '전투 방식': ['combat', 'Cơ chế Chiến đấu'],
  'combat-stats': ['combat', 'Đặc tính Chiến đấu'],
  '전투 특성': ['combat', 'Đặc tính Chiến đấu'],
  'combat-skills-info': ['combat', 'Kỹ năng Chiến đấu [Thông tin]'],
  '전투 스킬 [정보]': ['combat', 'Kỹ năng Chiến đấu [Thông tin]'],
  'combat-skills-setup': ['combat', 'Kỹ năng Chiến đấu [Thiết lập]'],
  '전투 스킬 [설정]': ['combat', 'Kỹ năng Chiến đấu [Thiết lập]'],
  'combat-analyzer': ['combat', 'Combat Analyzer (Phân tích Chiến đấu)'],
  '전투 분석기': ['combat', 'Combat Analyzer (Phân tích Chiến đấu)'],
  trixion: ['combat', 'Phòng tập Trixion'],
  수련장: ['combat', 'Phòng tập Trixion'],
  'world-map': ['systems', 'World Map'],
  월드맵: ['systems', 'World Map'],
  'golden-compass': ['systems', 'Golden Compass'],
  '황금 나침반': ['systems', 'Golden Compass'],
  'skins-stylebook': ['systems', 'Avatar & Style Book'],
  '아바타 및 스타일 북': ['systems', 'Avatar & Style Book'],
  'skin-crafting-dye': ['systems', 'Chế tạo & Nhuộm Avatar'],
  '아바타 제작 및 염색': ['systems', 'Chế tạo & Nhuộm Avatar'],
  'sheet-music': ['systems', 'Bản nhạc (Sheet Music)'],
  악보: ['systems', 'Bản nhạc (Sheet Music)'],
  'selfie-mode': ['systems', 'Chế độ Selfie'],
  '셀피 모드': ['systems', 'Chế độ Selfie'],
  'item-storage': ['systems', 'Lưu trữ vật phẩm'],
  '아이템 보관': ['systems', 'Lưu trữ vật phẩm'],
  'market-auction': ['systems', 'Sàn Giao Dịch (Market)'],
  거래소: ['systems', 'Sàn Giao Dịch (Market)'],
  pets: ['systems', 'Thú Cưng (Pet)'],
  펫: ['systems', 'Thú Cưng (Pet)'],
  coupons: ['systems', 'Mã Quà Tặng (Coupon)'],
  쿠폰: ['systems', 'Mã Quà Tặng (Coupon)'],
  trophies: ['systems', 'Cúp Kỷ Niệm (Trophy)'],
  트로피: ['systems', 'Cúp Kỷ Niệm (Trophy)'],
  'rapport-part1': ['systems', '[Phần 1] Độ Thân Thiết (Rapport)'],
  '[1부] 호감도': ['systems', '[Phần 1] Độ Thân Thiết (Rapport)'],
  triports: ['systems', 'Triport (Cổng Dịch Chuyển)'],
  스퀘어홀: ['systems', 'Triport (Cổng Dịch Chuyển)'],
  'adventurer-requests': ['contents', 'Adventurer Requests'],
  '모험가 의뢰': ['contents', 'Adventurer Requests'],
  'companion-expedition': ['contents', 'Companion Expedition'],
  '동료 원정대': ['contents', 'Companion Expedition'],
  'guardian-frontier': ['contents', 'Guardian Frontier'],
  '가디언 프론티어': ['contents', 'Guardian Frontier'],
  'world-boss': ['contents', 'World Boss'],
  '월드 보스': ['contents', 'World Boss'],
  'peyto-members': ['contents', 'Peyto Members'],
  '페이토 멤버스': ['contents', 'Peyto Members'],
  toypia: ['contents', 'Toypia'],
  토이피아: ['contents', 'Toypia'],
  'trade-skills': ['contents', 'Trade Skills (Kỹ năng sống)'],
  생활: ['contents', 'Trade Skills (Kỹ năng sống)'],
  sailing: ['contents', 'Hàng hải (Sailing)'],
  항해: ['contents', 'Hàng hải (Sailing)'],
  'sea-fishing': ['contents', 'Câu cá biển (Sea Fishing)'],
  '바다 낚시': ['contents', 'Câu cá biển (Sea Fishing)'],
  paradise: ['contents', 'Paradise (Thiên Đường)'],
  낙원: ['contents', 'Paradise (Thiên Đường)'],
  'adventure-tome': ['contents', 'Adventure Tome (Sách Phiêu Lưu)'],
  '모험의 서': ['contents', 'Adventure Tome (Sách Phiêu Lưu)'],
  collectibles: ['contents', 'Điểm Sưu Tầm (Collectibles)'],
  '수집형 포인트': ['contents', 'Điểm Sưu Tầm (Collectibles)'],
  raids: ['contents', 'Raid'],
  레이드: ['contents', 'Raid'],
  dungeons: ['contents', 'Dungeon'],
  던전: ['contents', 'Dungeon'],
  'stronghold-start': ['stronghold', 'Bắt đầu với Stronghold'],
  '영지 시작하기': ['stronghold', 'Bắt đầu với Stronghold'],
  'stronghold-systems': ['stronghold', 'Các hệ thống chính'],
  '주요 시스템': ['stronghold', 'Các hệ thống chính'],
  'stronghold-decor': ['stronghold', 'Trang trí Stronghold'],
  '영지 꾸미기': ['stronghold', 'Trang trí Stronghold'],
  'stronghold-community': ['stronghold', 'Cộng đồng Stronghold'],
  '영지 커뮤니티': ['stronghold', 'Cộng đồng Stronghold'],
  'stronghold-play': ['stronghold', 'Khu vui chơi & Vận hành trò chơi'],
  '놀이 공간 및 운영': ['stronghold', 'Khu vui chơi & Vận hành trò chơi'],
  guild: ['community', 'Guild'],
  길드: ['community', 'Guild'],
  friends: ['community', 'Bạn bè'],
  친구: ['community', 'Bạn bè'],
  'party-raid-setup': ['community', 'Thiết lập Party & Raid'],
  '파티 및 공격대 설정': ['community', 'Thiết lập Party & Raid'],
  interactions: ['community', 'Tương tác'],
  상호작용: ['community', 'Tương tác'],
  mail: ['community', 'Thư (Mail)'],
  우편: ['community', 'Thư (Mail)'],
  'loatalk-chat': ['community', 'LoaTalk & Chat'],
  '로아톡 및 채팅': ['community', 'LoaTalk & Chat'],
  'personal-trade': ['community', 'Giao dịch cá nhân'],
  개인거래: ['community', 'Giao dịch cá nhân'],
  report: ['community', 'Báo cáo vi phạm'],
  신고: ['community', 'Báo cáo vi phạm'],
  currencies: ['currency', 'Hướng dẫn tiền tệ'],
  '재화 안내': ['currency', 'Hướng dẫn tiền tệ'],
  pheons: ['currency', 'Pheon'],
  페온: ['currency', 'Pheon'],
  'aldebaran-merchant-guild': ['currency', 'Aldebaran Merchant Guild'],
  '알데바란 모험 상단': ['currency', 'Aldebaran Merchant Guild'],
  'yoz-jar': ['currency', "Yoz's Jar"],
  '요즈의 항아리': ['currency', "Yoz's Jar"],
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

  if (pathname === '/game-guide' || pathname === '/guide') {
    const rawPage = (url.searchParams.get('page') || '').trim().toLowerCase();
    const pageEntry = rawPage ? GAME_GUIDE_PAGE_MAP[rawPage] : null;
    const rawCat = (url.searchParams.get('cat') || '').trim().toLowerCase();
    const catKey = pageEntry ? pageEntry[0] : LEGACY_GAME_GUIDE_CAT_MAP[rawCat] || 'part2';
    const catMeta = GAME_GUIDE_CAT_META[catKey];
    const title = pageEntry
      ? `${pageEntry[1]} — Lost Ark Part 2 Game Guide`
      : catMeta.title;

    return {
      title,
      description: catMeta.description,
      themeColor: catMeta.themeColor,
      image: `${url.origin}/patch-notes/hero.webp`,
      twitterCard: 'summary_large_image',
      siteName: 'LA General · Game Guide Hub',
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
