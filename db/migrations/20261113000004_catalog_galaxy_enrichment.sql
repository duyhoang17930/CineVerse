begin;

set local role cineverse_catalog_owner;
select set_config('cineverse.permission', 'catalog.content.edit', true);
select set_config('cineverse.reason_code', 'galaxy-cinema-manual-enrichment', true);

create temporary table galaxy_movie_updates (
  slug text primary key,
  title text not null,
  synopsis text not null,
  release_date date,
  duration_minutes smallint,
  age_rating text,
  source_reference text not null,
  use_source_release_date boolean not null default true
) on commit drop;

insert into galaxy_movie_updates (slug, title, synopsis, release_date, duration_minutes, age_rating, source_reference, use_source_release_date) values
  ('bo-sua-bay', 'Bò Sữa Bay', 'Tại một trang trại Mộc Châu nghiên cứu công thức sữa được cho là có thể chữa lành và trẻ hóa, người công nhân Trâu gặp San, nhà khoa học đang theo đuổi công thức ấy. Mối quan hệ của họ trở nên phức tạp khi Quân, người cũng theo đuổi San, xem Trâu là đối thủ.', null, 108, 'T18', 'https://www.galaxycine.vn/dat-ve/bo-sua-bay/', true),
  ('ngay-con-con-me', 'Ngày Con Còn Mẹ', 'Mây lớn lên với cảm giác mình bị mẹ bỏ quên và luôn nghĩ anh trai mới là người được bà Tím yêu thương nhất. Khi một biến cố làm thay đổi gia đình, Mây bắt đầu nhìn lại những hiểu lầm giữa hai mẹ con và nhận ra tình yêu mà cô chưa từng hiểu.', null, 107, 'T16', 'https://www.galaxycine.vn/dat-ve/ngay-con-con-me/', true),
  ('me-min', 'Mẹ Mìn', 'Một nhân vật bí ẩn có thể ban điều ước cho những người tìm đến mình, nhưng mỗi điều ước đều kèm theo cái giá phải trả. Câu chuyện theo chân những người bị cuốn vào lời hứa ấy và những hệ quả khó lường.', null, 112, 'T18', 'https://www.galaxycine.vn/dat-ve/me-min/', true),
  ('trai-giam-hanh-phuc', 'Trại Giam Hạnh Phúc', 'Phúc, một giáo viên hiền lành, phải vào tù sau khi gây án trong lúc cố cứu em gái. Ở phía sau song sắt, sự tử tế của anh dần làm thay đổi người quản giáo Tú và các phạm nhân, trong khi mối đe dọa từ Long cùng cuộc sống của em gái khiến hy vọng trở về ngày càng mong manh.', null, 127, 'T16', 'https://www.galaxycine.vn/dat-ve/trai-giam-hanh-phuc/', true),
  ('huyet-thong', 'Huyết Thống', 'Bác sĩ Tâm và thầy pháp Liêm cùng tìm cách giải cứu một bé gái bị vong ám. Hai người dựa vào những niềm tin khác nhau nhưng chung mục tiêu; một món nợ máu trong quá khứ khiến oán linh nguy hiểm trở lại.', null, null, null, 'https://www.galaxycine.vn/dat-ve/huyet-thong/', true),
  ('nguoi-me-xau', 'Người Mẹ Xấu', 'Một người mẹ và con trai bị xã hội xếp vào nhóm bất hảo. Khi người con muốn làm lại cuộc đời, ân oán trong quá khứ của người mẹ kéo anh vào một cuộc đối đầu dữ dội. Galaxy Cinema giới thiệu Hồng Đào và Steven Nguyễn trong vai hai mẹ con; danh sách diễn viên chính thức trên trang phim vẫn đang cập nhật.', null, null, null, 'https://www.galaxycine.vn/dat-ve/nguoi-me-xau/', true),
  ('chi-chi-em-em-3', 'Chị Chị Em Em 3', 'Trong xã hội Bắc Bộ xưa với những khuôn phép khắt khe, Thị Mầu bước vào những mối quan hệ chồng chéo và các rung động phải che giấu. Khi tình yêu va chạm với danh dự và lễ giáo, mỗi nhân vật phải lựa chọn giữa điều mình muốn và cái giá phải trả.', null, 122, 'T18', 'https://www.galaxycine.vn/dat-ve/chi-chi-em-em-3/', true),
  ('an-mang-karaoke', 'Án Mạng Karaoke', 'Một chuyến đi thiền chữa lành trên núi biến thành cuộc điều tra khi người hàng xóm mê karaoke bị sát hại tại homestay biệt lập. Những người cùng có mặt đều có điều phải che giấu, và chuyến đi nhanh chóng trở thành trò chơi suy luận để tìm hung thủ.', '2026-10-30', 96, 'T16', 'https://www.galaxycine.vn/dat-ve/an-mang-karaoke/', false);

