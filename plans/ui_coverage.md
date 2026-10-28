> P1 update (2026-10-28): historical coverage table below is a reference index, not visual acceptance. Use `tests/fixtures/reference-routes.json` and `openReference` in Playwright; `/reference/:id` is no longer a production URL. Capture-state seeding lives only in test tooling.

# Historical UI snapshot coverage

> Superseded by [the corrected cinema plan](ui_implementation_plan.md) and [55-file audit](ui_reference_audit.md). The tables below describe the earlier implementation, not accepted visual fidelity. Generated semantic fixtures are being retired under the new plan; earlier product counts and coverage claims are not authoritative. Correct CineTag count: 24 purchase cards, not 34. No corrective implementation phase is marked complete by this historical record.

Each supplied HTML has an explicit route. `/reference/<id>` opens its captured UI state with local fixtures. Original paths are accepted as aliases.

| ID | Source HTML | Implemented route |
|---|---|---|
| 0 | Bình Luận Phim Chiếu Rạp, Review Phim Hay (27_10_2026 21：36：53).html | `/reviews` |
| 1 | Chính Sách Bảo Mật (27_10_2026 21：42：05).html | `/legal/privacy` |
| 2 | Cổng thanh toán MoMo (27_10_2026 21：33：27).html | `/payment/momo` |
| 3 | Danh sách diễn viên (27_10_2026 21：36：18).html | `/people/actors` |
| 4 | Danh sách đạo diễn (27_10_2026 21：36：35).html | `/people/directors` |
| 5 | Dữ Liệu Điện Ảnh Đồ Sộ Nhất Việt Nam ｜ Galaxy Cinema (27_10_2026 21：35：24).html | `/movies/library` |
| 6 | Galaxy Cinema： Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：29：17).html | `/` |
| 7 | Galaxy Cinema： Hệ Thống Rạp Chiếu Phim Hiện Đại ｜ Galaxy Cinema (27_10_2026 21：41：25).html | `/search?q=khongtimthay` |
| 8 | Giá Vé Phim IMAX, Rạp Chiếu Phim IMAX Laser (27_10_2026 21：46：27).html | `/movies/imax` |
| 9 | Giá Vé U22： Chỉ Từ 45K (27_10_2026 21：40：21).html | `/ticket-prices/u22` |
| 10 | Góp Ý (27_10_2026 21：42：13).html | `/feedback` |
| 11 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：29：52).html | `/membership/rules` |
| 12 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：30：01).html | `/membership/benefits` |
| 13 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：30：11).html | `/membership/guide` |
| 14 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：34：09).html | `/cinetag/movie-verse` |
| 15 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：34：21).html | `/cinetag/fan-wibu` |
| 16 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：34：45).html | `/cinetag/inner-child` |
| 17 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：34：57).html | `/cinetag/yolo` |
| 18 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：35：05).html | `/cinetag/he-da-sac` |
| 19 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：42：27).html | `/services` |
| 20 | Hệ Thống Rạp Chiếu Phim Hiện Đại (27_10_2026 21：43：05).html | `/support` |
| 21 | James Wan： Phù Thủy Hàng Đầu Của Dòng Phim Kinh Dị (27_10_2026 21：36：44).html | `/people/directors/james-wan` |
| 22 | Khuyến mãi mới nhất (27_10_2026 21：37：33).html | `/promotions` |
| 23 | Lịch Chiếu Phim Rạp Galaxy Cinema Nguyễn Du (27_10_2026 21：42：39).html | `/cinemas/nguyen-du` |
| 24 | Lịch Chiếu Phim Rạp Galaxy CineX Thiso Mall Sala (27_10_2026 21：49：04).html | `/cinemas/cinex-thiso-mall-sala` |
| 25 | Lịch Chiếu Tại Galaxy CineX AEON Mall Thanh Khê (27_10_2026 21：38：22).html | `/cinemas/aeon-mall-thanh-khe` |
| 26 | Mua 1 Tặng 1 Bắp Nước Tại Galaxy CineO Coop Quang Trung (27_10_2026 21：37：42).html | `/promotions/mua-1-tang-1-bap-nuoc` |
| 27 | No title (27_10_2026 21：38：45).html | `/special-cinemas` |
| 28 | No title (27_10_2026 21：39：01).html | `/amenities/parc-mall` |
| 29 | No title (27_10_2026 21：39：27).html | `/amenities/boulevard-lounge` |
| 30 | No title (27_10_2026 21：39：38).html | `/amenities/cine-de-play` |
| 31 | No title (27_10_2026 21：39：52).html | `/amenities/cinemunch-eatery` |
| 32 | No title (27_10_2026 21：40：05).html | `/amenities/didim-playground` |
| 33 | Phim Chiếu Rạp Hay Nhất Mới Nhất! Xem Ngay! (27_10_2026 21：37：54).html | `/movies/monthly` |
| 34 | Phim Hay Tháng 10.2026： Mùa Chết Chóc (27_10_2026 21：38：07).html | `/movies/monthly/phim-hay-thang-10` |
| 35 | Phim Rạp Hay Sắp Chiếu ｜ Galaxy Cinema (27_10_2026 21：43：31).html | `/movies/coming-soon` |
| 36 | Quy Chế Hoạt Động (27_10_2026 21：41：50).html | `/legal/operation` |
| 37 | Quy Chế Hoạt Động (27_10_2026 21：41：58).html | `/legal/operation` |
| 38 | Shang Chi： Siêu Anh Hùng Châu Á Cần Được Biết Đến Nhiều Hơn (27_10_2026 21：37：22).html | `/blog/shang-chi-chau-a` |
| 39 | Thỏa Thuận Sử Dụng (27_10_2026 21：41：42).html | `/legal/terms` |
| 40 | Trang Thư Viện Điện Ảnh Hàng Đầu (27_10_2026 21：37：15).html | `/blog` |
| 41 | Trấn Thành (27_10_2026 21：36：09).html | `/people/actors/tran-thanh` |
| 42 | tuyendung-daotao.galaxystudio.vn (27_10_2026 21：42：52).html | `/careers` |
| 43 | Về Chúng Tôi (27_10_2026 21：41：33).html | `/about` |
| 44 | Xem Phim Đang Chiếu Phim Hay Phim Mới Nhất Tại Rạp (27_10_2026 21：43：24).html | `/movies/now-showing` |
| 45 | Án Mạng Karaoke： Thành Công Bất Ngờ Với Hài Đen (27_10_2026 21：37：05).html | `/reviews/an-mang-karaoke-review` |
| 46 | Đặt vé phim (27_10_2026 21：30：52).html | `/booking?stage=empty` |
| 47 | Đặt vé phim (27_10_2026 21：31：05).html | `/booking?stage=location&city=Đà Nẵng` |
| 48 | Đặt vé phim Cua Lại Vợ Bầu (2021) ｜ Galaxy Cinema (27_10_2026 21：35：36).html | `/movies/cua-lai-vo-bau` |
| 49 | Đặt vé phim Án Mạng Karaoke (2026) ｜ Galaxy Cinema (27_10_2026 21：33：51).html | `/movies/an-mang-karaoke` |
| 50 | Đặt vé phim Án Mạng Karaoke (27_10_2026 21：31：21).html | `/booking?stage=session&city=Đà Nẵng&movie=an-mang-karaoke` |
| 51 | Đặt vé phim Án Mạng Karaoke (27_10_2026 21：32：35).html | `/booking?step=seats` |
| 52 | Đặt vé phim Án Mạng Karaoke (27_10_2026 21：32：49).html | `/booking?step=concessions` |
| 53 | Đặt vé phim Án Mạng Karaoke (27_10_2026 21：33：08).html | `/booking?step=payment` |
| 54 | Đặt vé phim Án Mạng Karaoke (27_10_2026 21：33：19).html | `/booking?step=payment&confirm=1` |

