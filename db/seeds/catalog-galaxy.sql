-- Public metadata and source links captured from Galaxy Cinema on 2026-11-13.
-- Images and trailers remain hosted by their original providers; only URLs are stored.
begin;
set local role cineverse_catalog_owner;

with incoming(slug, locale, title, release_date, duration_minutes, age_rating, score,
  score_source, release_status, source_owner, source_reference) as (
values
  ('a-man-of-his-time', 'vi', 'Người Gặp Thời/ A Man Of His Time (EUFF)', '2026-11-21', 155, 'T16', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/a-man-of-his-time/'),
  ('all-of-a-sudden', 'vi', 'Thốt Nhiên/ All Of A Sudden (EUFF)', '2026-12-03', 196, 'T13', 7.5, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/all-of-a-sudden/'),
  ('amrum', 'vi', 'Amrum (EUFF)', '2026-11-24', 93, 'T13', 7, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/amrum/'),
  ('arnie-barney', 'vi', 'Kiến Lé Phiêu Lưu Ké', '2026-11-14', 77, null, 8, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/arnie--barney/'),
  ('avengers-doomsday', 'vi', 'Avengers: Doomsday', '2026-12-18', null, null, 9.6, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/avengers-doomsday/'),
  ('bat-ca-ba-tay', 'vi', 'Bắt Cá Ba Tay', '2026-12-04', null, null, 10, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/bat-ca-ba-tay/'),
  ('because-i-love-bad-weather', 'vi', 'Vì Tôi Yêu Những Ngày Mưa/ Because I Love Bad Weather (EUFF)', '2026-11-25', 110, 'T16', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/because-i-love-bad-weather/'),
  ('bo-sua-bay', 'vi', 'Bò Sữa Bay', '2026-11-05', 108, 'T18', 7.7, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/bo-sua-bay/'),
  ('bts-world-tour-arirang-in-jakarta-live-viewing', 'vi', 'BTS World Tour ''Arirang'' In Jakarta: Live Viewing', '2026-12-29', null, null, 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/bts-world-tour-arirang-in-jakarta-live-viewing/'),
  ('bts-world-tour-arirang-in-kaohsiung-live-viewing', 'vi', 'BTS World Tour ''Arirang'' In Kaohsiung: Live Viewing', '2026-11-21', null, null, 9.3, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/bts-world-tour-arirang-in-kaohsiung-live-viewing/'),
  ('chi-chi-em-em-3', 'vi', 'Chị Chị Em Em 3', '2026-10-29', 122, 'T18', 7, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/chi-chi-em-em-3/'),
  ('chuyen-di-nho-doi', 'vi', 'Chuyến Đi Nhờ Đời', '2027-01-22', null, null, 7.2, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/chuyen-di-nho-doi/'),
  ('clayface', 'vi', 'Clayface', '2026-10-28', 108, 'T18', 8.8, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/clayface/'),
  ('con-mat-thu-ba', 'vi', 'Con Mắt Thứ Ba', '2026-12-04', null, null, 8.2, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/con-mat-thu-ba/'),
  ('deaf', 'vi', 'Điếc/ Deaf (EUFF)', '2026-12-05', 99, 'T13', 0, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/deaf/'),
  ('drowning-dry', 'vi', 'Đuối Cạn/ Drowning Dry (EUFF)', '2026-12-06', 86, 'T13', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/drowning-dry/'),
  ('dune', 'vi', 'Dune', '2026-11-13', 165, 'T13', 8.6, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/dune/'),
  ('dune-2', 'vi', 'Dune: Part Two', '2026-11-18', 166, 'T16', 9, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/dune-2/'),
  ('dune-3', 'vi', 'Dune: Part Three', '2026-12-18', null, null, 8.8, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/dune-3/'),
  ('fatherland', 'vi', 'Quê Nhà/ Fatherland (EUFF)', '2026-12-02', 82, 'T16', 0, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/fatherland/'),
  ('five-seconds', 'vi', 'Năm Giây/ Five Seconds (EUFF)', '2026-11-22', 105, 'T16', 8, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/five-seconds/'),
  ('focker-in-law', 'vi', 'Gặp Gỡ Thông Gia: Dâu Mới Trình Làng', '2026-11-27', null, null, 8.5, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/focker-in-law/'),
  ('four-mothers', 'vi', 'Bốn Bà Mẹ/ Four Mothers (EUFF)', '2026-12-06', 89, 'T16', 0, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/four-mothers/'),
  ('gatto', 'vi', 'Gatto: Cuộc Phiêu Lưu Của Mèo Nero', '2027-03-05', null, null, 10, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/gatto/'),
  ('godzilla-minus-zero', 'vi', 'Godzilla Minus Zero', '2026-11-06', 135, 'T16', 8.3, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/godzilla-minus-zero/'),
  ('hexed', 'vi', 'Hexed: Thế Giới Phép Thuật', '2026-11-27', null, null, 8.5, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/hexed/'),
  ('how-to-rob-a-bank', 'vi', 'Bí Kíp Luyện Cướp', '2026-11-12', 122, 'T18', 8.6, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/how-to-rob-a-bank/'),
  ('huyet-thong', 'vi', 'Huyết Thống', '2026-12-25', null, null, 8.8, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/huyet-thong/'),
  ('ice-age-boiling-point', 'vi', 'Kỷ Băng Hà: Điểm Bùng Nổ', '2027-02-05', null, null, 9, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/ice-age-boiling-point/'),
  ('ich-verstehe-ihren-unmut', 'vi', 'Tôi Hiểu Sự Bức Xúc Của Các Vị', '2026-11-14', 117, 'T13', 7, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/ich-verstehe-ihren-unmut/'),
  ('in-waves', 'vi', 'Trong Từng Con Sóng/ In Waves (EUFF)', '2026-11-20', 91, 'K', 8.5, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/in-waves/'),
  ('it-could-have-been-us', 'vi', 'Nếu Là Chúng Ta/ It Could Have Been Us (EUFF)', '2026-11-29', 91, 'T16', 0, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/it-could-have-been-us/'),
  ('kings-of-the-road', 'vi', 'Những Ông Hoàng Xa Lộ/ Kings Of The Road (EUFF)', '2026-11-28', 175, 'T18', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/kings-of-the-road/'),
  ('la-dolce-vita', 'vi', 'Cuộc Sống Ngọt Ngào/ La Dolce Vita (EUFF)', '2026-12-07', 174, 'T16', 0, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/la-dolce-vita/'),
  ('loan-the', 'vi', 'Loạn Thế', '2027-02-06', null, null, 8.7, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/loan-the/'),
  ('mavka-the-true-myth', 'vi', 'Mavka: Thần Thoại Chưa Kể/ Mavka: The True Myth (EUFF)', '2026-12-05', 90, 'T16', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/mavka-the-true-myth/'),
  ('me-min', 'vi', 'Mẹ Mìn', '2026-11-27', 112, 'T18', 8.8, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/me-min/'),
  ('mother-for-a-little-mammoth', 'vi', 'Ma Mút Con Vượt Kỷ Băng Hà', '2026-11-20', null, null, 10, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/mother-for-a-little-mammoth/'),
  ('nepela', 'vi', 'Nepela (EUFF)', '2026-11-28', 100, 'K', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/nepela/'),
  ('ngay-con-con-me', 'vi', 'Ngày Con Còn Mẹ', '2026-11-11', 107, 'T16', 8.8, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/ngay-con-con-me/'),
  ('nguoi-me-xau', 'vi', 'Người Mẹ Xấu', '2026-12-31', null, null, 8.2, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/nguoi-me-xau/'),
  ('nhat-quy-nhi-ma', 'vi', 'Nhất Quỷ Nhì Ma', '2027-01-15', null, null, 10, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/nhat-quy-nhi-ma/'),
  ('ordet', 'vi', 'Thánh Ngôn/ Ordet (EUFF)', '2026-11-22', 126, 'T16', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/ordet/'),
  ('paradise-lost', 'vi', 'Thiên Đường Tăm Tối', '2026-11-05', 100, 'T18', 8.2, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/paradise-lost/'),
  ('peacock', 'vi', 'Chim Công/ Peacock (EUFF)', '2026-11-26', 102, 'T18', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/peacock/'),
  ('pickpocket', 'vi', 'Kẻ Móc Túi/ Pickpocket (EUFF)', '2026-12-04', 76, 'T16', 0, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/pickpocket/'),
  ('ramayana-rise-of-a-legend', 'vi', 'Ramayana: Rise Of A Legend', '2026-11-06', 168, 'T13', 7.8, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/ramayana-rise-of-a-legend/'),
  ('reawaken-man-the-red', 'vi', 'Kẻ Hồi Sinh', '2026-11-13', 101, 'T16', 9.7, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/reawaken-man-the-red/'),
  ('rose', 'vi', 'Rose', '2026-11-13', 94, 'T16', 7, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/rose/'),
  ('rosetta', 'vi', 'Rosetta (EUFF)', '2026-11-21', 95, 'T16', 7, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/rosetta/'),
  ('scarborn', 'vi', 'Kos/ Scarborn (EUFF)', '2026-11-30', 119, 'T18', 0, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/scarborn/'),
  ('shaun-the-sheep-the-beast-of-mossy-bottom', 'vi', 'Shaun The Sheep: "Quái Lạ" Ghé Nhà', '2026-10-16', 91, null, 9.7, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/shaun-the-sheep-the-beast-of-mossy-bottom/'),
  ('stormskerry-maja', 'vi', 'Maja Ở Đảo Bão/ Stormskerry Maja (EUFF)', '2026-12-01', 163, 'T16', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/stormskerry-maja/'),
  ('street-fighter', 'vi', 'Street Fighter', '2026-10-15', 119, 'T16', 9, 'Galaxy Cinema, observed 2026-11-13', 'ended', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/street-fighter/'),
  ('the-admiral', 'vi', 'Đô Đốc Michiel De Ruyter/ Admiral (Michiel De Ruyter) (EUFF)', '2026-11-27', 138, 'T16', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/the-admiral/'),
  ('the-angry-birds-movie-3', 'vi', 'Phim Angry Birds 3', '2027-01-01', null, null, 9.5, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/the-angry-birds-movie-3/'),
  ('the-cat-in-the-hat', 'vi', 'The Cat In The Hat', '2026-11-06', 107, null, 7.8, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/the-cat-in-the-hat/'),
  ('the-hunger-games-sunrise-on-the-reaping', 'vi', 'Đấu Trường Sinh Tử: Bình Minh Ngày Chiêu Quân', '2026-11-20', 158, 'T16', 9.5, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/the-hunger-games-sunrise-on-the-reaping/'),
  ('the-last-whale-singer', 'vi', 'Tiếng Hát Cá Voi', '2026-11-15', 79, null, 7.3, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/the-last-whale-singer/'),
  ('the-rope-curse-4-kuntilanak', 'vi', 'Thòng Lọng Ma: Quỷ Cái Đòi Mạng', '2026-11-11', 105, 'T18', 7, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/the-rope-curse-4-kuntilanak/'),
  ('three-kilometres-to-the-end-of-the-world', 'vi', 'Ba Cây Số Từ Nơi Tận Cùng Thế Giới/ Three Kilometres To The End Of The World (EUFF)', '2026-11-23', 105, 'T18', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/three-kilometres-to-the-end-of-the-world/'),
  ('trai-buon-nguoi', 'vi', 'Trại Buôn Người', '2026-09-24', 135, 'T18', 9.6, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/trai-buon-nguoi/'),
  ('trai-giam-hanh-phuc', 'vi', 'Trại Giam Hạnh Phúc', '2026-11-18', 127, 'T16', 9.5, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/trai-giam-hanh-phuc/'),
  ('tren-con-duong-moi', 'vi', 'Trên Con Đường Mới', '2027-01-01', null, null, 8.5, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/tren-con-duong-moi/'),
  ('violent-night-2', 'vi', 'Đêm Hung Tàn 2', '2026-12-04', null, null, 9.2, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/violent-night-2/'),
  ('werwulf', 'vi', 'Werwulf Ma Sói', '2027-02-26', null, null, 10, 'Galaxy Cinema, observed 2026-11-13', 'coming_soon', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/werwulf/'),
  ('without-air', 'vi', 'Âm Thanh Của Im Lặng/ Without Air (EUFF)', '2026-11-29', 105, 'T13', 10, 'Galaxy Cinema, observed 2026-11-13', 'now_showing', 'Galaxy Cinema', 'https://www.galaxycine.vn/dat-ve/without-air/')
)
insert into catalog.movies
  (slug, locale, version_group_id, version, title, release_date, duration_minutes,
   age_rating, score, score_source, release_status, source_owner, source_reference)
select i.slug, i.locale,
  coalesce((select m.version_group_id from catalog.movies m
    where m.slug = i.slug and m.locale = i.locale order by m.version desc limit 1), gen_random_uuid()),
  coalesce((select max(m.version) + 1 from catalog.movies m
    where m.slug = i.slug and m.locale = i.locale), 1),
  i.title, i.release_date::date, i.duration_minutes::smallint,
  i.age_rating, i.score::numeric(3,1), i.score_source, i.release_status,
  i.source_owner, i.source_reference
from incoming i
where not exists (select 1 from catalog.movies m
  where m.slug = i.slug and m.locale = i.locale
    and m.source_owner = i.source_owner and m.source_reference = i.source_reference)
on conflict (slug, locale, version) do nothing;

with incoming(kind, slug, locale, title, summary, body_markdown, category,
  source_owner, source_reference) as (
values
  ('article', 'review-ngay-con-con-me-dua-tre-hieu-chuyen-la-dua-tre-khong-co-keo', 'vi', '[Review] Ngày Con Còn Mẹ: "Đứa Trẻ Hiểu Chuyện Là Đứa Trẻ Không Có Kẹo"', 'Galaxy Cinema review of Ngày Con Còn Mẹ: "Đứa Trẻ Hiểu Chuyện Là Đứa Trẻ Không Có Kẹo". The complete review remains on the source page.', 'Galaxy Cinema review of Ngày Con Còn Mẹ: "Đứa Trẻ Hiểu Chuyện Là Đứa Trẻ Không Có Kẹo". The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-ngay-con-con-me-dua-tre-hieu-chuyen-la-dua-tre-khong-co-keo/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-ngay-con-con-me-dua-tre-hieu-chuyen-la-dua-tre-khong-co-keo/'),
  ('article', 'review-godzilla-minus-zero-hay-va-dam-tinh-than-phan-chien', 'vi', '[Review] Godzilla Minus Zero: Hay Và Đậm Tinh Thần Phản Chiến', 'Galaxy Cinema review of Godzilla Minus Zero: Hay Và Đậm Tinh Thần Phản Chiến. The complete review remains on the source page.', 'Galaxy Cinema review of Godzilla Minus Zero: Hay Và Đậm Tinh Thần Phản Chiến. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-godzilla-minus-zero-hay-va-dam-tinh-than-phan-chien/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-godzilla-minus-zero-hay-va-dam-tinh-than-phan-chien/'),
  ('article', 'review-bo-sua-bay-trong-ngong-trong-bay-the-ma-hay', 'vi', '[Review] Bò Sữa Bay: Trông Ngông, Trông "Bay" Thế Mà Hay', 'Galaxy Cinema review of Bò Sữa Bay: Trông Ngông, Trông "Bay" Thế Mà Hay. The complete review remains on the source page.', 'Galaxy Cinema review of Bò Sữa Bay: Trông Ngông, Trông "Bay" Thế Mà Hay. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-bo-sua-bay-trong-ngong-trong-bay-the-ma-hay/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-bo-sua-bay-trong-ngong-trong-bay-the-ma-hay/'),
  ('article', 'review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den', 'vi', '[Review] Án Mạng Karaoke: Thành Công Bất Ngờ Với Hài Đen', 'Galaxy Cinema review of Án Mạng Karaoke: Thành Công Bất Ngờ Với Hài Đen. The complete review remains on the source page.', 'Galaxy Cinema review of Án Mạng Karaoke: Thành Công Bất Ngờ Với Hài Đen. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den/'),
  ('article', 'review-trai-buon-nguoi-bao-luc-khoc-liet-day-man-nhan', 'vi', '[Review] Trại Buôn Người: Bạo Lực, Khốc Liệt Đầy Mãn Nhãn!', 'Galaxy Cinema review of Trại Buôn Người: Bạo Lực, Khốc Liệt Đầy Mãn Nhãn!. The complete review remains on the source page.', 'Galaxy Cinema review of Trại Buôn Người: Bạo Lực, Khốc Liệt Đầy Mãn Nhãn!. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-trai-buon-nguoi-bao-luc-khoc-liet-day-man-nhan/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-trai-buon-nguoi-bao-luc-khoc-liet-day-man-nhan/'),
  ('article', 'review-resident-evil-vua-hai-huoc-vua-kinh-di', 'vi', '[Review] Resident Evil: Vừa Hài Hước, Vừa Kinh Dị', 'Galaxy Cinema review of Resident Evil: Vừa Hài Hước, Vừa Kinh Dị. The complete review remains on the source page.', 'Galaxy Cinema review of Resident Evil: Vừa Hài Hước, Vừa Kinh Dị. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-resident-evil-vua-hai-huoc-vua-kinh-di/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-resident-evil-vua-hai-huoc-vua-kinh-di/'),
  ('article', 'review-len-huong-quan-tai-cau-tai-va-tinh-mau-tu-thieng-lieng', 'vi', '[Review] Lên Hương: Quan Tài Cầu Tài Và Tình Mẫu Tử Thiêng Liêng', 'Galaxy Cinema review of Lên Hương: Quan Tài Cầu Tài Và Tình Mẫu Tử Thiêng Liêng. The complete review remains on the source page.', 'Galaxy Cinema review of Lên Hương: Quan Tài Cầu Tài Và Tình Mẫu Tử Thiêng Liêng. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-len-huong-quan-tai-cau-tai-va-tinh-mau-tu-thieng-lieng/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-len-huong-quan-tai-cau-tai-va-tinh-mau-tu-thieng-lieng/'),
  ('article', 'review-hope-vung-tu-dia-tham-vong-nang-tam-cua-dien-anh-han-quoc', 'vi', '[Review] Hope Vùng Tử Địa: Tham Vọng Nâng Tầm Của Điện Ảnh Hàn Quốc', 'Galaxy Cinema review of Hope Vùng Tử Địa: Tham Vọng Nâng Tầm Của Điện Ảnh Hàn Quốc. The complete review remains on the source page.', 'Galaxy Cinema review of Hope Vùng Tử Địa: Tham Vọng Nâng Tầm Của Điện Ảnh Hàn Quốc. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-hope-vung-tu-dia-tham-vong-nang-tam-cua-dien-anh-han-quoc/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-hope-vung-tu-dia-tham-vong-nang-tam-cua-dien-anh-han-quoc/'),
  ('article', 'review-ho-linh-trang-si-hanh-trinh-dua-phim-su-viet-ve-vi-tri-xung-dang', 'vi', '[Review] Hộ Linh Tráng Sĩ: Hành Trình Đưa Phim Sử Việt Về Vị Trí Xứng Đáng', 'Galaxy Cinema review of Hộ Linh Tráng Sĩ: Hành Trình Đưa Phim Sử Việt Về Vị Trí Xứng Đáng. The complete review remains on the source page.', 'Galaxy Cinema review of Hộ Linh Tráng Sĩ: Hành Trình Đưa Phim Sử Việt Về Vị Trí Xứng Đáng. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-ho-linh-trang-si-hanh-trinh-dua-phim-su-viet-ve-vi-tri-xung-dang/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-ho-linh-trang-si-hanh-trinh-dua-phim-su-viet-ve-vi-tri-xung-dang/'),
  ('article', 'review-nghi-he-so-nghi-huu-no-luc-lam-moi-de-tai-cu-cua-huynh-lap', 'vi', '[Review] Nghỉ Hè Sợ Nghỉ Hưu: Nỗ Lực Làm Mới Đề Tài Cũ Của Huỳnh Lập', 'Galaxy Cinema review of Nghỉ Hè Sợ Nghỉ Hưu: Nỗ Lực Làm Mới Đề Tài Cũ Của Huỳnh Lập. The complete review remains on the source page.', 'Galaxy Cinema review of Nghỉ Hè Sợ Nghỉ Hưu: Nỗ Lực Làm Mới Đề Tài Cũ Của Huỳnh Lập. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-nghi-he-so-nghi-huu-no-luc-lam-moi-de-tai-cu-cua-huynh-lap/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-nghi-he-so-nghi-huu-no-luc-lam-moi-de-tai-cu-cua-huynh-lap/'),
  ('article', 'review-thu-tinh-gui-ngoai-hy-vong-la-dieu-tot-dep-nhat-tren-doi', 'vi', '[Review] Thư Tình Gửi Ngoại: Hy Vọng Là Điều Tốt Đẹp Nhất Trên Đời', 'Galaxy Cinema review of Thư Tình Gửi Ngoại: Hy Vọng Là Điều Tốt Đẹp Nhất Trên Đời. The complete review remains on the source page.', 'Galaxy Cinema review of Thư Tình Gửi Ngoại: Hy Vọng Là Điều Tốt Đẹp Nhất Trên Đời. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-thu-tinh-gui-ngoai-hy-vong-la-dieu-tot-dep-nhat-tren-doi/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-thu-tinh-gui-ngoai-hy-vong-la-dieu-tot-dep-nhat-tren-doi/'),
  ('article', 'review-spider-man-brand-new-day-hoan-tat-hanh-trinh-truong-thanh-cua-nhen-nhi', 'vi', '[Review] Spider-Man Brand New Day: Hoàn Tất Hành Trình Trưởng Thành Của Nhện Nhí', 'Galaxy Cinema review of Spider-Man Brand New Day: Hoàn Tất Hành Trình Trưởng Thành Của Nhện Nhí. The complete review remains on the source page.', 'Galaxy Cinema review of Spider-Man Brand New Day: Hoàn Tất Hành Trình Trưởng Thành Của Nhện Nhí. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-spider-man-brand-new-day-hoan-tat-hanh-trinh-truong-thanh-cua-nhen-nhi/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-spider-man-brand-new-day-hoan-tat-hanh-trinh-truong-thanh-cua-nhen-nhi/'),
  ('article', 'review-tham-tu-lung-danh-conan-thien-than-sa-nga-tren-xa-lo-fast-furious-phien-ban-hoat-hinh', 'vi', '[Review] Thám Tử Lừng Danh Conan Thiên Thần Sa Ngã Trên Xa Lộ: Fast & Furious Phiên Bản Hoạt Hình', 'Galaxy Cinema review of Thám Tử Lừng Danh Conan Thiên Thần Sa Ngã Trên Xa Lộ: Fast & Furious Phiên Bản Hoạt Hình. The complete review remains on the source page.', 'Galaxy Cinema review of Thám Tử Lừng Danh Conan Thiên Thần Sa Ngã Trên Xa Lộ: Fast & Furious Phiên Bản Hoạt Hình. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-tham-tu-lung-danh-conan-thien-than-sa-nga-tren-xa-lo-fast--furious-phien-ban-hoat-hinh/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-tham-tu-lung-danh-conan-thien-than-sa-nga-tren-xa-lo-fast--furious-phien-ban-hoat-hinh/'),
  ('article', 'review-the-odyssey-tiep-tuc-khang-dinh-phuong-cham-in-nolan-we-trust', 'vi', '[Review] The Odyssey: Tiếp Tục Khẳng Định Phương Châm “In Nolan, We Trust”?', 'Galaxy Cinema review of The Odyssey: Tiếp Tục Khẳng Định Phương Châm “In Nolan, We Trust”?. The complete review remains on the source page.', 'Galaxy Cinema review of The Odyssey: Tiếp Tục Khẳng Định Phương Châm “In Nolan, We Trust”?. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-the-odyssey-tiep-tuc-khang-dinh-phuong-cham-in-nolan-we-trust/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-the-odyssey-tiep-tuc-khang-dinh-phuong-cham-in-nolan-we-trust/'),
  ('article', 'review-moana-hanh-trinh-hap-dan-dam-chat-mua-he', 'vi', '[Review] Moana: Hành Trình Hấp Dẫn Đậm Chất Mùa Hè', 'Galaxy Cinema review of Moana: Hành Trình Hấp Dẫn Đậm Chất Mùa Hè. The complete review remains on the source page.', 'Galaxy Cinema review of Moana: Hành Trình Hấp Dẫn Đậm Chất Mùa Hè. The complete review remains on the source page.

Original source: https://www.galaxycine.vn/binh-luan-phim/review-moana-hanh-trinh-hap-dan-dam-chat-mua-he/', 'reviews', 'Galaxy Cinema', 'https://www.galaxycine.vn/binh-luan-phim/review-moana-hanh-trinh-hap-dan-dam-chat-mua-he/'),
  ('article', 'can-xem-nhung-phim-gi-de-hieu-avengers-doomsday', 'vi', 'Cần Xem Những Phim Gì Để Hiểu Avengers: Doomsday?', 'Galaxy Cinema editorial feature: Cần Xem Những Phim Gì Để Hiểu Avengers: Doomsday?. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Cần Xem Những Phim Gì Để Hiểu Avengers: Doomsday?. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/can-xem-nhung-phim-gi-de-hieu-avengers-doomsday/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/can-xem-nhung-phim-gi-de-hieu-avengers-doomsday/'),
  ('article', 'shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-duoc-biet-den-nhieu-hon', 'vi', 'Shang Chi And The Ten Rings: Siêu Anh Hùng Châu Á Cần Được Biết Đến Nhiều Hơn', 'Galaxy Cinema editorial feature: Shang Chi And The Ten Rings: Siêu Anh Hùng Châu Á Cần Được Biết Đến Nhiều Hơn. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Shang Chi And The Ten Rings: Siêu Anh Hùng Châu Á Cần Được Biết Đến Nhiều Hơn. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-duoc-biet-den-nhieu-hon/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-duoc-biet-den-nhieu-hon/'),
  ('article', 'nhung-dieu-can-biet-ve-sneakshow', 'vi', 'Những Điều Cần Biết Về Sneakshow', 'Galaxy Cinema editorial feature: Những Điều Cần Biết Về Sneakshow. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Những Điều Cần Biết Về Sneakshow. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/nhung-dieu-can-biet-ve-sneakshow/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/nhung-dieu-can-biet-ve-sneakshow/'),
  ('article', 'hanh-trinh-cua-hulk-trong-vu-tru-dien-anh-marvel', 'vi', 'Hành Trình Của Hulk Trong Vũ Trụ Điện Ảnh Marvel', 'Galaxy Cinema editorial feature: Hành Trình Của Hulk Trong Vũ Trụ Điện Ảnh Marvel. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Hành Trình Của Hulk Trong Vũ Trụ Điện Ảnh Marvel. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/hanh-trinh-cua-hulk-trong-vu-tru-dien-anh-marvel/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/hanh-trinh-cua-hulk-trong-vu-tru-dien-anh-marvel/'),
  ('article', 'tom-tat-hanh-trinh-cua-paul-atradis-qua-hai-phan-dune', 'vi', 'Tóm Tắt Hành Trình Của Paul Atradis Qua Hai Phần Dune', 'Galaxy Cinema editorial feature: Tóm Tắt Hành Trình Của Paul Atradis Qua Hai Phần Dune. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Tóm Tắt Hành Trình Của Paul Atradis Qua Hai Phần Dune. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/tom-tat-hanh-trinh-cua-paul-atradis-qua-hai-phan-dune/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/tom-tat-hanh-trinh-cua-paul-atradis-qua-hai-phan-dune/'),
  ('article', 'tony-stark-bieu-tuong-bat-diet-cua-mcu', 'vi', 'Tony Stark - Biểu Tượng Bất Diệt Của MCU', 'Galaxy Cinema editorial feature: Tony Stark - Biểu Tượng Bất Diệt Của MCU. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Tony Stark - Biểu Tượng Bất Diệt Của MCU. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/tony-stark---bieu-tuong-bat-diet-cua-mcu/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/tony-stark---bieu-tuong-bat-diet-cua-mcu/'),
  ('article', 'dieu-gi-da-xay-ra-sau-insidious-1', 'vi', 'Điều Gì Đã Xảy Ra Sau Insidious 1?', 'Galaxy Cinema editorial feature: Điều Gì Đã Xảy Ra Sau Insidious 1?. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Điều Gì Đã Xảy Ra Sau Insidious 1?. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/dieu-gi-da-xay-ra-sau-insidious-1/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/dieu-gi-da-xay-ra-sau-insidious-1/'),
  ('article', 'vi-sao-cum-tu-phim-online-tophim-topphim-duoc-tim-kiem-nhieu', 'vi', 'Vì Sao Cụm Từ Phim Online, Tophim, Topphim Được Tìm Kiếm Nhiều?', 'Galaxy Cinema editorial feature: Vì Sao Cụm Từ Phim Online, Tophim, Topphim Được Tìm Kiếm Nhiều?. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Vì Sao Cụm Từ Phim Online, Tophim, Topphim Được Tìm Kiếm Nhiều?. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/vi-sao-cum-tu-phim-online-tophim-topphim-duoc-tim-kiem-nhieu/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/vi-sao-cum-tu-phim-online-tophim-topphim-duoc-tim-kiem-nhieu/'),
  ('article', 'moveek-la-gi-tong-quan-ve-nen-tang-moveek', 'vi', 'Moveek Là Gì? Tổng Quan Về Nền Tảng Moveek', 'Galaxy Cinema editorial feature: Moveek Là Gì? Tổng Quan Về Nền Tảng Moveek. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Moveek Là Gì? Tổng Quan Về Nền Tảng Moveek. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/moveek-la-gi-tong-quan-ve-nen-tang-moveek/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/moveek-la-gi-tong-quan-ve-nen-tang-moveek/'),
  ('article', 'tu-hanh-trinh-chong-gai-den-tuong-dai-man-anh-cua-dune-3', 'vi', 'Từ Hành Trình Chông Gai Đến Tượng Đài Màn Ảnh Của Dune 3', 'Galaxy Cinema editorial feature: Từ Hành Trình Chông Gai Đến Tượng Đài Màn Ảnh Của Dune 3. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Từ Hành Trình Chông Gai Đến Tượng Đài Màn Ảnh Của Dune 3. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/tu-hanh-trinh-chong-gai-den-tuong-dai-man-anh-cua-dune-3/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/tu-hanh-trinh-chong-gai-den-tuong-dai-man-anh-cua-dune-3/'),
  ('article', 'ho-linh-trang-si-khat-vong-vuon-minh-cua-dien-anh-viet-nam', 'vi', 'Hộ Linh Tráng Sĩ: Khát Vọng Vươn Mình Của Điện Ảnh Việt Nam', 'Galaxy Cinema editorial feature: Hộ Linh Tráng Sĩ: Khát Vọng Vươn Mình Của Điện Ảnh Việt Nam. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Hộ Linh Tráng Sĩ: Khát Vọng Vươn Mình Của Điện Ảnh Việt Nam. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/ho-linh-trang-si-khat-vong-vuon-minh-cua-dien-anh-viet-nam/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/ho-linh-trang-si-khat-vong-vuon-minh-cua-dien-anh-viet-nam/'),
  ('article', 'huynh-lap-ke-gi-trong-nghi-he-so-nghi-huu', 'vi', 'Huỳnh Lập Kể Gì Trong Nghỉ Hè Sợ Nghỉ Hưu?', 'Galaxy Cinema editorial feature: Huỳnh Lập Kể Gì Trong Nghỉ Hè Sợ Nghỉ Hưu?. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Huỳnh Lập Kể Gì Trong Nghỉ Hè Sợ Nghỉ Hưu?. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/huynh-lap-ke-gi-trong-nghi-he-so-nghi-huu/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/huynh-lap-ke-gi-trong-nghi-he-so-nghi-huu/'),
  ('article', 'dien-anh-viet-day-manh-dong-phim-lich-su', 'vi', 'Điện Ảnh Việt Đẩy Mạnh Dòng Phim Lịch Sử', 'Galaxy Cinema editorial feature: Điện Ảnh Việt Đẩy Mạnh Dòng Phim Lịch Sử. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: Điện Ảnh Việt Đẩy Mạnh Dòng Phim Lịch Sử. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/dien-anh-viet-day-manh-dong-phim-lich-su/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/dien-anh-viet-day-manh-dong-phim-lich-su/'),
  ('article', 'news-backrooms-va-obsession-dang-cuu-van-nganh-cong-nghiep-dien-anh', 'vi', '[News] Backrooms Và Obsession Đang Cứu Vãn Ngành Công Nghiệp Điện Ảnh?', 'Galaxy Cinema editorial feature: [News] Backrooms Và Obsession Đang Cứu Vãn Ngành Công Nghiệp Điện Ảnh?. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: [News] Backrooms Và Obsession Đang Cứu Vãn Ngành Công Nghiệp Điện Ảnh?. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/news-backrooms-va-obsession-dang-cuu-van-nganh-cong-nghiep-dien-anh/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/news-backrooms-va-obsession-dang-cuu-van-nganh-cong-nghiep-dien-anh/'),
  ('article', 'news-obsession-va-backrooms-chung-minh-khong-gi-co-the-thay-the-tam-hon-nghe-si-ke-ca-ai', 'vi', '[News] Obsession Và Backrooms Chứng Minh Không Gì Có Thể Thay Thế Tâm Hồn Nghệ Sĩ, Kể Cả AI!', 'Galaxy Cinema editorial feature: [News] Obsession Và Backrooms Chứng Minh Không Gì Có Thể Thay Thế Tâm Hồn Nghệ Sĩ, Kể Cả AI!. The complete article remains on the source page.', 'Galaxy Cinema editorial feature: [News] Obsession Và Backrooms Chứng Minh Không Gì Có Thể Thay Thế Tâm Hồn Nghệ Sĩ, Kể Cả AI!. The complete article remains on the source page.

Original source: https://www.galaxycine.vn/movie-blog/news-obsession-va-backrooms-chung-minh-khong-gi-co-the-thay-the-tam-hon-nghe-si-ke-ca-ai/', 'blog', 'Galaxy Cinema', 'https://www.galaxycine.vn/movie-blog/news-obsession-va-backrooms-chung-minh-khong-gi-co-the-thay-the-tam-hon-nghe-si-ke-ca-ai/')
)
insert into catalog.content_entries
  (kind, slug, locale, version_group_id, version, title, summary, body_markdown,
   category, source_owner, source_reference)
select i.kind, i.slug, i.locale,
  coalesce((select c.version_group_id from catalog.content_entries c
    where c.kind = i.kind and c.slug = i.slug and c.locale = i.locale
    order by c.version desc limit 1), gen_random_uuid()),
  coalesce((select max(c.version) + 1 from catalog.content_entries c
    where c.kind = i.kind and c.slug = i.slug and c.locale = i.locale), 1),
  i.title, i.summary, i.body_markdown, i.category, i.source_owner, i.source_reference
from incoming i
where not exists (select 1 from catalog.content_entries c
  where c.kind = i.kind and c.slug = i.slug and c.locale = i.locale
    and c.source_owner = i.source_owner and c.source_reference = i.source_reference)
on conflict (kind, slug, locale, version) do nothing;

with incoming(owner_type, slug, media_kind, source_url, source_page_url) as (
values
  ('movie', 'a-man-of-his-time', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/nguoi-gap-thoi-500_1793849335475.jpg', 'https://www.galaxycine.vn/dat-ve/a-man-of-his-time/'),
  ('movie', 'a-man-of-his-time', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/nguoi-gap-thoi-750_1793849336250.jpg', 'https://www.galaxycine.vn/dat-ve/a-man-of-his-time/'),
  ('movie', 'a-man-of-his-time', 'trailer', 'https://www.youtube.com/watch?v=1jVoGPd7OpM', 'https://www.galaxycine.vn/dat-ve/a-man-of-his-time/'),
  ('movie', 'all-of-a-sudden', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/thot-nhien-500_1793868368911.jpg', 'https://www.galaxycine.vn/dat-ve/all-of-a-sudden/'),
  ('movie', 'all-of-a-sudden', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/thot-nhien-1-750_1793868369743.jpg', 'https://www.galaxycine.vn/dat-ve/all-of-a-sudden/'),
  ('movie', 'all-of-a-sudden', 'trailer', 'https://www.youtube.com/watch?v=p40STB2eibU', 'https://www.galaxycine.vn/dat-ve/all-of-a-sudden/'),
  ('movie', 'amrum', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/amrum-500_1793851888563.jpg', 'https://www.galaxycine.vn/dat-ve/amrum/'),
  ('movie', 'amrum', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/amrum-750_1793851889558.jpg', 'https://www.galaxycine.vn/dat-ve/amrum/'),
  ('movie', 'amrum', 'trailer', 'https://www.youtube.com/watch?v=-izT0MKkvZY', 'https://www.galaxycine.vn/dat-ve/amrum/'),
  ('movie', 'arnie-barney', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/10/arnie--barney-2_1794282345873.jpg', 'https://www.galaxycine.vn/dat-ve/arnie--barney/'),
  ('movie', 'arnie-barney', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/10/arnie--barney-3_1794282350750.jpg', 'https://www.galaxycine.vn/dat-ve/arnie--barney/'),
  ('movie', 'avengers-doomsday', 'poster', 'https://cdn.galaxycine.vn/media/2026/3/26/doomsday-500_1774497990484.jpg', 'https://www.galaxycine.vn/dat-ve/avengers-doomsday/'),
  ('movie', 'avengers-doomsday', 'landscape', 'https://cdn.galaxycine.vn/media/2026/3/26/doomsday-750_1774497992241.jpg', 'https://www.galaxycine.vn/dat-ve/avengers-doomsday/'),
  ('movie', 'avengers-doomsday', 'trailer', 'https://www.youtube.com/watch?v=IWtK1Spv760', 'https://www.galaxycine.vn/dat-ve/avengers-doomsday/'),
  ('movie', 'bat-ca-ba-tay', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/29/bat-ca-3-bay-500_1793245639591.jpg', 'https://www.galaxycine.vn/dat-ve/bat-ca-ba-tay/'),
  ('movie', 'bat-ca-ba-tay', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/29/bat-ca-3-bay-750_1793245640564.jpg', 'https://www.galaxycine.vn/dat-ve/bat-ca-ba-tay/'),
  ('movie', 'bat-ca-ba-tay', 'trailer', 'https://www.youtube.com/watch?v=AAScHmdvemE', 'https://www.galaxycine.vn/dat-ve/bat-ca-ba-tay/'),
  ('movie', 'because-i-love-bad-weather', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/boi-toi-yeu-nhung-ngay-mua-500_1793852361484.jpg', 'https://www.galaxycine.vn/dat-ve/because-i-love-bad-weather/'),
  ('movie', 'because-i-love-bad-weather', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/boi-toi-yeu-nhung-ngay-mua-750_1793852362447.jpg', 'https://www.galaxycine.vn/dat-ve/because-i-love-bad-weather/'),
  ('movie', 'because-i-love-bad-weather', 'trailer', 'https://www.youtube.com/watch?v=VTGGcW2Eylk', 'https://www.galaxycine.vn/dat-ve/because-i-love-bad-weather/'),
  ('movie', 'bo-sua-bay', 'poster', 'https://cdn.galaxycine.vn/media/2026/5/11/bo-sua-bay-500_1778483775933.jpg', 'https://www.galaxycine.vn/dat-ve/bo-sua-bay/'),
  ('movie', 'bo-sua-bay', 'landscape', 'https://cdn.galaxycine.vn/media/2026/5/11/bo-sua-bay-750_1778483777123.jpg', 'https://www.galaxycine.vn/dat-ve/bo-sua-bay/'),
  ('movie', 'bo-sua-bay', 'trailer', 'https://www.youtube.com/watch?v=aQBJXYIYHRM', 'https://www.galaxycine.vn/dat-ve/bo-sua-bay/'),
  ('movie', 'bts-world-tour-arirang-in-jakarta-live-viewing', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/2/bts-500-1_1793607542054.jpg', 'https://www.galaxycine.vn/dat-ve/bts-world-tour-arirang-in-jakarta-live-viewing/'),
  ('movie', 'bts-world-tour-arirang-in-jakarta-live-viewing', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/2/bts-750-1_1793607542972.jpg', 'https://www.galaxycine.vn/dat-ve/bts-world-tour-arirang-in-jakarta-live-viewing/'),
  ('movie', 'bts-world-tour-arirang-in-kaohsiung-live-viewing', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/2/bts-500_1793607115374.jpg', 'https://www.galaxycine.vn/dat-ve/bts-world-tour-arirang-in-kaohsiung-live-viewing/'),
  ('movie', 'bts-world-tour-arirang-in-kaohsiung-live-viewing', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/2/bts-750_1793607116610.jpg', 'https://www.galaxycine.vn/dat-ve/bts-world-tour-arirang-in-kaohsiung-live-viewing/'),
  ('movie', 'chi-chi-em-em-3', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/7/chi-chi-em-em-3-500_1791359694486.jpg', 'https://www.galaxycine.vn/dat-ve/chi-chi-em-em-3/'),
  ('movie', 'chi-chi-em-em-3', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/7/chi-chi-em-em-3-750_1791359693069.jpg', 'https://www.galaxycine.vn/dat-ve/chi-chi-em-em-3/'),
  ('movie', 'chi-chi-em-em-3', 'trailer', 'https://www.youtube.com/watch?v=2zJZGyToXv8', 'https://www.galaxycine.vn/dat-ve/chi-chi-em-em-3/'),
  ('movie', 'chuyen-di-nho-doi', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/9/chuyen-di-nho-doi-500_1794197308381.jpg', 'https://www.galaxycine.vn/dat-ve/chuyen-di-nho-doi/'),
  ('movie', 'chuyen-di-nho-doi', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/9/chuyen-di-nho-doi-750_1794197309372.jpg', 'https://www.galaxycine.vn/dat-ve/chuyen-di-nho-doi/'),
  ('movie', 'chuyen-di-nho-doi', 'trailer', 'https://www.youtube.com/watch?v=G1rg80LShM8', 'https://www.galaxycine.vn/dat-ve/chuyen-di-nho-doi/'),
  ('movie', 'clayface', 'poster', 'https://cdn.galaxycine.vn/media/2026/5/4/clayface-500_1777865100712.jpg', 'https://www.galaxycine.vn/dat-ve/clayface/'),
  ('movie', 'clayface', 'landscape', 'https://cdn.galaxycine.vn/media/2026/5/4/clayface-750_1777865101699.jpg', 'https://www.galaxycine.vn/dat-ve/clayface/'),
  ('movie', 'clayface', 'trailer', 'https://www.youtube.com/watch?v=LGiZ4ocLLY4', 'https://www.galaxycine.vn/dat-ve/clayface/'),
  ('movie', 'con-mat-thu-ba', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/5/con-mat-thu-ba-500_1791173079684.jpg', 'https://www.galaxycine.vn/dat-ve/con-mat-thu-ba/'),
  ('movie', 'con-mat-thu-ba', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/5/con-mat-thu-ba-750_1791173081166.jpg', 'https://www.galaxycine.vn/dat-ve/con-mat-thu-ba/'),
  ('movie', 'con-mat-thu-ba', 'trailer', 'https://www.youtube.com/watch?v=ajspTYhCWfo', 'https://www.galaxycine.vn/dat-ve/con-mat-thu-ba/'),
  ('movie', 'deaf', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/diec-1-500_1793869569816.jpg', 'https://www.galaxycine.vn/dat-ve/deaf/'),
  ('movie', 'deaf', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/diec-750_1793869570591.jpg', 'https://www.galaxycine.vn/dat-ve/deaf/'),
  ('movie', 'deaf', 'trailer', 'https://www.youtube.com/watch?v=NXE1r4SPng0', 'https://www.galaxycine.vn/dat-ve/deaf/'),
  ('movie', 'drowning-dry', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/duoi-can-1-500_1793869953382.jpg', 'https://www.galaxycine.vn/dat-ve/drowning-dry/'),
  ('movie', 'drowning-dry', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/duoi-can-750_1793869954310.jpg', 'https://www.galaxycine.vn/dat-ve/drowning-dry/'),
  ('movie', 'drowning-dry', 'trailer', 'https://www.youtube.com/watch?v=BWglHzfxlNw', 'https://www.galaxycine.vn/dat-ve/drowning-dry/'),
  ('movie', 'dune', 'poster', 'https://cdn.galaxycine.vn/media/2024/1/25/dune-500_1706167015736.jpg', 'https://www.galaxycine.vn/dat-ve/dune/'),
  ('movie', 'dune', 'landscape', 'https://cdn.galaxycine.vn/media/2024/1/25/dune-750_1706167018233.jpg', 'https://www.galaxycine.vn/dat-ve/dune/'),
  ('movie', 'dune', 'trailer', 'https://www.youtube.com/watch?v=rV3zgtFEJko', 'https://www.galaxycine.vn/dat-ve/dune/'),
  ('movie', 'dune-2', 'poster', 'https://cdn.galaxycine.vn/media/2024/2/22/dune-2-500_1708588988385.jpg', 'https://www.galaxycine.vn/dat-ve/dune-2/'),
  ('movie', 'dune-2', 'landscape', 'https://cdn.galaxycine.vn/media/2024/2/22/dune-2-750_1708588988868.jpg', 'https://www.galaxycine.vn/dat-ve/dune-2/'),
  ('movie', 'dune-2', 'trailer', 'https://www.youtube.com/watch?v=P-Ivb5_QhqU', 'https://www.galaxycine.vn/dat-ve/dune-2/'),
  ('movie', 'dune-3', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/12/dune-3-500_1794460164672.jpg', 'https://www.galaxycine.vn/dat-ve/dune-3/'),
  ('movie', 'dune-3', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/12/dune-3-750_1794460165729.jpg', 'https://www.galaxycine.vn/dat-ve/dune-3/'),
  ('movie', 'dune-3', 'trailer', 'https://www.youtube.com/watch?v=Yxl_cAnOvew', 'https://www.galaxycine.vn/dat-ve/dune-3/'),
  ('movie', 'fatherland', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/que-nha-1-500_1793867735215.jpg', 'https://www.galaxycine.vn/dat-ve/fatherland/'),
  ('movie', 'fatherland', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/que-nha-750_1793867736119.jpg', 'https://www.galaxycine.vn/dat-ve/fatherland/'),
  ('movie', 'fatherland', 'trailer', 'https://www.youtube.com/watch?v=52zHLYf25M0', 'https://www.galaxycine.vn/dat-ve/fatherland/'),
  ('movie', 'five-seconds', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/nam-giay-500_1793850797615.jpg', 'https://www.galaxycine.vn/dat-ve/five-seconds/'),
  ('movie', 'five-seconds', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/nam-giay-750_1793850798550.jpg', 'https://www.galaxycine.vn/dat-ve/five-seconds/'),
  ('movie', 'five-seconds', 'trailer', 'https://www.youtube.com/watch?v=jSL3ZYs_wuI', 'https://www.galaxycine.vn/dat-ve/five-seconds/'),
  ('movie', 'focker-in-law', 'poster', 'https://cdn.galaxycine.vn/media/2026/5/18/focker-in-law-500_1779093713578.jpg', 'https://www.galaxycine.vn/dat-ve/focker-in-law/'),
  ('movie', 'focker-in-law', 'landscape', 'https://cdn.galaxycine.vn/media/2026/5/18/focker-in-law-750_1779093714813.jpg', 'https://www.galaxycine.vn/dat-ve/focker-in-law/'),
  ('movie', 'focker-in-law', 'trailer', 'https://www.youtube.com/watch?v=OZoWDXLrcbY', 'https://www.galaxycine.vn/dat-ve/focker-in-law/'),
  ('movie', 'four-mothers', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/bon-ba-me-1-500_1793870327092.jpg', 'https://www.galaxycine.vn/dat-ve/four-mothers/'),
  ('movie', 'four-mothers', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/bon-ba-me-750_1793870327845.jpg', 'https://www.galaxycine.vn/dat-ve/four-mothers/'),
  ('movie', 'four-mothers', 'trailer', 'https://www.youtube.com/watch?v=6i1wyJMY-aI', 'https://www.galaxycine.vn/dat-ve/four-mothers/'),
  ('movie', 'gatto', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/15/gatto-500_1792036480524.jpg', 'https://www.galaxycine.vn/dat-ve/gatto/'),
  ('movie', 'gatto', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/15/gatto-750_1792036481928.jpg', 'https://www.galaxycine.vn/dat-ve/gatto/'),
  ('movie', 'gatto', 'trailer', 'https://www.youtube.com/watch?v=u0Yo7wycqIQ', 'https://www.galaxycine.vn/dat-ve/gatto/'),
  ('movie', 'godzilla-minus-zero', 'poster', 'https://cdn.galaxycine.vn/media/2026/9/10/godzilla-minus-zero-3_1789024056336.jpg', 'https://www.galaxycine.vn/dat-ve/godzilla-minus-zero/'),
  ('movie', 'godzilla-minus-zero', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/10/godzilla-minus-zero-1_1789024065714.jpg', 'https://www.galaxycine.vn/dat-ve/godzilla-minus-zero/'),
  ('movie', 'godzilla-minus-zero', 'trailer', 'https://www.youtube.com/watch?v=Gc7qKON2X4k', 'https://www.galaxycine.vn/dat-ve/godzilla-minus-zero/'),
  ('movie', 'hexed', 'poster', 'https://cdn.galaxycine.vn/media/2026/9/29/haxed-500_1790654647070.jpg', 'https://www.galaxycine.vn/dat-ve/hexed/'),
  ('movie', 'hexed', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/29/haxed-750_1790654648150.jpg', 'https://www.galaxycine.vn/dat-ve/hexed/'),
  ('movie', 'hexed', 'trailer', 'https://www.youtube.com/watch?v=k8g3fiDFu2c', 'https://www.galaxycine.vn/dat-ve/hexed/'),
  ('movie', 'how-to-rob-a-bank', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/9/500-bank_1794194006449.jpg', 'https://www.galaxycine.vn/dat-ve/how-to-rob-a-bank/'),
  ('movie', 'how-to-rob-a-bank', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/9/750-bank_1794194012052.jpg', 'https://www.galaxycine.vn/dat-ve/how-to-rob-a-bank/'),
  ('movie', 'how-to-rob-a-bank', 'trailer', 'https://www.youtube.com/watch?v=s8b5dv7eAUc', 'https://www.galaxycine.vn/dat-ve/how-to-rob-a-bank/'),
  ('movie', 'huyet-thong', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/14/huyet-thong-500_1791950770620.jpg', 'https://www.galaxycine.vn/dat-ve/huyet-thong/'),
  ('movie', 'huyet-thong', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/14/huyet-thong-750_1791950771986.jpg', 'https://www.galaxycine.vn/dat-ve/huyet-thong/'),
  ('movie', 'huyet-thong', 'trailer', 'https://www.youtube.com/watch?v=EJ-ZI9prwBM', 'https://www.galaxycine.vn/dat-ve/huyet-thong/'),
  ('movie', 'ice-age-boiling-point', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/15/ice-age-500_1792037205262.jpg', 'https://www.galaxycine.vn/dat-ve/ice-age-boiling-point/'),
  ('movie', 'ice-age-boiling-point', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/15/ice-age-750_1792037206363.jpg', 'https://www.galaxycine.vn/dat-ve/ice-age-boiling-point/'),
  ('movie', 'ice-age-boiling-point', 'trailer', 'https://www.youtube.com/watch?v=IdFtC4H0BkU', 'https://www.galaxycine.vn/dat-ve/ice-age-boiling-point/'),
  ('movie', 'ich-verstehe-ihren-unmut', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/30/ich-verstehe-ihren-unmut-1200x1800_1793332609485.jpg', 'https://www.galaxycine.vn/dat-ve/ich-verstehe-ihren-unmut/'),
  ('movie', 'ich-verstehe-ihren-unmut', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/30/ich-verstehe-ihren-unmut-1800x1200-1_1793332618933.jpg', 'https://www.galaxycine.vn/dat-ve/ich-verstehe-ihren-unmut/'),
  ('movie', 'in-waves', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/trong-tung-con-song-500_1793848772258.jpg', 'https://www.galaxycine.vn/dat-ve/in-waves/'),
  ('movie', 'in-waves', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/trong-tung-con-song-750_1793848773017.jpg', 'https://www.galaxycine.vn/dat-ve/in-waves/'),
  ('movie', 'in-waves', 'trailer', 'https://www.youtube.com/watch?v=R3AMpt4tGt0', 'https://www.galaxycine.vn/dat-ve/in-waves/'),
  ('movie', 'it-could-have-been-us', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/neu-la-chung-ta-500_1793866100679.jpg', 'https://www.galaxycine.vn/dat-ve/it-could-have-been-us/'),
  ('movie', 'it-could-have-been-us', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/neu-la-chung-ta-1-750_1793866101569.jpg', 'https://www.galaxycine.vn/dat-ve/it-could-have-been-us/'),
  ('movie', 'it-could-have-been-us', 'trailer', 'https://www.youtube.com/watch?v=cozS4TXUl44', 'https://www.galaxycine.vn/dat-ve/it-could-have-been-us/'),
  ('movie', 'kings-of-the-road', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/nhung-ong-hoang-xa-lo-500_1793865708522.jpg', 'https://www.galaxycine.vn/dat-ve/kings-of-the-road/'),
  ('movie', 'kings-of-the-road', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/nhung-ong-hoang-xa-lo-1-750_1793865709449.jpg', 'https://www.galaxycine.vn/dat-ve/kings-of-the-road/'),
  ('movie', 'kings-of-the-road', 'trailer', 'https://www.youtube.com/watch?v=D7hRzwfTlXo', 'https://www.galaxycine.vn/dat-ve/kings-of-the-road/'),
  ('movie', 'la-dolce-vita', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/cuoc-song-ngot-ngao-1-500_1793870773245.jpg', 'https://www.galaxycine.vn/dat-ve/la-dolce-vita/'),
  ('movie', 'la-dolce-vita', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/cuoc-song-ngot-ngao-750_1793870775122.jpg', 'https://www.galaxycine.vn/dat-ve/la-dolce-vita/'),
  ('movie', 'la-dolce-vita', 'trailer', 'https://www.youtube.com/watch?v=JPBpHtf9kSQ', 'https://www.galaxycine.vn/dat-ve/la-dolce-vita/'),
  ('movie', 'loan-the', 'poster', 'https://cdn.galaxycine.vn/media/2026/5/12/loan-the-500_1778569122373.jpg', 'https://www.galaxycine.vn/dat-ve/loan-the/'),
  ('movie', 'loan-the', 'landscape', 'https://cdn.galaxycine.vn/media/2026/5/12/loan-the-750_1778569124023.jpg', 'https://www.galaxycine.vn/dat-ve/loan-the/'),
  ('movie', 'mavka-the-true-myth', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/mavka-than-thoai-chua-ke-1-500_1793869224731.jpg', 'https://www.galaxycine.vn/dat-ve/mavka-the-true-myth/'),
  ('movie', 'mavka-the-true-myth', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/mavka-than-thoai-chua-ke-750_1793869225687.jpg', 'https://www.galaxycine.vn/dat-ve/mavka-the-true-myth/'),
  ('movie', 'mavka-the-true-myth', 'trailer', 'https://www.youtube.com/watch?v=3iiLIc9QEsQ', 'https://www.galaxycine.vn/dat-ve/mavka-the-true-myth/'),
  ('movie', 'me-min', 'poster', 'https://cdn.galaxycine.vn/media/2026/9/30/me-min-2026-2_1790740516786.jpg', 'https://www.galaxycine.vn/dat-ve/me-min/'),
  ('movie', 'me-min', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/30/me-min-2026-3_1790740522262.jpg', 'https://www.galaxycine.vn/dat-ve/me-min/'),
  ('movie', 'me-min', 'trailer', 'https://www.youtube.com/watch?v=VICuQoFjwFU', 'https://www.galaxycine.vn/dat-ve/me-min/'),
  ('movie', 'mother-for-a-little-mammoth', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/9/ma-mut-500_1794193965569.jpg', 'https://www.galaxycine.vn/dat-ve/mother-for-a-little-mammoth/'),
  ('movie', 'mother-for-a-little-mammoth', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/9/ma-mut-750_1794193966571.jpg', 'https://www.galaxycine.vn/dat-ve/mother-for-a-little-mammoth/'),
  ('movie', 'mother-for-a-little-mammoth', 'trailer', 'https://www.youtube.com/watch?v=-WKDTfj1nJg', 'https://www.galaxycine.vn/dat-ve/mother-for-a-little-mammoth/'),
  ('movie', 'nepela', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/nepela-500_1793865341313.jpg', 'https://www.galaxycine.vn/dat-ve/nepela/'),
  ('movie', 'nepela', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/nepela-750_1793865342223.jpg', 'https://www.galaxycine.vn/dat-ve/nepela/'),
  ('movie', 'nepela', 'trailer', 'https://www.youtube.com/watch?v=bKsLZiYqhoU', 'https://www.galaxycine.vn/dat-ve/nepela/'),
  ('movie', 'ngay-con-con-me', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/ngay-con-con-me-3_1793851141818.jpg', 'https://www.galaxycine.vn/dat-ve/ngay-con-con-me/'),
  ('movie', 'ngay-con-con-me', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/ngay-con-con-me-2_1793851147267.jpg', 'https://www.galaxycine.vn/dat-ve/ngay-con-con-me/'),
  ('movie', 'ngay-con-con-me', 'trailer', 'https://www.youtube.com/watch?v=ppfzHwiYKdE', 'https://www.galaxycine.vn/dat-ve/ngay-con-con-me/'),
  ('movie', 'nguoi-me-xau', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/7/nguoi-me-xau-500_1791363145001.jpg', 'https://www.galaxycine.vn/dat-ve/nguoi-me-xau/'),
  ('movie', 'nguoi-me-xau', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/7/nguoi-me-xau-750_1791364215158.jpg', 'https://www.galaxycine.vn/dat-ve/nguoi-me-xau/'),
  ('movie', 'nguoi-me-xau', 'trailer', 'https://www.youtube.com/watch?v=uCw12aOSHXE', 'https://www.galaxycine.vn/dat-ve/nguoi-me-xau/'),
  ('movie', 'nhat-quy-nhi-ma', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/500-nhat-quy-nhi-ma_1793871374637.jpg', 'https://www.galaxycine.vn/dat-ve/nhat-quy-nhi-ma/'),
  ('movie', 'nhat-quy-nhi-ma', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/750-nhat-quy-nhi-ma_1793871386679.jpg', 'https://www.galaxycine.vn/dat-ve/nhat-quy-nhi-ma/'),
  ('movie', 'nhat-quy-nhi-ma', 'trailer', 'https://www.youtube.com/watch?v=yoDrfKRfSyM', 'https://www.galaxycine.vn/dat-ve/nhat-quy-nhi-ma/'),
  ('movie', 'ordet', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/thanh-ngon-500_1793850397939.jpg', 'https://www.galaxycine.vn/dat-ve/ordet/'),
  ('movie', 'ordet', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/thanh-ngon-750_1793850398919.jpg', 'https://www.galaxycine.vn/dat-ve/ordet/'),
  ('movie', 'ordet', 'trailer', 'https://www.youtube.com/watch?v=-uQEPjRog84', 'https://www.galaxycine.vn/dat-ve/ordet/'),
  ('movie', 'paradise-lost', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/26/paradise-lost-500_1792985192495.jpg', 'https://www.galaxycine.vn/dat-ve/paradise-lost/'),
  ('movie', 'paradise-lost', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/26/paradise-lost-750_1792985193650.jpg', 'https://www.galaxycine.vn/dat-ve/paradise-lost/'),
  ('movie', 'peacock', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/chim-cong-500_1793864864764.jpg', 'https://www.galaxycine.vn/dat-ve/peacock/'),
  ('movie', 'peacock', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/chim-cong-750_1793864865475.jpg', 'https://www.galaxycine.vn/dat-ve/peacock/'),
  ('movie', 'peacock', 'trailer', 'https://www.youtube.com/watch?v=uyUpwZsNzl0', 'https://www.galaxycine.vn/dat-ve/peacock/'),
  ('movie', 'pickpocket', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/ke-moc-tui-500_1793868775995.jpg', 'https://www.galaxycine.vn/dat-ve/pickpocket/'),
  ('movie', 'pickpocket', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/ke-moc-tui-1-750_1793868777211.jpg', 'https://www.galaxycine.vn/dat-ve/pickpocket/'),
  ('movie', 'pickpocket', 'trailer', 'https://www.youtube.com/watch?v=TyCTOHA4ejA', 'https://www.galaxycine.vn/dat-ve/pickpocket/'),
  ('movie', 'ramayana-rise-of-a-legend', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/2/ramayana-2_1793610068685.jpg', 'https://www.galaxycine.vn/dat-ve/ramayana-rise-of-a-legend/'),
  ('movie', 'ramayana-rise-of-a-legend', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/2/ramayana-3_1793610074316.jpg', 'https://www.galaxycine.vn/dat-ve/ramayana-rise-of-a-legend/'),
  ('movie', 'ramayana-rise-of-a-legend', 'trailer', 'https://www.youtube.com/watch?v=dEdgDJcvQsw', 'https://www.galaxycine.vn/dat-ve/ramayana-rise-of-a-legend/'),
  ('movie', 'reawaken-man-the-red', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/9/khs-main-500_1794199434747.jpg', 'https://www.galaxycine.vn/dat-ve/reawaken-man-the-red/'),
  ('movie', 'reawaken-man-the-red', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/9/khs-main-750-mp4_1794199413967.jpg', 'https://www.galaxycine.vn/dat-ve/reawaken-man-the-red/'),
  ('movie', 'reawaken-man-the-red', 'trailer', 'https://www.youtube.com/watch?v=Gc-5mKQTla8', 'https://www.galaxycine.vn/dat-ve/reawaken-man-the-red/'),
  ('movie', 'rose', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/30/rose-1200x1800_1793348592821.jpg', 'https://www.galaxycine.vn/dat-ve/rose/'),
  ('movie', 'rose', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/30/rose-1800x1200_1793348606285.jpg', 'https://www.galaxycine.vn/dat-ve/rose/'),
  ('movie', 'rose', 'trailer', 'https://www.youtube.com/watch?v=rectvayLgEU&feature=youtu.be', 'https://www.galaxycine.vn/dat-ve/rose/'),
  ('movie', 'rosetta', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/rosetta-500_1793849921725.jpg', 'https://www.galaxycine.vn/dat-ve/rosetta/'),
  ('movie', 'rosetta', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/rosetta-750_1793849927688.jpg', 'https://www.galaxycine.vn/dat-ve/rosetta/'),
  ('movie', 'rosetta', 'trailer', 'https://www.youtube.com/watch?v=woN2P4r65oA', 'https://www.galaxycine.vn/dat-ve/rosetta/'),
  ('movie', 'scarborn', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/kos-500_1793866952541.jpg', 'https://www.galaxycine.vn/dat-ve/scarborn/'),
  ('movie', 'scarborn', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/kos-1-750_1793866953393.jpg', 'https://www.galaxycine.vn/dat-ve/scarborn/'),
  ('movie', 'scarborn', 'trailer', 'https://www.youtube.com/watch?v=wY6bq62d7_w', 'https://www.galaxycine.vn/dat-ve/scarborn/'),
  ('movie', 'shaun-the-sheep-the-beast-of-mossy-bottom', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/6/shaun-the-sheep-the-beast-of-mossy-bottom-2_1791253605720.jpg', 'https://www.galaxycine.vn/dat-ve/shaun-the-sheep-the-beast-of-mossy-bottom/'),
  ('movie', 'shaun-the-sheep-the-beast-of-mossy-bottom', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/6/shaun-the-sheep-the-beast-of-mossy-bottom-4_1791253612992.jpg', 'https://www.galaxycine.vn/dat-ve/shaun-the-sheep-the-beast-of-mossy-bottom/'),
  ('movie', 'shaun-the-sheep-the-beast-of-mossy-bottom', 'trailer', 'https://www.youtube.com/watch?v=EDt39Xco_9A', 'https://www.galaxycine.vn/dat-ve/shaun-the-sheep-the-beast-of-mossy-bottom/'),
  ('movie', 'stormskerry-maja', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/maja-o-dao-bao-1-500_1793867322242.jpg', 'https://www.galaxycine.vn/dat-ve/stormskerry-maja/'),
  ('movie', 'stormskerry-maja', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/maja-o-dao-bao-750_1793867322878.jpg', 'https://www.galaxycine.vn/dat-ve/stormskerry-maja/'),
  ('movie', 'stormskerry-maja', 'trailer', 'https://www.youtube.com/watch?v=ZgvfdKApTEQ', 'https://www.galaxycine.vn/dat-ve/stormskerry-maja/'),
  ('movie', 'street-fighter', 'poster', 'https://cdn.galaxycine.vn/media/2026/5/5/street-fighter-500_1777950457775.jpg', 'https://www.galaxycine.vn/dat-ve/street-fighter/'),
  ('movie', 'street-fighter', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/13/street-fighter-2_1791879595467.jpg', 'https://www.galaxycine.vn/dat-ve/street-fighter/'),
  ('movie', 'the-admiral', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/do-doc-michiel-de-ruyter-500_1793864438472.jpg', 'https://www.galaxycine.vn/dat-ve/the-admiral/'),
  ('movie', 'the-admiral', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/do-doc-michiel-de-ruyter-750_1793864439210.jpg', 'https://www.galaxycine.vn/dat-ve/the-admiral/'),
  ('movie', 'the-admiral', 'trailer', 'https://www.youtube.com/watch?v=kGHpsyMIyRY', 'https://www.galaxycine.vn/dat-ve/the-admiral/'),
  ('movie', 'the-angry-birds-movie-3', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/16/angrybirds3-500_1792133847605.jpg', 'https://www.galaxycine.vn/dat-ve/the-angry-birds-movie-3/'),
  ('movie', 'the-angry-birds-movie-3', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/16/angrybirds3-750_1792133848483.jpg', 'https://www.galaxycine.vn/dat-ve/the-angry-birds-movie-3/'),
  ('movie', 'the-angry-birds-movie-3', 'trailer', 'https://www.youtube.com/watch?v=FwR6S8eDDlE', 'https://www.galaxycine.vn/dat-ve/the-angry-birds-movie-3/'),
  ('movie', 'the-cat-in-the-hat', 'poster', 'https://cdn.galaxycine.vn/media/2026/6/24/cat-in-the-hat-500_1782273714785.jpg', 'https://www.galaxycine.vn/dat-ve/the-cat-in-the-hat/'),
  ('movie', 'the-cat-in-the-hat', 'landscape', 'https://cdn.galaxycine.vn/media/2025/7/2/the-cat-in-the-hat-750_1751430437489.jpg', 'https://www.galaxycine.vn/dat-ve/the-cat-in-the-hat/'),
  ('movie', 'the-cat-in-the-hat', 'trailer', 'https://www.youtube.com/watch?v=D4Zm4OhZk3Y', 'https://www.galaxycine.vn/dat-ve/the-cat-in-the-hat/'),
  ('movie', 'the-hunger-games-sunrise-on-the-reaping', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/12/the-hunger-game_1794460592298.jpg', 'https://www.galaxycine.vn/dat-ve/the-hunger-games-sunrise-on-the-reaping/'),
  ('movie', 'the-hunger-games-sunrise-on-the-reaping', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/12/the-hunger-game-750_1794460591229.jpg', 'https://www.galaxycine.vn/dat-ve/the-hunger-games-sunrise-on-the-reaping/'),
  ('movie', 'the-hunger-games-sunrise-on-the-reaping', 'trailer', 'https://www.youtube.com/watch?v=esf-VLCExVg', 'https://www.galaxycine.vn/dat-ve/the-hunger-games-sunrise-on-the-reaping/'),
  ('movie', 'the-last-whale-singer', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/30/the-last-whale-singer-1200x1800-1_1793353612712.jpg', 'https://www.galaxycine.vn/dat-ve/the-last-whale-singer/'),
  ('movie', 'the-last-whale-singer', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/30/the-last-whale-singer-1800x1200_1793353619742.jpg', 'https://www.galaxycine.vn/dat-ve/the-last-whale-singer/'),
  ('movie', 'the-last-whale-singer', 'trailer', 'https://www.youtube.com/watch?v=7mscawR4kvE', 'https://www.galaxycine.vn/dat-ve/the-last-whale-singer/'),
  ('movie', 'the-rope-curse-4-kuntilanak', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/9/thong-long-ma-500_1794200563042.jpg', 'https://www.galaxycine.vn/dat-ve/the-rope-curse-4-kuntilanak/'),
  ('movie', 'the-rope-curse-4-kuntilanak', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/9/thong-long-ma-750_1794200564320.jpg', 'https://www.galaxycine.vn/dat-ve/the-rope-curse-4-kuntilanak/'),
  ('movie', 'the-rope-curse-4-kuntilanak', 'trailer', 'https://www.youtube.com/watch?v=QVAN_ftOEnE', 'https://www.galaxycine.vn/dat-ve/the-rope-curse-4-kuntilanak/'),
  ('movie', 'three-kilometres-to-the-end-of-the-world', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/ba-cay-so-tu-noi-tan-cung-the-gioi-500_1793851354486.jpg', 'https://www.galaxycine.vn/dat-ve/three-kilometres-to-the-end-of-the-world/'),
  ('movie', 'three-kilometres-to-the-end-of-the-world', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/ba-cay-so-tu-noi-tan-cung-the-gioi-750_1793851355710.jpg', 'https://www.galaxycine.vn/dat-ve/three-kilometres-to-the-end-of-the-world/'),
  ('movie', 'three-kilometres-to-the-end-of-the-world', 'trailer', 'https://www.youtube.com/watch?v=OudbM7SLMpA', 'https://www.galaxycine.vn/dat-ve/three-kilometres-to-the-end-of-the-world/'),
  ('movie', 'trai-buon-nguoi', 'poster', 'https://cdn.galaxycine.vn/media/2026/9/22/trai-buon-nguoi-500_1790067332155.jpg', 'https://www.galaxycine.vn/dat-ve/trai-buon-nguoi/'),
  ('movie', 'trai-buon-nguoi', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/22/trai-buon-nguoi-750_1790067333205.jpg', 'https://www.galaxycine.vn/dat-ve/trai-buon-nguoi/'),
  ('movie', 'trai-buon-nguoi', 'trailer', 'https://www.youtube.com/watch?v=NzOUpcA3fSg', 'https://www.galaxycine.vn/dat-ve/trai-buon-nguoi/'),
  ('movie', 'trai-giam-hanh-phuc', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/9/trai-giam-hanh-phuc-500_1794207880324.jpg', 'https://www.galaxycine.vn/dat-ve/trai-giam-hanh-phuc/'),
  ('movie', 'trai-giam-hanh-phuc', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/9/trai-giam-hanh-phuc-750_1794207881468.jpg', 'https://www.galaxycine.vn/dat-ve/trai-giam-hanh-phuc/'),
  ('movie', 'trai-giam-hanh-phuc', 'trailer', 'https://www.youtube.com/watch?v=IyalwN8UTQM', 'https://www.galaxycine.vn/dat-ve/trai-giam-hanh-phuc/'),
  ('movie', 'tren-con-duong-moi', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/12/tren-con-duong-moi-500_1791776086211.jpg', 'https://www.galaxycine.vn/dat-ve/tren-con-duong-moi/'),
  ('movie', 'tren-con-duong-moi', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/12/tren-con-duong-moi-750_1791776085535.jpg', 'https://www.galaxycine.vn/dat-ve/tren-con-duong-moi/'),
  ('movie', 'violent-night-2', 'poster', 'https://cdn.galaxycine.vn/media/2026/9/28/dem-hung-tan-500_1790579679838.jpg', 'https://www.galaxycine.vn/dat-ve/violent-night-2/'),
  ('movie', 'violent-night-2', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/28/dem-hung-tan-750_1790579681913.jpg', 'https://www.galaxycine.vn/dat-ve/violent-night-2/'),
  ('movie', 'violent-night-2', 'trailer', 'https://www.youtube.com/watch?v=GYBL3nbx9tc', 'https://www.galaxycine.vn/dat-ve/violent-night-2/'),
  ('movie', 'werwulf', 'poster', 'https://cdn.galaxycine.vn/media/2026/10/30/werwulf-500_1793354857253.jpg', 'https://www.galaxycine.vn/dat-ve/werwulf/'),
  ('movie', 'werwulf', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/30/werwulf-750_1793354858217.jpg', 'https://www.galaxycine.vn/dat-ve/werwulf/'),
  ('movie', 'werwulf', 'trailer', 'https://www.youtube.com/watch?v=LyxueDVZM4o', 'https://www.galaxycine.vn/dat-ve/werwulf/'),
  ('movie', 'without-air', 'poster', 'https://cdn.galaxycine.vn/media/2026/11/5/am-thanh-cua-im-lang-500_1793866485888.jpg', 'https://www.galaxycine.vn/dat-ve/without-air/'),
  ('movie', 'without-air', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/5/am-thanh-cua-im-lang-1-750_1793866488114.jpg', 'https://www.galaxycine.vn/dat-ve/without-air/'),
  ('movie', 'without-air', 'trailer', 'https://www.youtube.com/watch?v=AqHpsuh66_s', 'https://www.galaxycine.vn/dat-ve/without-air/'),
  ('content', 'review-ngay-con-con-me-dua-tre-hieu-chuyen-la-dua-tre-khong-co-keo', 'cover', 'https://cdn.galaxycine.vn/media/2026/11/12/ngay-con-con-me-rv-500_1794471769325.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-ngay-con-con-me-dua-tre-hieu-chuyen-la-dua-tre-khong-co-keo/'),
  ('content', 'review-ngay-con-con-me-dua-tre-hieu-chuyen-la-dua-tre-khong-co-keo', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/12/ngay-con-con-me-rv-750_1794471768423.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-ngay-con-con-me-dua-tre-hieu-chuyen-la-dua-tre-khong-co-keo/'),
  ('content', 'review-godzilla-minus-zero-hay-va-dam-tinh-than-phan-chien', 'cover', 'https://cdn.galaxycine.vn/media/2026/11/10/godzilla-minus-zero-hay-va-dam-tinh-than-phan-chien-1_1794298430407.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-godzilla-minus-zero-hay-va-dam-tinh-than-phan-chien/'),
  ('content', 'review-godzilla-minus-zero-hay-va-dam-tinh-than-phan-chien', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/10/godzilla-minus-zero-hay-va-dam-tinh-than-phan-chien-2_1794298437161.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-godzilla-minus-zero-hay-va-dam-tinh-than-phan-chien/'),
  ('content', 'review-bo-sua-bay-trong-ngong-trong-bay-the-ma-hay', 'cover', 'https://cdn.galaxycine.vn/media/2026/11/8/500_1794119250919.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-bo-sua-bay-trong-ngong-trong-bay-the-ma-hay/'),
  ('content', 'review-bo-sua-bay-trong-ngong-trong-bay-the-ma-hay', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/8/750_1794119254187.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-bo-sua-bay-trong-ngong-trong-bay-the-ma-hay/'),
  ('content', 'review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den', 'cover', 'https://cdn.galaxycine.vn/media/2026/10/20/an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den-1_1792486882256.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den/'),
  ('content', 'review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/20/an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den-2_1792486892234.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den/'),
  ('content', 'review-trai-buon-nguoi-bao-luc-khoc-liet-day-man-nhan', 'cover', 'https://cdn.galaxycine.vn/media/2026/9/27/500_1790495672977.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-trai-buon-nguoi-bao-luc-khoc-liet-day-man-nhan/'),
  ('content', 'review-trai-buon-nguoi-bao-luc-khoc-liet-day-man-nhan', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/27/750_1790495676136.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-trai-buon-nguoi-bao-luc-khoc-liet-day-man-nhan/'),
  ('content', 'review-resident-evil-vua-hai-huoc-vua-kinh-di', 'cover', 'https://cdn.galaxycine.vn/media/2026/9/17/rv-resident-evil-500_1789638685040.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-resident-evil-vua-hai-huoc-vua-kinh-di/'),
  ('content', 'review-resident-evil-vua-hai-huoc-vua-kinh-di', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/17/rv-resident-evil-750_1789638686282.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-resident-evil-vua-hai-huoc-vua-kinh-di/'),
  ('content', 'review-len-huong-quan-tai-cau-tai-va-tinh-mau-tu-thieng-lieng', 'cover', 'https://cdn.galaxycine.vn/media/2026/9/13/500_1789284529038.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-len-huong-quan-tai-cau-tai-va-tinh-mau-tu-thieng-lieng/'),
  ('content', 'review-len-huong-quan-tai-cau-tai-va-tinh-mau-tu-thieng-lieng', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/13/750_1789284574270.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-len-huong-quan-tai-cau-tai-va-tinh-mau-tu-thieng-lieng/'),
  ('content', 'review-hope-vung-tu-dia-tham-vong-nang-tam-cua-dien-anh-han-quoc', 'cover', 'https://cdn.galaxycine.vn/media/2026/9/9/hope-vung-tu-dia-tham-vong-nang-tam-cua-dien-anh-han-quoc-18_1788943681758.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-hope-vung-tu-dia-tham-vong-nang-tam-cua-dien-anh-han-quoc/'),
  ('content', 'review-hope-vung-tu-dia-tham-vong-nang-tam-cua-dien-anh-han-quoc', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/9/hope-vung-tu-dia-tham-vong-nang-tam-cua-dien-anh-han-quoc-7_1788943196546.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-hope-vung-tu-dia-tham-vong-nang-tam-cua-dien-anh-han-quoc/'),
  ('content', 'review-ho-linh-trang-si-hanh-trinh-dua-phim-su-viet-ve-vi-tri-xung-dang', 'cover', 'https://cdn.galaxycine.vn/media/2026/8/30/ho-linh-trang-si-hanh-trinh-dua-phim-su-viet-ve-vi-tri-xung-dang-2_1788048557418.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-ho-linh-trang-si-hanh-trinh-dua-phim-su-viet-ve-vi-tri-xung-dang/'),
  ('content', 'review-ho-linh-trang-si-hanh-trinh-dua-phim-su-viet-ve-vi-tri-xung-dang', 'landscape', 'https://cdn.galaxycine.vn/media/2026/8/30/ho-linh-trang-si-hanh-trinh-dua-phim-su-viet-ve-vi-tri-xung-dang-6_1788048569720.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-ho-linh-trang-si-hanh-trinh-dua-phim-su-viet-ve-vi-tri-xung-dang/'),
  ('content', 'review-nghi-he-so-nghi-huu-no-luc-lam-moi-de-tai-cu-cua-huynh-lap', 'cover', 'https://cdn.galaxycine.vn/media/2026/8/19/nghi-he-so-nghi-huu-no-luc-lam-moi-de-tai-cu-cua-hunh-lap-4_1787110737543.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-nghi-he-so-nghi-huu-no-luc-lam-moi-de-tai-cu-cua-huynh-lap/'),
  ('content', 'review-nghi-he-so-nghi-huu-no-luc-lam-moi-de-tai-cu-cua-huynh-lap', 'landscape', 'https://cdn.galaxycine.vn/media/2026/8/19/nghi-he-so-nghi-huu-no-luc-lam-moi-de-tai-cu-cua-hunh-lap-5_1787110745206.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-nghi-he-so-nghi-huu-no-luc-lam-moi-de-tai-cu-cua-huynh-lap/'),
  ('content', 'review-thu-tinh-gui-ngoai-hy-vong-la-dieu-tot-dep-nhat-tren-doi', 'cover', 'https://cdn.galaxycine.vn/media/2026/8/11/500_1786435152243.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-thu-tinh-gui-ngoai-hy-vong-la-dieu-tot-dep-nhat-tren-doi/'),
  ('content', 'review-thu-tinh-gui-ngoai-hy-vong-la-dieu-tot-dep-nhat-tren-doi', 'landscape', 'https://cdn.galaxycine.vn/media/2026/8/11/750_1786435156974.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-thu-tinh-gui-ngoai-hy-vong-la-dieu-tot-dep-nhat-tren-doi/'),
  ('content', 'review-spider-man-brand-new-day-hoan-tat-hanh-trinh-truong-thanh-cua-nhen-nhi', 'cover', 'https://cdn.galaxycine.vn/media/2026/7/29/review-spiderman-500_1785318071530.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-spider-man-brand-new-day-hoan-tat-hanh-trinh-truong-thanh-cua-nhen-nhi/'),
  ('content', 'review-spider-man-brand-new-day-hoan-tat-hanh-trinh-truong-thanh-cua-nhen-nhi', 'landscape', 'https://cdn.galaxycine.vn/media/2026/7/29/rv-spiderman-750_1785318073705.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-spider-man-brand-new-day-hoan-tat-hanh-trinh-truong-thanh-cua-nhen-nhi/'),
  ('content', 'review-tham-tu-lung-danh-conan-thien-than-sa-nga-tren-xa-lo-fast-furious-phien-ban-hoat-hinh', 'cover', 'https://cdn.galaxycine.vn/media/2026/7/24/tham-tu-lung-danh-conan-thien-than-sa-nga-tren-xa-lo-fast--furious-phien-ban-hoat-hinh-2_1784900823975.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-tham-tu-lung-danh-conan-thien-than-sa-nga-tren-xa-lo-fast--furious-phien-ban-hoat-hinh/'),
  ('content', 'review-tham-tu-lung-danh-conan-thien-than-sa-nga-tren-xa-lo-fast-furious-phien-ban-hoat-hinh', 'landscape', 'https://cdn.galaxycine.vn/media/2026/7/24/tham-tu-lung-danh-conan-thien-than-sa-nga-tren-xa-lo-fast--furious-phien-ban-hoat-hinh-8_1784900829280.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-tham-tu-lung-danh-conan-thien-than-sa-nga-tren-xa-lo-fast--furious-phien-ban-hoat-hinh/'),
  ('content', 'review-the-odyssey-tiep-tuc-khang-dinh-phuong-cham-in-nolan-we-trust', 'cover', 'https://cdn.galaxycine.vn/media/2026/7/19/the-odyssey-tiep-tuc-khang-dinh-phuong-cham-in-nolan--we-trust-66_1784464365049.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-the-odyssey-tiep-tuc-khang-dinh-phuong-cham-in-nolan-we-trust/'),
  ('content', 'review-the-odyssey-tiep-tuc-khang-dinh-phuong-cham-in-nolan-we-trust', 'landscape', 'https://cdn.galaxycine.vn/media/2026/7/19/the-odyssey-tiep-tuc-khang-dinh-phuong-cham-in-nolan--we-trust-626_1784465694626.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-the-odyssey-tiep-tuc-khang-dinh-phuong-cham-in-nolan-we-trust/'),
  ('content', 'review-moana-hanh-trinh-hap-dan-dam-chat-mua-he', 'cover', 'https://cdn.galaxycine.vn/media/2026/7/9/moana-500_1783583784676.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-moana-hanh-trinh-hap-dan-dam-chat-mua-he/'),
  ('content', 'review-moana-hanh-trinh-hap-dan-dam-chat-mua-he', 'landscape', 'https://cdn.galaxycine.vn/media/2026/7/9/moana-750-_1783583785797.jpg', 'https://www.galaxycine.vn/binh-luan-phim/review-moana-hanh-trinh-hap-dan-dam-chat-mua-he/'),
  ('content', 'can-xem-nhung-phim-gi-de-hieu-avengers-doomsday', 'cover', 'https://cdn.galaxycine.vn/media/2026/11/7/can-xem-nhung-phim-gi-de-hieu-avengers-doomsday-4_1794056570233.jpg', 'https://www.galaxycine.vn/movie-blog/can-xem-nhung-phim-gi-de-hieu-avengers-doomsday/'),
  ('content', 'can-xem-nhung-phim-gi-de-hieu-avengers-doomsday', 'landscape', 'https://cdn.galaxycine.vn/media/2026/11/7/can-xem-nhung-phim-gi-de-hieu-avengers-doomsday-1_1794056576787.jpg', 'https://www.galaxycine.vn/movie-blog/can-xem-nhung-phim-gi-de-hieu-avengers-doomsday/'),
  ('content', 'shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-duoc-biet-den-nhieu-hon', 'cover', 'https://cdn.galaxycine.vn/media/2026/10/11/shang-chi-legend-of-the-ten-rings-2_1791720867074.jpg', 'https://www.galaxycine.vn/movie-blog/shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-duoc-biet-den-nhieu-hon/'),
  ('content', 'shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-duoc-biet-den-nhieu-hon', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/11/shang-chi-legend-of-the-ten-rings-1_1791720874944.jpeg', 'https://www.galaxycine.vn/movie-blog/shang-chi-and-the-ten-rings-sieu-anh-hung-chau-a-can-duoc-biet-den-nhieu-hon/'),
  ('content', 'nhung-dieu-can-biet-ve-sneakshow', 'cover', 'https://cdn.galaxycine.vn/media/2026/10/11/nhung-dieu-can-biet-ve-sneakshow-1_1791718250344.jpg', 'https://www.galaxycine.vn/movie-blog/nhung-dieu-can-biet-ve-sneakshow/'),
  ('content', 'nhung-dieu-can-biet-ve-sneakshow', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/11/nhung-dieu-can-biet-ve-sneakshow-2_1791718257396.jpg', 'https://www.galaxycine.vn/movie-blog/nhung-dieu-can-biet-ve-sneakshow/'),
  ('content', 'hanh-trinh-cua-hulk-trong-vu-tru-dien-anh-marvel', 'cover', 'https://cdn.galaxycine.vn/media/2026/10/7/hulk-500_1791346029755.jpg', 'https://www.galaxycine.vn/movie-blog/hanh-trinh-cua-hulk-trong-vu-tru-dien-anh-marvel/'),
  ('content', 'hanh-trinh-cua-hulk-trong-vu-tru-dien-anh-marvel', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/7/hulk-750_1791346028592.jpg', 'https://www.galaxycine.vn/movie-blog/hanh-trinh-cua-hulk-trong-vu-tru-dien-anh-marvel/'),
  ('content', 'tom-tat-hanh-trinh-cua-paul-atradis-qua-hai-phan-dune', 'cover', 'https://cdn.galaxycine.vn/media/2026/10/1/tt-dune-500_1790843117541.jpg', 'https://www.galaxycine.vn/movie-blog/tom-tat-hanh-trinh-cua-paul-atradis-qua-hai-phan-dune/'),
  ('content', 'tom-tat-hanh-trinh-cua-paul-atradis-qua-hai-phan-dune', 'landscape', 'https://cdn.galaxycine.vn/media/2026/10/1/tt-dune-750_1790843115701.jpg', 'https://www.galaxycine.vn/movie-blog/tom-tat-hanh-trinh-cua-paul-atradis-qua-hai-phan-dune/'),
  ('content', 'tony-stark-bieu-tuong-bat-diet-cua-mcu', 'cover', 'https://cdn.galaxycine.vn/media/2026/9/24/tony-stark-500_1790242425311.jpg', 'https://www.galaxycine.vn/movie-blog/tony-stark---bieu-tuong-bat-diet-cua-mcu/'),
  ('content', 'tony-stark-bieu-tuong-bat-diet-cua-mcu', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/24/tony-stark-750_1790242426217.jpg', 'https://www.galaxycine.vn/movie-blog/tony-stark---bieu-tuong-bat-diet-cua-mcu/'),
  ('content', 'dieu-gi-da-xay-ra-sau-insidious-1', 'cover', 'https://cdn.galaxycine.vn/media/2026/9/17/500_1789631854158.jpg', 'https://www.galaxycine.vn/movie-blog/dieu-gi-da-xay-ra-sau-insidious-1/'),
  ('content', 'dieu-gi-da-xay-ra-sau-insidious-1', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/17/750_1789631859756.jpg', 'https://www.galaxycine.vn/movie-blog/dieu-gi-da-xay-ra-sau-insidious-1/'),
  ('content', 'vi-sao-cum-tu-phim-online-tophim-topphim-duoc-tim-kiem-nhieu', 'cover', 'https://cdn.galaxycine.vn/media/2026/9/17/vi-sao-cum-tu-phim-online--tophim--topphim-duoc-tim-kiem-nhieu-11_1789637575928.jpg', 'https://www.galaxycine.vn/movie-blog/vi-sao-cum-tu-phim-online-tophim-topphim-duoc-tim-kiem-nhieu/'),
  ('content', 'vi-sao-cum-tu-phim-online-tophim-topphim-duoc-tim-kiem-nhieu', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/17/vi-sao-cum-tu-phim-online--tophim--topphim-duoc-tim-kiem-nhieu-1_1789637582324.jpg', 'https://www.galaxycine.vn/movie-blog/vi-sao-cum-tu-phim-online-tophim-topphim-duoc-tim-kiem-nhieu/'),
  ('content', 'moveek-la-gi-tong-quan-ve-nen-tang-moveek', 'cover', 'https://cdn.galaxycine.vn/media/2026/9/17/moveek-la-gi-tong-quan-ve-nen-tang-moveek--1-1_1789633100897.jpg', 'https://www.galaxycine.vn/movie-blog/moveek-la-gi-tong-quan-ve-nen-tang-moveek/'),
  ('content', 'moveek-la-gi-tong-quan-ve-nen-tang-moveek', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/17/moveek-la-gi-tong-quan-ve-nen-tang-moveek--1-3_1789633110188.jpg', 'https://www.galaxycine.vn/movie-blog/moveek-la-gi-tong-quan-ve-nen-tang-moveek/'),
  ('content', 'tu-hanh-trinh-chong-gai-den-tuong-dai-man-anh-cua-dune-3', 'cover', 'https://cdn.galaxycine.vn/media/2026/9/17/dune-500_1789635165039.jpg', 'https://www.galaxycine.vn/movie-blog/tu-hanh-trinh-chong-gai-den-tuong-dai-man-anh-cua-dune-3/'),
  ('content', 'tu-hanh-trinh-chong-gai-den-tuong-dai-man-anh-cua-dune-3', 'landscape', 'https://cdn.galaxycine.vn/media/2026/9/17/dune-750_1789635166224.jpg', 'https://www.galaxycine.vn/movie-blog/tu-hanh-trinh-chong-gai-den-tuong-dai-man-anh-cua-dune-3/'),
  ('content', 'ho-linh-trang-si-khat-vong-vuon-minh-cua-dien-anh-viet-nam', 'cover', 'https://cdn.galaxycine.vn/media/2026/8/10/ho-linh-trang-si-khat-vong-vuon-minh-cua-dien-anh-viet-nam-1_1786346425229.jpg', 'https://www.galaxycine.vn/movie-blog/ho-linh-trang-si-khat-vong-vuon-minh-cua-dien-anh-viet-nam/'),
  ('content', 'ho-linh-trang-si-khat-vong-vuon-minh-cua-dien-anh-viet-nam', 'landscape', 'https://cdn.galaxycine.vn/media/2026/8/10/ho-linh-trang-si-khat-vong-vuon-minh-cua-dien-anh-viet-nam-2_1786346441997.jpg', 'https://www.galaxycine.vn/movie-blog/ho-linh-trang-si-khat-vong-vuon-minh-cua-dien-anh-viet-nam/'),
  ('content', 'huynh-lap-ke-gi-trong-nghi-he-so-nghi-huu', 'cover', 'https://cdn.galaxycine.vn/media/2026/8/1/500_1785519254636.jpg', 'https://www.galaxycine.vn/movie-blog/huynh-lap-ke-gi-trong-nghi-he-so-nghi-huu/'),
  ('content', 'huynh-lap-ke-gi-trong-nghi-he-so-nghi-huu', 'landscape', 'https://cdn.galaxycine.vn/media/2026/8/1/750_1785519258616.jpg', 'https://www.galaxycine.vn/movie-blog/huynh-lap-ke-gi-trong-nghi-he-so-nghi-huu/'),
  ('content', 'dien-anh-viet-day-manh-dong-phim-lich-su', 'cover', 'https://cdn.galaxycine.vn/media/2026/6/19/dien-anh-viet-day-manh-dong-phim-lich-su-2_1781838679082.jpg', 'https://www.galaxycine.vn/movie-blog/dien-anh-viet-day-manh-dong-phim-lich-su/'),
  ('content', 'dien-anh-viet-day-manh-dong-phim-lich-su', 'landscape', 'https://cdn.galaxycine.vn/media/2026/6/19/dien-anh-viet-day-manh-dong-phim-lich-su-1_1781838686017.jpg', 'https://www.galaxycine.vn/movie-blog/dien-anh-viet-day-manh-dong-phim-lich-su/'),
  ('content', 'news-backrooms-va-obsession-dang-cuu-van-nganh-cong-nghiep-dien-anh', 'cover', 'https://cdn.galaxycine.vn/media/2026/6/11/news-500_1781150562534.jpg', 'https://www.galaxycine.vn/movie-blog/news-backrooms-va-obsession-dang-cuu-van-nganh-cong-nghiep-dien-anh/'),
  ('content', 'news-backrooms-va-obsession-dang-cuu-van-nganh-cong-nghiep-dien-anh', 'landscape', 'https://cdn.galaxycine.vn/media/2026/6/11/news-750_1781150563555.jpg', 'https://www.galaxycine.vn/movie-blog/news-backrooms-va-obsession-dang-cuu-van-nganh-cong-nghiep-dien-anh/'),
  ('content', 'news-obsession-va-backrooms-chung-minh-khong-gi-co-the-thay-the-tam-hon-nghe-si-ke-ca-ai', 'cover', 'https://cdn.galaxycine.vn/media/2026/6/9/obsession-va-backrooms-chung-minh-khong-gi-co-the-thay-the-tam-hon-nghe-si--ke-ca-ai-4_1780995277832.jpg', 'https://www.galaxycine.vn/movie-blog/news-obsession-va-backrooms-chung-minh-khong-gi-co-the-thay-the-tam-hon-nghe-si-ke-ca-ai/'),
  ('content', 'news-obsession-va-backrooms-chung-minh-khong-gi-co-the-thay-the-tam-hon-nghe-si-ke-ca-ai', 'landscape', 'https://cdn.galaxycine.vn/media/2026/6/9/obsession-va-backrooms-chung-minh-khong-gi-co-the-thay-the-tam-hon-nghe-si--ke-ca-ai-1_1780995283611.jpg', 'https://www.galaxycine.vn/movie-blog/news-obsession-va-backrooms-chung-minh-khong-gi-co-the-thay-the-tam-hon-nghe-si-ke-ca-ai/')
)
insert into catalog.source_media_references
  (movie_id, content_id, media_kind, source_url, source_page_url, source_owner, rights_status)
select case when i.owner_type = 'movie' then movie.id end,
       case when i.owner_type = 'content' then content.id end,
       i.media_kind, i.source_url, i.source_page_url, 'Galaxy Cinema', 'reference_only'
from incoming i
left join lateral (
  select id from catalog.movies m
  where i.owner_type = 'movie' and m.slug = i.slug and m.locale = 'vi'
    and m.source_owner = 'Galaxy Cinema'
  order by m.version desc limit 1
) movie on true
left join lateral (
  select id from catalog.content_entries c
  where i.owner_type = 'content' and c.slug = i.slug and c.locale = 'vi'
    and c.kind = 'article' and c.source_owner = 'Galaxy Cinema'
  order by c.version desc limit 1
) content on true
-- Staff manage media in the admin console; only fill references that are missing so
-- re-running seeds never overwrites or duplicates staff changes.
where (movie.id is not null or content.id is not null)
  and not exists (
    select 1 from catalog.source_media_references existing
    where existing.movie_id is not distinct from (case when i.owner_type = 'movie' then movie.id end)
      and existing.content_id is not distinct from (case when i.owner_type = 'content' then content.id end)
      and existing.media_kind = i.media_kind
  );

select set_config('cineverse.permission', 'catalog.content.review', true);
update catalog.movies set status = 'in_review', updated_at = now()
where source_owner = 'Galaxy Cinema' and status = 'draft';
update catalog.content_entries set status = 'in_review', updated_at = now()
where source_owner = 'Galaxy Cinema' and status = 'draft';
select set_config('cineverse.permission', 'catalog.content.publish', true);
update catalog.movies set status = 'published', published_at = clock_timestamp(), updated_at = now()
where source_owner = 'Galaxy Cinema' and status = 'in_review';
update catalog.content_entries set status = 'published', published_at = clock_timestamp(), updated_at = now()
where source_owner = 'Galaxy Cinema' and status = 'in_review';

reset role;
commit;