create temporary table galaxy_movie_sources on commit drop as
select distinct on (movie.slug)
  movie.id as source_id,
  movie.slug,
  movie.version_group_id,
  movie.version,
  movie.locale,
  movie.title,
  movie.synopsis,
  movie.release_date,
  movie.duration_minutes,
  movie.age_rating,
  movie.score,
  movie.score_source,
  movie.release_status,
  movie.source_owner
from catalog.movies movie
join galaxy_movie_updates update on update.slug = movie.slug
where movie.locale = 'vi' and movie.status = 'published'
order by movie.slug,
  (movie.source_owner = 'Galaxy Cinema') desc,
  movie.version desc;

create temporary table galaxy_created_movies (slug text primary key, movie_id uuid not null) on commit drop;

with inserted_movies as (
  insert into catalog.movies (
    slug, version_group_id, version, locale, title, synopsis, release_date, duration_minutes, age_rating,
    score, score_source, release_status, source_owner, source_reference, status
  )
  select update.slug, source.version_group_id,
    (select coalesce(max(version), 0) + 1 from catalog.movies where version_group_id = source.version_group_id),
    source.locale,
    update.title,
    update.synopsis,
    case when update.use_source_release_date then source.release_date else update.release_date end,
    coalesce(update.duration_minutes, source.duration_minutes),
    coalesce(update.age_rating, source.age_rating),
    case when source.source_owner = 'Galaxy Cinema' then source.score else null end,
    case when source.source_owner = 'Galaxy Cinema' then source.score_source else null end,
    source.release_status,
    'Galaxy Cinema', update.source_reference, 'draft'
  from galaxy_movie_updates update
  join galaxy_movie_sources source on source.slug = update.slug
  returning id, slug
)
insert into galaxy_created_movies (slug, movie_id)
select slug, id from inserted_movies;

insert into catalog.movie_genres (movie_id, locale, genre_slug)
select created.movie_id, source.locale, relation.genre_slug
from galaxy_created_movies created
join galaxy_movie_sources source on source.slug = created.slug
join catalog.movie_genres relation on relation.movie_id = source.source_id
on conflict do nothing;

insert into catalog.movie_artworks (movie_id, asset_id, variant, position)
select created.movie_id, artwork.asset_id, artwork.variant, artwork.position
from galaxy_created_movies created
join galaxy_movie_sources source on source.slug = created.slug
join catalog.movie_artworks artwork on artwork.movie_id = source.source_id
on conflict do nothing;

insert into catalog.source_media_references
  (movie_id, media_kind, source_url, source_page_url, source_owner, rights_status, captured_at, cloudinary_url)
select created.movie_id, media.media_kind, media.source_url, media.source_page_url,
  media.source_owner, media.rights_status, media.captured_at, media.cloudinary_url
from galaxy_created_movies created
join galaxy_movie_sources source on source.slug = created.slug
join catalog.source_media_references media on media.movie_id = source.source_id
where created.slug <> 'an-mang-karaoke';

insert into catalog.source_media_references
  (movie_id, media_kind, source_url, source_page_url, source_owner, rights_status)
select movie_id, 'poster',
  'https://cdn.galaxycine.vn/media/2026/10/20/an-mang-karaoke-750_1792466369076.jpg',
  'https://www.galaxycine.vn/dat-ve/an-mang-karaoke/', 'Galaxy Cinema', 'reference_only'
