import { SocialActions } from './catalog-pages'
import { Link } from '../components'
import { EditorialLayout } from '../components/EditorialLayout'
const offers = [
  [
    'mua-1-tang-1-bap-nuoc',
    'Mua 1 Tặng 1 Bắp Nước Tại Galaxy CineO Coop Quang Trung',
    'mua-1-tang-1-bap-nuoc-tai-galaxy-cineo-coop-quang-trung-a75d844b.webp',
  ],
  [
    'bap-ngot-vi-com',
    'Bắp Ngọt Vị Cốm – Hương Vị Mùa Thu Hà Nội Giữa Lòng Rạp Chiếu',
    'bap-ngot-vi-com-huong-vi-mua-thu-ha-noi-giua-long-rap-chieu-c182500a.jpg',
  ],
  [
    'voucher-shopeepay',
    'Voucher ShopeePay Giảm Đến 30K Dành Tặng Các Stars!',
    'voucher-shopeepay-giam-en-30k-danh-tang-cac-stars-21f12224.webp',
  ],
  ['happy-day', 'Happy Day - Vé Chỉ Từ 45K', 'happy-day-ve-chi-tu-45k-f2d48351.webp'],
  [
    'uu-dai-thanh-vien',
    'Ưu Đãi Thành Viên Galaxy Cinema 2026',
    'uu-ai-thanh-vien-galaxy-cinema-2026-563e4bfd.webp',
  ],
  [
    'ngay-tri-an',
    'Ngày Tri Ân Của Galaxy Cinema - Ngày Thứ Hai ĐẦU TIÊN Mỗi Tháng',
    'ngay-tri-an-cua-galaxy-cinema-ngay-thu-hai-au-tien-moi-thang-f5902fb0.webp',
  ],
  [
    'galaxy-cinex',
    'Galaxy CineX - Hanoi Centre: Mãn Nhãn Với Không Gian, "Mãn Vị" Với Menu Tiệc Khai Trương Đẳng Cấp!',
    'galaxy-cinex-hanoi-centre-man-nhan-voi-khong-gian-man-vi-voi-d12af1cf.webp',
  ],
  [
    'phan-loai-phim',
    'Tiêu Chí Phân Loại Phim Theo Lứa Tuổi',
    'tieu-chi-phan-loai-phim-theo-lua-tuoi-0c9065c6.webp',
  ],
  [
    'ovaltine',
    'Tín Đồ Sô-cô-la: "Bắt Sóng" Vị Ngọt Ovaltine, Nâng Tầm Trải Nghiệm Xem Phim Tại Galaxy',
    'tin-o-so-co-la-bat-song-vi-ngot-ovaltine-nang-tam-trai-nghie-48d88879.jpg',
  ],
]
export function PromotionsPage() {
  return (
    <EditorialLayout>
      <h1 className="section-title mb-6">Ưu đãi</h1>
      <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
        {offers.map(([slug, title, image]) => (
          <Link key={slug} to={'/promotions/' + slug}>
            <img
              src={'/assets/reference/' + image}
              alt={title}
              className="aspect-[2/3] w-full rounded object-cover"
            />
            <h2 className="sr-only">{title}</h2>
          </Link>
        ))}
      </div>
    </EditorialLayout>
  )
}
export function PromotionDetailPage({ slug }: { slug: string }) {
  const offer = offers.find((o) => o[0] === slug)
  return (
    <EditorialLayout>
      <nav className="mb-4 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / <Link to="/promotions">Ưu đãi</Link> / {offer?.[1]}
      </nav>
      <h1 className="mb-3 text-xl font-semibold">{offer?.[1] || 'Ưu đãi tại rạp'}</h1>
      <SocialActions views={24403} share />
      {slug.startsWith('mua-1-tang-1') ? (
        <div className="authored-prose">
          <p>Chỉ có tại Galaxy CineO Coop Quang Trung, Mua 1 Tặng 1 Combo Bắp Nước!</p>
          <p>
            Từ 02.10 – 31.10.2026, khi mua vé online suất chiếu sau 21h00 và combo 1 Big tại Galaxy
            CineO Coop Quang Trung, Stars sẽ nhận ngay 01 Combo Big.
          </p>
          <img src="/assets/reference/image-5785b001.jpg" alt="Mua 1 tặng 1 combo bắp nước" />
          <h2>Điều kiện chương trình</h2>
          <ul>
            <li>
              Điều kiện: Khi mua Combo 1 Big/ Combo 1 Extra / Combo 1 Extra Premium đều được tặng 01
              Combo 1 Big, không bao gồm Snack Extra / Extra Premium.
            </li>
            <li>Khách mua vé + combo online và nhận ưu đãi tại Galaxy CineO Coop Quang Trung.</li>
            <li>Thời gian áp dụng: 21h00 – 23h59 cùng ngày suất chiếu.</li>
            <li>Chương trình có thể kết thúc sớm mà không cần thông báo trước.</li>
            <li>Trong mọi trường hợp, quyết định của Galaxy Cinema là quyết định cuối cùng.</li>
          </ul>
          <p>
            Tháng 10 với đủ bom tấn phim mới từ hành động đến kinh dị như Trại Buôn Người, Án Mạng
            Xém Hoàn Hảo, Quỷ Ăn Tạng 4, Verity, Digger, Street Fighter, Chị Chị Em Em 3, Clayface,
            Án Mạng Karaoke, Huyết Thống…, hẹn Stars tại rạp chiếu phim Galaxy CineO Coop Quang
            Trung - Tầng 3, TTTM Co.opmart Quang Trung - 304A Quang Trung, Phường Thông Tây Hội,
            TP.HCM.
          </p>
        </div>
      ) : (
        <p className="my-8">
          Chi tiết chương trình đang cập nhật. Vui lòng liên hệ rạp để biết điều kiện áp dụng.
        </p>
      )}
      <h2 className="section-title my-8">Tin khuyến mãi khác</h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {offers.slice(0, 4).map(([s, t, i]) => (
          <Link key={s} to={'/promotions/' + s}>
            <img src={'/assets/reference/' + i} alt={t} />
            <p className="mt-2 text-sm">{t}</p>
          </Link>
        ))}
      </div>
    </EditorialLayout>
  )
}
const services = [
  ['DỊCH VỤ QUẢNG CÁO', 'dich-vu-quang-cao-cca49371.webp', 'Dịch vụ quảng cáo tại Galaxy Cinema'],
  ['CHO THUÊ PHÒNG HỘI NGHỊ', 'cho-thue-phong-hoi-nghi-da1ae0e1.webp', 'Cho thuê phòng hội nghị'],
  [
    'TICKET VOUCHER',
    'ticket-voucher-faa15308.jpg',
    'Ticket Voucher còn có những mức ưu đãi cực kỳ hấp dẫn - đặc biệt là khi bạn mua với số lượng nhiều.',
  ],
  ['GIFT VOUCHER', 'gift-voucher-0a66f2be.webp', 'Gift Voucher'],
  ['VÉ NHÓM', 've-nhom-c3e5fb9c.jpg', 'Mua càng nhiều - Tiết kiệm càng lớn'],
]
export function ServicesPage() {
  return (
    <EditorialLayout>
      <nav className="mb-6 text-sm text-muted">
        <Link to="/">Trang chủ</Link> / Sale &amp; Service
      </nav>
      <h1 className="section-title mb-6">Sale &amp; Service</h1>
      <div className="grid max-w-[730px] grid-cols-2 gap-5 sm:grid-cols-3">
        {services.map(([title, image, caption]) => (
          <Link key={title} to="/feedback" className="group relative block overflow-hidden rounded">
            <img
              src={'/assets/reference/' + image}
              alt={title}
              className="aspect-[2/3] w-full object-cover"
            />
            <span className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 p-4 text-center text-sm text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
              <strong>{title}</strong>
              <span className="mt-4">{caption}</span>
            </span>
          </Link>
        ))}
      </div>
    </EditorialLayout>
  )
}
