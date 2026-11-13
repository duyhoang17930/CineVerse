begin;

set local role cineverse_catalog_owner;
select set_config('cineverse.reason_code', 'galaxy-screen-content-import-2026-11-13', true);

-- Generated search vectors are not editorial changes. Excluding them lets an
-- otherwise immutable published movie be archived without changing content.
create or replace function catalog.protect_published_record()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Catalog records must be archived instead of deleted';
  end if;
  if old.status = 'archived' then
    raise exception 'Archived catalog records are immutable';
  end if;
  if old.status = 'published' then
    if new.status <> 'archived' then
      raise exception 'Published catalog records must be archived before replacement';
    end if;
    if (to_jsonb(old) - 'status' - 'updated_at' - 'search_document') is distinct from
       (to_jsonb(new) - 'status' - 'updated_at' - 'search_document') then
      raise exception 'Archiving a published record cannot change its content';
    end if;
  end if;
  return new;
end;
$$;

-- Retire entire film version groups when their latest published version has no
-- poster, landscape or trailer reference. Keep the records and audit history.
create temporary table galaxy_unillustrated_movie_groups on commit drop as
with latest as (
  select distinct on (movie.version_group_id)
    movie.id, movie.version_group_id, movie.status
  from catalog.movies movie
  where movie.locale = 'vi'
  order by movie.version_group_id, movie.version desc, movie.updated_at desc
)
select latest.version_group_id
from latest
where latest.status = 'published'
  and not exists (
    select 1 from catalog.source_media_references media
    where media.movie_id = latest.id and media.media_kind in ('poster', 'landscape', 'cover')
  )
  and not exists (
    select 1
    from catalog.movie_artworks artwork
    join catalog.media_assets asset on asset.id = artwork.asset_id
    where artwork.movie_id = latest.id
      and artwork.variant in ('poster', 'landscape', 'hero')
      and asset.rights_status = 'approved'
  )
  and not exists (
    select 1 from catalog.source_media_references media
    where media.movie_id = latest.id and media.media_kind = 'trailer'
  );

select set_config('cineverse.permission', 'catalog.content.archive', true);
update catalog.movies movie
set status = 'archived', updated_at = clock_timestamp()
where movie.status = 'published'
  and movie.version_group_id in (select version_group_id from galaxy_unillustrated_movie_groups);

select set_config('cineverse.permission', 'catalog.content.edit', true);
create temporary table galaxy_screen_content_seed (
  kind text not null,
  slug text not null,
  title text not null,
  summary text,
  body_markdown text not null,
  category text,
  source_reference text not null,
  effective_at timestamptz,
  primary key (kind, slug)
) on commit drop;

insert into galaxy_screen_content_seed
  (kind, slug, title, summary, body_markdown, category, source_reference, effective_at)
