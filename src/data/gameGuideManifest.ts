import type {
  GameGuideCategoryData,
  GameGuideCategoryId,
  GameGuideCategoryMeta,
  GameGuideOverlayMap,
  GameGuidePageMeta,
} from './gameGuideTypes';

export const GAME_GUIDE_SOURCE_URL = 'https://lostark.game.onstove.com/GameGuide';

export const GAME_GUIDE_CATEGORIES: GameGuideCategoryMeta[] = [
  {
    "id": "part2",
    "title": "Lost Ark Part 2",
    "shortLabel": "Part 2",
    "subtitle": "Tóm tắt thay đổi lớn & Hệ thống mới kỷ nguyên Part 2",
    "krTitle": "로스트아크 2부",
    "isNew": true,
    "pageCount": 2,
    "defaultPageSlug": "changes-summary"
  },
  {
    "id": "basics",
    "title": "Hướng dẫn cơ bản",
    "shortLabel": "Cơ bản",
    "subtitle": "Ark Booster, điều khiển, giao diện HUD, tiện ích & nhiệm vụ",
    "krTitle": "기초 가이드",
    "isNew": true,
    "pageCount": 8,
    "defaultPageSlug": "ark-booster"
  },
  {
    "id": "progression",
    "title": "Tăng trưởng & Trang bị",
    "shortLabel": "Tăng trưởng",
    "subtitle": "Growth Management, 16 slot, Refining (연마), Honing, Gem, Ark Grid",
    "krTitle": "성장",
    "isNew": true,
    "pageCount": 11,
    "defaultPageSlug": "growth-management"
  },
  {
    "id": "combat",
    "title": "Chiến đấu & Kỹ năng",
    "shortLabel": "Chiến đấu",
    "subtitle": "Cơ chế chiến đấu, Combat Stats (Prowess), Skill, Analyzer & Trixion",
    "krTitle": "전투",
    "isNew": true,
    "pageCount": 6,
    "defaultPageSlug": "combat-basics"
  },
  {
    "id": "systems",
    "title": "Hệ thống & Tiện ích",
    "shortLabel": "Hệ thống",
    "subtitle": "World Map, Golden Compass, Skin/Dye, Kho đồ, Market, Pet & Triport",
    "krTitle": "시스템",
    "isNew": true,
    "pageCount": 13,
    "defaultPageSlug": "world-map"
  },
  {
    "id": "contents",
    "title": "Nội dung & Hoạt động",
    "shortLabel": "Hoạt động",
    "subtitle": "Requests, Companion Expedition, Guardian Frontier, World Boss, Raids",
    "krTitle": "콘텐츠",
    "isNew": true,
    "pageCount": 14,
    "defaultPageSlug": "adventurer-requests"
  },
  {
    "id": "stronghold",
    "title": "Stronghold (Lãnh địa)",
    "shortLabel": "Stronghold",
    "subtitle": "Khởi đầu, chế tạo/phái cử, trang trí, cộng đồng & khu vui chơi",
    "krTitle": "원정대 영지",
    "isNew": true,
    "pageCount": 5,
    "defaultPageSlug": "stronghold-start"
  },
  {
    "id": "community",
    "title": "Cộng đồng & Tổ đội",
    "shortLabel": "Cộng đồng",
    "subtitle": "Guild, Bạn bè, Party/Raid Setup, Tương tác, Mail & Chat",
    "krTitle": "커뮤니티",
    "isNew": true,
    "pageCount": 8,
    "defaultPageSlug": "guild"
  },
  {
    "id": "currency",
    "title": "Tiền tệ & Cửa hàng",
    "shortLabel": "Tiền tệ",
    "subtitle": "Tiền tệ, Pheon, Aldebaran Merchant Guild & Yoz's Jar",
    "krTitle": "재화 및 상품",
    "isNew": true,
    "pageCount": 4,
    "defaultPageSlug": "currencies"
  }
];

