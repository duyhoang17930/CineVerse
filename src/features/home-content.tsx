import { Link } from '../components'

export function CinemaIntroduction() {
  return (
    <section className="container-page space-y-5 py-12 text-sm leading-7 text-[#555]">
      <h2 className="section-title mb-8">Trang chủ</h2>
      <p>
        Thành lập từ năm 2003, <strong>Galaxy Cinema</strong> đã và đang khẳng định thương hiệu rạp
        chiếu phim hàng đầu Việt Nam. Hệ thống Galaxy Cinema nổi tiếng bởi chất lượng phòng chiếu
        hiện đại, dịch vụ thân thiện và nhiều trải nghiệm vượt chuẩn hơn-cả-rạp-chiếu-phim.
      </p>
      <p>
        Ngoài các công nghệ trình chiếu hàng đầu <Link to="/movies/imax">IMAX Laser</Link> và Onyx x
        Dolby Atmos, Galaxy Cinema còn sở hữu những phòng chiếu đặc biệt như Lagom, Romántico,
        Laurus, Aqualis và phòng chiếu đặc biệt dành cho trẻ em – Cine de Kids. Đến với Galaxy
        Cinema, quý khách có thể trải nghiệm phòng chờ đẳng cấp Boulevard Lounge, khu ẩm thực
        CineMunch Eatery, hệ thống công nghệ tương tác hiện đại DIDIM Playground và khu trò chơi cho
        bé Cine de Play.
      </p>
      <p>All-in-one trong rạp chiếu phim!</p>
      <p>
        Ngoài hệ thống rạp tiên phong về công nghệ, phong phú về tiện ích; Galaxy Cinema còn hấp dẫn
        khán giả bởi website galaxycine.vn vô cùng thân thiện với người dùng.
      </p>
      <p>
        Tại website galaxycine.vn, quý khách hàng dễ dàng tham khảo các phim hay nhất, phim mới nhất
        đang chiếu hoặc sắp chiếu. Lịch chiếu tại tất cả hệ thống rạp chiếu phim Galaxy Cinema luôn
        cập nhật thường xuyên và đầy đủ, chuẩn hàng ngày hàng giờ trên trang chủ.
      </p>
      <p>
        Đặt vé tại Galaxy Cinema cũng hết sức dễ dàng chỉ với vài thao tác vô cùng đơn giản. Để mua
        vé, hãy vào tab Mua vé. Quý khách có thể chọn Mua vé theo phim, theo rạp, hoặc theo ngày rồi
        tiến hành mua vé theo các bước hướng dẫn. Rất nhanh chóng, sau vài phút, quý khách sẽ nhận
        email Đặt vé thành công của Galaxy Cinema.
      </p>
      <p>
        Quý khách có thể dùng tin nhắn lấy vé tại quầy vé của Galaxy Cinema hoặc quét mã QR và một
        bước vào thẳng rạp chiếu phim.
      </p>
      <p>
        Nếu bạn đã chọn xong phim hay, hãy đặt vé cực nhanh bằng box Mua Vé Nhanh ngay từ Trang Chủ.
        Chỉ cần một phút, email phản hồi của Galaxy Cinema sẽ gửi ngay vào hộp mail của bạn. Nếu
        chưa quyết định xem phim mới nào, hãy tham khảo các bộ phim hay trong mục Phim Đang Chiếu
        cũng như Phim Sắp Chiếu tại rạp chiếu phim bằng cách vào mục Bình Luận Phim ở Góc Điện Ảnh
        tham khảo những bài bình luận chân thật nhất. Sau đó, chỉ việc đặt vé bằng box Mua Vé Nhanh
        ngay ở đầu trang để chọn được suất chiếu và chỗ ngồi ưng ý.
      </p>
      <p>
        Trang web galaxycine.vn còn có mục Góc Điện Ảnh - nơi lưu trữ dữ liệu về phim, diễn viên và
        đạo diễn, những bài viết chuyên sâu về điện ảnh… Trang hỗ trợ người yêu phim dễ dàng hơn
        trong việc lựa chọn phim và bổ sung thêm kiến thức về điện ảnh cho bản thân. Ngoài ra, vào
        mỗi tháng, Galaxy Cinema cũng giới thiệu các phim sắp chiếu hot nhất trong mục Phim Hay
        Tháng.
      </p>
      <p>
        Galaxy Cinema luôn có những chương trình khuyến mãi, ưu đãi, quà tặng vô cùng hấp dẫn như
        giảm giá vé, tặng vé xem phim miễn phí, tặng Combo, tặng quà phim… dành cho các khách hàng.
        Đối với các khách hàng trẻ, Galaxy Cinema ưu đãi giá vé U22 và combo U22 cực xịn xò.
      </p>
      <p>
        Hiện nay, Galaxy Cinema đặt mục tiêu phát triển lên đến 50 cụm rạp, tiếp tục khẳng định vị
        thế nhà rạp hàng đầu Việt Nam với hàng loạt chương trình quà tặng đặc sắc, khuyến mãi hấp
        dẫn, đem đến cho khán giả những bộ phim bom tấn Hollywood, châu Âu, Hàn, Nhật… và Việt Nam
        sớm nhất cùng chất lượng tốt nhất.
      </p>
    </section>
  )
}
export function AppDownloadSection() {
  return (
    <section className="app-download">
      <div className="container-page grid items-center gap-10 py-10 md:grid-cols-2">
        <div className="relative mx-auto w-[200px]">
          <img src="/assets/reference/img-iphone-be1220ba.svg" alt="Ứng dụng Galaxy Cinema" />
          <img
            className="absolute inset-[9px] w-[182px] rounded-3xl"
            src="/assets/reference/screen-90901c77.png"
            alt="Giao diện ứng dụng"
          />
        </div>
        <div>
          <h2 className="mb-5 text-3xl">Đặt Vé Online - Không Lo Trễ Nải</h2>
          <p className="mb-8 text-sm leading-6">
            Ghét đông đúc ồn ào? Lười xếp hàng mua vé? Hãy quên đi cách mua vé giấy truyền thống tốn
            thời gian hay xếp hàng lấy vé online phiền toái.
          </p>
          <div className="flex flex-wrap items-center gap-6">
            <img
              src="/assets/reference/icon-qr-4e26f11a.svg"
              alt="Mã QR ứng dụng Galaxy Cinema"
              className="size-32"
            />
            <span>OR</span>
            <div className="space-y-4">
              <a href="https://apps.apple.com/vn/app/galaxy-cinema/id593312549">
                <img
                  src="/assets/reference/icon-app-store-3cccdcbd.svg"
                  alt="App Store"
                  className="w-36"
                />
              </a>
              <a href="https://play.google.com/store/apps/details?id=com.galaxy.cinema">
                <img
                  src="/assets/reference/icon-google-app-store-5fc81c7e.svg"
                  alt="Google Play"
                  className="w-36"
                />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
