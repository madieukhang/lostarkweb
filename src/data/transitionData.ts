import type { Part2Media } from './part2Data';

export type TransitionViewId =
  | 'overview'
  | 'before-transition'
  | 'transfer-matrix'
  | 'optout-platform'
  | 'faq';

export type TransitionFaqCategory = 'all' | 'schedule' | 'account' | 'data' | 'shop' | 'support';

export interface TransitionNavView {
  id: TransitionViewId;
  shortLabel: string;
  title: string;
  subtitle: string;
  badge?: string;
  keywords: string[];
}

export interface TransitionSearchEntry {
  id: string;
  viewId: TransitionViewId;
  anchorId?: string;
  sectionLabel: string;
  title: string;
  snippet: string;
  keywords: string;
}

export const TRANSITION_SOURCE_URL =
  'https://www.playlostark.com/en-us/news/articles/transition-key-dates';
export const SMILEGATE_TEASER_URL = 'https://lostarkglobal.game.onstove.com/teaser';
export const AGS_HELP_URL = 'https://help.playlostark.com';
export const AGS_REFUND_POLICY_URL =
  'https://help.playlostark.com/hc/en-us/articles/37754441029019-Amazon-Game-Studios-Refund-Policy';

export const TRANSITION_HERO_IMAGE =
  'https://images.ctfassets.net/umhrp0op95v1/7ibH8ToPWSkVNaHBZHAxUW/b6c50e8a524270c26f41be2ef1fa9840/LA_Blog_SS_10_1920.jpg';

export const TRANSITION_HERO_MEDIA: Part2Media = {
  url: TRANSITION_HERO_IMAGE,
  alt: 'Lost Ark Transition: Key Dates and What to Expect',
  caption: 'Thông báo chính thức chuyển giao vận hành Lost Ark từ Amazon Games sang Smilegate.',
  href: TRANSITION_SOURCE_URL,
};

export const TRANSITION_NAV_VIEWS: TransitionNavView[] = [
  {
    id: 'overview',
    shortLabel: 'Mốc ngày',
    title: '1. Tổng quan & Mốc thời gian',
    subtitle: 'Tóm tắt chuyển giao & 5 mốc chính PT/UTC/VN',
    badge: '17–20/01',
    keywords: [
      'Amazon Games', 'Smilegate', 'transition', '30/12', '11/01', '13/01', '17/01', '18/01', '20/01',
      'maintenance', 'downtime', 'Part 2', 'key dates', 'GMT+7',
    ],
  },
  {
    id: 'before-transition',
    shortLabel: 'Cần làm trước',
    title: '2. Chuẩn bị & Checklist',
    subtitle: 'Royal Crystals, Aura/Azena, Mail & 7 bước',
    badge: '7 bước',
    keywords: [
      'Royal Crystals', 'RC', 'Currency Exchange', 'Steam Subscriptions', 'Crystalline Aura',
      'Azena\'s Blessing', 'Product Inventory', 'mail', 'Compensation', 'Monthly update gifts',
      'Customer support grants', 'First-time login rewards', 'checklist', 'region',
    ],
  },
  {
    id: 'transfer-matrix',
    shortLabel: 'Chuyển / Không',
    title: '3. Gì chuyển & Gì không chuyển',
    subtitle: 'Thay đổi / Giữ nguyên, dữ liệu mất & giữ lại',
    badge: 'QUAN TRỌNG',
    keywords: [
      'What Changes', 'What Stays the Same', 'What Won\'t Transfer', 'mail', 'memos', 'friends list',
      'blacklist', 'guild', 'Stronghold', 'quiz', 'chat history', 'preset', 'Gem Presets',
      'Stylebook', 'NPC renames', 'ban', 'penalty', 'IP addresses', 'Auction House',
    ],
  },
  {
    id: 'optout-platform',
    shortLabel: 'Opt-Out & STOVE',
    title: '4. Opt-Out, ToS & Nền tảng',
    subtitle: 'Hủy opt-out, popup 12+12 tháng, Steam & STOVE',
    keywords: [
      'opt-out', 'opt out', 'reversal', 'help.playlostark.com', 'guild leader', 'Terms of Service',
      'ToS', '12 months', '24 months', 'deleted', 'Steam', 'STOVE', 'cross-progression', 'handover',
      'playlostark.com', 'social channels',
    ],
  },
  {
    id: 'faq',
    shortLabel: 'FAQ (34)',
    title: '5. Toàn bộ FAQ chính thức',
    subtitle: '34 câu hỏi đáp đầy đủ + lọc theo chủ đề',
    badge: '34 câu',
    keywords: [
      'FAQ', 'Auction House', 'refund', 'support tickets', 'duplicate names', 'reinstall',
      'client update', 'ban', 'penalty', 'STOVE', 'Steam', 'Opt-out',
    ],
  },
];