export const GAME_GUIDE_PAGES_META: GameGuidePageMeta[] = [
  {
    "slug": "changes-summary",
    "catId": "part2",
    "title": "Tóm tắt các thay đổi",
    "krTitle": "변경 사항 요약",
    "isNew": true,
    "updatedAt": "2026-12-22 23:33:37",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%B3%80%EA%B2%BD%20%EC%82%AC%ED%95%AD%20%EC%9A%94%EC%95%BD",
    "snippet": "Dưới đây là bản tóm tắt ngắn gọn các hệ thống và nội dung đã được cải tổ hoặc loại bỏ cùng bản cập nhật Lost Ark Phần 2.",
    "keywords": "changes summary Nội dung chính Hướng dẫn thay đổi tiêu chuẩn Nội dung Endgame Tăng trưởng / Hệ thống Stronghold / Trade Skills / Hải trình Dưới đây là bản tóm tắt ngắn gọn các hệ thống và nội dung đã được cải tổ hoặc loại bỏ cùng bản cập nhật Lost Ark Phần 2. Nếu bạn mới quay lại Lost Ark sau một thời gian dài, hoặc vẫn chơi đều đặn nhưng cảm thấy bối rối trước hàng loạt thay đổi mới, hãy tham khảo hướng dẫn này. ※ Nội dung dưới đây chỉ tổng hợp ngắn gọn các thay đổi hệ thống lớn theo từng nhóm",
    "headingCount": 4,
    "imageCount": 1
  },
  {
    "slug": "new-systems",
    "catId": "part2",
    "title": "Hệ thống mới",
    "krTitle": "신규 시스템",
    "isNew": true,
    "updatedAt": "2026-12-22 23:34:17",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%8B%A0%EA%B7%9C%20%EC%8B%9C%EC%8A%A4%ED%85%9C",
    "snippet": "Giới thiệu các hệ thống tăng trưởng và nội dung mới được bổ sung hoặc thay đổi lớn cùng bản cập nhật Lost Ark Phần 2.",
    "keywords": "new systems Nhân vật / Tăng trưởng Nội dung / Hệ thống Các hệ thống mới khác Giới thiệu các hệ thống tăng trưởng và nội dung mới được bổ sung hoặc thay đổi lớn cùng bản cập nhật Lost Ark Phần 2. Khi lần đầu trải nghiệm từng hệ thống, hãy xem trước các thông tin dưới đây và tham khảo trang hướng dẫn trò chơi tương ứng với từng mục để biết chi tiết sâu hơn. ※ Nội dung dưới đây chỉ tóm tắt ngắn gọn những điểm cốt lõi của các hệ thống mớ",
    "headingCount": 3,
    "imageCount": 1
  },
  {
    "slug": "ark-booster",
    "catId": "basics",
    "title": "Ark Booster",
    "krTitle": "아크 부스터",
    "isNew": true,
    "updatedAt": "2026-12-23 12:10:42",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%95%84%ED%81%AC%20%EB%B6%80%EC%8A%A4%ED%84%B0",
    "snippet": "Ark Booster là chế độ tiến hành trò chơi giúp bạn trải nghiệm tóm tắt câu chuyện trước đó của Lost Ark, tăng trưởng nhanh chóng rồi bắt đầu ",
    "keywords": "ark booster Ark Booster Bắt đầu Ark Booster [STEP 1] Hầm ngục cốt truyện (Scenario Dungeon) [STEP 2] Adventurer Requests (Ủy thác Mạo hiểm giả) Ark Booster Plus Ark Booster Ark Booster là chế độ tiến hành trò chơi giúp bạn trải nghiệm tóm tắt câu chuyện trước đó của Lost Ark, tăng trưởng nhanh chóng rồi bắt đầu cuộc phiêu lưu tại Biển Aldebaran. Ark Booster được tiến hành theo tổng cộng 2 bước. [STEP 1] Hầm ngục cốt truyện (Scenario Dungeon): Trực tiếp trải nghiệm phần kết của Phần 1, đồng thời làm quen với điều khi",
    "headingCount": 5,
    "imageCount": 9
  },
  {
    "slug": "basic-controls",
    "catId": "basics",
    "title": "Hướng dẫn điều khiển cơ bản",
    "krTitle": "기본 조작 방법",
    "isNew": true,
    "updatedAt": "2026-12-22 23:34:45",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EA%B8%B0%EB%B3%B8%20%EC%A1%B0%EC%9E%91%20%EB%B0%A9%EB%B2%95",
    "snippet": "Khi vào game lần đầu sau khi tạo nhân vật, hệ thống sẽ hướng dẫn các thao tác điều khiển cơ bản và bạn có thể chọn kiểu điều khiển quen thuộ",
    "keywords": "basic controls Điều khiển cơ bản Giải thích phím điều khiển Vật phẩm và phím chức năng nhanh Điều khiển chiến đấu Menu chính (Hệ thống) Điều khiển cơ bản Khi vào game lần đầu sau khi tạo nhân vật, hệ thống sẽ hướng dẫn các thao tác điều khiển cơ bản và bạn có thể chọn kiểu điều khiển quen thuộc nhất để bắt đầu. Bạn có thể thay đổi kiểu điều khiển bất cứ lúc nào trong [Cài đặt] của trò chơi. Sử dụng tay cầm (Game Pad) Ngoài cách điều khiển bàn phím & chuột cơ bản, bạn cũng có thể chơi Lost Ar",
    "headingCount": 5,
    "imageCount": 3
  },
  {
    "slug": "game-hud",
    "catId": "basics",
    "title": "Giao diện trò chơi (HUD)",
    "krTitle": "게임 화면",
    "isNew": true,
    "updatedAt": "2026-12-22 23:34:56",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EA%B2%8C%EC%9E%84%20%ED%99%94%EB%A9%B4",
    "snippet": "Ẩn giao diện UI trò chơi",
    "keywords": "game hud Giao diện trò chơi (HUD) Giao diện trò chơi (HUD) No. Tên mục Mô tả 1 Thanh menu trên cùng Khu vực hiển thị tóm tắt các thông báo hệ thống trong game và thông tin tiền tệ đang sở hữu. 2 Thanh cánh góc trên bên trái • Bảng thông báo Mạo hiểm giả: Kiểm tra các sự kiện hiện đang diễn ra. • Golden Compass (La bàn Vàng): Hệ thống thưởng hàng tuần cho phép chơi đa dạng nội dung để nhận th",
    "headingCount": 1,
    "imageCount": 2
  },
  {
    "slug": "character-select",
    "catId": "basics",
    "title": "Màn hình chọn nhân vật",
    "krTitle": "캐릭터 선택 화면",
    "isNew": true,
    "updatedAt": "2026-12-22 23:36:32",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%BA%90%EB%A6%AD%ED%84%B0%20%EC%84%A0%ED%83%9D%20%ED%99%94%EB%A9%B4",
    "snippet": "Tại màn hình chọn nhân vật, bạn có thể tạo nhân vật mới trước khi bắt đầu trò chơi.",
    "keywords": "character select Màn hình chọn nhân vật Tạo nhân vật Chọn Class Tùy chỉnh ngoại hình nhân vật Đặt tên nhân vật Màn hình chọn nhân vật Tại màn hình chọn nhân vật, bạn có thể tạo nhân vật mới trước khi bắt đầu trò chơi. Ngoài ra, bạn cũng có thể sử dụng các menu quản lý nhân vật đã tạo và thiết lập màn hình chọn nhân vật như dưới đây. Các mục quản lý tại màn hình chọn nhân vật Thiết lập nhân vật đại diện (Main) Thay đổi ngoại hình nhân vật Đổi tên nhân vật Tăng trưởng",
    "headingCount": 5,
    "imageCount": 9
  },
  {
    "slug": "character-profile",
    "catId": "basics",
    "title": "Thông tin nhân vật",
    "krTitle": "캐릭터 정보",
    "isNew": true,
    "updatedAt": "2026-12-23 11:26:34",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%BA%90%EB%A6%AD%ED%84%B0%20%EC%A0%95%EB%B3%B4",
    "snippet": "Đây là bảng thông tin cho phép bạn xem và quản lý nhiều dữ liệu liên quan đến nhân vật của bản thân hoặc của mạo hiểm giả khác.",
    "keywords": "character profile Thông tin nhân vật Hồ sơ (Profile) Trang bị Thông tin chi tiết Engraving (Khắc ấn) Gem (Đá quý) Ark Grid Kỳ tích (Feats) Danh hiệu (Titles) Phẩm chất (Virtues) Danh dự (Honor) Thông tin nhân vật Đây là bảng thông tin cho phép bạn xem và quản lý nhiều dữ liệu liên quan đến nhân vật của bản thân hoặc của mạo hiểm giả khác. Bạn có thể mở bảng này thông qua Menu trò chơi (ESC) hoặc nhấn phím tắt (P). Hồ sơ (Profile) Không gian để bạn trang trí nhân vật, tiêu biểu như thiết lập phông nền hiển thị. Khi bạn thiết lập Hồ sơ, tab Hồ sơ sẽ",
    "headingCount": 11,
    "imageCount": 12
  },
  {
    "slug": "travel-convenience",
    "catId": "basics",
    "title": "Hệ thống di chuyển tiện ích",
    "krTitle": "이동 편의 시스템",
    "isNew": true,
    "updatedAt": "2026-12-22 23:37:23",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%9D%B4%EB%8F%99%20%ED%8E%B8%EC%9D%98%20%EC%8B%9C%EC%8A%A4%ED%85%9C",
    "snippet": "Trong hành trình phiêu lưu, bạn có sẵn nhiều loại thú cưỡi cá tính cùng các phương tiện di chuyển tiện lợi giúp đi lại dễ dàng giữa các khu ",
    "keywords": "travel convenience Hệ thống di chuyển tiện ích Thú cưỡi (Mount) Triport (Cổng dịch chuyển) Tàu định kỳ (Ocean Liner) Bifrost Hệ thống Hồi hương (Return) Ưu đãi khi đăng ký dịch vụ bảo mật Hệ thống di chuyển tiện ích Trong hành trình phiêu lưu, bạn có sẵn nhiều loại thú cưỡi cá tính cùng các phương tiện di chuyển tiện lợi giúp đi lại dễ dàng giữa các khu vực và lục địa. Biểu tượng Phương tiện di chuyển Mô tả tóm tắt Thú cưỡi (Mount) • Điều kiện mở khóa: Hoàn thành nhiệm vụ chính 'Ngôi làng nơi ánh sáng dừng chân' tại Prideholme (Leonhart) • Cá",
    "headingCount": 7,
    "imageCount": 16
  },
  {
    "slug": "convenience-systems",
    "catId": "basics",
    "title": "Hệ thống tiện ích",
    "krTitle": "편의 시스템",
    "isNew": true,
    "updatedAt": "2026-12-23 11:27:33",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%8E%B8%EC%9D%98%20%EC%8B%9C%EC%8A%A4%ED%85%9C",
    "snippet": "Dưới đây là giới thiệu ngắn gọn về những hệ thống tiện ích tiêu biểu trong game — nắm rõ chúng sẽ giúp quá trình phiêu lưu và tăng trưởng củ",
    "keywords": "convenience systems Các hệ thống tiện ích hữu dụng trong game Xem Bí kíp cốt lõi (Core Guidebook) Tận dụng Từ điển Vật phẩm (Item Codex) Các hệ thống tiện ích hữu dụng trong game Dưới đây là giới thiệu ngắn gọn về những hệ thống tiện ích tiêu biểu trong game — nắm rõ chúng sẽ giúp quá trình phiêu lưu và tăng trưởng của bạn thuận tiện hơn gấp nhiều lần! Xem Bí kíp cốt lõi (Core Guidebook) Bạn có thể xem các thông tin nền tảng cần thiết cho quá trình chơi game thông qua mục 'Bí kíp cốt lõi' ở t",
    "headingCount": 3,
    "imageCount": 9
  },
  {
    "slug": "quests",
    "catId": "basics",
    "title": "Nhiệm vụ (Quest)",
    "krTitle": "퀘스트",
    "isNew": true,
    "updatedAt": "2026-12-22 23:37:59",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%80%98%EC%8A%A4%ED%8A%B8",
    "snippet": "Nhiệm vụ là một trong những mục tiêu được đưa ra cho người chơi trong suốt quá trình trải nghiệm game.",
    "keywords": "quests Nhiệm vụ (Quest) Các loại nhiệm vụ Nhật ký Nhiệm vụ (Quest Journal) [Phần 1] Una's Tasks (Ủy thác Epona) Danh tiếng (Reputation) Nhiệm vụ (Quest) Nhiệm vụ là một trong những mục tiêu được đưa ra cho người chơi trong suốt quá trình trải nghiệm game. Hoàn thành mục tiêu giúp bạn nhận được nhiều phần thưởng hữu ích, đồng thời khám phá các câu chuyện hấp dẫn và phát triển nhân vật. Nhiệm vụ được phân loại theo mức độ quan trọng và cách thức thực hiện, có thể nhận biết qua biểu tượng hiển",
    "headingCount": 5,
    "imageCount": 6
  },
  {
    "slug": "growth-management",
    "catId": "progression",
    "title": "Quản lý Tăng trưởng",
    "krTitle": "성장 관리",
    "isNew": true,
    "updatedAt": "2026-12-22 23:43:03",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%84%B1%EC%9E%A5%20%EA%B4%80%EB%A6%AC",
    "snippet": "Quản lý Tăng trưởng (Growth Management) là hệ thống tích hợp cho phép bạn kiểm tra và quản lý cùng lúc trang bị đang mặc, hệ thống chiến đấu",
    "keywords": "growth management Quản lý Tăng trưởng Quản lý Tăng trưởng Quản lý Tăng trưởng (Growth Management) là hệ thống tích hợp cho phép bạn kiểm tra và quản lý cùng lúc trang bị đang mặc, hệ thống chiến đấu và nhiều yếu tố khác của nhân vật. Bạn có thể mở Quản lý Tăng trưởng thông qua Menu trò chơi (ESC) hoặc phím tắt (=). Trong Quản lý Tăng trưởng, bạn có thể kiểm tra đa dạng các hệ thống liên quan đến",
    "headingCount": 1,
    "imageCount": 1
  },
  {
    "slug": "equipment",
    "catId": "progression",
    "title": "Trang bị",
    "krTitle": "장비",
    "isNew": true,
    "updatedAt": "2026-12-22 23:42:53",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%9E%A5%EB%B9%84",
    "snippet": "Trang bị là các vật phẩm mà nhân vật có thể mặc vào và tháo ra ở các ô được phân loại thành Vũ khí, Giáp, Trang sức và Bảo cụ.",
    "keywords": "equipment Trang bị Tìm hiểu cấu tạo trang bị Thông tin và hiệu ứng trang bị Trang bị Trang bị là các vật phẩm mà nhân vật có thể mặc vào và tháo ra ở các ô được phân loại thành Vũ khí, Giáp, Trang sức và Bảo cụ. Đồng thời, đây cũng là yếu tố tăng trưởng cơ bản nhất giúp nâng cao Combat Power (CP) và Item Level (iLvl). Tìm hiểu cấu tạo trang bị Bạn có thể kiểm tra thông tin các vật phẩm trang bị hiện đang mặc tại cửa sổ Thông tin Nhâ",
    "headingCount": 3,
    "imageCount": 2
  },
  {
    "slug": "refining",
    "catId": "progression",
    "title": "Tinh luyện (Refining)",
    "krTitle": "연마",
    "isNew": true,
    "updatedAt": "2026-12-22 23:42:43",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%97%B0%EB%A7%88",
    "snippet": "Tinh luyện vật phẩm (Refining / Polishing) là hệ thống tăng trưởng trực tiếp lên 16 món trang bị đang mặc (tối đa Bậc 5, tỷ lệ 100%), tăng Item Level, mở khóa hiệu ứng từ T4 Cổ đại, Chuyển đổi Hiệu ứng bằng Đá Điều chỉnh, Lóe sáng (Spark), Cổ đại Đặc biệt và Vũ khí Sidereal.",
    "keywords": "refining polishing Tinh luyện Vật phẩm Gear Polishing Bậc 5 Stage 5 100% thành công Độ tin cậy Trust Hiệu ứng Tinh luyện Support Ark Passive Maximization Protection Proficiency Stigmata Chuyển đổi Hiệu ứng Effect Conversion Đá Điều chỉnh Tuning Stone phân rã dismantle Hiệu ứng Đặc biệt ô 3 ô 5 Lóe sáng Spark Flash Trang bị Cổ đại Đặc biệt Special Ancient Nightmare Golden Compass Vũ khí Sidereal Sidereal Energy Romantic Ingredient Kit Slot Honing +5 Unity",
    "headingCount": 6,
    "imageCount": 3
  },
  {
    "slug": "honing",
    "catId": "progression",
    "title": "Cường hóa (Honing)",
    "krTitle": "재련",
    "isNew": true,
    "updatedAt": "2026-12-24 11:46:17",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%9E%AC%EB%A0%A8",
    "snippet": "Cường hóa (Honing) là hệ thống nâng cấp 'ô trang bị' của Vũ khí và Giáp nhằm gia tăng chỉ số của vật phẩm đang mặc.",
    "keywords": "honing Cường hóa (Honing) Bộ sưu tập Hiệu ứng Vũ khí Cường hóa (Honing) Cường hóa (Honing) là hệ thống nâng cấp 'ô trang bị' của Vũ khí và Giáp nhằm gia tăng chỉ số của vật phẩm đang mặc. Bạn có thể kiểm tra Slot Honing thông qua giao diện Quản lý Tăng trưởng (=). Có thể tiến hành Slot Honing ngay cả khi chưa trang bị Vũ khí hoặc Giáp. Khi cấp độ Slot Honing tăng lên, chỉ số sẽ tăng tương ứng theo ô được cường",
    "headingCount": 2,
    "imageCount": 1
  },
  {
    "slug": "magick-infusion",
    "catId": "progression",
    "title": "Truyền Ma Lực (Magick Infusion)",
    "krTitle": "마력 주입",
    "isNew": true,
    "updatedAt": "2026-12-22 23:42:35",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%A7%88%EB%A0%A5%20%EC%A3%BC%EC%9E%85",
    "snippet": "Truyền Ma Lực (Magick Infusion) là hệ thống gắn thêm các hiệu ứng mạnh mẽ hơn vào ô 'Bảo cụ' và 'Trang sức'.",
    "keywords": "magick infusion Truyền Ma Lực (Magick Infusion) Truyền Ma Lực (Magick Infusion) Truyền Ma Lực (Magick Infusion) là hệ thống gắn thêm các hiệu ứng mạnh mẽ hơn vào ô 'Bảo cụ' và 'Trang sức'. Bạn có thể kiểm tra Truyền Ma Lực thông qua giao diện Quản lý Tăng trưởng (=). Có thể tiến hành Truyền Ma Lực ngay cả khi chưa trang bị Bảo cụ hoặc Trang sức. Không thể thực hiện Truyền Ma Lực cho các ô Vũ khí và Giáp.",
    "headingCount": 1,
    "imageCount": 4
  },
  {
    "slug": "engravings",
    "catId": "progression",
    "title": "Khắc ấn (Engraving)",
    "krTitle": "각인",
    "isNew": true,
    "updatedAt": "2026-12-22 23:42:26",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EA%B0%81%EC%9D%B8",
    "snippet": "Engraving là hệ thống kích hoạt các hiệu ứng chiến đấu mạnh mẽ hơn, có thể phát triển thông qua việc thu thập Sách Engraving và nâng cấp ô E",
    "keywords": "engravings Khắc ấn (Engraving) Phẩm chất và Bậc Engraving Nâng cấp Ô Engraving Khắc ấn (Engraving) Engraving là hệ thống kích hoạt các hiệu ứng chiến đấu mạnh mẽ hơn, có thể phát triển thông qua việc thu thập Sách Engraving và nâng cấp ô Engraving. Hiệu ứng Engraving sẽ được mở khóa sau khi hoàn thành nhiệm vụ chính tuyến Luterra 'Vương quốc được giành lại'. Bạn có thể kiểm tra hiệu ứng Engraving thông qua phím tắt (Alt+I) hoặc giao di",
    "headingCount": 3,
    "imageCount": 6
  },
  {
    "slug": "gems",
    "catId": "progression",
    "title": "Ngọc (Gem)",
    "krTitle": "보석",
    "isNew": true,
    "updatedAt": "2026-12-22 23:41:59",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%B3%B4%EC%84%9D",
    "snippet": "Cùng với Tripod, Gem là yếu tố tăng trưởng bắt buộc phải trang bị để cường hóa các kỹ năng chiến đấu.",
    "keywords": "gems Ngọc (Gem) Hiệu ứng Gem Trang bị Gem Hợp thành Gem Ngọc (Gem) Cùng với Tripod, Gem là yếu tố tăng trưởng bắt buộc phải trang bị để cường hóa các kỹ năng chiến đấu. Khi nhận được, Gem sẽ được lưu trữ trong Kho Nguyên liệu thuộc hành trang. Gem được chia thành 2 loại: Gem Quang Huy và Gem Tinh Huy. Gem Quang Huy: Cấp 1 ~ Cấp 10 Gem Tinh Huy: Cấp 11, Cấp 12 Gem được phân chia thành 2 dạng khóa: khóa theo Roster",
    "headingCount": 4,
    "imageCount": 6
  },
  {
    "slug": "ark-grid",
    "catId": "progression",
    "title": "Ark Grid",
    "krTitle": "아크 그리드",
    "isNew": true,
    "updatedAt": "2026-12-22 23:41:46",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%95%84%ED%81%AC%20%EA%B7%B8%EB%A6%AC%EB%93%9C",
    "snippet": "Ark Grid là hệ thống tăng trưởng cho phép bạn trang bị và kết hợp Core cùng Astrogem để nhận được nhiều hiệu ứng khác nhau.",
    "keywords": "ark grid Ark Grid Core Tinh hoa Core Astrogem Gia công Astrogem Dung hợp Astrogem Chế tạo Astrogem Ark Grid Ark Grid là hệ thống tăng trưởng cho phép bạn trang bị và kết hợp Core cùng Astrogem để nhận được nhiều hiệu ứng khác nhau. Ark Grid được mở khóa tại thời điểm bạn sử dụng Core lần đầu tiên sau khi nhận được. Ark Grid là hệ thống áp dụng riêng theo từng nhân vật. Bạn có thể mở giao diện 'Ark Grid' thông qua Quản lý Tăng trưởng (=) hoặc nhấn phím tắt",
    "headingCount": 7,
    "imageCount": 21
  },
  {
    "slug": "ark-passive",
    "catId": "progression",
    "title": "Ark Passive",
    "krTitle": "아크 패시브",
    "isNew": true,
    "updatedAt": "2026-12-22 23:41:37",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%95%84%ED%81%AC%20%ED%8C%A8%EC%8B%9C%EB%B8%8C",
    "snippet": "Ark Passive là hệ thống cho phép thay đổi phong cách chiến đấu của từng lớp nhân vật hoặc tự do phân bổ các chỉ số chiến đấu.",
    "keywords": "ark passive Ark Passive Preset Ark Passive Ark Passive Ark Passive là hệ thống cho phép thay đổi phong cách chiến đấu của từng lớp nhân vật hoặc tự do phân bổ các chỉ số chiến đấu. Bạn có thể mở Ark Passive thông qua Menu trò chơi (ESC) hoặc phím tắt ( . ). Ark Passive có thể thiết lập từ 'Cấp độ chiến đấu' 50 trở lên của nhân vật. ※ Trước khi kích hoạt Ark Passive, bạn cần xây dựng phong cách chiến",
    "headingCount": 2,
    "imageCount": 3
  },
  {
    "slug": "companions",
    "catId": "progression",
    "title": "Đồng hành (Companion)",
    "krTitle": "동료",
    "isNew": true,
    "updatedAt": "2026-12-22 23:41:27",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%8F%99%EB%A3%8C",
    "snippet": "Vô vàn mối nhân duyên được kết nối trong hành trình phiêu lưu khắp Arkesia nay đã có thể cùng trưởng thành với nhà mạo hiểm. Companion có th",
    "keywords": "companions Đồng hành (Companion) Đồng hành (Companion) Vô vàn mối nhân duyên được kết nối trong hành trình phiêu lưu khắp Arkesia nay đã có thể cùng trưởng thành với nhà mạo hiểm. Companion có thể tham gia chiến đấu với tư cách thành viên tổ đội trong nhiều nội dung chơi đơn, hoặc thực hiện các hoạt động đa dạng thông qua Companion Expedition. Hệ thống Companion sẽ được mở khóa sau khi hoàn",
    "headingCount": 1,
    "imageCount": 7
  },
  {
    "slug": "cards",
    "catId": "progression",
    "title": "Thẻ bài (Cards)",
    "krTitle": "카드",
    "isNew": true,
    "updatedAt": "2026-12-22 23:41:19",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%B9%B4%EB%93%9C",
    "snippet": "Thẻ bài (Cards) là hệ thống cho phép thu thập để nhận nhiều hiệu ứng hữu ích cho chiến đấu và quá trình phát triển nhân vật.",
    "keywords": "cards Thẻ bài (Cards) Kho Thẻ bài Bộ sưu tập Tăng trưởng Thẻ bài (Cards) Thẻ bài (Cards) là hệ thống cho phép thu thập để nhận nhiều hiệu ứng hữu ích cho chiến đấu và quá trình phát triển nhân vật. Bạn có thể nhận được Thẻ bài thông qua phần thưởng của nhiều nội dung đa dạng trong game. Lịch sử thu thập và các hiệu ứng Thẻ bài được tổng hợp thành Bộ sưu tập, áp dụng và chia sẻ chung toàn Roster. Phân loại Thẻ bài",
    "headingCount": 4,
    "imageCount": 6
  },
  {
    "slug": "combat-basics",
    "catId": "combat",
    "title": "Cơ chế Chiến đấu",
    "krTitle": "전투 방식",
    "isNew": true,
    "updatedAt": "2026-12-23 08:49:26",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%A0%84%ED%88%AC%20%EB%B0%A9%EC%8B%9D",
    "snippet": "Quái vật về cơ bản là những thực thể ở trạng thái thù địch và chiến đấu với nhân vật của người chơi.",
    "keywords": "combat basics Quái vật Thông tin quái vật Thông tin thuộc tính quái vật Đòn tấn công đặc biệt lên quái vật Back Attack Front Attack Counter Attack Just Guard Stagger (Làm choáng) Destruction (Phá hủy bộ phận / Weak Point) Battle Item (Vật phẩm chiến đấu) Quái vật Quái vật về cơ bản là những thực thể ở trạng thái thù địch và chiến đấu với nhân vật của người chơi. Bạn có thể dễ dàng bắt gặp chúng ngoài bản đồ (Field) và trong hầm ngục (Dungeon), đôi khi trong quá trình làm cốt truyện bạn cũng có thể phải chạm trán những nhân vật bất ngờ với tư cách là quái vật đối đầu. Thông tin quái vật Khi trận chiến bắt đầu",
    "headingCount": 11,
    "imageCount": 15
  },
  {
    "slug": "combat-stats",
    "catId": "combat",
    "title": "Đặc tính Chiến đấu",
    "krTitle": "전투 특성",
    "isNew": true,
    "updatedAt": "2026-12-23 08:50:33",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%A0%84%ED%88%AC%20%ED%8A%B9%EC%84%B1",
    "snippet": "Hiệu ứng trạng thái là các tác động có lợi hoặc bất lợi được áp dụng lên mục tiêu.",
    "keywords": "combat stats Hiệu ứng trạng thái Buff và Debuff Hiệu ứng khống chế (Status Ailment) Thanh Phạt (Penalty Gauge) Phản ứng khi trúng đòn (Hit Reaction) Miễn nhiễm đòn đánh (Super Armor) Hiệu ứng trạng thái Hiệu ứng trạng thái là các tác động có lợi hoặc bất lợi được áp dụng lên mục tiêu. Tùy theo việc là hiệu ứng có lợi hay bất lợi mà chúng được chia làm hai nhóm chính là Buff và Debuff, trong đó các hiệu ứng thuộc nhóm Debuff khiến mục tiêu không thể hành động như Choáng, Điện giật được định nghĩa là 'Hiệu ứng khống chế' (Status Ailment).",
    "headingCount": 6,
    "imageCount": 12
  },
  {
    "slug": "combat-skills-info",
    "catId": "combat",
    "title": "Kỹ năng Chiến đấu [Thông tin]",
    "krTitle": "전투 스킬 [정보]",
    "isNew": true,
    "updatedAt": "2026-12-23 08:51:27",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%A0%84%ED%88%AC%20%EC%8A%A4%ED%82%AC%20%5B%EC%A0%95%EB%B3%B4%5D",
    "snippet": "Kỹ năng chiến đấu sở hữu cách điều khiển và đặc trưng độc đáo phù hợp với từng class.",
    "keywords": "combat skills info Kỹ năng chiến đấu Loại thao tác kỹ năng Phân loại kỹ năng Kỹ năng chiến đấu Kỹ năng chiến đấu sở hữu cách điều khiển và đặc trưng độc đáo phù hợp với từng class. Bạn bắt buộc phải gán kỹ năng chiến đấu vào ô phím tắt kỹ năng nằm ở góc trái phía dưới HUD thì mới có thể kích hoạt phím tắt và sử dụng. Loại thao tác kỹ năng Kỹ năng chiến đấu được phân thành nhiều loại khác nhau tùy theo 'cách điều khiển'. Thường (Norma",
    "headingCount": 3,
    "imageCount": 14
  },
  {
    "slug": "combat-skills-setup",
    "catId": "combat",
    "title": "Kỹ năng Chiến đấu [Thiết lập]",
    "krTitle": "전투 스킬 [설정]",
    "isNew": true,
    "updatedAt": "2026-12-23 08:51:55",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%A0%84%ED%88%AC%20%EC%8A%A4%ED%82%AC%20%5B%EC%84%A4%EC%A0%95%5D",
    "snippet": "Bạn có thể mở Sổ Kỹ Năng thông qua Menu trò chơi (ESC) hoặc phím tắt (K) để tiến hành các thiết lập chiến đấu dưới đây.",
    "keywords": "combat skills setup Thiết lập kỹ năng chiến đấu Cấp độ kỹ năng Tripod Trang bị Gem Skill Preset / Preset Tích hợp Preset Tích hợp (Integrated Preset) Thiết lập kỹ năng chiến đấu Bạn có thể mở Sổ Kỹ Năng thông qua Menu trò chơi (ESC) hoặc phím tắt (K) để tiến hành các thiết lập chiến đấu dưới đây. Cấp độ kỹ năng Đây là phương pháp cơ bản nhất để cường hóa kỹ năng chiến đấu; khi tăng cấp kỹ năng, sát thương và hiệu quả của kỹ năng sẽ tăng lên. Điểm kỹ năng (Skill Point) có thể nhận được khi tăng Cấp độ Chiế",
    "headingCount": 6,
    "imageCount": 8
  },
  {
    "slug": "combat-analyzer",
    "catId": "combat",
    "title": "Combat Analyzer (Phân tích Chiến đấu)",
    "krTitle": "전투 분석기",
    "isNew": true,
    "updatedAt": "2026-12-23 08:52:37",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%A0%84%ED%88%AC%20%EB%B6%84%EC%84%9D%EA%B8%B0",
    "snippet": "Combat Analyzer là hệ thống giúp bạn theo dõi lượng sát thương đo được trong lúc chiến đấu và phân tích dữ liệu chiến đấu của bản thân dựa t",
    "keywords": "combat analyzer Combat Analyzer Thông tin chiến đấu có thể xem Quản lý bản ghi Combat Analyzer Combat Analyzer Combat Analyzer là hệ thống giúp bạn theo dõi lượng sát thương đo được trong lúc chiến đấu và phân tích dữ liệu chiến đấu của bản thân dựa trên các bản ghi đã lưu. Nội dung hỗ trợ đo & Thời điểm đo Chỉ đo sát thương gây ra lên quái vật từ cấp bậc Boss trở lên. Bạn có thể sử dụng Combat Analyzer trong các nội dung dưới đây bất kể độ khó. Nội d",
    "headingCount": 3,
    "imageCount": 10
  },
  {
    "slug": "trixion",
    "catId": "combat",
    "title": "Phòng tập Trixion",
    "krTitle": "수련장",
    "isNew": true,
    "updatedAt": "2026-12-23 08:53:24",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%88%98%EB%A0%A8%EC%9E%A5",
    "snippet": "Phòng tập đặt tại Trixion là không gian cung cấp môi trường chiến đấu đa dạng và an toàn.",
    "keywords": "trixion Phòng tập Trixion Phòng tập Trixion Phòng tập đặt tại Trixion là không gian cung cấp môi trường chiến đấu đa dạng và an toàn. Kể từ khi học được bản nhạc 'Song of Trixion' (F2), bạn có thể vào Phòng tập bất cứ lúc nào. Bạn có thể tự do thiết lập cấu hình nhân vật được cung cấp để trải nghiệm, cũng như luyện tập chuỗi liên hoàn kỹ năng và combo của riêng mình. Tương tác (G) vớ",
    "headingCount": 1,
    "imageCount": 2
  },
  {
    "slug": "world-map",
    "catId": "systems",
    "title": "World Map",
    "krTitle": "월드맵",
    "isNew": true,
    "updatedAt": "2026-12-23 08:54:05",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%9B%94%EB%93%9C%EB%A7%B5",
    "snippet": "World Map là bản đồ cho phép bạn kiểm tra vị trí của toàn bộ khu vực trong game, địa hình, NPC, cũng như thông tin các nội dung có thể thực ",
    "keywords": "world map World Map Tính năng cơ bản của Bản đồ Adventurer Requests Nội dung hàng tuần Nội dung theo lịch trình World Map World Map là bản đồ cho phép bạn kiểm tra vị trí của toàn bộ khu vực trong game, địa hình, NPC, cũng như thông tin các nội dung có thể thực hiện. Bản đồ sẽ được kích hoạt ngay khi bạn đi theo chuỗi nhiệm vụ chính từ phần mở đầu và đặt chân tới Prideholme (Leonhart). Trong World Map, có 4 nút tab khác nhau giúp bạn theo dõi nhiều loại nội dung khác",
    "headingCount": 5,
    "imageCount": 11
  },
  {
    "slug": "golden-compass",
    "catId": "systems",
    "title": "Golden Compass",
    "krTitle": "황금 나침반",
    "isNew": true,
    "updatedAt": "2026-12-23 10:23:26",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%99%A9%EA%B8%88%20%EB%82%98%EC%B9%A8%EB%B0%98",
    "snippet": "Liên minh Nhà Thám Hiểm là tổ chức thu thập mọi thông tin trên thế giới; nếu bạn chuyển giao thông tin tích lũy được trong hành trình phiêu ",
    "keywords": "golden compass Golden Compass Thực hiện nhiệm vụ Mở thưởng Hiệu ứng dịch vụ theo thời hạn Golden Compass Liên minh Nhà Thám Hiểm là tổ chức thu thập mọi thông tin trên thế giới; nếu bạn chuyển giao thông tin tích lũy được trong hành trình phiêu lưu của mình, bạn sẽ nhận được những phần thưởng đặc biệt. Golden Compass là hệ thống thưởng hàng tuần cho phép bạn chơi nhiều nội dung khác nhau trong Lost Ark và nhận phần thưởng vào tuần kế tiếp. Bạn có",
    "headingCount": 4,
    "imageCount": 7
  },
  {
    "slug": "skins-stylebook",
    "catId": "systems",
    "title": "Avatar & Style Book",
    "krTitle": "아바타 및 스타일 북",
    "isNew": true,
    "updatedAt": "2026-12-23 08:56:11",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%95%84%EB%B0%94%ED%83%80%20%EB%B0%8F%20%EC%8A%A4%ED%83%80%EC%9D%BC%20%EB%B6%81",
    "snippet": "Sổ tay Avatar là hệ thống giúp bạn kiểm tra và quản lý các Avatar đang sở hữu trong Roster dưới dạng bộ sưu tập.",
    "keywords": "skins stylebook Sổ tay Avatar (Avatar Codex) Đăng ký và hủy đăng ký Sổ tay Avatar Các tính năng trong Sổ tay Avatar Thuê Avatar tại PC Bang Style Book Khám phá Style Book Đăng ký Style của tôi Nhận chia sẻ thông tin Style Sổ tay Avatar (Avatar Codex) Sổ tay Avatar là hệ thống giúp bạn kiểm tra và quản lý các Avatar đang sở hữu trong Roster dưới dạng bộ sưu tập. Avatar chỉ có thể trang bị và thay đổi khi đã được đăng ký vào Sổ tay Avatar. Bạn có thể mở Sổ tay Avatar thông qua Menu Game (ESC) > mục Roster hoặc nhấn phím tắt [ ' ]. Bạn cũng có thể mở Sổ tay Avatar thông qua 'Tín",
    "headingCount": 8,
    "imageCount": 21
  },
  {
    "slug": "skin-crafting-dye",
    "catId": "systems",
    "title": "Chế tạo & Nhuộm Avatar",
    "krTitle": "아바타 제작 및 염색",
    "isNew": true,
    "updatedAt": "2026-12-23 08:56:19",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%95%84%EB%B0%94%ED%83%80%20%EC%A0%9C%EC%9E%91%20%EB%B0%8F%20%EC%97%BC%EC%83%89",
    "snippet": "Đôi khi bạn rất thích ngoại hình của một món trang bị, nhưng lại đành tiếc nuối bỏ qua vì phải chọn hiệu ứng bộ (Set) khác hoặc đã vượt qua ",
    "keywords": "skin crafting dye Chế tạo Avatar Cách chế tạo Avatar Điều kiện chế tạo và vật phẩm nguyên liệu Nhuộm Avatar Cách nhuộm Avatar Đối tượng nhuộm và vật phẩm nguyên liệu Xóa màu nhuộm Chế tạo Avatar Đôi khi bạn rất thích ngoại hình của một món trang bị, nhưng lại đành tiếc nuối bỏ qua vì phải chọn hiệu ứng bộ (Set) khác hoặc đã vượt qua ngưỡng Item Level của món đồ đó. 'Chế tạo Avatar' là hệ thống giúp giải tỏa nỗi tiếc nuối ấy bằng cách cho phép bạn chế tạo ngoại hình của một số vật phẩm trang bị kiếm được trong game thành dạng 'Avatar'.",
    "headingCount": 7,
    "imageCount": 11
  },
  {
    "slug": "sheet-music",
    "catId": "systems",
    "title": "Bản nhạc (Sheet Music)",
    "krTitle": "악보",
    "isNew": true,
    "updatedAt": "2026-12-23 08:56:29",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%95%85%EB%B3%B4",
    "snippet": "Biểu diễn là nội dung cho phép bạn trực tiếp chơi các bản nhạc do bản thân hoặc nhà thám hiểm khác sáng tác để cùng thưởng thức với mọi ngườ",
    "keywords": "sheet music Biểu diễn bản nhạc Bắt đầu biểu diễn Tuyển thành viên biểu diễn Dừng biểu diễn Sáng tác bản nhạc Tìm hiểu giao diện Sáng tác bản nhạc Tìm hiểu về Macro Quản lý bản nhạc Biểu diễn bản nhạc Biểu diễn là nội dung cho phép bạn trực tiếp chơi các bản nhạc do bản thân hoặc nhà thám hiểm khác sáng tác để cùng thưởng thức với mọi người. Bắt đầu biểu diễn Hệ thống biểu diễn bản nhạc khả dụng với nhân vật đã hoàn thành nhiệm vụ chính 'Truyền thuyết và Cổ tích'. Biểu diễn có thể sử dụng liên kết với 'Quản lý bản nhạc', 'Bảng tin bản n",
    "headingCount": 8,
    "imageCount": 12
  },
  {
    "slug": "selfie-mode",
    "catId": "systems",
    "title": "Chế độ Selfie",
    "krTitle": "셀피 모드",
    "isNew": true,
    "updatedAt": "2026-12-23 08:56:41",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%85%80%ED%94%BC%20%EB%AA%A8%EB%93%9C",
    "snippet": "Chế độ Selfie là hệ thống giúp bạn ghi lại khung cảnh bắt gặp trong chuyến phiêu lưu cùng ảnh chụp màn hình nhân vật của mình một cách ấn tư",
    "keywords": "selfie mode Chế độ Selfie Cách kích hoạt Chế độ Selfie Cách điều khiển Chế độ Selfie Cài đặt Selfie (Cơ bản) Cài đặt Selfie (Trang trí) Chế độ Selfie Chế độ Selfie là hệ thống giúp bạn ghi lại khung cảnh bắt gặp trong chuyến phiêu lưu cùng ảnh chụp màn hình nhân vật của mình một cách ấn tượng và đẹp mắt hơn. Bạn có thể tự do xoay góc camera vốn bị cố định trước đây để chụp ảnh với nhiều bố cục đa dạng, đồng thời sử dụng nhiều tính năng hỗ trợ chụp ảnh như ẩn hoặc chỉ hiển thị một phần các nh",
    "headingCount": 5,
    "imageCount": 9
  },
  {
    "slug": "item-storage",
    "catId": "systems",
    "title": "Lưu trữ vật phẩm",
    "krTitle": "아이템 보관",
    "isNew": true,
    "updatedAt": "2026-12-23 08:56:51",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%95%84%EC%9D%B4%ED%85%9C%20%EB%B3%B4%EA%B4%80",
    "snippet": "Túi đồ là không gian lưu trữ cơ bản nhất dùng để cất giữ và sử dụng các vật phẩm đa dạng thu được trong chuyến phiêu lưu.",
    "keywords": "item storage Túi đồ (Inventory) Tính năng cơ bản Túi Quest Phân rã và phá hủy vật phẩm Kho nguyên liệu (Material Storage) Kho Battle Item Kho (Storage) Cách sử dụng Kho Lưu trữ và di chuyển vật phẩm Mở rộng Kho Túi đồ (Inventory) Túi đồ là không gian lưu trữ cơ bản nhất dùng để cất giữ và sử dụng các vật phẩm đa dạng thu được trong chuyến phiêu lưu. Ngoài việc lưu giữ riêng các vật phẩm nhiệm vụ, Túi đồ còn cung cấp các tính năng như phân rã vật phẩm không dùng đến hoặc ghép Gem. Bạn có thể mở cửa sổ Túi đồ từ menu nhanh bên dưới theo đường dẫn Nhân vật > Túi đồ ho",
    "headingCount": 10,
    "imageCount": 18
  },
  {
    "slug": "market-auction",
    "catId": "systems",
    "title": "Sàn Giao Dịch (Market)",
    "krTitle": "거래소",
    "isNew": true,
    "updatedAt": "2026-12-23 08:57:02",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EA%B1%B0%EB%9E%98%EC%86%8C",
    "snippet": "Bạn có thể đăng bán các vật phẩm có thể giao dịch lên Sàn Giao Dịch (Market) cho những nhà thám hiểm khác hoặc trực tiếp mua những vật phẩm ",
    "keywords": "market auction Sàn Giao Dịch (Market) Bán vật phẩm Mua vật phẩm Các tính năng tiện ích khác Áp dụng giá trần trên Sàn Giao Dịch Sàn Giao Dịch (Market) Bạn có thể đăng bán các vật phẩm có thể giao dịch lên Sàn Giao Dịch (Market) cho những nhà thám hiểm khác hoặc trực tiếp mua những vật phẩm mình cần. Sàn Giao Dịch vận hành liên thông trên toàn bộ máy chủ. Bạn có thể mở Sàn Giao Dịch thông qua NPC Môi giới Sàn Giao Dịch tại các đại đô thị hoặc bằng phím tắt (Alt+Y). Nếu đã kích hoạt Tí",
    "headingCount": 5,
    "imageCount": 5
  },
  {
    "slug": "pets",
    "catId": "systems",
    "title": "Thú Cưng (Pet)",
    "krTitle": "펫",
    "isNew": true,
    "updatedAt": "2026-12-23 08:57:53",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%8E%AB",
    "snippet": "Pet là người bạn đồng hành đáng yêu giúp chủ nhân thêm phần nổi bật với ngoại hình dễ thương hoặc cực ngầu.",
    "keywords": "pets Thú Cưng (Pet) Đăng ký Pet Triệu hồi và hủy triệu hồi Thăng cấp Pet Khả năng cơ bản Kỹ năng Pet Năng khiếu Pet Hiệu ứng Pet Tính năng Pet Đổi ngoại hình Pet Biểu cảm Thú Cưng (Pet) Pet là người bạn đồng hành đáng yêu giúp chủ nhân thêm phần nổi bật với ngoại hình dễ thương hoặc cực ngầu. Về cơ bản, Pet sở hữu khả năng tự động nhặt vật phẩm, cung cấp các tính năng như kho đồ và sửa chữa, đồng thời mang lại nhiều hiệu ứng hữu ích cho chủ nhân. Ngoài ra, Pet trong Lost Ark còn biết tương tác và gắn kết với chủ nhân. Khi nhữ",
    "headingCount": 11,
    "imageCount": 14
  },
  {
    "slug": "coupons",
    "catId": "systems",
    "title": "Mã Quà Tặng (Coupon)",
    "krTitle": "쿠폰",
    "isNew": false,
    "updatedAt": "2023-02-15 09:00:41",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%BF%A0%ED%8F%B0",
    "snippet": "Các mã Coupon được trao tặng thông qua sự kiện, chương trình khuyến mãi, v.v. có thể được nhập trên trang chủ chính thức hoặc ngay trong gam",
    "keywords": "coupons Mã Quà Tặng (Coupon) Nhập mã trong game Nhập mã trên trang chủ chính thức Mã Quà Tặng (Coupon) Các mã Coupon được trao tặng thông qua sự kiện, chương trình khuyến mãi, v.v. có thể được nhập trên trang chủ chính thức hoặc ngay trong game. Nhập mã trong game Vui lòng kiểm tra mã Coupon tại từng trang sự kiện, chương trình khuyến mãi tương ứng. Nhấn vào mục Coupon trong khu vực giao diện thông báo ở phía trên màn hình game để mở cửa",
    "headingCount": 3,
    "imageCount": 9
  },
  {
    "slug": "trophies",
    "catId": "systems",
    "title": "Cúp Kỷ Niệm (Trophy)",
    "krTitle": "트로피",
    "isNew": false,
    "updatedAt": "2024-07-17 10:12:49",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%8A%B8%EB%A1%9C%ED%94%BC",
    "snippet": "Trophy là hệ thống giúp bạn lưu giữ và tôn vinh những kỷ niệm cùng vinh dự trong suốt hành trình phiêu lưu đa dạng của mình.",
    "keywords": "trophies Cúp Kỷ Niệm (Trophy) Cúp Kỷ Niệm (Trophy) Trophy là hệ thống giúp bạn lưu giữ và tôn vinh những kỷ niệm cùng vinh dự trong suốt hành trình phiêu lưu đa dạng của mình. Hệ thống Trophy sẽ được mở khóa kể từ thời điểm bạn hoàn thành điều kiện nhận và sở hữu chiếc Trophy đầu tiên. Bạn có thể mở hệ thống Trophy qua menu nhanh Roster > Trophy hoặc nhấn phím tắt (ALT + [ ). Sau khi nhậ",
    "headingCount": 1,
    "imageCount": 3
  },
  {
    "slug": "rapport-part1",
    "catId": "systems",
    "title": "[Phần 1] Độ Thân Thiết (Rapport)",
    "krTitle": "[1부] 호감도",
    "isNew": true,
    "updatedAt": "2026-12-22 23:14:48",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%5B1%EB%B6%80%5D%20%ED%98%B8%EA%B0%90%EB%8F%84",
    "snippet": "Trong quá trình phiêu lưu qua vô số lục địa, khu vực và vùng đất của Arkesia, bạn sẽ thường xuyên gặp gỡ nhiều nhân vật đa dạng và đầy cuốn ",
    "keywords": "rapport part1 Độ Thân Thiết (Rapport) NPC Thân Thiết (Rapport NPC) Cấp bậc Độ Thân Thiết Nâng cấp bậc Độ Thân Thiết Vật phẩm Thân Thiết Phần thưởng Độ Thân Thiết Độ Thân Thiết (Rapport) Trong quá trình phiêu lưu qua vô số lục địa, khu vực và vùng đất của Arkesia, bạn sẽ thường xuyên gặp gỡ nhiều nhân vật đa dạng và đầy cuốn hút. Tuy khó có thể trò chuyện thân mật với tất cả mọi người, nhưng bạn có thể vun đắp độ thân thiết (Rapport) và duy trì mối quan hệ đặc biệt với một số nhân vật nhất định. Hơn nữa, khi độ thân t",
    "headingCount": 6,
    "imageCount": 8
  },
  {
    "slug": "triports",
    "catId": "systems",
    "title": "Triport (Cổng Dịch Chuyển)",
    "krTitle": "스퀘어홀",
    "isNew": true,
    "updatedAt": "2026-12-22 23:11:32",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%8A%A4%ED%80%98%EC%96%B4%ED%99%80",
    "snippet": "Triport là những công trình đá khổng lồ được dựng khắp các lục địa Arkesia, dùng để dịch chuyển nhanh giữa các khu vực.",
    "keywords": "triports Triport (Cổng Dịch Chuyển) Đăng ký Triport Cách sử dụng Triport Triport Lục địa / Chế độ neo đậu Triport (Cổng Dịch Chuyển) Triport là những công trình đá khổng lồ được dựng khắp các lục địa Arkesia, dùng để dịch chuyển nhanh giữa các khu vực. Triport chỉ cho phép di chuyển giữa các khu vực trong cùng một lục địa và không thể dịch chuyển sang khu vực thuộc lục địa khác. ※ Nếu bạn muốn phương tiện di chuyển tự do không giới hạn lục địa hay khu vực, hãy x",
    "headingCount": 4,
    "imageCount": 5
  },
  {
    "slug": "adventurer-requests",
    "catId": "contents",
    "title": "Adventurer Requests",
    "krTitle": "모험가 의뢰",
    "isNew": true,
    "updatedAt": "2026-12-23 11:17:23",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%AA%A8%ED%97%98%EA%B0%80%20%EC%9D%98%EB%A2%B0",
    "snippet": "Adventurer Requests là nội dung lặp lại hằng ngày, nơi bạn thực hiện các ủy thác do nhiều Companion đưa ra để nhận đa dạng phần thưởng cần t",
    "keywords": "adventurer requests Adventurer Requests Cách tiến hành Adventurer Requests Phần thưởng Adventurer Requests Adventurer Requests Adventurer Requests là nội dung lặp lại hằng ngày, nơi bạn thực hiện các ủy thác do nhiều Companion đưa ra để nhận đa dạng phần thưởng cần thiết cho quá trình tăng trưởng. Thông tin cơ bản về Adventurer Requests Nội dung này mở khóa khi nhân vật đạt Item Level 1700 trở lên và hoàn thành nhiệm vụ mạo hiểm 'Ánh Sáng Dẫn Lối' tại Quần đảo Ka",
    "headingCount": 3,
    "imageCount": 6
  },
  {
    "slug": "companion-expedition",
    "catId": "contents",
    "title": "Companion Expedition",
    "krTitle": "동료 원정대",
    "isNew": true,
    "updatedAt": "2026-12-23 09:00:39",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%8F%99%EB%A3%8C%20%EC%9B%90%EC%A0%95%EB%8C%80",
    "snippet": "Nếu bạn đã kết nạp được các Companion thông qua Adventurer Requests, đây là hệ thống cho phép lập đội viễn chinh chỉ gồm các Companion để th",
    "keywords": "companion expedition Companion Expedition Thảo phạt Thám hiểm Bách khoa Cổ vật Danh sách Nghiên cứu Quản lý Binh khí Phái cử Companion Expedition Nếu bạn đã kết nạp được các Companion thông qua Adventurer Requests, đây là hệ thống cho phép lập đội viễn chinh chỉ gồm các Companion để thực hiện nhiều hoạt động khác. Mở Companion Expedition bằng phím tắt (Alt + -) hoặc nhấn nút thông báo ở phía bên trái. Companion Expedition khả dụng sau khi hệ thống Companion được mở khóa. Hệ thống",
    "headingCount": 7,
    "imageCount": 8
  },
  {
    "slug": "guardian-frontier",
    "catId": "contents",
    "title": "Guardian Frontier",
    "krTitle": "가디언 프론티어",
    "isNew": true,
    "updatedAt": "2026-12-24 14:45:06",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EA%B0%80%EB%94%94%EC%96%B8%20%ED%94%84%EB%A1%A0%ED%8B%B0%EC%96%B4",
    "snippet": "Đây là nội dung chiến đấu liên tiếp qua từng tầng với những Guardian hùng mạnh, giúp bạn kiểm chứng mức độ tăng trưởng của bản thân cùng các",
    "keywords": "guardian frontier Guardian Frontier Điều kiện & thông tin vào cửa Cách tiến hành Thông tin phần thưởng Guardian Frontier Đây là nội dung chiến đấu liên tiếp qua từng tầng với những Guardian hùng mạnh, giúp bạn kiểm chứng mức độ tăng trưởng của bản thân cùng các Companion và cạnh tranh bảng xếp hạng theo mùa. Điều kiện & thông tin vào cửa Khi đáp ứng các điều kiện dưới đây, bạn có thể vào Guardian Frontier từ tab [Nội dung hàng tuần] trên World Map (M). Hoàn t",
    "headingCount": 4,
    "imageCount": 5
  },
  {
    "slug": "world-boss",
    "catId": "contents",
    "title": "World Boss",
    "krTitle": "월드 보스",
    "isNew": true,
    "updatedAt": "2026-12-23 09:02:42",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%9B%94%EB%93%9C%20%EB%B3%B4%EC%8A%A4",
    "snippet": "World Boss là nội dung hợp tác quy mô lớn, nơi hàng loạt nhà mạo hiểm cùng chung sức tiêu diệt một con quái vật khổng lồ và đầy uy lực.",
    "keywords": "world boss World Boss Thông tin vào cửa World Boss World Boss là nội dung hợp tác quy mô lớn, nơi hàng loạt nhà mạo hiểm cùng chung sức tiêu diệt một con quái vật khổng lồ và đầy uy lực. Đặc điểm của World Boss Dù máy chủ và chiến trường nơi diễn ra trận đấu nằm ở các vị trí khác nhau, tất cả đều hướng đến mục tiêu tiêu diệt chung một quái vật Boss hùng mạnh duy nhất. Trận chiến diễn ra cùng lúc t",
    "headingCount": 2,
    "imageCount": 4
  },
  {
    "slug": "peyto-members",
    "catId": "contents",
    "title": "Peyto Members",
    "krTitle": "페이토 멤버스",
    "isNew": true,
    "updatedAt": "2026-12-23 12:53:42",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%8E%98%EC%9D%B4%ED%86%A0%20%EB%A9%A4%EB%B2%84%EC%8A%A4",
    "snippet": "Peyto Members là hệ thống quản lý tổng hợp các minigame và sự kiện đa dạng do 'thương hiệu du thuyền Peyto' tổ chức.",
    "keywords": "peyto members Peyto Members Peyto Members Peyto Members là hệ thống quản lý tổng hợp các minigame và sự kiện đa dạng do 'thương hiệu du thuyền Peyto' tổ chức. Mở khóa khi hoàn thành nhiệm vụ 'Festia, Khởi Đầu Rộn Ràng!' tại Quần đảo Kadarum. Có thể mở bằng cách nhấn nút 'Peyto Members' ở góc trên bên phải hoặc dùng phím tắt (Alt+R). Khám phá Peyto Members Khi mở Peyto Members, bạn có t",
    "headingCount": 1,
    "imageCount": 3
  },
  {
    "slug": "toypia",
    "catId": "contents",
    "title": "Toypia",
    "krTitle": "토이피아",
    "isNew": true,
    "updatedAt": "2026-12-23 09:01:34",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%86%A0%EC%9D%B4%ED%94%BC%EC%95%84",
    "snippet": "Toypia là không gian giải trí do gia tộc Vediche vận hành, nơi bạn có thể tận hưởng nhiều trò chơi đa dạng.",
    "keywords": "toypia Toypia Sân Khấu Kịch Rosalin Toypia Toypia là không gian giải trí do gia tộc Vediche vận hành, nơi bạn có thể tận hưởng nhiều trò chơi đa dạng. Hãy dừng chân thư giãn tại Toypia và chinh phục bảng xếp hạng với số Kẹo Sao kiếm được từ các trò chơi. Cách vào cửa Bạn có thể vào Toypia sau khi hoàn thành nhiệm vụ 'Festia, Khởi Đầu Rộn Ràng!'. Nhiệm vụ mở cửa có thể thực hiện tại 'Du Thuyền",
    "headingCount": 2,
    "imageCount": 6
  },
  {
    "slug": "trade-skills",
    "catId": "contents",
    "title": "Trade Skills (Kỹ năng sống)",
    "krTitle": "생활",
    "isNew": true,
    "updatedAt": "2026-12-23 09:01:29",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%83%9D%ED%99%9C",
    "snippet": "Trade Skills là nội dung phi chiến đấu cho phép thu thập các vật phẩm nguyên liệu sống thông qua tổng cộng 6 hoạt động thu hoạch.",
    "keywords": "trade skills Trade Skills (Kỹ năng sống) Life Energy (Năng lượng sống) Tài nguyên thu hoạch Trade Skills (Kỹ năng sống) Trade Skills là nội dung phi chiến đấu cho phép thu thập các vật phẩm nguyên liệu sống thông qua tổng cộng 6 hoạt động thu hoạch. Bạn có thể bắt đầu Trade Skills sau khi hoàn thành nhiệm vụ 'Vương Miện Của Lakebar' tại khu vực Lakebar thuộc lục địa Tây Luterra. Mỗi lần thực hiện hoạt động thu hoạch sẽ nhận được kinh nghiệm Trade S",
    "headingCount": 3,
    "imageCount": 5
  },
  {
    "slug": "sailing",
    "catId": "contents",
    "title": "Hàng hải (Sailing)",
    "krTitle": "항해",
    "isNew": true,
    "updatedAt": "2026-12-23 11:18:53",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%95%AD%ED%95%B4",
    "snippet": "Sau khi hoàn thành nhiệm vụ 'Ra khơi!' tại Cảng Wavestrand ở lục địa East Luterra, hành trình di chuyển giữa các lục địa đầu tiên bằng đường",
    "keywords": "sailing Hàng hải Thao tác Hàng hải cơ bản Tàu thuyền Nâng cấp/Trang trí Thuyền viên Nâng cấp Thuyền viên Vùng biển Nguy hiểm Nội dung Hàng hải Trao đổi Vật phẩm Hàng hải Sau khi hoàn thành nhiệm vụ 'Ra khơi!' tại Cảng Wavestrand ở lục địa East Luterra, hành trình di chuyển giữa các lục địa đầu tiên bằng đường biển sẽ bắt đầu. Hãy lắng nghe những câu chuyện mà vô số hòn đảo nằm giữa các lục địa kể lại, đồng thời trải nghiệm các hoạt động chỉ có thể thực hiện trên vùng biển dữ. Thao tác Hàng hải cơ bản Trong Đại Hải T",
    "headingCount": 9,
    "imageCount": 16
  },
  {
    "slug": "sea-fishing",
    "catId": "contents",
    "title": "Câu cá biển (Sea Fishing)",
    "krTitle": "바다 낚시",
    "isNew": true,
    "updatedAt": "2026-12-23 08:59:53",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%B0%94%EB%8B%A4%20%EB%82%9A%EC%8B%9C",
    "snippet": "Khác với Trade Skill 'Câu cá' vốn chỉ có thể thực hiện tại các điểm câu trên lục địa, Câu cá biển là hoạt động câu cá tự do khi rong ruổi kh",
    "keywords": "sea fishing Câu cá biển Cách tiến hành Kiểm tra Thông tin Sưu tầm Câu cá biển Khác với Trade Skill 'Câu cá' vốn chỉ có thể thực hiện tại các điểm câu trên lục địa, Câu cá biển là hoạt động câu cá tự do khi rong ruổi khắp đại dương rộng lớn. Sổ tay cá biển và trang bị câu cá, cùng các bộ sưu tập chắc chắn sẽ khơi dậy niềm đam mê sưu tầm của các nhà thám hiểm. Câu cá biển có thể bắt đầu cùng lúc khi bạn rời lục địa East Lute",
    "headingCount": 3,
    "imageCount": 8
  },
  {
    "slug": "paradise",
    "catId": "contents",
    "title": "Paradise (Thiên Đường)",
    "krTitle": "낙원",
    "isNew": true,
    "updatedAt": "2026-12-23 20:56:19",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%82%99%EC%9B%90",
    "snippet": "Hy vọng rằng thông qua những thử thách còn lưu lại qua năm tháng, bạn có thể rèn giũa bản thân và chứng minh sự trưởng thành cũng như tiềm n",
    "keywords": "paradise Paradise Tại thao trường luyện tập vừa được phát hiện của tộc Haal, chỉ còn lại di sản của họ đang lặng lẽ chờ đợi người tu luyện kế tiếp. Điều kiện vào và Thông tin Paradise Paradise : Thiên Giới (Elysium) Paradise : Chứng Minh (Crucible) Paradise : Địa Ngục (Hell) Paradise : Vực Thẳm (Narak) Di sản Paradise Khôi phục Di sản Cộng hưởng Di sản Bảo Châu (Orb) Cửa hàng Nội dung Paradise Paradise Tại thao trường luyện tập vừa được phát hiện của tộc Haal, chỉ còn lại di sản của họ đang lặng lẽ chờ đợi người tu luyện kế tiếp. Hy vọng rằng thông qua những thử thách còn lưu lại qua năm tháng, bạn có thể rèn giũa bản thân và chứng minh sự trưởng thành cũng như tiềm năng của mình trước họ. Điều kiện vào và Thông tin Paradise Hạng mục Nội dung Điều",
    "headingCount": 12,
    "imageCount": 22
  },
  {
    "slug": "adventure-tome",
    "catId": "contents",
    "title": "Adventure Tome (Sách Phiêu Lưu)",
    "krTitle": "모험의 서",
    "isNew": true,
    "updatedAt": "2026-12-23 08:58:05",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%AA%A8%ED%97%98%EC%9D%98%20%EC%84%9C",
    "snippet": "Adventure Tome là nội dung theo đơn vị Roster, nơi bạn hoàn thành và ghi lại những nhiệm vụ đặc biệt có thể thực hiện tại từng lục địa.",
    "keywords": "adventure tome Adventure Tome Các loại Nhiệm vụ Phần thưởng Adventure Tome Adventure Tome Adventure Tome là nội dung theo đơn vị Roster, nơi bạn hoàn thành và ghi lại những nhiệm vụ đặc biệt có thể thực hiện tại từng lục địa. Bạn có thể mở Adventure Tome thông qua Menu Game (ESC) hoặc nhấn phím tắt (N). Được chia thành giai đoạn Phần 1 'Người Bảo Hộ Trật Tự' và Phần 2 'Cuộc Chiến Của Các Vị Thần' của Lost Ark. Bạn có thể chọn Adven",
    "headingCount": 3,
    "imageCount": 6
  },
  {
    "slug": "collectibles",
    "catId": "contents",
    "title": "Điểm Sưu Tầm (Collectibles)",
    "krTitle": "수집형 포인트",
    "isNew": true,
    "updatedAt": "2026-12-23 08:58:35",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%88%98%EC%A7%91%ED%98%95%20%ED%8F%AC%EC%9D%B8%ED%8A%B8",
    "snippet": "Trên lục địa Arkesia có rất nhiều loại vật phẩm sưu tầm ẩn giấu khắp nơi, đòi hỏi phải đáp ứng điều kiện đặc biệt hoặc dành nhiều thời gian ",
    "keywords": "collectibles Điểm Sưu Tầm Mokoko Seeds Hộp Nhạc Ký Ức (Music Box of Memories) Hải đồ của Crimsnail Hơi thở Sự sống Xem Điểm Sưu Tầm Phần 1 Trái tim Người Khổng Lồ (Giant's Heart) Kiệt tác Nghệ thuật (Masterpiece) Kho báu Hàng hải (Sea Bounty) Island Soul (Linh hồn Đảo) Ignea Token Lá Cây Thế Giới (World Tree Leaf) Ngôi sao Orpheus (Omnium Star) Đá Ảo Ảnh của Nookman Điểm Sưu Tầm Trên lục địa Arkesia có rất nhiều loại vật phẩm sưu tầm ẩn giấu khắp nơi, đòi hỏi phải đáp ứng điều kiện đặc biệt hoặc dành nhiều thời gian công sức mới có thể thu thập được. Những vật phẩm sưu tầm này có thể tích lũy dưới dạng điểm để đổi lấy nhiều phần thưởng đa dạng và quý hiếm. Điểm Sưu Tầm sẽ được cộng dồn ngay khi thu thập, đồng thời mang",
    "headingCount": 14,
    "imageCount": 14
  },
  {
    "slug": "raids",
    "catId": "contents",
    "title": "Raid",
    "krTitle": "레이드",
    "isNew": true,
    "updatedAt": "2026-12-23 08:59:02",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%A0%88%EC%9D%B4%EB%93%9C",
    "snippet": "Raid là nội dung cốt lõi mang tính biểu tượng của Lost Ark, nơi bạn đối đầu với những con boss mạnh mẽ trấn giữ từng Cổng (Gate).",
    "keywords": "raids Raid Quy tắc Chung Quy tắc Nhận Gold Nội dung End-game Shadow Raid Kazeros Raid Epic Raid Legion Raid Chế độ Solo (Single Mode) Tính năng Hỗ trợ : Legion Raid, Kazeros Raid Tính năng Hỗ trợ : Shadow Raid Huy chương Hoàn thành (Clear Medal) Raid Raid là nội dung cốt lõi mang tính biểu tượng của Lost Ark, nơi bạn đối đầu với những con boss mạnh mẽ trấn giữ từng Cổng (Gate). Do sở hữu độ khó hoàn toàn khác biệt so với các nội dung thông thường, tất cả thành viên trong đội Raid cùng tham gia thử thách đều cần nắm vững chiến thuật phù hợp với từng loại Raid và đặc điểm của boss, đồng thời duy trì s",
    "headingCount": 11,
    "imageCount": 18
  },
  {
    "slug": "dungeons",
    "catId": "contents",
    "title": "Dungeon",
    "krTitle": "던전",
    "isNew": true,
    "updatedAt": "2026-12-23 08:59:27",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%8D%98%EC%A0%84",
    "snippet": "Dungeon là không gian dùng một lần có thể vào theo cá nhân hoặc tổ đội, giúp bạn đạt được nhiều mục đích khác nhau như làm nhiệm vụ, phát tr",
    "keywords": "dungeons Dungeon Các loại Dungeon Vào và Thoát Dungeon Abyssal Dungeon Thông tin cơ bản Abyssal Dungeon Cách tiến hành Abyssal Dungeon Dungeon Dungeon là không gian dùng một lần có thể vào theo cá nhân hoặc tổ đội, giúp bạn đạt được nhiều mục đích khác nhau như làm nhiệm vụ, phát triển nhân vật, thu thập trang bị, v.v. Hãy ngăn chặn những kẻ địch đang kéo tới, hoàn thành nhiệm vụ được giao và thu về những phần thưởng giá trị. Các loại Dungeon Dungeon Loại Mô tả Dungeon Thường • Là dungeon t",
    "headingCount": 6,
    "imageCount": 5
  },
  {
    "slug": "stronghold-start",
    "catId": "stronghold",
    "title": "Bắt đầu với Stronghold",
    "krTitle": "영지 시작하기",
    "isNew": true,
    "updatedAt": "2026-12-23 12:08:50",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%98%81%EC%A7%80%20%EC%8B%9C%EC%9E%91%ED%95%98%EA%B8%B0",
    "snippet": "Tại Stronghold, bạn không chỉ có thể tự tay trang trí lãnh địa của riêng mình mà còn thực hiện nhiều hoạt động như chế tạo vật phẩm hỗ trợ p",
    "keywords": "stronghold start Bắt đầu với Stronghold Mở khóa Stronghold Cấp độ Stronghold Action Energy (Hoạt động lực) Menu Stronghold Hướng dẫn Stronghold (Stronghold Guide) Dịch chuyển trong Stronghold Khám phá Stronghold Bắt đầu với Stronghold Tại Stronghold, bạn không chỉ có thể tự tay trang trí lãnh địa của riêng mình mà còn thực hiện nhiều hoạt động như chế tạo vật phẩm hỗ trợ phiêu lưu hay phái cử nhiệm vụ, giúp hành trình phiêu lưu của các nhà thám hiểm trở nên phong phú và đa dạng hơn. Mở khóa Stronghold Sau khi hoàn thành nhiệm vụ chính 'Tiến về Bức Tường Vinh Quang'",
    "headingCount": 8,
    "imageCount": 11
  },
  {
    "slug": "stronghold-systems",
    "catId": "stronghold",
    "title": "Các hệ thống chính",
    "krTitle": "주요 시스템",
    "isNew": true,
    "updatedAt": "2026-12-23 08:51:47",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%A3%BC%EC%9A%94%20%EC%8B%9C%EC%8A%A4%ED%85%9C",
    "snippet": "Giới thiệu các tính năng cơ bản có thể sử dụng tại Stronghold.",
    "keywords": "stronghold systems Các hệ thống chính của Stronghold Chế độ Quản lý (Management Mode) Workshop (Xưởng chế tạo) Dispatch Station (Trạm phái cử) Manor (Dinh thự) Chef's Kitchen (Bếp của Đầu bếp) Nông trại (Stronghold Farm) Bố trí và thu hoạch tài nguyên Sử dụng tài nguyên Nông trại Nông trại Pet (Pet Ranch) Huấn luyện Đặc kỹ (Special Ability Training) Bách khoa Đặc kỹ (Special Ability Codex) Trung tâm Hỗ trợ Tăng trưởng (Training Camp) Kho Tri thức (Knowledge Storage) Các hệ thống chính của Stronghold Giới thiệu các tính năng cơ bản có thể sử dụng tại Stronghold. Chế độ Quản lý (Management Mode) Nếu bạn muốn bao quát và quản lý toàn bộ Stronghold một cách dễ dàng, hãy sử dụng Chế độ Quản lý. Trong Chế độ Quản lý, bạn có thể xem nhanh thông tin Stronghold cùng thông tin các công trình đã xây dựng, đồng thời theo dõi nhiều",
    "headingCount": 14,
    "imageCount": 36
  },
  {
    "slug": "stronghold-decor",
    "catId": "stronghold",
    "title": "Trang trí Stronghold",
    "krTitle": "영지 꾸미기",
    "isNew": true,
    "updatedAt": "2026-12-23 12:09:00",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%98%81%EC%A7%80%20%EA%BE%B8%EB%AF%B8%EA%B8%B0",
    "snippet": "Stronghold ban đầu của mọi nhà thám hiểm đều có diện mạo giống nhau, nhưng bạn có thể bố trí đa dạng các công trình theo cá tính và sở thích",
    "keywords": "stronghold decor Trang trí Stronghold Cách vào Chế độ Bố trí (Placement Mode) Cách bố trí cơ bản Chủ đề Bố trí (Placement Theme) Preset Bố trí (Placement Preset) Trang trí bên trong Manor (Dinh thự) Công trình & Vật phẩm trang trí (Structures) Phân loại công trình Công trình chức năng (Functional Structures) Bách khoa Công trình (Structure Codex) Phòng Thay đồ (Wardrobe) Đổi Không khí (Mood Change) Phòng Cúp (Trophy Room) Điều kiện mở khóa Phòng Cúp Cách trưng bày Cúp Các thiết lập khác của Phòng Cúp Trang trí Stronghold Stronghold ban đầu của mọi nhà thám hiểm đều có diện mạo giống nhau, nhưng bạn có thể bố trí đa dạng các công trình theo cá tính và sở thích, bố trí nhân vật trong Roster cùng các NPC Rapport, thay đổi trang phục cho NPC, v.v. để biến hóa thành một Stronghold mang đậm dấu ấn riêng. Cách vào Chế độ Bố trí (Placement Mode) Bạn có thể vào C",
    "headingCount": 16,
    "imageCount": 32
  },
  {
    "slug": "stronghold-community",
    "catId": "stronghold",
    "title": "Cộng đồng Stronghold",
    "krTitle": "영지 커뮤니티",
    "isNew": true,
    "updatedAt": "2026-12-22 23:07:02",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%98%81%EC%A7%80%20%EC%BB%A4%EB%AE%A4%EB%8B%88%ED%8B%B0",
    "snippet": "Về cơ bản, Stronghold cung cấp 'Kênh Chủ Stronghold' ngay trong khung chat.",
    "keywords": "stronghold community Cộng đồng Stronghold Ghé thăm và Mời vào Stronghold Stronghold quan tâm Sử dụng Cộng đồng Stronghold Sổ lưu bút Stronghold Cách sử dụng Sổ lưu bút Viết Sổ lưu bút Quản lý Sổ lưu bút Hộp quà Stronghold Cách sử dụng Hộp quà Kiểm tra quà đã nhận Gửi quà Cộng đồng Stronghold Về cơ bản, Stronghold cung cấp 'Kênh Chủ Stronghold' ngay trong khung chat. Kênh Chủ Stronghold là kênh mà khi Chủ Stronghold nhập tin nhắn vào, tất cả nhân vật đang có mặt trong Stronghold của mình đều có thể xem được tin nhắn đó. Tin nhắn sẽ được hiển thị ở khung chat và phía trên chính giữa màn hình. Bạn có thể chuyển sang Kênh Chủ St",
    "headingCount": 12,
    "imageCount": 18
  },
  {
    "slug": "stronghold-play",
    "catId": "stronghold",
    "title": "Khu vui chơi & Vận hành trò chơi",
    "krTitle": "놀이 공간 및 운영",
    "isNew": false,
    "updatedAt": "2024-07-10 09:26:43",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%86%80%EC%9D%B4%20%EA%B3%B5%EA%B0%84%20%EB%B0%8F%20%EC%9A%B4%EC%98%81",
    "snippet": "Khu vui chơi là không gian đặc biệt cho phép bạn tạo Khu vui chơi của riêng mình và tận hưởng nhiều trò chơi đa dạng cùng khách ghé thăm Str",
    "keywords": "stronghold play Khu vui chơi Quản lý Khu vui chơi Vào Khu vui chơi Tính năng khác Vận hành trò chơi Đếm ngược / Hẹn giờ (Countdown / Timer) Thông báo toàn khu (Broadcast) Đố vui (Quiz) Khu vui chơi Khu vui chơi là không gian đặc biệt cho phép bạn tạo Khu vui chơi của riêng mình và tận hưởng nhiều trò chơi đa dạng cùng khách ghé thăm Stronghold. Một số giới hạn trước đây vốn nhằm phục vụ việc quản lý Stronghold thuận tiện sẽ không còn áp dụng trong Khu vui chơi nữa, vì vậy hãy tự do bố trí các công trình trò chơi có tính năng đặc biệt và tậ",
    "headingCount": 8,
    "imageCount": 18
  },
  {
    "slug": "guild",
    "catId": "community",
    "title": "Guild",
    "krTitle": "길드",
    "isNew": true,
    "updatedAt": "2026-12-23 08:53:33",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EA%B8%B8%EB%93%9C",
    "snippet": "Bạn có thể đồng hành cùng các nhà thám hiểm có chung sở thích để giao lưu kết bạn, trao đổi thông tin và cùng nhau tham gia nhiều hoạt động.",
    "keywords": "guild Guild Gia nhập Guild Rời Guild Thành lập Guild Hoạt động Guild Cộng đồng Guild Giải tán Guild Guild Bạn có thể đồng hành cùng các nhà thám hiểm có chung sở thích để giao lưu kết bạn, trao đổi thông tin và cùng nhau tham gia nhiều hoạt động. Bạn có thể mở giao diện Guild thông qua Menu game (ESC) hoặc phím tắt (Alt + U). Gia nhập Guild Hệ thống Guild sẽ được kích hoạt sau khi bạn đi qua khu vực mở đầu Luna Pass và rời khỏi Nhà thờ Prideholme. Đăng ký",
    "headingCount": 7,
    "imageCount": 8
  },
  {
    "slug": "friends",
    "catId": "community",
    "title": "Bạn bè",
    "krTitle": "친구",
    "isNew": false,
    "updatedAt": "2022-07-06 10:02:05",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%B9%9C%EA%B5%AC",
    "snippet": "Hãy xây dựng tình bạn và tạo nên những mối nhân duyên mới cùng các nhà thám hiểm bạn gặp gỡ trong Lost Ark.",
    "keywords": "friends Bạn bè Danh sách bạn bè Danh sách lời mời Danh sách chặn Danh sách gần đây Bạn bè Hãy xây dựng tình bạn và tạo nên những mối nhân duyên mới cùng các nhà thám hiểm bạn gặp gỡ trong Lost Ark. Bạn có thể mở mục Bạn bè tại menu nhanh góc dưới bên phải Cộng đồng > Bạn bè hoặc nhấn phím tắt [U]. Danh sách bạn bè Quan hệ bạn bè được thiết lập theo đơn vị Roster. Khi kết bạn với một nhân vật trong Roster, bạn sẽ trở thành bạn bè với toàn b",
    "headingCount": 5,
    "imageCount": 2
  },
  {
    "slug": "party-raid-setup",
    "catId": "community",
    "title": "Thiết lập Party & Raid",
    "krTitle": "파티 및 공격대 설정",
    "isNew": true,
    "updatedAt": "2026-12-23 08:53:45",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%8C%8C%ED%8B%B0%20%EB%B0%8F%20%EA%B3%B5%EA%B2%A9%EB%8C%80%20%EC%84%A4%EC%A0%95",
    "snippet": "Bạn có thể hợp lực cùng các nhà thám hiểm khác, mỗi người đảm nhận một vai trò để chinh phục những mục tiêu không thể tự mình vượt qua.",
    "keywords": "party raid setup Party Lập Party Rời Party Hệ thống Party Finder Tham gia Party Đăng bài tuyển mộ Party Ứng tuyển theo nhóm (Group Apply) Từ khóa tìm kiếm Party (Chức năng lọc) Party Finder Lounge Party Bạn có thể hợp lực cùng các nhà thám hiểm khác, mỗi người đảm nhận một vai trò để chinh phục những mục tiêu không thể tự mình vượt qua. Lập Party Mời vào Party Bạn có thể gửi lời mời Party bằng lệnh chat [ /invite [tên đối tượng] ] hoặc chọn từ menu nhanh hiện ra khi nhấn [Ctrl + Click chuột phải]. Nếu Party đã được thành lập, chỉ Party Leader mới có q",
    "headingCount": 9,
    "imageCount": 9
  },
  {
    "slug": "interactions",
    "catId": "community",
    "title": "Tương tác",
    "krTitle": "상호작용",
    "isNew": true,
    "updatedAt": "2026-12-23 08:53:54",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%83%81%ED%98%B8%EC%9E%91%EC%9A%A9",
    "snippet": "Đây là hình thức tương tác cơ bản nhất, một phương tiện giao tiếp đặc biệt giúp thể hiện cảm xúc qua cử chỉ của nhân vật.",
    "keywords": "interactions Biểu cảm (Emote) Tạo dáng (Pose) Tương tác Pet Emoticon (Sticker) Vòng xoay tương tác (Interaction Wheel) Biểu cảm (Emote) Đây là hình thức tương tác cơ bản nhất, một phương tiện giao tiếp đặc biệt giúp thể hiện cảm xúc qua cử chỉ của nhân vật. Bạn có thể kiểm tra biểu cảm trong tab [Biểu cảm] của menu Tương tác (phím tắt Y). Biểu cảm có thể thu thập qua nhiều nguồn khác nhau như làm nhiệm vụ, thưởng nội dung, trao đổi vật phẩm, v.v. Bạn có thể sử dụng biểu cảm",
    "headingCount": 5,
    "imageCount": 9
  },
  {
    "slug": "mail",
    "catId": "community",
    "title": "Thư (Mail)",
    "krTitle": "우편",
    "isNew": true,
    "updatedAt": "2026-12-23 08:54:02",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%9A%B0%ED%8E%B8",
    "snippet": "Đây là tính năng cho phép gửi và nhận tin nhắn hoặc vật phẩm với các nhân vật khác trong cùng Roster hoặc với nhà thám hiểm khác cùng server",
    "keywords": "mail Thư (Mail) Hộp thư đến Soạn thư Thư đã gửi Lưu trữ thư Giao dịch vật phẩm qua Thư (Pheon & Gold) Thư (Mail) Đây là tính năng cho phép gửi và nhận tin nhắn hoặc vật phẩm với các nhân vật khác trong cùng Roster hoặc với nhà thám hiểm khác cùng server. Bạn có thể sử dụng hệ thống Thư thông qua NPC [Thư] tại các thành phố lớn hoặc thông qua Tính năng Pet. Hộp thư đến Bạn có thể kiểm tra danh sách thư đã nhận thông qua NPC [Thư] tại các thành phố lớn hoặc Tí",
    "headingCount": 6,
    "imageCount": 11
  },
  {
    "slug": "loatalk-chat",
    "catId": "community",
    "title": "LoaTalk & Chat",
    "krTitle": "로아톡 및 채팅",
    "isNew": true,
    "updatedAt": "2026-12-23 08:54:13",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EB%A1%9C%EC%95%84%ED%86%A1%20%EB%B0%8F%20%EC%B1%84%ED%8C%85",
    "snippet": "LoaTalk là hệ thống chat nhóm cho phép bạn trò chuyện cùng tất cả nhà thám hiểm đang chơi Lost Ark không phân biệt server.",
    "keywords": "loatalk chat LoaTalk Tạo và tham gia phòng LoaTalk Tính năng LoaTalk Quản lý phòng LoaTalk Chat Mokoko LoaTalk LoaTalk là hệ thống chat nhóm cho phép bạn trò chuyện cùng tất cả nhà thám hiểm đang chơi Lost Ark không phân biệt server. Bạn có thể sử dụng LoaTalk ngay trong game bằng cách nhấn nút 'LoaTalk' trên thanh thông báo phía trên hoặc phím tắt ' ] '. Thông qua LoaTalk, bạn có thể tự do trò chuyện với cả các nhà thám hiểm ở server khác. Bạn có thể xem lại",
    "headingCount": 5,
    "imageCount": 11
  },
  {
    "slug": "personal-trade",
    "catId": "community",
    "title": "Giao dịch cá nhân",
    "krTitle": "개인거래",
    "isNew": false,
    "updatedAt": "2025-07-23 09:17:45",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EA%B0%9C%EC%9D%B8%EA%B1%B0%EB%9E%98",
    "snippet": "Đây là tính năng cho phép trao đổi vật phẩm và một số loại tiền tệ trực tiếp 1:1 khi có sự đồng thuận của cả hai bên.",
    "keywords": "personal trade Giao dịch cá nhân Cách giao dịch Quy trình giao dịch Giao dịch cá nhân Đây là tính năng cho phép trao đổi vật phẩm và một số loại tiền tệ trực tiếp 1:1 khi có sự đồng thuận của cả hai bên. Chỉ có thể trao đổi các vật phẩm và tiền tệ không bị khóa theo nhân vật. Cách giao dịch Nhấn [Ctrl] + [Click chuột phải] lên nhân vật mục tiêu > chọn nút [Yêu cầu giao dịch] để gửi đề nghị giao dịch cá nhân. Kéo vật phẩm muố",
    "headingCount": 3,
    "imageCount": 2
  },
  {
    "slug": "report",
    "catId": "community",
    "title": "Báo cáo vi phạm",
    "krTitle": "신고",
    "isNew": false,
    "updatedAt": "2023-06-28 10:49:41",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%8B%A0%EA%B3%A0",
    "snippet": "Đây là hệ thống được áp dụng nhằm ngăn chặn các hành vi gây hại cho nhà thám hiểm khác, gian lận cũng như trục lợi bất chính.",
    "keywords": "report Báo cáo vi phạm Cách thức báo cáo Báo cáo vi phạm Đây là hệ thống được áp dụng nhằm ngăn chặn các hành vi gây hại cho nhà thám hiểm khác, gian lận cũng như trục lợi bất chính. Nếu phát hiện người chơi có hành vi thiếu văn minh, chơi game bất thường hoặc không lành mạnh, hãy phản ánh thông qua hệ thống Báo cáo. Cách thức báo cáo Menu nhân vật : Nhấn [Ctrl] + [Click chuột phải] lên nhân vật cầ",
    "headingCount": 2,
    "imageCount": 1
  },
  {
    "slug": "currencies",
    "catId": "currency",
    "title": "Hướng dẫn tiền tệ",
    "krTitle": "재화 안내",
    "isNew": true,
    "updatedAt": "2026-12-24 11:47:41",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%9E%AC%ED%99%94%20%EC%95%88%EB%82%B4",
    "snippet": "Tiền tệ trong game là loại tài nguyên dùng để mua các vật phẩm hoặc tính năng cần thiết trong quá trình chơi, gồm tổng cộng 2 loại.",
    "keywords": "currencies Tiền tệ trong game Sàn giao dịch tiền tệ Tiền tệ trong game Tiền tệ trong game là loại tài nguyên dùng để mua các vật phẩm hoặc tính năng cần thiết trong quá trình chơi, gồm tổng cộng 2 loại. Biểu tượng Tên Cách nhận Nơi sử dụng Royal Crystal Nạp Royal Crystal • Có thể mua các sản phẩm như Avatar, gói vật phẩm, v.v. tại Lost Ark Shop (F4). • Có thể đổi sang Gold theo tỷ giá hiện tại thông qua Sàn g",
    "headingCount": 2,
    "imageCount": 1
  },
  {
    "slug": "pheons",
    "catId": "currency",
    "title": "Pheon",
    "krTitle": "페온",
    "isNew": true,
    "updatedAt": "2026-12-22 23:38:47",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%ED%8E%98%EC%98%A8",
    "snippet": "Pheon là loại tiền tệ cần thiết khi giao dịch các vật phẩm đã bị khóa với nhà mạo hiểm khác.",
    "keywords": "pheons Pheon Tiêu hao Pheon khi giao dịch vật phẩm qua Thư Pheon Pheon là loại tiền tệ cần thiết khi giao dịch các vật phẩm đã bị khóa với nhà mạo hiểm khác. Pheon được nhận vào túi đồ dưới dạng vật phẩm, và sau khi sử dụng có thể kiểm tra số lượng trong Kho tiền tệ. Số lần có thể giao dịch của vật phẩm Một số sản phẩm Avatar có thuộc tính Khóa khi trang bị sẽ đi kèm 'Số lần có thể giao dịch' riêng. Những vật phẩm n",
    "headingCount": 2,
    "imageCount": 5
  },
  {
    "slug": "aldebaran-merchant-guild",
    "catId": "currency",
    "title": "Aldebaran Merchant Guild",
    "krTitle": "알데바란 모험 상단",
    "isNew": true,
    "updatedAt": "2026-12-22 23:38:59",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%95%8C%EB%8D%B0%EB%B0%94%EB%9E%80%20%EB%AA%A8%ED%97%98%20%EC%83%81%EB%8B%A8",
    "snippet": "Aldebaran Merchant Guild là nội dung sự kiện theo mùa cung cấp đa dạng nhiệm vụ và phần thưởng trong một khoảng thời gian nhất định.",
    "keywords": "aldebaran merchant guild Aldebaran Merchant Guild Aldebaran Merchant Guild Aldebaran Merchant Guild là nội dung sự kiện theo mùa cung cấp đa dạng nhiệm vụ và phần thưởng trong một khoảng thời gian nhất định. Nội dung được vận hành theo đơn vị Roster, và tùy theo loại chứng thư đang sở hữu mà bạn sẽ có cơ hội nhận được những phần thưởng đặc biệt chỉ có trong mùa giải đó. ※ 'Aldebaran Merchant Guild' diễn ra",
    "headingCount": 1,
    "imageCount": 5
  },
  {
    "slug": "yoz-jar",
    "catId": "currency",
    "title": "Yoz's Jar",
    "krTitle": "요즈의 항아리",
    "isNew": true,
    "updatedAt": "2026-12-22 23:39:17",
    "sourceUrl": "https://lostark.game.onstove.com/GameGuide/Pages/%EC%9A%94%EC%A6%88%EC%9D%98%20%ED%95%AD%EC%95%84%EB%A6%AC",
    "snippet": "Yoz's Jar là hệ thống cho phép sử dụng 'Yoz's Jar' và 'Vải' để nhận các Avatar bậc Legendary hoặc bậc Epic đặc biệt.",
    "keywords": "yoz jar Yoz's Jar Nhận Vải Cách sử dụng Yoz's Jar Hiệu ứng đặc biệt : Avatar Legendary [Ảo Ảnh] Phủ ngoài Avatar Yoz's Jar Yoz's Jar là hệ thống cho phép sử dụng 'Yoz's Jar' và 'Vải' để nhận các Avatar bậc Legendary hoặc bậc Epic đặc biệt. Yoz's Jar là vật phẩm có thể mua thông qua Lost Ark Shop (F4). Hệ thống Yoz's Jar được vận hành theo từng mùa giải. ※ Từ 23.12.2026 (Thứ Tư) đến khi có thông báo riêng, mùa Avatar Legendary 「Thần Thoại」 sẽ diễn ra. ※ Thông qua 'Yoz's",
    "headingCount": 5,
    "imageCount": 10
  }
];