from galaxy_created_movies where slug = 'an-mang-karaoke';

insert into catalog.genres (slug, locale, name, status) values
  ('action', 'vi', 'Hành động', 'published'),
  ('comedy', 'vi', 'Hài', 'published'),
  ('family', 'vi', 'Gia đình', 'published'),
  ('horror', 'vi', 'Kinh dị', 'published'),
  ('psychological', 'vi', 'Tâm lý', 'published'),
  ('romance', 'vi', 'Tình cảm', 'published'),
  ('thriller', 'vi', 'Giật gân', 'published')
on conflict (slug, locale) do update set name = excluded.name, status = 'published';

create temporary table galaxy_movie_genre_seed (slug text not null, genre_slug text not null) on commit drop;
insert into galaxy_movie_genre_seed (slug, genre_slug) values
  ('bo-sua-bay', 'comedy'), ('bo-sua-bay', 'romance'), ('bo-sua-bay', 'action'),
  ('ngay-con-con-me', 'family'), ('ngay-con-con-me', 'psychological'),
  ('me-min', 'thriller'), ('me-min', 'psychological'),
  ('trai-giam-hanh-phuc', 'comedy'), ('trai-giam-hanh-phuc', 'romance'), ('trai-giam-hanh-phuc', 'family'),
  ('huyet-thong', 'horror'),
  ('nguoi-me-xau', 'romance'), ('nguoi-me-xau', 'action'),
  ('chi-chi-em-em-3', 'psychological'), ('chi-chi-em-em-3', 'romance'),
  ('an-mang-karaoke', 'horror');

insert into catalog.movie_genres (movie_id, locale, genre_slug)
select created.movie_id, 'vi', seed.genre_slug
from galaxy_created_movies created
join galaxy_movie_genre_seed seed on seed.slug = created.slug
on conflict do nothing;

create temporary table galaxy_movie_credit_seed (
  slug text not null,
  display_name text not null,
  role text not null,
  position smallint not null
) on commit drop;

insert into galaxy_movie_credit_seed (slug, display_name, role, position) values
  ('bo-sua-bay', 'Nguyễn Phạm Thành Đạt', 'director', 0),
  ('bo-sua-bay', 'Nguyễn Hùng', 'cast', 0), ('bo-sua-bay', 'Ngọc Xuân', 'cast', 1),
  ('bo-sua-bay', 'Võ Điền Gia Huy', 'cast', 2), ('bo-sua-bay', 'Trần Tiểu Vy', 'cast', 3),
  ('bo-sua-bay', 'Lãnh Thanh', 'cast', 4),
  ('ngay-con-con-me', 'Vũ Ngọc Đãng', 'director', 0),
  ('ngay-con-con-me', 'Hồng Đào', 'cast', 0), ('ngay-con-con-me', 'Phương Anh Đào', 'cast', 1),
  ('ngay-con-con-me', 'Ma Ran Đô', 'cast', 2), ('ngay-con-con-me', 'Nguyên Thảo', 'cast', 3),
  ('ngay-con-con-me', 'Huy Anh', 'cast', 4),
  ('me-min', 'Jack Carry On', 'director', 0),
  ('me-min', 'Minh Hằng', 'cast', 0), ('me-min', 'Nhật Kim Anh', 'cast', 1),
  ('me-min', 'Khương Lê', 'cast', 2), ('me-min', 'Rima Thanh Vy', 'cast', 3),
  ('trai-giam-hanh-phuc', 'Trung Lùn', 'director', 0),
  ('trai-giam-hanh-phuc', 'Tuấn Trần', 'cast', 0), ('trai-giam-hanh-phuc', 'Ma Ran Đô', 'cast', 1),
  ('trai-giam-hanh-phuc', 'Lương Thế Thành', 'cast', 2), ('trai-giam-hanh-phuc', 'Tiến Luật', 'cast', 3),
  ('trai-giam-hanh-phuc', 'Hoàng Phi', 'cast', 4),
  ('huyet-thong', 'Đinh Đức Thiện', 'director', 0),
  ('huyet-thong', 'Quang Tuấn', 'cast', 0), ('huyet-thong', 'Quách Ngọc Ngoan', 'cast', 1),
  ('nguoi-me-xau', 'Hoàng Tuấn Cường', 'director', 0),
  ('nguoi-me-xau', 'Hồng Đào', 'cast', 0), ('nguoi-me-xau', 'Steven Nguyễn', 'cast', 1),
  ('chi-chi-em-em-3', 'Nguyễn Hữu Hoàng', 'director', 0),
  ('chi-chi-em-em-3', 'Nguyễn Cao Kỳ Duyên', 'cast', 0), ('chi-chi-em-em-3', 'Steven Nguyễn', 'cast', 1),
  ('chi-chi-em-em-3', 'Chi Pu', 'cast', 2), ('chi-chi-em-em-3', 'Trần Quốc Anh', 'cast', 3),
  ('chi-chi-em-em-3', 'Ninh Dương Lan Ngọc', 'cast', 4),
  ('an-mang-karaoke', 'Hoàng Lê', 'director', 0),
  ('an-mang-karaoke', 'Đại Nghĩa', 'cast', 0), ('an-mang-karaoke', 'Đoàn Thiên Ân', 'cast', 1),
  ('an-mang-karaoke', 'Vân Dung', 'cast', 2), ('an-mang-karaoke', 'Thanh Sơn', 'cast', 3),
  ('an-mang-karaoke', 'Trịnh Thảo', 'cast', 4), ('an-mang-karaoke', 'Quỳnh Lý', 'cast', 5),
  ('an-mang-karaoke', 'Tạ Lâm', 'cast', 6), ('an-mang-karaoke', 'Phương Dung', 'cast', 7);