Payment, account, cart, and feedback actions use local preview state. No microservice endpoint or payment confirmation is fabricated.

## React implementation map

| Reference IDs | React feature |
|---|---|
| 6 | `features/home-page.tsx`: carousel, dependent quick booking, movie tabs, editorial/promotions |
| 0, 3, 4, 5, 33, 40 | `features/catalog-pages.tsx`: source catalog rows, search, sorting, pagination |
| 8, 35, 44, 48, 49 | `features/movie-pages.tsx`: movie shelves/details, still gallery, cast, schedules |
| 23, 24, 25 | `features/movie-pages.tsx`: cinema schedules, captured price images, descriptions |
| 9, 27-32 | `features/venue-pages.tsx`: U22, premium directory, technology cards, numbered galleries, hall selector |
| 14-18 | `features/shop-page.tsx`: all 34 category records, sorting, details, persistent local cart |
| 11-13, 20, 21, 41 | `features/content-pages.tsx`: membership tabs, FAQ accordion, profiles, filmography |
| 1, 34, 36-39, 43, 45 | `features/content-pages.tsx`: editorial and policy content with explicit React content components |
| 19, 22, 26 | `features/promotion-pages.tsx`: services, nine offers, promotion content |
| 7, 10 | `features/support-pages.tsx`: search empty/results states and feedback form |
| 42 | `features/careers-page.tsx`: jobs, filters, pagination, application preview |
| 46, 47, 50-54 | `features/booking/`: selection, seats, concessions, vouchers, methods, confirmation modal |
| 2 | `features/booking/PaymentPage.tsx`: provider order preview, timeout, cancellation, return |

## Implementation boundaries

- React owns layout, navigation, input state, dialogs, and interaction. The app contains no HTML parser, iframe of a snapshot, raw HTML injection, or dynamic tag renderer.
- Editorial fixtures are semantic content blocks (paragraph, heading, list, table, image). Product/catalog fixtures are typed records. Original HTML is used only by offline reference tools.
- Repeated snapshots share React components. Snapshot 37 represents another scroll position of the same legal document; snapshot 54 opens the payment confirmation dialog.
- Source gallery placeholders remain explicit unavailable-image slots; no missing photo or trailer is fabricated.
- Account, cart, booking, application, and payment behavior is local UI simulation. Actual inventory, price rules, authentication, submissions, payments, and service integration remain backend work, outside this UI-only task.
- Layouts are responsive implementations of the references, not certified pixel-identical reproductions.

## Verification

Run `npm run build` then `npm run test:ui`. The suite checks all 55 reference routes at 1440px and 390px, runtime errors, loaded image failures, horizontal overflow, and key booking/cart/gallery/expiry interactions. Representative screenshots are generated locally under ignored `artifacts/ui/`.

Validation result (2026-10-27): production build passed; 59 Playwright tests passed (55 route/responsiveness checks and 4 interaction scenarios). No pixel-diff claim is made.
