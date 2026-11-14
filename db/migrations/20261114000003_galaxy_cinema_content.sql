-- Generated from db/imports/galaxy-cinemas-2026-11-14.json. Review sources and limitations there.
begin;
set local role cineverse_catalog_owner;
select set_config('cineverse.reason_code', 'galaxy-cinema-import-2026-11-14', true);
create temporary table imported_content (slug text,title text,summary text,body text,category text,source_url text) on commit drop;
insert into imported_content values ('cinema-info-nguyen-du','Galaxy Cinema Nguyễn Du','Hoạt động từ 20/05/2005, đây là cụm rạp đầu tiên của Galaxy. Nguồn giới thiệu 5 phòng chiếu, gồm 1 phòng 3D và 4 phòng 2D, tổng cộng hơn 1.000 chỗ; có bãi đỗ xe và khu cà phê ngoài trời.','Hoạt động từ 20/05/2005, đây là cụm rạp đầu tiên của Galaxy. Nguồn giới thiệu 5 phòng chiếu, gồm 1 phòng 3D và 4 phòng 2D, tổng cộng hơn 1.000 chỗ; có bãi đỗ xe và khu cà phê ngoài trời.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-nguyen-du/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-nguyen-du/'),
('cinema-prices-nguyen-du','Giá vé - Galaxy Cinema Nguyễn Du','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-nguyen-du/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-cinex-thiso-mall-sala','Galaxy CineX Thiso Mall Sala','Cụm CineX trong khu đô thị Sala có phòng IMAX with Laser với âm thanh 12 kênh. Trang rạp đặc biệt giới thiệu các phòng VIP Lagom, Laurus, phòng chờ Boulevard Lounge và ẩm thực tại ghế.','Cụm CineX trong khu đô thị Sala có phòng IMAX with Laser với âm thanh 12 kênh. Trang rạp đặc biệt giới thiệu các phòng VIP Lagom, Laurus, phòng chờ Boulevard Lounge và ẩm thực tại ghế.

Tiện ích được công bố: IMAX with Laser · LAGOM · LAURUS · Boulevard Lounge · CineMunch Eatery.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-sala/
https://www.galaxycine.vn/rap-gia-ve/premium-hall/galaxy-thiso-sala/

Đối chiếu ngày 2026-11-14.','cinema-special','https://www.galaxycine.vn/rap-gia-ve/galaxy-sala/'),
('cinema-prices-cinex-thiso-mall-sala','Giá vé - Galaxy CineX Thiso Mall Sala','Giá tham khảo Happy Day: 70.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 70.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-sala/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-aeon-mall-thanh-khe','Galaxy CineX AEON Mall Thanh Khê','Cụm CineX lấy cảm hứng từ cảng Đà Nẵng, được giới thiệu đón khách từ 01/07/2026. Các trải nghiệm gồm Dolby Vision và Dolby Atmos, phòng Haatopia, Cine de Kids, X-Harbor và khu vui chơi gia đình.','Cụm CineX lấy cảm hứng từ cảng Đà Nẵng, được giới thiệu đón khách từ 01/07/2026. Các trải nghiệm gồm Dolby Vision và Dolby Atmos, phòng Haatopia, Cine de Kids, X-Harbor và khu vui chơi gia đình.

Tiện ích được công bố: Dolby Vision · Dolby Atmos · Haatopia · Cine de Kids · X-Harbor · Boulevard Lounge · CineMunch Eatery · Cine de Play · DIDIM Playground.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-cinex-aeon-mall-thanh-khe/

Đối chiếu ngày 2026-11-14.','cinema-special','https://www.galaxycine.vn/rap-gia-ve/galaxy-cinex-aeon-mall-thanh-khe/'),
('cinema-prices-aeon-mall-thanh-khe','Giá vé - Galaxy CineX AEON Mall Thanh Khê','Giá tham khảo Happy Day: 70.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 70.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-cinex-aeon-mall-thanh-khe/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-cineo-go-an-lac','Galaxy CineO GO! An Lạc','Thiết kế gợi hình ảnh Bến xe miền Tây. Cụm rạp có 5 phòng chiếu sử dụng máy chiếu Laser, ghế ngồi êm và hệ thống điều hòa tiết kiệm năng lượng.','Thiết kế gợi hình ảnh Bến xe miền Tây. Cụm rạp có 5 phòng chiếu sử dụng máy chiếu Laser, ghế ngồi êm và hệ thống điều hòa tiết kiệm năng lượng.

Tiện ích được công bố: Máy chiếu Laser.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-cineo-go-an-lac/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-cineo-go-an-lac/'),
('cinema-prices-cineo-go-an-lac','Giá vé - Galaxy CineO GO! An Lạc','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-cineo-go-an-lac/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-quang-trung','Galaxy CineO Coop Quang Trung','Nằm trong tổ hợp mua sắm và ăn uống Co.opmart Quang Trung. Nguồn giới thiệu 7 phòng chiếu với hơn 1.000 chỗ, hình ảnh Digital và âm thanh Dolby 7.1.','Nằm trong tổ hợp mua sắm và ăn uống Co.opmart Quang Trung. Nguồn giới thiệu 7 phòng chiếu với hơn 1.000 chỗ, hình ảnh Digital và âm thanh Dolby 7.1.

Tiện ích được công bố: Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-quang-trung/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-quang-trung/'),
('cinema-prices-quang-trung','Giá vé - Galaxy CineO Coop Quang Trung','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-quang-trung/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-parc-mall','Galaxy Cine+ Parc Mall','Không gian lấy cảm hứng từ công viên với 7 phòng chiếu và gần 1.000 ghế bọc da. Nguồn giới thiệu máy chiếu Laser, Dolby 7.1, phòng gia đình Cine de Kids, khu Cine de Play và CineMunch Eatery; mở cửa từ 04/09/2024.','Không gian lấy cảm hứng từ công viên với 7 phòng chiếu và gần 1.000 ghế bọc da. Nguồn giới thiệu máy chiếu Laser, Dolby 7.1, phòng gia đình Cine de Kids, khu Cine de Play và CineMunch Eatery; mở cửa từ 04/09/2024.

Tiện ích được công bố: Máy chiếu Laser · Âm thanh Dolby 7.1 · Cine de Kids · Cine de Play · CineMunch Eatery.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-parc-mall-q8/

Đối chiếu ngày 2026-11-14.','cinema-special','https://www.galaxycine.vn/rap-gia-ve/galaxy-parc-mall-q8/'),
('cinema-prices-parc-mall','Giá vé - Galaxy Cine+ Parc Mall','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-parc-mall-q8/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-thiso-phan-huy-ich','Galaxy Cine+ Thiso Mall Phan Huy Ích','Mở cửa từ 25/04/2025, cụm rạp có 6 phòng chiếu, máy chiếu Laser và ghế da. Không gian gợi đường tàu Metro; có Cine de Kids, Cine de Play và khu ẩm thực CineMunch.','Mở cửa từ 25/04/2025, cụm rạp có 6 phòng chiếu, máy chiếu Laser và ghế da. Không gian gợi đường tàu Metro; có Cine de Kids, Cine de Play và khu ẩm thực CineMunch.

Tiện ích được công bố: Máy chiếu Laser · Cine de Kids · Cine de Play · CineMunch Eatery.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-thiso-phan-huy-ich/

Đối chiếu ngày 2026-11-14.','cinema-special','https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-thiso-phan-huy-ich/'),
('cinema-prices-thiso-phan-huy-ich','Giá vé - Galaxy Cine+ Thiso Mall Phan Huy Ích','Giá tham khảo Happy Day: 65.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 65.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-thiso-phan-huy-ich/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-kinh-duong-vuong','Galaxy Cinema Kinh Dương Vương','Khai trương năm 2013 với 7 phòng chiếu. Trang nguồn giới thiệu hệ thống hình ảnh Digital, trình chiếu 3D và âm thanh Dolby 7.1.','Khai trương năm 2013 với 7 phòng chiếu. Trang nguồn giới thiệu hệ thống hình ảnh Digital, trình chiếu 3D và âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-kinh-duong-vuong/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-kinh-duong-vuong/'),
('cinema-prices-kinh-duong-vuong','Giá vé - Galaxy Cinema Kinh Dương Vương','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-kinh-duong-vuong/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-tan-binh','Galaxy Cinema Tân Bình','Còn được biết đến với tên Galaxy Nguyễn Hồng Đào. Cụm rạp rộng hơn 3.000 m² có 5 phòng chiếu 2D/3D và âm thanh Dolby 7.1.','Còn được biết đến với tên Galaxy Nguyễn Hồng Đào. Cụm rạp rộng hơn 3.000 m² có 5 phòng chiếu 2D/3D và âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-tan-binh/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-tan-binh/'),
('cinema-prices-tan-binh','Giá vé - Galaxy Cinema Tân Bình','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-tan-binh/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-trung-chanh','Galaxy Cinema Trung Chánh','Nằm tại Trung tâm văn hóa Quận 12, phục vụ khu vực Trung Chánh, Hóc Môn và lân cận. Trang nguồn giới thiệu trình chiếu 2D/3D và âm thanh Dolby 7.1.','Nằm tại Trung tâm văn hóa Quận 12, phục vụ khu vực Trung Chánh, Hóc Môn và lân cận. Trang nguồn giới thiệu trình chiếu 2D/3D và âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-trung-chanh/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-trung-chanh/'),
('cinema-prices-trung-chanh','Giá vé - Galaxy Cinema Trung Chánh','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-trung-chanh/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-nguyen-van-qua','Galaxy Cinema Nguyễn Văn Quá','Cụm rạp gần cầu Chợ Cầu có 7 phòng chiếu, hỗ trợ 2D và 3D cùng âm thanh Dolby 7.1.','Cụm rạp gần cầu Chợ Cầu có 7 phòng chiếu, hỗ trợ 2D và 3D cùng âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-nguyen-van-qua/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-nguyen-van-qua/'),
('cinema-prices-nguyen-van-qua','Giá vé - Galaxy Cinema Nguyễn Văn Quá','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-nguyen-van-qua/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-truong-chinh','Galaxy Cinema Coop Trường Chinh','Thiết kế theo ý tưởng Movie Station với không gian nhà ga, toa tàu và khu check-in. Cụm rạp có 6 phòng chiếu với hệ thống âm thanh Dolby 7.1.','Thiết kế theo ý tưởng Movie Station với không gian nhà ga, toa tàu và khu check-in. Cụm rạp có 6 phòng chiếu với hệ thống âm thanh Dolby 7.1.

Tiện ích được công bố: Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-truong-chinh/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-truong-chinh/'),
('cinema-prices-truong-chinh','Giá vé - Galaxy Cinema Coop Trường Chinh','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-truong-chinh/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-linh-trung','Galaxy Cinema Co.opXtra Linh Trung','Ra mắt ngày 10/01/2020 tại Co.opXtra Linh Trung. Trang nguồn giới thiệu 5 phòng chiếu, gần 700 ghế và âm thanh Dolby 7.1.','Ra mắt ngày 10/01/2020 tại Co.opXtra Linh Trung. Trang nguồn giới thiệu 5 phòng chiếu, gần 700 ghế và âm thanh Dolby 7.1.

Tiện ích được công bố: Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-linh-trung/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-linh-trung/'),
('cinema-prices-linh-trung','Giá vé - Galaxy Cinema Co.opXtra Linh Trung','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-linh-trung/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-huynh-tan-phat','Galaxy Cinema Coop Huỳnh Tấn Phát','Cụm rạp tại Co.opmart Huỳnh Tấn Phát hỗ trợ định dạng 2D/3D và âm thanh Dolby 7.1, phục vụ khu vực phía nam thành phố và Nhà Bè.','Cụm rạp tại Co.opmart Huỳnh Tấn Phát hỗ trợ định dạng 2D/3D và âm thanh Dolby 7.1, phục vụ khu vực phía nam thành phố và Nhà Bè.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-huynh-tan-phat/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-huynh-tan-phat/'),
('cinema-prices-huynh-tan-phat','Giá vé - Galaxy Cinema Coop Huỳnh Tấn Phát','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-huynh-tan-phat/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-gold-coast-nha-trang','Galaxy Cine+ Gold Coast Nha Trang','Mở cửa từ 25/04/2025 với 5 phòng chiếu sử dụng Laser. Không gian lấy cảm hứng từ đại dương; có Cine de Kids, Cine de Play và CineMunch. Trang rạp đặc biệt còn liệt kê DIDIM Playground.','Mở cửa từ 25/04/2025 với 5 phòng chiếu sử dụng Laser. Không gian lấy cảm hứng từ đại dương; có Cine de Kids, Cine de Play và CineMunch. Trang rạp đặc biệt còn liệt kê DIDIM Playground.

Tiện ích được công bố: Máy chiếu Laser · Cine de Kids · Cine de Play · CineMunch Eatery · DIDIM Playground.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-gold-coast-nha-trang/
https://www.galaxycine.vn/rap-gia-ve/premium-hall/galaxy-gold-coast-nha-trang/

Đối chiếu ngày 2026-11-14.','cinema-special','https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-gold-coast-nha-trang/'),
('cinema-prices-gold-coast-nha-trang','Giá vé - Galaxy Cine+ Gold Coast Nha Trang','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-gold-coast-nha-trang/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-vincom-vinh','Galaxy Cine+ Vincom Vinh','Cụm rạp thứ hai của Galaxy tại Vinh, mở cửa từ 19/12/2025. Có 5 phòng chiếu, ghế da, Cine de Kids, Cine de Play, DIDIM Playground và khu ẩm thực; thiết kế lấy cảm hứng từ lịch sử xứ Nghệ.','Cụm rạp thứ hai của Galaxy tại Vinh, mở cửa từ 19/12/2025. Có 5 phòng chiếu, ghế da, Cine de Kids, Cine de Play, DIDIM Playground và khu ẩm thực; thiết kế lấy cảm hứng từ lịch sử xứ Nghệ.

Tiện ích được công bố: Máy chiếu Laser · Cine de Kids · Cine de Play · DIDIM Playground · CineMunch Eatery.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-vincom-plaza-vinh/

Đối chiếu ngày 2026-11-14.','cinema-special','https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-vincom-plaza-vinh/'),
('cinema-prices-vincom-vinh','Giá vé - Galaxy Cine+ Vincom Vinh','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-vincom-plaza-vinh/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-aeon-hue','Galaxy Cinema AEON Mall Huế','Thiết kế kết hợp cảm hứng kiến trúc cung đình với trang thiết bị hiện đại. Trang nguồn giới thiệu 6 phòng chiếu, 755 ghế, máy chiếu Laser và Dolby 7.1; có phòng gia đình, khu vui chơi và ẩm thực.','Thiết kế kết hợp cảm hứng kiến trúc cung đình với trang thiết bị hiện đại. Trang nguồn giới thiệu 6 phòng chiếu, 755 ghế, máy chiếu Laser và Dolby 7.1; có phòng gia đình, khu vui chơi và ẩm thực.

Tiện ích được công bố: Máy chiếu Laser · Âm thanh Dolby 7.1 · Cine de Kids · Cine de Play · CineMunch Eatery.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-aeon-hue/

Đối chiếu ngày 2026-11-14.','cinema-special','https://www.galaxycine.vn/rap-gia-ve/galaxy-aeon-hue/'),
('cinema-prices-aeon-hue','Giá vé - Galaxy Cinema AEON Mall Huế','Giá tham khảo Happy Day: 45.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 45.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-aeon-hue/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-nha-trang-center','Galaxy Cinema Nha Trang Center','Gần biển với lối tiếp cận từ Trần Phú và Lý Tự Trọng. Cụm rạp có 5 phòng chiếu 2D/3D, âm thanh vòm 7.1 và khu chờ lấy cảm hứng từ nhà ga.','Gần biển với lối tiếp cận từ Trần Phú và Lý Tự Trọng. Cụm rạp có 5 phòng chiếu 2D/3D, âm thanh vòm 7.1 và khu chờ lấy cảm hứng từ nhà ga.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-nha-trang-center/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-nha-trang-center/'),
('cinema-prices-nha-trang-center','Giá vé - Galaxy Cinema Nha Trang Center','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-nha-trang-center/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-buon-ma-thuot','Galaxy Cinema Coop Buôn Ma Thuột','Nằm trong Co.opmart trên đường Nguyễn Tất Thành, gần trung tâm Buôn Ma Thuột. Trang nguồn giới thiệu trình chiếu 2D/3D cùng âm thanh Dolby 7.1.','Nằm trong Co.opmart trên đường Nguyễn Tất Thành, gần trung tâm Buôn Ma Thuột. Trang nguồn giới thiệu trình chiếu 2D/3D cùng âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-buon-ma-thuot/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-buon-ma-thuot/'),
('cinema-prices-buon-ma-thuot','Giá vé - Galaxy Cinema Coop Buôn Ma Thuột','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-buon-ma-thuot/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-city-hub-vinh','Galaxy Cinema City HUB Vinh','Cụm rạp thứ 12 của Galaxy có 5 phòng chiếu hỗ trợ 2D và 3D, sử dụng âm thanh Dolby 7.1.','Cụm rạp thứ 12 của Galaxy có 5 phòng chiếu hỗ trợ 2D và 3D, sử dụng âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-vinh/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-vinh/'),
('cinema-prices-city-hub-vinh','Giá vé - Galaxy Cinema City HUB Vinh','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-vinh/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-coop-da-nang','Galaxy Cinema Coop Đà Nẵng','Cụm rạp trong Co.opmart Đà Nẵng có 7 phòng chiếu 2D/3D và âm thanh Dolby 7.1.','Cụm rạp trong Co.opmart Đà Nẵng có 7 phòng chiếu 2D/3D và âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-da-nang/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-da-nang/'),
('cinema-prices-coop-da-nang','Giá vé - Galaxy Cinema Coop Đà Nẵng','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-da-nang/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-cineo-go-ben-tre','Galaxy CineO GO! Bến Tre','Mở cửa từ 07/02/2026 với 4 phòng chiếu và ghế bọc da. Kiến trúc kết hợp ý tưởng trạm xe buýt với văn hóa dừa Bến Tre.','Mở cửa từ 07/02/2026 với 4 phòng chiếu và ghế bọc da. Kiến trúc kết hợp ý tưởng trạm xe buýt với văn hóa dừa Bến Tre.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-cineo-go-ben-tre/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-cineo-go-ben-tre/'),
('cinema-prices-cineo-go-ben-tre','Giá vé - Galaxy CineO GO! Bến Tre','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-cineo-go-ben-tre/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-long-xuyen','Galaxy Cinema Long Xuyên','Cụm rạp trên đường Trần Hưng Đạo có 5 phòng chiếu được trang bị âm thanh Dolby 7.1.','Cụm rạp trên đường Trần Hưng Đạo có 5 phòng chiếu được trang bị âm thanh Dolby 7.1.

Tiện ích được công bố: Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-long-xuyen/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-long-xuyen/'),
('cinema-prices-long-xuyen','Giá vé - Galaxy Cinema Long Xuyên','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-long-xuyen/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-ca-mau','Galaxy Cinema Sense City Cà Mau','Cụm rạp thứ 8 của Galaxy có 6 phòng chiếu hiện đại, hỗ trợ 2D/3D và âm thanh Dolby 7.1.','Cụm rạp thứ 8 của Galaxy có 6 phòng chiếu hiện đại, hỗ trợ 2D/3D và âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-ca-mau/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-ca-mau/'),
('cinema-prices-ca-mau','Giá vé - Galaxy Cinema Sense City Cà Mau','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 50.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-ca-mau/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-sense-city-ben-tre','Galaxy Cinema Sense City Bến Tre','Nằm trong tổ hợp Co.opmart–Sense City, cụm rạp có 5 phòng chiếu với hình ảnh Digital, hỗ trợ 3D và âm thanh Dolby 7.1.','Nằm trong tổ hợp Co.opmart–Sense City, cụm rạp có 5 phòng chiếu với hình ảnh Digital, hỗ trợ 3D và âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-ben-tre/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-ben-tre/'),
('cinema-prices-sense-city-ben-tre','Giá vé - Galaxy Cinema Sense City Bến Tre','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-ben-tre/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-cinex-hanoi-centre','Galaxy CineX Hanoi Centre','Cụm CineX ở Hanoi Centre có IMAX with Laser, màn hình Samsung Onyx kết hợp Dolby Atmos và các phòng VIP Aqualis, Lagom, Romántico. Gia đình có thể trải nghiệm Cine de Kids, Cine de Play, DIDIM Playground, CineMunch và Boulevard Lounge.','Cụm CineX ở Hanoi Centre có IMAX with Laser, màn hình Samsung Onyx kết hợp Dolby Atmos và các phòng VIP Aqualis, Lagom, Romántico. Gia đình có thể trải nghiệm Cine de Kids, Cine de Play, DIDIM Playground, CineMunch và Boulevard Lounge.

Tiện ích được công bố: IMAX with Laser · Onyx x Dolby Atmos · Dolby Atmos · Aqualis · LAGOM · Romántico · Cine de Kids · Cine de Play · DIDIM Playground · CineMunch Eatery · Boulevard Lounge.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-cinex-hanoi-centre/

Đối chiếu ngày 2026-11-14.','cinema-special','https://www.galaxycine.vn/rap-gia-ve/galaxy-cinex-hanoi-centre/'),
('cinema-prices-cinex-hanoi-centre','Giá vé - Galaxy CineX Hanoi Centre','Giá tham khảo Happy Day: 75.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 75.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-cinex-hanoi-centre/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-cineo-vincom-dan-phuong','Galaxy CineO Vincom Đan Phượng','Galaxy liệt kê cụm rạp trong nhóm Hà Nội và giới thiệu chương trình khai trương tháng 08/2026. Địa chỉ tầng 4 Vincom Plaza được đối chiếu thêm từ danh bạ Local Vietnam; trang chi tiết Galaxy chưa đọc được bằng công cụ duyệt web.','Galaxy liệt kê cụm rạp trong nhóm Hà Nội và giới thiệu chương trình khai trương tháng 08/2026. Địa chỉ tầng 4 Vincom Plaza được đối chiếu thêm từ danh bạ Local Vietnam; trang chi tiết Galaxy chưa đọc được bằng công cụ duyệt web.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-cineo-vincom-dan-phuong/
https://www.galaxycine.vn/khuyen-mai/mien-phi-ve-xem-phim-tai-galaxy-cineo-vincom-dan-phuong/
https://localvietnam.net/vi/c/cinemas-theaters/hanoi
https://xemodau.com/phim-chieu-rap

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-cineo-vincom-dan-phuong/'),
('cinema-prices-cineo-vincom-dan-phuong','Giá vé - Galaxy CineO Vincom Đan Phượng','Giá tham khảo Happy Day: 45.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 45.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-cineo-vincom-dan-phuong/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-mipec-long-bien','Galaxy Cinema Mipec Long Biên','Cụm rạp trong Mipec Riverside có 7 phòng chiếu 2D/3D cùng âm thanh Dolby 7.1.','Cụm rạp trong Mipec Riverside có 7 phòng chiếu 2D/3D cùng âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-mipec-long-bien/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-mipec-long-bien/'),
('cinema-prices-mipec-long-bien','Giá vé - Galaxy Cinema Mipec Long Biên','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 60.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-mipec-long-bien/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-aeon-tan-an','Galaxy Cinema AEON Mall Tân An','Khai trương ngày 23/09/2025, cụm rạp có 5 phòng chiếu với 698 ghế. Thiết kế nổi bật bằng sắc đỏ, hành lang rộng và các khu vực chụp ảnh.','Khai trương ngày 23/09/2025, cụm rạp có 5 phòng chiếu với 698 ghế. Thiết kế nổi bật bằng sắc đỏ, hành lang rộng và các khu vực chụp ảnh.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-aeon-tan-an/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-aeon-tan-an/'),
('cinema-prices-aeon-tan-an','Giá vé - Galaxy Cinema AEON Mall Tân An','Giá tham khảo Happy Day: 45.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 45.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-aeon-tan-an/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-go-mall-ba-ria','Galaxy Cinema GO! Bà Rịa','Cụm rạp thứ 19 của Galaxy nằm trong GO! Mall Bà Rịa, có không gian giải trí và khu vực check-in dành cho gia đình, giới trẻ.','Cụm rạp thứ 19 của Galaxy nằm trong GO! Mall Bà Rịa, có không gian giải trí và khu vực check-in dành cho gia đình, giới trẻ.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-go-mall-ba-ria/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-go-mall-ba-ria/'),
('cinema-prices-go-mall-ba-ria','Giá vé - Galaxy Cinema GO! Bà Rịa','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-go-mall-ba-ria/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-hai-phong','Galaxy Cinema Hải Phòng','Cụm rạp trung tâm Hải Phòng có 6 phòng chiếu với hơn 700 chỗ và ghế đôi. Nguồn giới thiệu trình chiếu 2D/3D cùng âm thanh Dolby 7.1.','Cụm rạp trung tâm Hải Phòng có 6 phòng chiếu với hơn 700 chỗ và ghế đôi. Nguồn giới thiệu trình chiếu 2D/3D cùng âm thanh Dolby 7.1.

Tiện ích được công bố: Chiếu phim 2D · Chiếu phim 3D · Âm thanh Dolby 7.1.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-hai-phong/

Đối chiếu ngày 2026-11-14.','cinema-profile','https://www.galaxycine.vn/rap-gia-ve/galaxy-hai-phong/'),
('cinema-prices-hai-phong','Giá vé - Galaxy Cinema Hải Phòng','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.','Giá tham khảo Happy Day: 55.000 VNĐ/vé 2D vào thứ Ba.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-hai-phong/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('cinema-info-aeon-mall-ha-long','Galaxy Cine+ AEON Mall Hạ Long','Trang nguồn công bố mở cửa từ 11/11/2026. Cụm rạp có 7 phòng chiếu, thiết kế gợi cảng tàu buồm; các trải nghiệm gồm Dolby Vision kết hợp Atmos, X-Harbor, Cine de Kids và Cine de Play.','Trang nguồn công bố mở cửa từ 11/11/2026. Cụm rạp có 7 phòng chiếu, thiết kế gợi cảng tàu buồm; các trải nghiệm gồm Dolby Vision kết hợp Atmos, X-Harbor, Cine de Kids và Cine de Play.

Tiện ích được công bố: Dolby Vision · Dolby Atmos · X-Harbor · Cine de Kids · Cine de Play.

Nguồn: https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-aeon-mall-ha-long/

Đối chiếu ngày 2026-11-14.','cinema-special','https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-aeon-mall-ha-long/'),
('cinema-prices-aeon-mall-ha-long','Giá vé - Galaxy Cine+ AEON Mall Hạ Long','Trang Happy Day đã đối chiếu chưa công bố mức giá cho cụm rạp này. Xem bảng giá hiện hành tại trang rạp hoặc liên hệ 19002224.','Trang Happy Day đã đối chiếu chưa công bố mức giá cho cụm rạp này. Xem bảng giá hiện hành tại trang rạp hoặc liên hệ 19002224.

Happy Day áp dụng thứ Ba hằng tuần cho vé 2D. Không áp dụng ngày Lễ/Tết, suất chiếu đặc biệt, IMAX Laser hoặc phòng chiếu đặc biệt; không kết hợp ưu đãi giảm giá khác. Đây là giá tham khảo từ trang công bố, không phải báo giá đặt vé. Vui lòng kiểm tra giá và điều kiện tại thời điểm mua.

Giá khác nhau theo cụm rạp. Khi mua online, Galaxy hiển thị giá người lớn và giá thành viên sau khi đăng nhập. Vé U22 và trẻ em cần xác minh độ tuổi hoặc chiều cao tại rạp.

Bảng giá thông thường được Galaxy công bố dưới dạng ảnh trên trang rạp; chưa được nhập thành quy tắc tính tiền. Giá cuối cùng cần kiểm tra theo suất chiếu, hạng ghế và điều kiện áp dụng.

Nguồn bảng giá rạp: https://www.galaxycine.vn/rap-gia-ve/galaxy-cine-aeon-mall-ha-long/

Nguồn ưu đãi: https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/

Nguồn chính sách: https://www.galaxycine.vn/hoi-dap/

Đối chiếu ngày 2026-11-14.','cinema-pricing','https://www.galaxycine.vn/khuyen-mai/happy-day---ve-chi-tu-45k/'),
('imax-with-laser','IMAX with Laser','Trình chiếu Laser 4K với âm thanh IMAX đa kênh.','Galaxy giới thiệu IMAX with Laser tại Thiso Mall Sala và Hanoi Centre. Công nghệ sử dụng máy chiếu Laser 4K, khung hình mở rộng và hệ thống âm thanh đa kênh được tinh chỉnh theo không gian phòng. Ghế da được bố trí theo bậc thang với khoảng cách hàng ghế rộng. Định dạng thực tế phụ thuộc phim và suất chiếu.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/imax-with-laser/'),
('onyx-x-dolby-atmos','Onyx x Dolby Atmos','Màn hình Samsung Onyx Cinema LED kết hợp Dolby Atmos tại Hanoi Centre.','Phòng chiếu tại Galaxy CineX Hanoi Centre sử dụng màn hình Samsung Onyx Cinema LED đạt chuẩn DCI, hiển thị 4K HDR. Hệ thống âm thanh Dolby Atmos có loa trần để tái tạo âm thanh theo nhiều hướng. Đây là công nghệ màn hình LED tự phát sáng, khác với máy chiếu thông thường.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/onyx-x-dolby-atmos/'),
('lagom','LAGOM','Phòng VIP với tông màu ấm, ghế BoConcept và dịch vụ tại ghế.','Có tại Galaxy CineX Thiso Mall Sala và Hanoi Centre theo danh sách nguồn. LAGOM lấy cảm hứng từ triết lý cân bằng của Thụy Điển; dùng máy chiếu Laser, âm thanh Dolby 7.1 và ghế da BoConcept điều chỉnh nhiều chế độ. Dịch vụ được giới thiệu gồm check-in ưu tiên, chăn tại ghế và phục vụ ẩm thực tại chỗ.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/lagom/'),
('laurus','LAURUS','Phòng VIP tông đen xám tại Galaxy CineX Thiso Mall Sala.','LAURUS có thiết kế tối giản, sử dụng máy chiếu Laser cùng âm thanh Dolby 7.1. Khách được giới thiệu các tiện nghi gồm ghế da điều chỉnh tư thế, chăn, check-in ưu tiên và phục vụ món ăn tại ghế. Kiểm tra suất chiếu và điều kiện dịch vụ khi đặt vé.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/laurus/'),
('romantico','Romántico','Không gian phòng chiếu dành cho cặp đôi tại Hanoi Centre.','Romántico được Galaxy giới thiệu là phòng chiếu riêng tư cho những buổi hẹn. Phòng dùng máy chiếu Laser và Dolby 7.1; dịch vụ gồm check-in ưu tiên, ghế da nhiều chế độ, chăn và ẩm thực phục vụ tại ghế.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/romantico/'),
('aqualis','Aqualis','Phòng VIP lấy cảm hứng từ du thuyền tại Hanoi Centre.','Trong phần giới thiệu Galaxy CineX Hanoi Centre, Aqualis được mô tả với cảm hứng du thuyền. Đây là một trong các phòng VIP theo chủ đề, cùng LAGOM và Romántico. Chọn đúng định dạng trên suất chiếu để kiểm tra giá và các quyền lợi đi kèm.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/galaxy-ha-noi-center/'),
('cine-de-kids','Cine de Kids','Phòng chiếu nhiều màu sắc dành cho trẻ em và gia đình.','Cine de Kids kết hợp trải nghiệm điện ảnh với không gian vui chơi ngay trong phòng, có ghế da mềm và khu cầu trượt, đồ chơi. Trang nguồn liệt kê các cụm Hanoi Centre, Parc Mall, Thiso Mall Phan Huy Ích, Gold Coast Nha Trang, Vincom Vinh và AEON Mall Huế. Trang chi tiết Thanh Khê và Hạ Long cũng giới thiệu phòng gia đình này.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/cine-de-kids/'),
('cine-de-play','Cine de Play','Khu vui chơi gia đình kết hợp với trải nghiệm xem phim.','Galaxy giới thiệu Cine de Play trong các cụm rạp có dịch vụ gia đình như Hanoi Centre, Parc Mall, Thiso Mall Phan Huy Ích, Gold Coast Nha Trang, Vincom Vinh và AEON Mall Huế. Thanh Khê và Hạ Long cũng công bố tiện ích này trên trang rạp. Đây là khu vui chơi, không phải hạng vé phòng chiếu.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/galaxy-ha-noi-center/'),
('didim-playground','DIDIM Playground','Trò chơi tương tác dành cho trẻ em và gia đình.','DIDIM Playground được Galaxy giới thiệu trong trải nghiệm giải trí gia đình tại Vincom Vinh, Hanoi Centre, Gold Coast Nha Trang và AEON Mall Thanh Khê. Tiện ích kết hợp vận động với công nghệ tương tác; kiểm tra dịch vụ và giờ hoạt động trực tiếp tại cụm rạp.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/galaxy-vincom-vinh/'),
('cinemunch-eatery','CineMunch Eatery','Khu ẩm thực với bánh ngọt và món ăn nhẹ trước giờ chiếu.','CineMunch Eatery phục vụ các lựa chọn bánh ngọt và đồ ăn nhẹ trong không gian rạp. Trang riêng liệt kê Parc Mall, Thiso Mall Phan Huy Ích, Vincom Vinh, Hanoi Centre, Thiso Mall Sala và Gold Coast Nha Trang. Thực đơn và dịch vụ cụ thể cần kiểm tra theo địa điểm.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/cinemunch-eatery/'),
('boulevard-lounge','Boulevard Lounge','Phòng chờ riêng với quầy bar và dịch vụ ẩm thực.','Trang nguồn liệt kê Boulevard Lounge tại Thiso Mall Sala và Hanoi Centre. Không gian lấy cảm hứng sân khấu Broadway, có quầy bar phục vụ cocktail, mocktail và bánh nhẹ, phù hợp thư giãn hoặc gặp gỡ trước giờ xem phim. Trang Thanh Khê cũng giới thiệu lounge đi kèm phòng X-Harbor.','experience','https://www.galaxycine.vn/rap-gia-ve/premium-hall/boulevard-lounge/');
create temporary table created_content (id uuid,old_id uuid) on commit drop;
do $import$
declare seed record; previous catalog.content_entries%rowtype; created_id uuid; next_version integer;
begin
for seed in select * from imported_content loop
  select * into previous from catalog.content_entries where kind='service' and locale='vi' and slug=seed.slug order by version desc limit 1;
  if previous.id is not null and previous.title=seed.title and previous.summary is not distinct from seed.summary and previous.body_markdown=seed.body and previous.category=seed.category and previous.status='published' then continue; end if;
  if previous.id is not null and previous.status <> 'published' then raise exception 'Refusing to supersede staff draft/archived content: %',seed.slug; end if;
  select coalesce(max(version),0)+1 into next_version from catalog.content_entries where kind='service' and locale='vi' and slug=seed.slug;
  perform set_config('cineverse.permission','catalog.content.edit',true);
  insert into catalog.content_entries (kind,slug,locale,version_group_id,version,title,summary,body_markdown,category,source_owner,source_reference)
  values ('service',seed.slug,'vi',coalesce(previous.version_group_id,gen_random_uuid()),next_version,seed.title,seed.summary,seed.body,seed.category,'Galaxy Cinema',seed.source_url) returning id into created_id;
  if previous.id is not null then
    insert into catalog.content_artworks (content_id,asset_id,variant,position)
    select created_id,asset_id,variant,position from catalog.content_artworks where content_id=previous.id;
    insert into catalog.source_media_references (content_id,media_kind,source_url,source_page_url,source_owner,rights_status,captured_at,cloudinary_url,position)
    select created_id,media_kind,source_url,source_page_url,source_owner,rights_status,captured_at,cloudinary_url,position from catalog.source_media_references where content_id=previous.id;
  end if;
  insert into created_content values (created_id,previous.id);
end loop;
end $import$;
select set_config('cineverse.permission','catalog.content.review',true);
update catalog.content_entries set status='in_review',updated_at=clock_timestamp() where id in (select id from created_content);
select set_config('cineverse.permission','catalog.content.publish',true);
update catalog.content_entries set status='published',published_at=clock_timestamp(),updated_at=clock_timestamp() where id in (select id from created_content);
select set_config('cineverse.permission','catalog.content.archive',true);
update catalog.content_entries set status='archived',updated_at=clock_timestamp() where id in (select old_id from created_content where old_id is not null);
reset role;
commit;