insert into catalog.movie_credits (movie_id, display_name, role, position)
select created.movie_id, seed.display_name, seed.role, seed.position
from galaxy_created_movies created
join galaxy_movie_credit_seed seed on seed.slug = created.slug;

select set_config('cineverse.permission', 'catalog.content.review', true);
update catalog.movies set status = 'in_review', updated_at = clock_timestamp()
where id in (select movie_id from galaxy_created_movies);
select set_config('cineverse.permission', 'catalog.content.publish', true);
update catalog.movies set status = 'published', published_at = clock_timestamp(), updated_at = clock_timestamp()
where id in (select movie_id from galaxy_created_movies);

select set_config('cineverse.permission', 'catalog.content.edit', true);
create temporary table galaxy_content_seed (
  slug text primary key,
  title text not null,
  summary text not null,
  body_markdown text not null,
  category text not null,
  source_reference text not null,
  valid_until timestamptz
) on commit drop;

insert into galaxy_content_seed (slug, title, summary, body_markdown, category, source_reference, valid_until) values
  ('phim-hay-thang-112026-thang-phim-chua-lanh', 'Phim Hay Tháng 11.2026: Tháng Phim “Chữa Lành”', 'Galaxy Cinema điểm qua các phim nổi bật trong tháng 11, từ câu chuyện tình cảm gia đình đến hài kỳ ảo và phim tâm lý.', $$Tháng 11 có nhiều phim Việt khai thác những mối quan hệ gia đình và tình cảm. Ngày Con Còn Mẹ theo chân Mây khi cô nhìn lại khoảng cách với mẹ; Bò Sữa Bay đặt câu chuyện tình cảm vào một trang trại đang nghiên cứu công thức sữa bí mật; Trại Giam Hạnh Phúc kể về những con người thay đổi sau song sắt. Mẹ Mìn mang màu sắc giật gân với những điều ước luôn đi kèm hệ quả. Lịch chiếu và phân loại phim có thể thay đổi theo rạp.$$ , 'monthly', 'https://www.galaxycine.vn/movie-blog/phim-hay-thang-112026-thang-phim-chua-lanh/', null),
  ('happy-day', 'Happy Day – Vé 2D Từ 45.000đ Mỗi Thứ Ba', 'Giá vé 2D Happy Day bắt đầu từ 45.000đ vào thứ Ba hàng tuần; mức giá tùy cụm rạp.', $$Galaxy Cinema áp dụng giá vé 2D Happy Day vào mỗi thứ Ba. Giá tại các rạp được chia theo cụm, từ 45.000đ đến 75.000đ một vé. Ưu đãi không áp dụng vào ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không cộng dồn với chương trình giảm giá khác.$$ , 'promotion', 'https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/', null),
  ('uu-dai-thanh-vien', 'Ưu Đãi Thành Viên Galaxy Cinema 2026', 'Thành viên tích lũy Star để thanh toán vé và bắp nước, đồng thời nhận quyền lợi sinh nhật theo hạng thành viên.', $$Trong năm 2026, thành viên Galaxy Cinema tiếp tục tích lũy Star từ giao dịch vé và bắp nước. Mỗi Star có giá trị quy đổi 1.000đ; mỗi giao dịch sử dụng từ 20 đến 100 Star. Điểm năm 2026 có hiệu lực đến hết 31/12/2026. Thành viên đủ điều kiện còn có thể nhận quà sinh nhật trong tháng sinh; số vé sinh nhật tùy hạng G-Star hoặc X-Star. Một giao dịch có chi tiêu trong 12 tháng gần nhất là điều kiện để nhận quyền lợi sinh nhật.$$ , 'promotion', 'https://www.galaxycine.vn/khuyen-mai/uu-dai-thanh-vien-galaxy-cinema-2026/', '2027-01-01'),
  ('ngay-tri-an', 'Ngày Tri Ân – Thứ Hai Đầu Tiên Mỗi Tháng', 'Vé 2D từ 45.000đ và một lần refill bắp hoặc nước theo điều kiện của Galaxy Cinema.', $$Ngày Tri Ân diễn ra vào thứ Hai đầu tiên mỗi tháng. Galaxy Cinema công bố giá vé 2D từ 45.000đ và tặng một lần refill cho một số phần bắp, nước ly hoặc combo đủ điều kiện. Ưu đãi không áp dụng cho suất chiếu đặc biệt và suất chiếu sớm. Khi nhận refill, khách cần xuất trình hóa đơn cùng hộp bắp hoặc ly nước; refill bắp nước áp dụng trước 22:00.$$ , 'promotion', 'https://www.galaxycine.vn/khuyen-mai/ngay-tri-an-cua-galaxy-cinema---ngay-thu-hai-dau-tien-moi-thang/', null),
  ('cineg-u22', 'CineG – Ưu Đãi Đặt Vé Online Dành Cho U22', 'Thành viên U22 có thể mua vé online từ 45.000đ và bắp nước online từ 59.000đ tại Galaxy CineO Coop Quang Trung.', $$CineG là chương trình dành cho thành viên Galaxy Cinema dưới 22 tuổi. Sau khi đăng nhập web hoặc ứng dụng, khách chọn phim, suất chiếu và ghế để nhận giá vé online từ 45.000đ; bắp nước online bắt đầu từ 59.000đ. Ưu đãi vé U22 online hiện chỉ áp dụng tại Galaxy CineO Coop Quang Trung. Khách cần đồng ý xuất trình giấy tờ tùy thân hợp lệ để xác minh năm sinh tại rạp.$$ , 'promotion', 'https://www.galaxycine.vn/khuyen-mai/nhap-hoi-cineg--dat-ve-online-di/', null),
  ('momo-hoan-2', 'MoMo Hoàn 2% Mỗi Thứ 3, 4, 5', 'Nhập MOMODAY để nhận voucher hoàn 2%, tối đa 50.000đ, khi thanh toán bắp nước bằng MoMo theo điều kiện chương trình.', $$Galaxy Cinema công bố ưu đãi hoàn 2% trên hóa đơn bắp nước, tối đa 50.000đ mỗi giao dịch, khi thanh toán bằng MoMo vào thứ Ba, thứ Tư hoặc thứ Năm. Hóa đơn tối thiểu 65.000đ; khách nhập mã MOMODAY trong mục Ưu đãi khi quét mã thanh toán. Mỗi khách nhận tối đa một voucher mỗi ngày và ba voucher mỗi tuần. Chương trình có thể kết thúc sớm khi hết ngân sách.$$ , 'promotion', 'https://www.galaxycine.vn/khuyen-mai/momo-hoan-2-moi-thu-3-4-5/', null),
  ('khai-truong-cine-plus-aeon-mall-ha-long', 'Khai Trương Galaxy Cine+ AEON Mall Hạ Long', 'Các hoạt động tặng quà khai trương tại Galaxy Cine+ AEON Mall Hạ Long có thời hạn đến tháng 12/2026 hoặc khi hết quà.', $$Galaxy Cine+ AEON Mall Hạ Long tổ chức nhiều hoạt động khai trương. Khách có thể nhận một lượt chơi đổi quà với hóa đơn từ 350.000đ trong thời gian chương trình đến 11/12/2026 hoặc khi hết quà. Thành viên mua vé và combo có Pepsi để trải nghiệm phòng chiếu còn có các quà tặng theo định dạng rạp đến 31/12/2026; một số quyền lợi yêu cầu e-voucher trong mục My Rewards. Các đợt photobooth và check-in có thời hạn ngắn hơn.$$ , 'promotion', 'https://www.galaxycine.vn/khuyen-mai/mung-khai-truong-galaxy-cine-aeon-mall-ha-long-mien-phi-nuoc--tang-qua-tan-gia/', '2027-01-01');