const VIEW_ALIAS_MAP: Record<string, TransitionViewId> = {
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

export function resolveTransitionViewId(raw: string | null | undefined): TransitionViewId {
  if (!raw) return 'overview';
  return VIEW_ALIAS_MAP[raw.toLowerCase()] ?? 'overview';
}

export const TRANSITION_HERO_BADGES = [
  { label: 'Chuyển giao: Amazon → Smilegate', tone: 'gold' as const },
  { label: 'Bảo trì: 17/01 PT (18/01 UTC)', tone: 'crimson' as const },
  { label: 'Mở lại dự kiến: 20/01/2027', tone: 'cyan' as const },
];

export interface TransitionMilestone {
  datePt: string;
  dateVn: string;
  title: string;
  badge: string;
  tone: 'gold' | 'crimson' | 'cyan' | 'emerald' | 'purple';
  summary: string;
  bullets: string[];
}

export const TRANSITION_TIMELINE: TransitionMilestone[] = [
  {
    datePt: '30/12/2026 (sau bảo trì)',
    dateVn: 'Tối 30/12/2026 (GMT+7)',
    title: 'Đóng mua Royal Crystals & dừng gói đăng ký Steam',
    badge: 'SHOP FREEZE',
    tone: 'gold',
    summary: 'Kết thúc việc nạp thêm Royal Crystals (RC) mới và ngừng bán gói đăng ký qua Steam.',
    bullets: [
      'Royal Crystals và mọi tiền tệ trong game bạn đang sở hữu không bị ảnh hưởng và sẽ chuyển nguyên vẹn.',
      'Các gói Subscriptions bán qua Steam không còn được cung cấp.',
      'Vẫn tiêu được số RC sẵn có trong in-game store cho tới bảo trì ngày 13/01/2027.',
    ],
  },
  {
    datePt: '11/01/2027 — 11:59 PM PT',
    dateVn: '12/01/2027 — 14:59 GMT+7',
    title: 'Hạn chót hủy yêu cầu Opt-Out (Opt-Out Reversal)',
    badge: 'DEADLINE CUỐI',
    tone: 'crimson',
    summary: 'Mốc chốt cuối cùng nếu trước đó bạn từng gửi yêu cầu từ chối chuyển dữ liệu (opt-out).',
    bullets: [
      'Sau 11:59 PM PT ngày 11/01/2027, quyết định opt-out là vĩnh viễn và không thể đảo ngược.',
      'Hủy opt-out tại help.playlostark.com bằng tài khoản Amazon → nút chat support ở góc dưới bên phải.',
    ],
  },
  {
    datePt: '13/01/2027 — 12:00 AM PT',
    dateVn: '13/01/2027 — 15:00 GMT+7',
    title: 'Đóng In-game Store & Currency Exchange',
    badge: 'STORE CLOSED',
    tone: 'purple',
    summary: 'Cửa hàng trong game và sàn đổi tiền tệ (Currency Exchange) tạm đóng để chuẩn bị di chuyển dữ liệu.',
    bullets: [
      'Hoàn tất mua sắm bằng Royal Crystals, Crystalline Aura hoặc Azena\'s Blessing trước thời điểm này.',
      'Store sẽ mở lại sau khi bảo trì chuyển giao hoàn tất dưới sự vận hành của Smilegate.',
    ],
  },
  {
    datePt: 'Chủ nhật 17/01 PT (Thứ hai 18/01 UTC & KST)',
    dateVn: '18/01/2027 (giờ chính xác thông báo sau)',
    title: 'Bắt đầu bảo trì chuyển giao sang Smilegate',
    badge: 'MAINTENANCE',
    tone: 'crimson',
    summary: 'Game offline để chuyển toàn bộ tài khoản, nhân vật, tiến độ và entitlements sang Smilegate.',
    bullets: [
      'Bắt buộc nhận hết vật phẩm trong mail và các quà miễn phí ở Product Inventory trước giờ bảo trì.',
      'Toàn bộ tin đăng Auction House sẽ bị hủy và vật phẩm được hoàn trả qua mail.',
      'Bản cập nhật Part 2 được áp dụng đồng thời ngay trong ngày chuyển giao.',
    ],
  },
  {
    datePt: 'Thứ tư 20/01/2027 (Mục tiêu mở lại)',
    dateVn: 'Dự kiến 20/01/2027',
    title: 'Mở server dưới Smilegate + Part 2 + STOVE',
    badge: 'RELAUNCH',
    tone: 'emerald',
    summary: 'Mở lại server tối ưu downtime để không ảnh hưởng lịch weekly content, khởi động kỷ nguyên Smilegate.',
    bullets: [
      'Đăng nhập bằng Steam như cũ → chấp nhận Terms of Service (ToS) của Smilegate qua popup in-game.',
      'Store mở lại, nền tảng STOVE được bổ sung (dùng chung tiến độ nếu đăng ký bằng cùng Steam ID).',
      'Lưu ý: Royal Crystals mua sau ngày 20/01/2027 không còn đủ điều kiện xin chuyển region qua Customer Service.',
    ],
  },
];

export const BEFORE_TRANSITION_BLOCKS = [
  {
    id: 'royal-crystals',
    title: 'Royal Crystals (RC) & Quản lý theo Region',
    badge: 'QUAN TRỌNG',
    tone: 'gold' as const,
    summary: 'Mua RC bị tắt sau bảo trì 30/12/2026; tiêu RC còn dùng được tới 13/01/2027 (12:00 AM PT / 15:00 GMT+7).',
    points: [
      'Mọi Royal Crystals và tiền tệ in-game bạn đang có đều chuyển nguyên vẹn sang Smilegate.',
      'Store và Currency Exchange đóng khi bắt đầu bảo trì 13/01/2027 (12:00 AM PT) và mở lại sau chuyển giao.',
      'Sau chuyển giao, số dư RC được quản lý theo từng region: toàn bộ RC còn lại sẽ tự động chuyển về region chứa nhân vật có level cao nhất của bạn.',
      'Nếu muốn chuyển RC sang region khác sau chuyển giao, có thể liên hệ Smilegate Customer Service.',
      'RC mua sau ngày 20/01/2027 sẽ KHÔNG đủ điều kiện yêu cầu chuyển region qua Customer Service.',
    ],
  },
  {
    id: 'subscriptions',
    title: 'Steam Subscriptions, Crystalline Aura & Azena\'s Blessing',
    badge: 'TIME-LIMITED',
    tone: 'cyan' as const,
    summary: 'Các gói đăng ký bán qua Steam đã ngừng cung cấp.',
    points: [
      'Crystalline Aura và Azena\'s Blessing vẫn mua được trong in-game shop cho tới khi đóng cửa ngày 13/01/2027.',
      'Thời gian còn lại của Crystalline Aura và Azena\'s Blessing sẽ được chuyển tiếp xuyên suốt quá trình chuyển giao.',
      'Sẽ có một bài viết riêng giải thích chi tiết cách điều chỉnh các gói dịch vụ giới hạn thời gian này.',
    ],
  },
  {
    id: 'mail-product-inventory',
    title: 'Bắt buộc nhận Mail & 4 loại quà miễn phí trong Product Inventory',
    badge: 'CẢNH BÁO MẤT QUÀ',
    tone: 'crimson' as const,
    summary: 'Phải nhận TRƯỚC khi bắt đầu bảo trì Chủ nhật 17/01 PT (Thứ hai 18/01 UTC). Nội dung text của thư (tiêu đề & lời nhắn) sẽ không được chuyển.',
    points: [
      'Compensation rewards (Quà đền bù)',
      'Monthly update gifts (Quà cập nhật hằng tháng)',
      'Customer support grants (Vật phẩm hỗ trợ từ CS)',
      'First-time login rewards (Quà đăng nhập lần đầu)',
      'Vật phẩm đã mua từ store và Steam retail items (Founder\'s Packs, Abyssal Support Packs...) vẫn chuyển theo tài khoản — nhưng vẫn khuyến nghị nhận hết cho chắc chắn.',
    ],
  },
];

export const TRANSITION_CHECKLIST_ITEMS = [
  {
    id: 'tr-chk-1',
    num: 1,
    text: 'Đọc bài viết/hướng dẫn Part 2 để nắm rõ các thay đổi trang bị, hệ thống tăng trưởng và vật phẩm chuyển đổi.',
    linkTo: '/part2',
    linkLabel: 'Mở Part 2 Hub',
  },
  {
    id: 'tr-chk-2',
    num: 2,
    text: 'Nhận hết vật phẩm đang chờ trong in-game mail (vì tiêu đề & nội dung thư sẽ không chuyển) trước 17/01 PT / 18/01 UTC.',
  },
  {
    id: 'tr-chk-3',
    num: 3,
    text: 'Nhận sạch 4 nhóm quà miễn phí trong Product Inventory: Compensation rewards, Monthly update gifts, Customer support grants & First-time login rewards.',
  },
  {
    id: 'tr-chk-4',
    num: 4,
    text: 'Nếu từng gửi yêu cầu Opt-Out và muốn đổi ý, gửi ticket hủy Opt-Out trước 11:59 PM PT ngày 11/01/2027 (14:59 GMT+7 ngày 12/01).',
  },
  {
    id: 'tr-chk-5',
    num: 5,
    text: 'Tiêu số Royal Crystals bạn muốn dùng trước khi Store & Currency Exchange đóng lúc 12:00 AM PT ngày 13/01/2027 (tùy chọn — tiền tệ vẫn chuyển đủ).',
  },
  {
    id: 'tr-chk-6',
    num: 6,
    text: 'Đăng ký nhận tin từ đội ngũ Smilegate tại website teaser chính thức (lostarkglobal.game.onstove.com/teaser).',
    externalUrl: SMILEGATE_TEASER_URL,
    linkLabel: 'Mở Teaser Smilegate',
  },
  {
    id: 'tr-chk-7',
    num: 7,
    text: 'Sau bảo trì: mở Steam, đăng nhập lần đầu và nhấn đồng ý Terms of Service (ToS) của Smilegate trên popup in-game (quá trình migrate mất vài giây đến vài phút).',
  },
];

export const TRANSFER_MATRIX_DATA = {
  whatChanges: [
    'Nhà phát hành (Publisher): từ Amazon Games sang Smilegate',
    'Đơn vị hỗ trợ khách hàng (Customer Support provider)',
    'Điều khoản dịch vụ (Terms of Service — chấp nhận qua popup in-game)',
    'Chính sách hoàn tiền cho các giao dịch mới (Smilegate tự áp dụng chính sách riêng)',
    'Đội ngũ vận hành (Live Operations) và các kênh cộng đồng',
    'Đơn vị vận hành In-game Store',
    'Website chính thức (playlostark.com) và các kênh mạng xã hội',
    'Bổ sung nền tảng STOVE bên cạnh Steam',
  ],
  whatStaysSame: [
    'Tài khoản Steam của bạn',
    'Nhân vật, tiến độ (progression) và hòm đồ (inventory)',
    'Nền tảng chơi game (Steam)',
    'Dữ liệu game và các quyền lợi đã sở hữu (entitlements)',
    'Quyền truy cập vào game (không cần cài lại từ đầu)',
    'Tiền tệ trong game và số dư ví (in-game currencies & wallet balances)',
  ],
  wontTransfer: [
    'In-game mail (tiêu đề và nội dung chữ bên trong thư)',
    'Friends list memos và tên nhóm bạn bè (group names)',
    'Blacklist memos (ghi chú danh sách chặn)',
    'Guild member nicknames và memos',
    'Lời nhắn quà tặng Stronghold (gift messages) và dữ liệu quiz',
    'Lịch sử chat & tin nhắn (Chat history)',
    'Quà miễn phí chưa nhận trong Product Inventory: first-time login rewards, monthly update gifts, compensation rewards, customer support grants (phải nhận trước 17/01 PT / 18/01 UTC)',
    'Support tickets cũ (vấn đề trước chuyển giao do Amazon Games xử lý; sau chuyển giao liên hệ Smilegate)',
    'Địa chỉ IP (loại trừ hoàn toàn khỏi quá trình chuyển dữ liệu cá nhân)',
  ],
  willTransferDetails: [
    'Tên Preset (gear, gem, skin, skill...) — lưu ý bản cập nhật Part 2 có thể ảnh hưởng tính khả dụng (VD: Gem Presets)',
    'Tên tàu (Ship names)',
    'Tiêu đề & mô tả Stylebook',
    'Cấu trúc Portrait (ảnh đại diện nhân vật)',
    'Tên slot & playlist trong Stronghold',
    'Ghi chú bản đồ (map memos) & chiến đấu (combat memos)',
    'Tên đổi lại của NPC (NPC renames)',
    'Danh sách Friends list & Blacklist (không kèm memo/group name)',
    'Guild giữ nguyên (nếu Guild Leader opt-out, thành viên đủ điều kiện tiếp theo tự kế thừa quyền Leader)',
    'Lịch sử mua hàng, số dư ví, lịch sử ban/phạt (account bị ban vĩnh viễn vẫn tiếp tục bị ban) & game logs',
    'Toàn bộ vật phẩm đã mua trong store và Steam retail items (Founder\'s Packs, Abyssal Support Packs...)',
  ],
};

export const OPTOUT_PLATFORM_DATA = {
  optOutConsequences: [
    'Nhân vật, tiến độ (progression) và hòm đồ (inventory) sẽ KHÔNG được chuyển sang Smilegate.',
    'Mọi vật phẩm đã mua, Steam retail items và tiền tệ trong game sẽ KHÔNG được chuyển.',
    'Bạn buộc phải bắt đầu từ tài khoản trắng nếu muốn chơi Lost Ark dưới Smilegate.',
    'Sau 11:59 PM PT ngày 11/01/2027 (14:59 GMT+7 ngày 12/01), quyết định là vĩnh viễn.',
    'Dữ liệu tài khoản phía Amazon Games được xử lý theo chính sách lưu trữ & xóa dữ liệu tiêu chuẩn.',
    'Nếu một Guild Leader chọn opt-out, thành viên đủ điều kiện tiếp theo sẽ tự động kế thừa chức Guild Leader sau bảo trì.',
  ],
  reversalSteps: [
    'Truy cập trang hỗ trợ https://help.playlostark.com',
    'Đăng nhập bằng tài khoản Amazon của bạn',
    'Dùng tính năng Chat Support ở góc dưới bên phải màn hình để gửi ticket hủy Opt-Out (opt-out reversal ticket)',
    'Hoàn tất trước hạn chót 11:59 PM PT ngày 11/01/2027 (14:59 GMT+7 ngày 12/01/2027)',
  ],
  tosTimeline: [
    {
      phase: '0 – 12 tháng đầu',
      title: 'Chấp nhận trực tiếp trong game',
      tone: 'emerald' as const,
      desc: 'Bạn có 12 tháng sau chuyển giao để đăng nhập và nhấn đồng ý Smilegate Terms of Service qua popup in-game (không bắt buộc phải làm ngay ngày đầu).',
    },
    {
      phase: '12 – 24 tháng tiếp theo',
      title: 'Kích hoạt qua Customer Support',
      tone: 'gold' as const,
      desc: 'Nếu lỡ hạn 12 tháng đầu, trong 12 tháng kế tiếp bạn vẫn có thể hoàn tất chuyển giao thông qua bộ phận hỗ trợ khách hàng (Customer Support).',
    },
    {
      phase: 'Sau 24 tháng',
      title: 'Xóa vĩnh viễn dữ liệu',
      tone: 'crimson' as const,
      desc: 'Mọi dữ liệu tài khoản chưa được chấp nhận điều khoản sau tròn 24 tháng sẽ bị xóa bỏ.',
    },
  ],
  platforms: [
    {
      title: 'Steam (Giữ nguyên)',
      tone: 'cyan' as const,
      points: [
        'Tài khoản Steam không đổi; không cần cài lại game hay mua lại bất kỳ gói nào.',
        'Có thể cần tải một bản client update thông qua Steam sau bảo trì chuyển giao.',
        'Đăng nhập lần đầu → đồng ý ToS → hệ thống migrate từ vài giây tới vài phút.',
      ],
    },
    {
      title: 'STOVE (Nền tảng bổ sung)',
      tone: 'gold' as const,
      points: [
        'Sau chuyển giao, Lost Ark sẽ có mặt thêm trên nền tảng STOVE của Smilegate.',
        'Đăng ký thành viên STOVE bằng cùng Steam ID để liên kết tài khoản.',
        'Tiến độ tài khoản được đồng bộ dùng chung hoàn toàn giữa Steam và STOVE.',
      ],
    },
  ],
  whatsNext: [
    'Thông báo bảo trì cuối cùng (gồm giờ bắt đầu và kết thúc chính xác) sẽ được công bố trước ngày chuyển giao.',
    'Theo dõi thông báo trên các kênh chính thức: Steam, Discord, X, Instagram, Facebook, TikTok, YouTube và in-game.',
    'Các kênh mạng xã hội sẽ được bàn giao sang Smilegate trước ngày chuyển giao; tên miền playlostark.com sẽ chuyển sang Smilegate quanh ngày chuyển giao (có thông báo từng đợt).',
    'Đăng ký nhận tin mới tại website teaser của Smilegate: lostarkglobal.game.onstove.com/teaser.',
    'Chi tiết thay đổi của các gói dịch vụ giới hạn thời gian & sản phẩm shop sẽ có trong một bài viết riêng.',
  ],
};

export interface TransitionFaqItem {
  id: string;
  category: Exclude<TransitionFaqCategory, 'all'>;
  question: string;
  answer: string;
  bullets?: string[];
}

export const TRANSITION_FAQ_CATEGORIES: { id: TransitionFaqCategory; label: string }[] = [
  { id: 'all', label: 'Tất cả (34)' },
  { id: 'schedule', label: 'Lịch & Bảo trì' },
  { id: 'account', label: 'Tài khoản, Opt-Out & STOVE' },
  { id: 'data', label: 'Dữ liệu, Guild & Vật phẩm' },
  { id: 'shop', label: 'Shop, RC & Refund' },
  { id: 'support', label: 'Hỗ trợ & Kênh tin tức' },
];

// ALL 34 Official FAQs from playlostark.com/en-us/news/articles/transition-key-dates
export const TRANSITION_FAQ_ITEMS: TransitionFaqItem[] = [
  {
    id: 'faq-1',
    category: 'schedule',
    question: 'Chuyện gì đang xảy ra với Lost Ark?',
    answer:
      'Amazon Games đang chuyển giao quyền phát hành Lost Ark tại phương Tây về lại nhà phát triển gốc là Smilegate. Điều này có nghĩa Smilegate sẽ trực tiếp vận hành game từ nay về sau. Cả hai đội ngũ cam kết thực hiện quá trình chuyển đổi mượt mà nhất có thể.',
  },
  {
    id: 'faq-2',
    category: 'schedule',
    question: 'Lost Ark có đóng cửa (ending) không?',
    answer:
      'Không. Lost Ark không hề đóng cửa. Quyền phát hành chỉ chuyển từ Amazon Games sang Smilegate để tiếp tục vận hành lâu dài.',
  },
  {
    id: 'faq-3',
    category: 'schedule',
    question: 'Quá trình chuyển giao diễn ra khi nào?',
    answer:
      'Bảo trì chuyển giao bắt đầu vào Thứ hai ngày 18/01/2027 theo giờ UTC/KST (Chủ nhật ngày 17/01/2027 tại khu vực châu Mỹ — PT).',
  },
  {
    id: 'faq-4',
    category: 'schedule',
    question: 'Thời gian bảo trì (downtime) kéo dài bao lâu?',
    answer:
      'Mục tiêu là giảm thiểu gián đoạn gameplay và lịch weekly content, nên đội ngũ nhắm tới mở lại game vào Thứ tư ngày 20/01/2027. Giờ bắt đầu chính xác và thời lượng ước tính sẽ được công bố gần ngày bảo trì.',
  },
  {
    id: 'faq-5',
    category: 'account',
    question: 'Điều gì sẽ thay đổi đối với người chơi?',
    answer:
      'Tài khoản, nhân vật, tiến độ, hòm đồ, nền tảng (Steam), dữ liệu game và quyền truy cập đều giữ nguyên (trừ trường hợp bạn opt-out). Những thứ thay đổi là nhà phát hành, đơn vị hỗ trợ khách hàng, kênh & chính sách support, đội ngũ vận hành và Terms of Service (bạn sẽ được yêu cầu chấp nhận ToS của Smilegate).',
  },
  {
    id: 'faq-6',
    category: 'schedule',
    question: 'Trước ngày chuyển giao có còn cập nhật nội dung không?',
    answer:
      'Có. Lost Ark vẫn cập nhật hàng tuần và hoạt động bình thường dưới Amazon Games cho tới ngày chuyển giao. Lịch cập nhật ngay sát ngày chuyển giao có thể được điều chỉnh để bảo đảm truyền tải dữ liệu ổn định. Sau đó, Smilegate sẽ quản lý toàn bộ nội dung và roadmap tương lai.',
  },
  {
    id: 'faq-7',
    category: 'data',
    question: 'Các tin đăng trên Auction House của tôi sẽ ra sao?',
    answer:
      'Để chuyển giao mượt mà, toàn bộ vật phẩm đang treo trên Auction House sẽ bị hủy niêm yết và hoàn trả về cho bạn qua mail. Các vật phẩm chịu ảnh hưởng bởi Part 2 sẽ được xử lý theo quy tắc trong bài Part 2.',
  },
  {
    id: 'faq-8',
    category: 'account',
    question: 'Tôi vẫn chơi bằng tài khoản Steam hiện tại được chứ?',
    answer:
      'Có. Tài khoản Steam của bạn không thay đổi. Sau chuyển giao, bạn chỉ cần tiếp tục chơi bằng đúng tài khoản Steam đó sau khi chấp nhận Terms of Service của Smilegate.',
  },
  {
    id: 'faq-9',
    category: 'account',
    question: 'Sau chuyển giao có thể chơi trên nền tảng nào khác không?',
    answer:
      'Có. Lost Ark cũng sẽ có mặt trên nền tảng STOVE của Smilegate. Khi bạn đăng ký thành viên STOVE bằng đúng Steam ID đó, bạn có thể chơi trên STOVE và toàn bộ tiến độ tài khoản được đồng bộ chung giữa Steam và STOVE.',
  },
  {
    id: 'faq-10',
    category: 'account',
    question: 'Các server và region hiện tại có giữ nguyên không?',
    answer: 'Có. Tên server và region sẽ được giữ nguyên như cũ.',
  },
  {
    id: 'faq-11',
    category: 'data',
    question: 'Dữ liệu cá nhân của tôi được xử lý thế nào khi chuyển giao?',
    answer:
      'Dữ liệu game (nhân vật, tiến độ, hòm đồ), Steam ID, lịch sử mua hàng, số dư ví, lịch sử ban/phạt và game logs đều được chuyển sang Smilegate để duy trì tài khoản. Các danh mục bị loại trừ hoàn toàn: địa chỉ IP, lịch sử chat/tin nhắn và nội dung text của in-game mail.',
  },
  {
    id: 'faq-12',
    category: 'account',
    question: 'Chuyện gì xảy ra nếu tôi đã chọn Opt-Out?',
    answer: 'Nếu bạn chọn opt-out, dữ liệu tài khoản sẽ KHÔNG được chuyển sang Smilegate:',
    bullets: [
      'Nhân vật, tiến độ và hòm đồ sẽ không được giữ lại.',
      'Vật phẩm đã mua, Steam retail items và tiền tệ in-game sẽ không chuyển sang.',
      'Bạn sẽ phải chơi lại từ đầu nếu muốn tham gia dưới sự vận hành của Smilegate.',
      'Sau 11:59 PM PT ngày 11/01/2027, quyết định này là cuối cùng và không thể đổi.',
      'Dữ liệu phía Amazon Games sẽ xử lý theo chính sách lưu trữ & xóa dữ liệu tiêu chuẩn.',
    ],
  },
  {
    id: 'faq-13',
    category: 'account',
    question: 'Tôi đã gửi yêu cầu Opt-Out rồi, giờ đổi ý có hủy được không?',
    answer:
      'Bạn còn hạn tới 11:59 PM PT ngày 11/01/2027 (14:59 GMT+7 ngày 12/01) để đảo ngược yêu cầu. Truy cập https://help.playlostark.com, đăng nhập bằng tài khoản Amazon, rồi dùng tính năng chat support ở góc dưới bên phải để gửi ticket hủy opt-out. Sau mốc này quyết định sẽ là vĩnh viễn.',
  },
  {
    id: 'faq-14',
    category: 'account',
    question: 'Tôi có cần đăng ký gì để đảm bảo dữ liệu được chuyển không?',
    answer:
      'Không. Dữ liệu game sẽ tự động được chuyển sang Smilegate trong đợt migrate tiêu chuẩn. Sau chuyển giao, bạn chỉ cần thực hiện bước kích hoạt tài khoản với Smilegate bằng cách đồng ý Terms of Service để chơi tiếp.',
  },
  {
    id: 'faq-15',
    category: 'account',
    question: 'Tôi có bắt buộc phải đồng ý Terms of Service của Smilegate ngay lập tức không?',
    answer:
      'Không. Bạn có 12 tháng để chấp nhận ToS qua popup trực tiếp trong game. Trong 12 tháng kế tiếp, bạn vẫn có thể hoàn tất qua Customer Support. Dữ liệu chưa được chấp nhận sau tròn 24 tháng sẽ bị xóa.',
  },
  {
    id: 'faq-16',
    category: 'data',
    question: 'Guild sẽ ra sao nếu có thành viên hoặc Leader opt-out?',
    answer:
      'Guild không bị ảnh hưởng bởi chuyển giao. Nếu Guild Leader opt-out, thành viên đủ điều kiện tiếp theo sẽ tự động kế thừa chức Guild Leader sau bảo trì.',
  },
  {
    id: 'faq-17',
    category: 'data',
    question: 'Nhân vật, vật phẩm và tiến độ của tôi có được chuyển hết không?',
    answer:
      'Có (trừ khi bạn opt-out). Điều này bao gồm tất cả vật phẩm đã mua trong store và Steam retail items (Founder\'s Packs, Abyssal Support Packs...). Tuy nhiên, bắt buộc phải nhận 4 loại quà miễn phí trong Product Inventory trước khi bảo trì bắt đầu ngày 17/01 PT / 18/01 UTC:',
    bullets: [
      'Compensation rewards',
      'Monthly update gifts',
      'Customer support grants',
      'First-time login rewards',
    ],
  },
  {
    id: 'faq-18',
    category: 'shop',
    question: 'Số dư tiền tệ in-game của tôi sẽ thế nào?',
    answer:
      'Mọi tiền tệ in-game được chuyển đầy đủ. Riêng số dư Royal Crystals (RC) sau chuyển giao sẽ được quản lý theo region (tự động cấp về region có nhân vật level cao nhất của bạn).',
  },
  {
    id: 'faq-19',
    category: 'shop',
    question: 'Các gói đăng ký (subscriptions) đang hoạt động thì sao?',
    answer:
      'Các gói bán qua Steam không còn được cung cấp. Toàn bộ thời gian còn lại của Crystalline Aura hoặc Azena\'s Blessing vẫn được chuyển tiếp qua đợt bảo trì. Sẽ có bài thông báo riêng về cách điều chỉnh các gói này.',
  },
  {
    id: 'faq-20',
    category: 'account',
    question: 'Lịch sử ban hoặc hình phạt có được chuyển không?',
    answer:
      'Có. Lịch sử xử phạt (bans, suspensions, penalties) được chuyển sang Smilegate. Tài khoản bị ban vĩnh viễn vẫn tiếp tục bị ban.',
  },
  {
    id: 'faq-21',
    category: 'data',
    question: 'Những dữ liệu nào sẽ KHÔNG được chuyển?',
    answer: 'Các mục sau không nằm trong quá trình chuyển giao (ngoài ra các tên preset, tàu, Stylebook, Stronghold playlist, map/combat memos, NPC renames vẫn chuyển, lưu ý Part 2 có thể ảnh hưởng Gem Presets):',
    bullets: [
      'In-game mail (tiêu đề và nội dung thư)',
      'Friends list memos và tên nhóm bạn bè',
      'Blacklist memos',
      'Guild member nicknames và memos',
      'Stronghold gift messages và dữ liệu quiz',
      'Chat history',
      'Quà miễn phí chưa nhận trong Product Inventory (first-time login, monthly update gifts, compensation, CS grants)',
    ],
  },
  {
    id: 'faq-22',
    category: 'data',
    question: 'Friends list và Guild của tôi sẽ ra sao?',
    answer:
      'Danh sách Friends list và Blacklist vẫn được chuyển, nhưng memo bạn bè, tên nhóm và blacklist memo sẽ mất. Guild giữ nguyên; nếu Guild Leader opt-out thì thành viên đủ điều kiện tiếp theo tự kế thừa.',
  },
  {
    id: 'faq-23',
    category: 'data',
    question: 'Có xảy ra trùng tên nhân vật hoặc Guild không?',
    answer:
      'Không. Mọi thứ được chuyển nguyên trạng nên không xảy ra đụng tên. Tuy nhiên các tên không phù hợp vẫn có thể bị đổi sau này theo chính sách vận hành của Smilegate.',
  },
  {
    id: 'faq-24',
    category: 'support',
    question: 'Các support tickets cũ có được chuyển không?',
    answer:
      'Không. Các vấn đề xảy ra trước chuyển giao do Amazon Games Support xử lý. Các vấn đề phát sinh sau chuyển giao cần gửi tới Smilegate thông qua in-game customer support.',
  },
  {
    id: 'faq-25',
    category: 'shop',
    question: 'Tôi còn mua và tiêu tiền tệ in-game được đến khi nào?',
    answer:
      'Mua được Royal Crystals cho tới trước bảo trì ngày 30/12/2026. Sau đó việc mua RC bị tắt, nhưng bạn vẫn tiêu được RC sẵn có tới trước bảo trì Thứ tư ngày 13/01/2027 lúc 12:00 AM PT (15:00 GMT+7). Từ mốc đó, store và currency exchange đóng cho tới khi game mở lại dưới Smilegate.',
  },
  {
    id: 'faq-26',
    category: 'shop',
    question: 'Tôi vừa mua hàng gần đây, có xin hoàn tiền (refund) được không?',
    answer:
      'Amazon Games Support xử lý các yêu cầu hoàn tiền cho giao dịch phát sinh trước chuyển giao theo chính sách của Amazon. Mọi quyền lợi đã mua và số dư ví đều chuyển sang Smilegate. Sau chuyển giao, Smilegate sẽ áp dụng chính sách hoàn tiền riêng.',
  },
  {
    id: 'faq-27',
    category: 'data',
    question: 'Chuyện gì xảy ra với các vật phẩm chưa nhận/chưa dùng (skins, passes, pets)?',
    answer:
      'Toàn bộ entitlements và vật phẩm khác trong tài khoản đều chuyển sang Smilegate. Tuy vậy hãy nhận hết đồ chờ trong mail và Product Inventory trước chuyển giao, vì text thư và các quà miễn phí chưa nhận (first-time login, monthly gifts, compensation, CS grants) sẽ không được chuyển.',
  },
  {
    id: 'faq-28',
    category: 'shop',
    question: 'In-game store có mở lại sau chuyển giao không?',
    answer: 'Có. Store sẽ mở lại ngay khi quá trình chuyển giao dịch vụ hoàn tất.',
  },
  {
    id: 'faq-29',
    category: 'support',
    question: 'Tôi liên hệ hỗ trợ khách hàng (Customer Support) ở đâu?',
    answer:
      'Trước chuyển giao: Amazon Games Support xử lý mọi vấn đề. Sau chuyển giao: liên hệ Smilegate thông qua hệ thống hỗ trợ khách hàng trong game (in-game customer support).',
  },
  {
    id: 'faq-30',
    category: 'support',
    question: 'Website và các kênh mạng xã hội của Lost Ark sẽ ra sao?',
    answer:
      'Amazon Games sẽ ngừng vận hành các kênh mạng xã hội & cộng đồng Lost Ark sau chuyển giao. Tên miền playlostark.com sẽ được Smilegate tiếp quản. Thông báo sẽ được đăng tải mỗi khi từng kênh được bàn giao.',
  },
  {
    id: 'faq-31',
    category: 'account',
    question: 'Tôi có cần làm gì với tài khoản Steam không?',
    answer:
      'Không. Tài khoản Steam hoàn toàn giữ nguyên, Lost Ark vẫn chạy trên Steam như cũ. Bạn không cần cài đặt lại game hay mua lại bất cứ thứ gì.',
  },
  {
    id: 'faq-32',
    category: 'schedule',
    question: 'Tôi có cần tải xuống (download) gì sau bảo trì không?',
    answer:
      'Có thể cần tải một bản client update thông qua cập nhật Steam thông thường sau khi bảo trì chuyển giao hoàn tất. Không cần gỡ đi cài lại game.',
  },
  {
    id: 'faq-33',
    category: 'schedule',
    question: 'Tôi cần chuẩn bị những gì trước ngày 17/01 PT / 18/01 UTC?',
    answer: 'Với đa số người chơi, chuyển giao sẽ diễn ra tự động và mượt mà. Tóm tắt 7 việc cần làm:',
    bullets: [
      'Đọc bài Part 2 để nắm thay đổi trang bị, tăng trưởng & vật phẩm.',
      'Nhận hết đồ chờ trong mail và 4 loại quà miễn phí trong Product Inventory trước 17/01 PT / 18/01 UTC.',
      'Nếu từng opt-out và muốn hủy, gửi ticket trước 11:59 PM PT ngày 11/01/2027.',
      'Tiêu số Royal Crystals muốn dùng trước 12:00 AM PT ngày 13/01/2027 (tùy chọn).',
      'Đăng ký nhận tin tại website teaser của Smilegate.',
      'Sau chuyển giao: chấp nhận Smilegate ToS trên popup in-game ở lần đăng nhập đầu.',
      'Theo dõi các kênh chính thức để cập nhật thông báo mới.',
    ],
  },
  {
    id: 'faq-34',
    category: 'support',
    question: 'Tôi có thể xem các cập nhật mới nhất ở đâu?',
    answer:
      'Theo dõi thông báo trên các kênh chính thức (Steam, Discord, X, Instagram, Facebook, TikTok, YouTube, in-game). FAQ này cũng sẽ tiếp tục được cập nhật khi có thêm thông tin được xác nhận.',
  },
];

export const TRANSITION_SEARCH_ENTRIES: TransitionSearchEntry[] = [
  ...TRANSITION_NAV_VIEWS.map((v) => ({
    id: `tview-${v.id}`,
    viewId: v.id,
    sectionLabel: v.shortLabel,
    title: v.title,
    snippet: v.subtitle,
    keywords: `${v.title} ${v.shortLabel} ${v.subtitle} ${v.keywords.join(' ')}`,
  })),
  {
    id: 'tkw-rc',
    viewId: 'before-transition',
    anchorId: 'royal-crystals',
    sectionLabel: 'Cần làm trước',
    title: 'Royal Crystals (RC) — Đóng mua 30/12 & quản lý theo Region',
    snippet: 'Store đóng 13/01 12:00 AM PT • RC sau 20/01 không chuyển region qua CS',
    keywords: 'royal crystals rc 30/12 13/01 20/01 currency exchange region highest level character',
  },
  {
    id: 'tkw-mail',
    viewId: 'before-transition',
    anchorId: 'mail-product-inventory',
    sectionLabel: 'Cần làm trước',
    title: 'Mail & 4 loại quà miễn phí trong Product Inventory',
    snippet: 'Compensation, Monthly gifts, CS grants, First-time login rewards • Nhận trước 17/01 PT',
    keywords: 'mail product inventory compensation monthly gifts support grants first-time login free gifts',
  },
  {
    id: 'tkw-wont',
    viewId: 'transfer-matrix',
    anchorId: 'wont-transfer',
    sectionLabel: 'Chuyển / Không',
    title: 'Danh sách KHÔNG được chuyển (Mail text, Memos, Quiz, Chat)',
    snippet: 'Friends/Blacklist/Guild memos • Stronghold quiz • Support tickets • IP',
    keywords: 'wont transfer không chuyển memos blacklist friends guild quiz chat history ip support tickets',
  },
  {
    id: 'tkw-optout',
    viewId: 'optout-platform',
    anchorId: 'optout-guide',
    sectionLabel: 'Opt-Out & STOVE',
    title: 'Hủy Opt-Out trước 11/01/2027 (11:59 PM PT / 14:59 GMT+7)',
    snippet: 'help.playlostark.com → Chat Support góc dưới phải • Quá hạn là mất toàn bộ dữ liệu',
    keywords: 'opt-out opt out reversal 11/01 help.playlostark.com guild leader',
  },
  {
    id: 'tkw-stove',
    viewId: 'optout-platform',
    anchorId: 'steam-stove',
    sectionLabel: 'Opt-Out & STOVE',
    title: 'STOVE & Steam — Dùng chung tiến độ theo Steam ID',
    snippet: 'Không cần cài lại game • Popup ToS 12 tháng + 12 tháng CS = 24 tháng xóa dữ liệu',
    keywords: 'stove steam cross-progression terms of service tos 12 months 24 months delete',
  },
  {
    id: 'tkw-ah',
    viewId: 'faq',
    sectionLabel: 'FAQ (34)',
    title: 'Auction House listings bị hủy và hoàn trả qua mail',
    snippet: 'Xem toàn bộ 34 câu hỏi đáp chính thức có bộ lọc & tìm kiếm nhanh',
    keywords: 'auction house refund duplicate names ban penalty faq',
  },
];
