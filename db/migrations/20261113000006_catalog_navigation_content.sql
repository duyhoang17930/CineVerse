begin;

set local role cineverse_catalog_owner;
select set_config('cineverse.permission', 'catalog.content.edit', true);
select set_config('cineverse.reason_code', 'galaxy-site-navigation-import', true);

create temporary table galaxy_navigation_seed (
  slug text primary key,
  title text not null,
  group_title text not null,
  path text not null,
  category text not null default 'navigation'
) on commit drop;

insert into galaxy_navigation_seed (slug, title, group_title, path) values
  ('navigation-01-movies-now', 'Đang chiếu', 'Phim', '/movies/now-showing'),
  ('navigation-02-movies-coming', 'Sắp chiếu', 'Phim', '/movies/coming-soon'),
  ('navigation-03-movies-imax', 'Phim IMAX', 'Phim', '/movies/imax'),
  ('navigation-04-cinetag-movie-verse', 'Movie-verse', 'CineTag#', '/cinetag/movie-verse'),
  ('navigation-05-cinetag-fan-wibu', 'Fan Wibu', 'CineTag#', '/cinetag/fan-wibu'),
  ('navigation-06-cinetag-inner-child', 'Inner Child', 'CineTag#', '/cinetag/inner-child'),
  ('navigation-07-cinetag-yolo', '#Yolo', 'CineTag#', '/cinetag/yolo'),
  ('navigation-08-cinetag-he-da-sac', 'Hè Đa Sắc', 'CineTag#', '/cinetag/he-da-sac'),
  ('navigation-09-library', 'Thư viện điện ảnh', 'Góc điện ảnh', '/movies/library'),
  ('navigation-10-actors', 'Diễn viên', 'Góc điện ảnh', '/people/actors'),
  ('navigation-11-directors', 'Đạo diễn', 'Góc điện ảnh', '/people/directors'),
  ('navigation-12-reviews', 'Bình luận phim', 'Góc điện ảnh', '/reviews'),
  ('navigation-13-blog', 'Blog điện ảnh', 'Góc điện ảnh', '/blog'),
  ('navigation-14-monthly', 'Phim hay tháng', 'Góc điện ảnh', '/movies/monthly'),
  ('navigation-15-promotions', 'Ưu đãi', 'Sự kiện', '/promotions'),
  ('navigation-16-membership', 'Thành viên', 'Sự kiện', '/membership/rules'),
  ('navigation-17-cinema-directory', 'Hệ thống rạp', 'Rạp/Giá vé', '/cinemas'),
  ('navigation-18-u22', 'Giá vé U22', 'Rạp/Giá vé', '/ticket-prices/u22'),
  ('navigation-19-imax-prices', 'Phim IMAX', 'Rạp/Giá vé', '/ticket-prices/imax'),
  ('navigation-20-sale-service', 'Sale & Service', 'Rạp/Giá vé', '/services'),
  ('navigation-21-careers', 'Tuyển dụng', 'Rạp/Giá vé', '/careers'),
  ('navigation-22-special-cinemas', 'Rạp đặc biệt', 'Rạp đặc biệt', '/special-cinemas'),
  ('navigation-23-parc-mall', 'Galaxy Parc Mall', 'Rạp đặc biệt', '/amenities/parc-mall'),
  ('navigation-24-boulevard-lounge', 'Boulevard Lounge', 'Rạp đặc biệt', '/amenities/boulevard-lounge'),
  ('navigation-25-cine-de-play', 'Cine de Play', 'Rạp đặc biệt', '/amenities/cine-de-play'),
  ('navigation-26-cinemunch-eatery', 'CineMunch Eatery', 'Rạp đặc biệt', '/amenities/cinemunch-eatery'),
  ('navigation-27-didim-playground', 'DIDIM Playground', 'Rạp đặc biệt', '/amenities/didim-playground'),
  ('navigation-28-support', 'Giải đáp', 'Hỗ trợ', '/support'),
  ('navigation-29-feedback', 'Góp ý', 'Hỗ trợ', '/feedback');