create temporary table galaxy_created_content (slug text primary key, content_id uuid not null) on commit drop;
with inserted_content as (
  insert into catalog.content_entries
    (kind, slug, version_group_id, locale, version, title, summary, body_markdown, category,
     source_owner, source_reference, valid_until, status)
  select 'article', seed.slug, gen_random_uuid(), 'vi', 1, seed.title, seed.summary, seed.body_markdown,
    seed.category, 'Galaxy Cinema', seed.source_reference, seed.valid_until, 'draft'
  from galaxy_content_seed seed
  returning id, slug
)
insert into galaxy_created_content (slug, content_id)
select slug, id from inserted_content;

insert into catalog.source_media_references
  (content_id, media_kind, source_url, source_page_url, source_owner, rights_status)
select content.content_id, 'cover',
  'https://www.galaxycine.vn/media/2026/1/12/1135_1768184239191.jpg',
  'https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/', 'Galaxy Cinema', 'reference_only'
from galaxy_created_content content where content.slug = 'happy-day';

insert into catalog.source_media_references
  (content_id, media_kind, source_url, source_page_url, source_owner, rights_status)
select content.content_id, 'cover',
  'https://www.galaxycine.vn/media/2026/11/9/nhap-hoi-cineg--dat-ve-online-di-1_1794232518982.jpg',
  'https://www.galaxycine.vn/khuyen-mai/nhap-hoi-cineg--dat-ve-online-di/', 'Galaxy Cinema', 'reference_only'
from galaxy_created_content content where content.slug = 'cineg-u22';

insert into catalog.source_media_references
  (content_id, media_kind, source_url, source_page_url, source_owner, rights_status, cloudinary_url)
select content.content_id, 'cover', media.source_url, media.source_page_url, media.source_owner,
  media.rights_status, media.cloudinary_url
from galaxy_created_content content
join galaxy_movie_sources source on source.slug = 'bo-sua-bay'
join catalog.source_media_references media on media.movie_id = source.source_id and media.media_kind = 'poster'
where content.slug = 'phim-hay-thang-112026-thang-phim-chua-lanh';

select set_config('cineverse.permission', 'catalog.content.review', true);
update catalog.content_entries set status = 'in_review', updated_at = clock_timestamp()
where id in (select content_id from galaxy_created_content);
select set_config('cineverse.permission', 'catalog.content.publish', true);
update catalog.content_entries set status = 'published', published_at = clock_timestamp(), updated_at = clock_timestamp()
where id in (select content_id from galaxy_created_content);

reset role;
commit;