const CATEGORY_ALIASES: Record<string, GameGuideCategoryId> = {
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

const PAGE_BY_SLUG = new Map<string, GameGuidePageMeta>(
  GAME_GUIDE_PAGES_META.map((p) => [p.slug.toLowerCase(), p]),
);

const PAGE_BY_KR_TITLE = new Map<string, GameGuidePageMeta>(
  GAME_GUIDE_PAGES_META.map((p) => [p.krTitle.trim().toLowerCase(), p]),
);

export function resolveGameGuideLocation(
  rawCat: string | null | undefined,
  rawPage: string | null | undefined,
): { catId: GameGuideCategoryId; pageSlug: string } {
  const pageKey = (rawPage || '').trim().toLowerCase();
  if (pageKey) {
    const bySlug = PAGE_BY_SLUG.get(pageKey) ?? PAGE_BY_KR_TITLE.get(pageKey);
    if (bySlug) {
      return { catId: bySlug.catId, pageSlug: bySlug.slug };
    }
  }

  const catKey = (rawCat || '').trim().toLowerCase();
  const resolvedCat = CATEGORY_ALIASES[catKey] ?? 'part2';
  const catMeta =
    GAME_GUIDE_CATEGORIES.find((c) => c.id === resolvedCat) ?? GAME_GUIDE_CATEGORIES[0];

  return { catId: catMeta.id, pageSlug: catMeta.defaultPageSlug };
}

export async function loadGameGuideCategory(
  catId: GameGuideCategoryId,
): Promise<GameGuideCategoryData> {
  switch (catId) {
    case 'part2':
      return (await import('./gameGuide/part2.json')).default as unknown as GameGuideCategoryData;
    case 'basics':
      return (await import('./gameGuide/basics.json')).default as unknown as GameGuideCategoryData;
    case 'progression':
      return (await import('./gameGuide/progression.json')).default as unknown as GameGuideCategoryData;
    case 'combat':
      return (await import('./gameGuide/combat.json')).default as unknown as GameGuideCategoryData;
    case 'systems':
      return (await import('./gameGuide/systems.json')).default as unknown as GameGuideCategoryData;
    case 'contents':
      return (await import('./gameGuide/contents.json')).default as unknown as GameGuideCategoryData;
    case 'stronghold':
      return (await import('./gameGuide/stronghold.json')).default as unknown as GameGuideCategoryData;
    case 'community':
      return (await import('./gameGuide/community.json')).default as unknown as GameGuideCategoryData;
    case 'currency':
      return (await import('./gameGuide/currency.json')).default as unknown as GameGuideCategoryData;
  }
}

export async function loadGameGuideOverlays(
  catId: GameGuideCategoryId,
): Promise<GameGuideOverlayMap> {
  switch (catId) {
    case 'part2':
      return (await import('./gameGuideOverlays/part2.json'))
        .default as unknown as GameGuideOverlayMap;
    case 'basics':
      return (await import('./gameGuideOverlays/basics.json'))
        .default as unknown as GameGuideOverlayMap;
    case 'progression':
      return (await import('./gameGuideOverlays/progression.json'))
        .default as unknown as GameGuideOverlayMap;
    case 'combat':
      return (await import('./gameGuideOverlays/combat.json'))
        .default as unknown as GameGuideOverlayMap;
    case 'systems':
      return (await import('./gameGuideOverlays/systems.json'))
        .default as unknown as GameGuideOverlayMap;
    case 'contents':
      return (await import('./gameGuideOverlays/contents.json'))
        .default as unknown as GameGuideOverlayMap;
    case 'stronghold':
      return (await import('./gameGuideOverlays/stronghold.json'))
        .default as unknown as GameGuideOverlayMap;
    case 'community':
      return (await import('./gameGuideOverlays/community.json'))
        .default as unknown as GameGuideOverlayMap;
    case 'currency':
      return (await import('./gameGuideOverlays/currency.json'))
        .default as unknown as GameGuideOverlayMap;
  }
}