values
  ('service', 'home-introduction', 'Galaxy Cinema',
   'Giới thiệu hệ thống rạp, trải nghiệm điện ảnh và các dịch vụ của Galaxy Cinema.',
   $$Galaxy Cinema giới thiệu các phim đang chiếu và sắp chiếu, thông tin rạp, lịch chiếu, chương trình thành viên và ưu đãi trên website chính thức. Lịch chiếu và dịch vụ có thể thay đổi theo rạp và ngày.$$,
   'home', 'https://www.galaxycine.vn/ve-chung-toi/', null),
  ('service', 'app-download', 'Ứng dụng Galaxy Cinema',
   'Tra cứu lịch chiếu, chọn ghế và đặt vé qua ứng dụng Galaxy Cinema.',
   $$Ứng dụng Galaxy Cinema hỗ trợ tra cứu phim và lịch chiếu, đặt vé và quản lý thông tin thành viên. Tính năng và phương thức thanh toán đang áp dụng được hiển thị trên website hoặc ứng dụng chính thức.$$,
   'home', 'https://www.galaxycine.vn/download/', null),
  ('service', 'membership-intro', 'Thành viên Galaxy Cinema',
   'Quản lý tài khoản, điểm thưởng, voucher và quyền lợi thành viên từ trang tài khoản Galaxy Cinema.',
   $$Đăng nhập để xem thông tin tài khoản và quyền lợi thành viên. Quyền lợi, điều kiện sử dụng điểm và quà tặng có thể thay đổi; hãy kiểm tra thông tin hiện hành trong tài khoản và trên trang chính thức của Galaxy Cinema.$$,
   'membership', 'https://www.galaxycine.vn/khuyen-mai/uu-dai-thanh-vien-galaxy-cinema-2026/', null),
  ('service', 'contact-info', 'Liên hệ và góp ý',
   'Galaxy Cinema tiếp nhận hỗ trợ qua hotline và email.',
   $$Hotline: 19002224 (9:00–22:00 hằng ngày). Email hỗ trợ: hotro@galaxystudio.vn. Khi cần hỗ trợ giao dịch, vui lòng nêu tên, số điện thoại hoặc email đặt vé, phim, suất chiếu, cụm rạp, cổng thanh toán và số tiền giao dịch.$$,
   'support', 'https://www.galaxycine.vn/hoi-dap/', null),
  ('service', 'about', 'Về Galaxy Cinema',
   'Galaxy Cinema giới thiệu hệ thống rạp, phim, dịch vụ và chương trình thành viên.',
   $$Galaxy Cinema được thành lập năm 2003. Hệ thống giới thiệu phim Việt Nam và quốc tế, các cụm rạp cùng chương trình thành viên và ưu đãi. Thông tin số lượng rạp, dịch vụ và chương trình có thể thay đổi theo thời gian.$$,
   'about', 'https://www.galaxycine.vn/ve-chung-toi/', null),
  ('policy', 'terms', 'Thỏa thuận sử dụng',
   'Tóm tắt thông tin trên trang chính thức; vui lòng xem thỏa thuận hiện hành của Galaxy Cinema.',
   $$Khi sử dụng website hoặc dịch vụ Galaxy Cinema, khách hàng cần tuân thủ thỏa thuận sử dụng, cung cấp thông tin chính xác và kiểm tra lại lựa chọn trước khi xác nhận giao dịch. Đơn hàng và giao dịch chịu các điều kiện áp dụng tại thời điểm mua. Đây là phần giới thiệu; xem văn bản đầy đủ và hiện hành trên trang Galaxy Cinema.$$,
   null, 'https://www.galaxycine.vn/thoa-thuan-su-dung/', null),
  ('policy', 'operation', 'Quy chế hoạt động',
   'Tóm tắt quy chế hoạt động được Galaxy Cinema công bố.',
   $$Galaxy Cinema công bố quy chế hoạt động và các điều khoản áp dụng cho dịch vụ trên website. Quy định chi tiết có thể được cập nhật; vui lòng xem nội dung đầy đủ tại trang chính thức trước khi sử dụng dịch vụ.$$,
   null, 'https://www.galaxycine.vn/quy-che-hoat-dong/', null),
  ('policy', 'privacy', 'Chính sách bảo mật',
   'Galaxy Cinema mô tả việc thu thập, sử dụng, lưu trữ và chia sẻ thông tin thành viên trong chính sách bảo mật.',
   $$Chính sách bảo mật của Galaxy Cinema mô tả các loại thông tin có thể được thu thập khi đăng ký và sử dụng website hoặc ứng dụng; mục đích gồm duy trì tài khoản, đặt vé, hỗ trợ khách hàng, cá nhân hóa và bảo mật. Chính sách cũng nêu cách quản lý, lưu trữ và chia sẻ thông tin với nhân viên, đối tác hoặc nhà cung cấp dịch vụ khi cần cho hoạt động. Người dùng có thể truy cập trang chính thức để xem phạm vi, điều kiện và nội dung đầy đủ đang áp dụng.$$,
   null, 'https://www.galaxycine.vn/chinh-sach-bao-mat/', null),
  ('policy', 'membership-rules', 'Thể lệ thành viên Galaxy Cinema',
   'Thông tin thể lệ thành viên được lấy từ trang thành viên Galaxy Cinema.',
   $$Tài khoản thành viên được dùng để theo dõi giao dịch, điểm thưởng và quyền lợi. Việc xét hạng, thời hạn điểm và cách nhận hoặc sử dụng voucher tuân theo điều kiện đang hiển thị trong tài khoản và chương trình hiện hành. Hãy xem thông tin đầy đủ tại Galaxy Cinema trước khi đổi điểm hoặc sử dụng quà tặng.$$,
   null, 'https://www.galaxycine.vn/thanh-vien/%5Bid%5D/', null),
  ('policy', 'membership-benefits', 'Quyền lợi thành viên Galaxy Cinema',
   'Quyền lợi thành viên gồm các ưu đãi theo hạng và chương trình đang áp dụng.',
   $$Galaxy Cinema công bố quyền lợi theo hạng thành viên, gồm ưu đãi tích lũy và sử dụng điểm, voucher hoặc quà tặng theo chương trình. Điều kiện, số lượng và thời hạn sử dụng được ghi trong từng quyền lợi; vui lòng kiểm tra nội dung trên tài khoản thành viên và thông báo hiện hành.$$,
   null, 'https://www.galaxycine.vn/khuyen-mai/uu-dai-thanh-vien-galaxy-cinema-2026/', null),
  ('policy', 'membership-guide', 'Hướng dẫn thành viên Galaxy Cinema',
   'Hướng dẫn đăng nhập, kiểm tra quyền lợi và sử dụng điểm hoặc voucher.',
   $$Đăng nhập vào website hoặc ứng dụng Galaxy Cinema để xem giao dịch, điểm và voucher. Khi đặt vé online, đăng nhập trước khi mua để giao dịch đủ điều kiện được ghi nhận vào tài khoản. Đọc kỹ điều kiện và hạn dùng hiển thị với từng voucher trước khi áp dụng.$$,
   null, 'https://www.galaxycine.vn/thanh-vien/%5Bid%5D/', null),
  ('service', 'movie-list-now-intro', 'Phim đang chiếu',
   'Danh sách phim đang có suất chiếu tại Galaxy Cinema.',
   $$Phim đang chiếu và suất chiếu được cập nhật theo ngày, cụm rạp và tình trạng mở bán. Chọn một bộ phim để xem nội dung, thời lượng, phân loại và suất chiếu đang được công bố.$$,
   'movie-list', 'https://www.galaxycine.vn/lich-chieu/', null),
  ('service', 'movie-list-coming-intro', 'Phim sắp chiếu',
   'Danh sách phim Galaxy Cinema dự kiến phát hành trong thời gian tới.',
   $$Ngày phát hành và thông tin phim sắp chiếu có thể thay đổi. Hãy kiểm tra trang phim chính thức để xem thông tin cập nhật mới nhất.$$,
   'movie-list', 'https://www.galaxycine.vn/lich-chieu/', null),
  ('service', 'movie-list-imax-intro', 'Phim IMAX',
   'Các phim và thông tin trải nghiệm IMAX được Galaxy Cinema công bố.',
   $$Danh sách và suất chiếu IMAX phụ thuộc vào phim, cụm rạp và lịch phát hành. Kiểm tra lịch chiếu tại Galaxy Cinema để biết định dạng đang mở bán.$$,
   'movie-list', 'https://www.galaxycine.vn/lich-chieu/', null),
  ('service', 'gift-voucher', 'Gift Voucher',
   'Thông tin voucher quà tặng Galaxy Cinema.',
   $$Galaxy Cinema cung cấp thông tin về Gift Voucher trên website chính thức. Hãy xem trực tiếp trang nguồn để biết mệnh giá, cách mua, cách sử dụng và điều kiện hiện hành.$$,
   'sale-service', 'https://www.galaxycine.vn/binh-luan-phim/gift-voucher/', null),
  ('service', 'ticket-voucher', 'Ticket Voucher',
   'Voucher vé được quản lý trong tài khoản thành viên và sử dụng theo điều kiện đi kèm.',
   $$Đăng nhập website hoặc ứng dụng Galaxy Cinema, mở mục Khuyến mãi và chọn Ticket Voucher khi đặt vé. Mỗi voucher có điều kiện áp dụng và hạn sử dụng riêng; kiểm tra chi tiết trước khi thanh toán.$$,
   'sale-service', 'https://www.galaxycine.vn/hoi-dap/', null),
  ('service', 'group-tickets', 'Vé nhóm',
   'Dịch vụ vé nhóm của Galaxy Cinema dành cho các đoàn từ 100 người trở lên.',
   $$Galaxy Cinema nêu các quyền lợi về chỗ ngồi và mức giá cho nhóm đăng ký từ 100 người. Đặt dịch vụ qua kênh liên hệ được công bố trên trang Vé Nhóm. Với đoàn dưới 100 vé, trang nguồn hướng khách hàng đến quầy vé của cụm rạp.$$,
   'sale-service', 'https://www.galaxycine.vn/sale-and-service/ve-nhom/', null),
  ('service', 'boulevard-lounge', 'Boulevard Lounge',
   'Không gian phòng chờ cao cấp của Galaxy Cinema.',
   $$Boulevard Lounge là phòng chờ dành cho khách hàng tại một số cụm rạp Galaxy Cinema. Địa điểm và dịch vụ áp dụng theo từng rạp; xem trang nguồn để biết thông tin hiện hành.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/boulevard-lounge/', null),
  ('service', 'cinemunch-eatery', 'CineMunch Eatery',
   'Khu ẩm thực trong hệ thống Galaxy Cinema.',
   $$CineMunch Eatery là khu vực ẩm thực tại một số cụm rạp. Món ăn, giờ hoạt động và dịch vụ có thể khác nhau theo địa điểm.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/cinemunch-eatery/', null),
  ('service', 'cine-de-kids', 'Cine de Kids',
   'Phòng chiếu hướng đến trẻ em và gia đình tại Galaxy Cinema.',
   $$Cine de Kids là trải nghiệm phòng chiếu dành cho trẻ em và gia đình. Vui lòng kiểm tra cụm rạp có dịch vụ và điều kiện sử dụng trước khi đặt vé.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/cine-de-kids/', null),
  ('service', 'cine-de-play', 'Cine de Play',
   'Khu vui chơi dành cho trẻ em tại một số cụm rạp Galaxy Cinema.',
   $$Galaxy Cinema giới thiệu Cine de Play như một khu vui chơi cho trẻ em kết hợp với trải nghiệm tại rạp. Thông tin địa điểm và điều kiện sử dụng được công bố theo từng cụm rạp.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/galaxy-ha-noi-center/', null),
  ('service', 'didim-playground', 'DIDIM Playground',
   'Trải nghiệm công nghệ tương tác dành cho gia đình tại một số cụm rạp.',
   $$DIDIM Playground là tiện ích tương tác được giới thiệu tại Galaxy CineX Hanoi Centre. Vui lòng kiểm tra trang cụm rạp để biết khu vực và thông tin sử dụng hiện hành.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/galaxy-ha-noi-center/', null),
  ('service', 'parc-mall', 'Galaxy Cine+ Parc Mall',
   'Cụm rạp Galaxy Cine+ tại Parc Mall.',
   $$Galaxy Cine+ Parc Mall là một địa điểm trong hệ thống Galaxy Cinema. Trang nguồn cung cấp thông tin cụm rạp và các tiện ích hiện có.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/galaxy-parc-mall/', null),
  ('service', 'laurus', 'LAURUS',
   'Phòng chiếu cao cấp với máy chiếu Laser, âm thanh Dolby 7.1 và dịch vụ tại ghế.',
   $$Galaxy Cinema mô tả LAURUS với thiết kế tối giản, máy chiếu Laser và âm thanh Dolby 7.1. Quyền lợi được giới thiệu gồm check-in ưu tiên, ghế da nhiều chế độ, chăn và phục vụ ẩm thực tại chỗ. Tình trạng phòng chiếu phụ thuộc vào cụm rạp.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/laurus/', null),
  ('service', 'lagom', 'LAGOM',
   'Trải nghiệm phòng chiếu LAGOM tại Galaxy Cinema.',
   $$LAGOM là một trong các định dạng phòng chiếu đặc biệt được Galaxy Cinema giới thiệu. Cụm rạp áp dụng và tiện ích có thể thay đổi; xem thông tin chính thức để kiểm tra địa điểm.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/lagom/', null),
  ('service', 'romantico', 'Romántico',
   'Phòng chiếu dành cho các cặp đôi tại một số cụm rạp Galaxy Cinema.',
   $$Romántico là định dạng phòng chiếu đặc biệt được Galaxy Cinema giới thiệu cho trải nghiệm xem phim dành cho các cặp đôi. Kiểm tra cụm rạp và suất chiếu trước khi đặt vé.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/romantico/', null),
  ('service', 'aqualis', 'Aqualis',
   'Trải nghiệm phòng chiếu Aqualis tại Galaxy Cinema.',
   $$Aqualis là một trong các định dạng phòng chiếu đặc biệt được Galaxy Cinema giới thiệu. Thông tin tiện ích và địa điểm có thể thay đổi theo cụm rạp.$$,
   'experience', 'https://www.galaxycine.vn/rap-gia-ve/premium-hall/aqualis/', null),
  ('faq', 'birthday-gift', 'Làm sao để sử dụng quà tặng tháng sinh nhật?',
   null, $$Quà sinh nhật được cập nhật vào tài khoản trong tháng sinh nhật. Điều kiện gồm có ít nhất một giao dịch vé hoặc bắp nước có phát sinh chi tiêu trong 12 tháng gần nhất. Vé có thể dùng tại rạp hoặc online theo hướng dẫn của voucher; combo được nhận tại quầy bắp nước. Quà có hạn dùng trong tháng sinh nhật.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('faq', 'tier-gift', 'Làm thế nào để sử dụng quà tặng hạng thành viên?',
   null, $$Quà tặng vé 2D được cập nhật khi tài khoản đạt hoặc duy trì hạng theo điều kiện chương trình. Có thể đổi tại rạp bằng mã barcode hoặc áp dụng online qua mục Ticket Voucher. Vé có hạn sử dụng và các điều kiện loại trừ; hãy xem thông tin trên từng voucher.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('faq', 'group-booking', 'Tôi có thể dùng tài khoản thành viên để mua vé nhóm không?',
   null, $$Chính sách thành viên dành cho khách cá nhân và không áp dụng cho chính sách Co-Sales. Với dịch vụ vé nhóm, vui lòng liên hệ theo hướng dẫn trên trang Vé Nhóm của Galaxy Cinema.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('faq', 'online-booking', 'Làm sao để đặt vé online?',
   null, $$Đăng nhập tài khoản Galaxy Cinema, chọn phim, rạp, suất chiếu, số ghế (tối đa 8 ghế một giao dịch), rồi chọn phương thức thanh toán. Nếu sau 15–20 phút chưa nhận xác nhận qua điện thoại hoặc email, liên hệ hotline 19002224 hoặc hotro@galaxystudio.vn và cung cấp thông tin giao dịch.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('faq', 'complaint', 'Làm sao để khiếu nại hoặc góp ý với Galaxy Cinema?',
   null, $$Gọi hotline 19002224, gửi email hotro@galaxystudio.vn hoặc nhắn tin trang Facebook chính thức facebook.com/galaxycine.vn.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('faq', 'charged-no-ticket', 'Đã bị trừ tiền nhưng chưa nhận mã đặt vé thì phải làm sao?',
   null, $$Liên hệ hotline 19002224 hoặc trang Facebook chính thức của Galaxy Cinema. Chuẩn bị thông tin tài khoản đặt vé, phim, suất chiếu, cụm rạp, cổng thanh toán và số tiền để được hỗ trợ tra soát. Thời gian hoàn tiền tùy phương thức thanh toán và ngân hàng.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('faq', 'cancel-ticket', 'Có thể hủy hoặc đổi thông tin vé đã mua online không?',
   null, $$Theo hướng dẫn Galaxy Cinema, vé đã mua thành công không thể hủy hoặc thay đổi thông tin. Nếu đặt nhầm suất và không thể tham dự, mang mã đặt vé đến rạp trước giờ chiếu để hỏi Ban quản lý về hỗ trợ.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('faq', 'ticket-prices', 'Giá vé trên website áp dụng cho những đối tượng nào?',
   null, $$Giá vé khác nhau theo cụm rạp; chọn rạp để xem mức giá tương ứng. Khi mua online, hệ thống hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Giá U22 và trẻ em cần xác minh giấy tờ hoặc chiều cao nên áp dụng trực tiếp tại rạp.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('faq', 'online-stars', 'Mua vé online có được tích điểm không?',
   null, $$Đăng nhập tài khoản thành viên Galaxy Cinema khi mua trên website hoặc ứng dụng Galaxy Cinema để giao dịch đủ điều kiện được ghi nhận điểm. Giao dịch trên nền tảng bên thứ ba không được cộng điểm vào tài khoản Galaxy theo hướng dẫn hiện hành.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('faq', 'merge-stars', 'Có thể gộp điểm Star từ nhiều tài khoản không?',
   null, $$Điểm Star của các tài khoản thành viên không được gộp vào một tài khoản khác.$$,
   null, 'https://www.galaxycine.vn/hoi-dap/', null),
  ('service', 'career-aeon-ha-long', '[Galaxy Cinema Aeon Mall Hạ Long] Nhân viên phục vụ khách hàng – Bán thời gian',
   'Quảng Ninh · Part-time · Dịch vụ khách hàng', $$Vị trí bán thời gian tại Galaxy Cinema Aeon Mall Hạ Long. Công việc phục vụ khách hàng trong hoạt động bán vé, bắp nước và hỗ trợ khách tại rạp. Thông tin yêu cầu và ứng tuyển được đăng trên trang tuyển dụng chính thức.$$,
   'career', 'https://www.galaxycine.vn/tuyen-dung/', null),
  ('service', 'career-vincom-dan-phuong', '[Galaxy Cinema Vincom Đan Phượng] Nhân viên phục vụ khách hàng – Bán thời gian',
   'Hà Nội · Part-time · Dịch vụ khách hàng', $$Vị trí bán thời gian tại Galaxy Cinema Vincom Đan Phượng. Công việc phục vụ khách hàng trong hoạt động bán vé, bắp nước và hỗ trợ khách tại rạp. Thông tin yêu cầu và ứng tuyển được đăng trên trang tuyển dụng chính thức.$$,
   'career', 'https://www.galaxycine.vn/tuyen-dung/', null),
  ('service', 'career-cineo-go-ben-tre', '[Galaxy CineO Go! Bến Tre] Nhân viên phục vụ khách hàng – Part-time',
   'Bến Tre · Part-time · Dịch vụ khách hàng', $$Vị trí bán thời gian tại Galaxy CineO Go! Bến Tre. Công việc phục vụ khách hàng trong hoạt động bán vé, bắp nước và hỗ trợ khách tại rạp. Thông tin yêu cầu và ứng tuyển được đăng trên trang tuyển dụng chính thức.$$,
   'career', 'https://www.galaxycine.vn/tuyen-dung/', null),
  ('service', 'career-cinex-hanoi-centre', '[Galaxy CineX Hanoi Centre] Nhân viên phục vụ khách hàng – Part-time',
   'Hà Nội · Part-time · Dịch vụ khách hàng', $$Vị trí bán thời gian tại Galaxy CineX Hanoi Centre. Công việc phục vụ khách hàng trong hoạt động bán vé, bắp nước và hỗ trợ khách tại rạp. Thông tin yêu cầu và ứng tuyển được đăng trên trang tuyển dụng chính thức.$$,
   'career', 'https://www.galaxycine.vn/tuyen-dung/', null),
  ('service', 'career-hanoi-commis', 'Nhân viên phụ bếp (Commis) – Galaxy Hanoi Centre',
   'Hà Nội · Full-time · Bếp', $$Vị trí Commis tại Galaxy Hanoi Centre. Nhiệm vụ gồm sơ chế, bảo quản nguyên liệu, chuẩn bị cho bếp và tuân thủ hướng dẫn vệ sinh an toàn thực phẩm. Trang tuyển dụng nêu yêu cầu chuyên môn bếp và làm việc theo ca.$$,
   'career', 'https://www.galaxycine.vn/tuyen-dung/', null),
  ('service', 'career-hanoi-demi-chef', 'Phụ bếp chính (Demi Chef) – Galaxy Hanoi Centre',
   'Hà Nội · Full-time · Bếp', $$Vị trí Demi Chef tại Galaxy Hanoi Centre. Công việc gồm chế biến theo định lượng, chuẩn bị và kiểm kê nguyên vật liệu, tuân thủ vệ sinh an toàn thực phẩm và hỗ trợ hướng dẫn nhân viên phụ bếp. Chi tiết yêu cầu và ca làm việc xem tại trang tuyển dụng.$$,
   'career', 'https://www.galaxycine.vn/tuyen-dung/', null),
  ('service', 'career-hanoi-chef-de-partie', 'Bếp chính (Chef de Partie) – Galaxy Hanoi Centre',
   'Hà Nội · Full-time · Bếp', $$Vị trí Chef de Partie tại Galaxy Hanoi Centre. Công việc gồm chế biến món theo tiêu chuẩn, chuẩn bị nguyên liệu, kiểm tra hàng hóa và phân bổ công việc trong bếp. Chi tiết kinh nghiệm, yêu cầu và ca làm việc xem tại trang tuyển dụng.$$,
   'career', 'https://www.galaxycine.vn/tuyen-dung/', null);

create temporary table galaxy_created_screen_content (kind text, slug text, content_id uuid, primary key (kind, slug)) on commit drop;
with inserted as (
  insert into catalog.content_entries
    (kind, slug, locale, version, title, summary, body_markdown, category,
     source_owner, source_reference, effective_at, status)
  select seed.kind, seed.slug, 'vi', 1, seed.title, seed.summary, seed.body_markdown,
    seed.category, 'Galaxy Cinema', seed.source_reference, seed.effective_at, 'draft'
  from galaxy_screen_content_seed seed
  returning id, kind, slug
)
insert into galaxy_created_screen_content (kind, slug, content_id)
select kind, slug, id from inserted;

select set_config('cineverse.permission', 'catalog.content.review', true);
update catalog.content_entries entry
set status = 'in_review', updated_at = clock_timestamp()
where entry.id in (select content_id from galaxy_created_screen_content);

select set_config('cineverse.permission', 'catalog.content.publish', true);
update catalog.content_entries entry
set status = 'published', published_at = clock_timestamp(), updated_at = clock_timestamp()
where entry.id in (select content_id from galaxy_created_screen_content);

reset role;
commit;