insert into galaxy_navigation_seed (slug, title, group_title, path, category) values
  ('footer-01-about', 'Về chúng tôi', 'Giới thiệu', '/about', 'footer-navigation'),
  ('footer-02-terms', 'Thỏa thuận sử dụng', 'Giới thiệu', '/legal/terms', 'footer-navigation'),
  ('footer-03-operation', 'Quy chế hoạt động', 'Giới thiệu', '/legal/operation', 'footer-navigation'),
  ('footer-04-privacy', 'Chính sách bảo mật', 'Giới thiệu', '/legal/privacy', 'footer-navigation'),
  ('footer-05-library', 'Thể loại phim', 'Góc điện ảnh', '/movies/library', 'footer-navigation'),
  ('footer-06-reviews', 'Bình luận phim', 'Góc điện ảnh', '/reviews', 'footer-navigation'),
  ('footer-07-blog', 'Blog điện ảnh', 'Góc điện ảnh', '/blog', 'footer-navigation'),
  ('footer-08-monthly', 'Phim hay tháng', 'Góc điện ảnh', '/movies/monthly', 'footer-navigation'),
  ('footer-09-imax', 'Phim IMAX', 'Góc điện ảnh', '/movies/imax', 'footer-navigation'),
  ('footer-10-feedback', 'Góp ý', 'Hỗ trợ', '/feedback', 'footer-navigation'),
  ('footer-11-services', 'Sale & Services', 'Hỗ trợ', '/services', 'footer-navigation'),
  ('footer-12-cinemas', 'Rạp / Giá vé', 'Hỗ trợ', '/cinemas', 'footer-navigation'),
  ('footer-13-careers', 'Tuyển dụng', 'Hỗ trợ', '/careers', 'footer-navigation'),
  ('footer-14-faq', 'FAQ', 'Hỗ trợ', '/support', 'footer-navigation'),
  ('footer-company-info', 'Công ty Cổ phần Phim Thiên Ngân', '',
   'MST: 0101595681\n\n3/9 Võ Văn Tần, Phường Xuân Hòa, Thành phố Hồ Chí Minh, Việt Nam\n\nĐiện thoại: 028.39.333.303 · Hotline: 19002224 (9:00–22:00)\n\nEmail: hotro@galaxystudio.vn', 'footer-company'),
  ('footer-social-facebook', 'Facebook', '', 'https://www.facebook.com/galaxycine', 'footer-social'),
  ('footer-social-youtube', 'YouTube', '', 'https://www.youtube.com/@GalaxyCinema', 'footer-social'),
  ('footer-social-instagram', 'Instagram', '', 'https://www.instagram.com/galaxycinema', 'footer-social');

create temporary table galaxy_created_navigation (content_id uuid primary key) on commit drop;
with inserted as (
  insert into catalog.content_entries
    (kind, slug, locale, version, title, summary, body_markdown, category,
     source_owner, source_reference, status)
  select 'service', seed.slug, 'vi', 1, seed.title, nullif(seed.group_title, ''), seed.path,
    seed.category, 'Galaxy Cinema', 'https://www.galaxycine.vn/', 'draft'
  from galaxy_navigation_seed seed
  returning id
)
insert into galaxy_created_navigation (content_id)
select id from inserted;

select set_config('cineverse.permission', 'catalog.content.review', true);
update catalog.content_entries entry
set status = 'in_review', updated_at = clock_timestamp()
where entry.id in (select content_id from galaxy_created_navigation);

select set_config('cineverse.permission', 'catalog.content.publish', true);
update catalog.content_entries entry
set status = 'published', published_at = clock_timestamp(), updated_at = clock_timestamp()
where entry.id in (select content_id from galaxy_created_navigation);

reset role;
commit;
