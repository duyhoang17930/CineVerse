import { useState } from 'react'
import { Link } from '../components'
import { MoviePoster } from '../components/MoviePoster'
import { nowShowing, bookingCatalog } from '../fixtures/movies'
import { upcoming, imaxMovies } from '../fixtures/upcoming'
import { apiMode } from '../api/mode'
import { publicApi } from '../api/public-api'
import { ApiResourceMessage, useApiResource } from '../api/use-resource'

export function MovieListPage({ kind }: { kind: 'now' | 'coming' | 'imax' }) {
  const [region, setRegion] = useState('Toàn quốc')
  const api = useApiResource(
    'movie-list:' + kind,
    async () => {
      const query =
        kind === 'imax'
          ? { genre: 'imax', limit: 50 }
          : { releaseStatus: kind === 'now' ? 'now_showing' : 'coming_soon', limit: 50 }
      return (await publicApi.catalog.listMovies(query)).data
    },
    apiMode,
  )
  const fixtureMovies = kind === 'now' ? nowShowing : kind === 'coming' ? upcoming : imaxMovies
  const movies = apiMode ? (api.data ?? []) : fixtureMovies
  const visibleMovies = apiMode
    ? movies
    : movies.filter(
        (movie) =>
          region === 'Toàn quốc' || bookingCatalog.some((item) => item.slug === movie.slug),
      )
  return (
    <div className="container-page py-10">
      <nav className="mb-10 flex flex-wrap items-center gap-7">
        <h1 className="section-title">Phim</h1>
        {[
          ['now', 'Đang chiếu', 'now-showing'],
          ['coming', 'Sắp chiếu', 'coming-soon'],
          ['imax', 'Phim IMAX', 'imax'],
        ].map(([id, label, path]) => (
          <Link
            key={id}
            to={'/movies/' + path}
            aria-current={id === kind ? 'page' : undefined}
            className={
              'border-b-2 py-3 text-sm ' +
              (id === kind
                ? 'border-[#034ea2] font-bold text-[#034ea2]'
                : 'border-transparent text-muted')
            }
          >
            {label}
          </Link>
        ))}
        <select
          disabled={apiMode}
          aria-label="Khu vực phim"
          className="text-sm text-[#034ea2]"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
        >
          <option>Toàn quốc</option>
          <option>Đà Nẵng</option>
        </select>
      </nav>
      {apiMode && <ApiResourceMessage state={api} isEmpty={movies.length === 0} />}
      <div className="grid grid-cols-2 gap-x-6 gap-y-12 md:grid-cols-4">
        {visibleMovies.map((movie) => (
          <MoviePoster key={movie.slug} movie={movie} />
        ))}
      </div>
      <div className="listing-copy mt-16 space-y-6 text-sm leading-7 text-[#555]">
        {kind === 'imax' ? (
          <ImaxInformation />
        ) : kind === 'coming' ? (
          <UpcomingInformation />
        ) : (
          <NowShowingInformation />
        )}
      </div>
    </div>
  )
}

function ImaxInformation() {
  return (
    <>
      <h2 className="section-title">Phim IMAX</h2>
      <p>
        <strong>Phim IMAX</strong> là phim điện ảnh thông thường, được xuất file định dạng IMAX, với
        thông số kỹ thuật phù hợp với máy chiếu IMAX Laser, cho kết quả hình ảnh và âm thanh chân
        thật nhất. Định dạng IMAX là một dạng phim được trình chiếu trên màn hình khổng lồ, tỉ lệ
        khung hình thông thường 1.43:1 chiếu trên màn hình. Phim với định dạng IMAX hiện đang được
        khán giả yêu phim đánh giá là cho trải nghiệm nghe nhìn tốt nhất, cực kỳ sống động so với
        tất cả công nghệ chiếu phim hiện đại khác.
      </p>
      <p>
        Phòng chiếu IMAX Laser mang đến hình ảnh hiển thị với độ phân giải lớn hơn nhiều so với phim
        thông thường (70mm so với 35mm), vì vậy, trải nghiệm điện ảnh với IMAX Laser cực kỳ phù hợp
        với các siêu bom tấn thuộc thể khoa học viễn tưởng, hành động như: Avengers: Endgame của anh
        em đạo diễn Joe Russo và Anthony Russo, Avatar: The Way of Water của Jame Cameron,
        Oppenheimer của Christopher Nolan, và nhiều siêu phẩm khác….
      </p>
      <h3>Lịch sử của Phim IMAX và Cách Mà Nó Đã Thay Đổi Ngành Công Nghiệp Điện Ảnh</h3>
      <p>
        Ra mắt 05.1971, công nghệ IMAX đã có lịch sử hơn 50 năm nghiên cứu và phát triển, rạp phim
        IMAX đi vào hoạt động tại Canada. Nhờ chất lượng hình ảnh rõ nét số 1, IMAX đem lại khung
        hình sống động như thật với độ tương phản vượt trội.
      </p>
      <p>
        Nhìn lại lịch sử IMAX, tuy hãy còn ngắn ngủi nhưng phim IMAX đã trở thành thứ mà một phim
        khó thể bỏ qua. Định dạng phim IMAX hiện nay đang được khán giả yêu điện ảnh ưa chuộng nhất
        và bàn tán nhiều nhất mỗi khi có phim bom tấn với định dạng IMAX được công chiếu, tỉ lệ lấp
        đầy phòng chiếu IMAX luôn chiếm 50%.
      </p>
      <h3>Rạp IMAX Là Gì? Khám Phá Công Nghệ Đằng Sau Màn Hình Lớn</h3>
      <p>
        IMAX – Image MAXimium là hệ thống phòng chiếu được đánh giá tối tân hiện nay, đem lại trải
        nghiệm hoàn hảo về mặt hình ảnh, giúp khán giả có cảm giác hòa làm một với tác phẩm trình
        chiếu trên màn hình. Điểm nổi bật và đặc biệt đầu tiên của phòng chiếu IMAX là kích thước
        màn hình, màn chiếu của phim IMAX phải lớn hơn rất nhiều so với các màn chiếu thông thường.
      </p>
      <p>
        Kích thước màn hình IMAX lớn nhất, trước đây, có thể lên đến 29m chiều cao và 35m chiều
        rộng, được ghi nhận tại 1 rạp phim tại Sidney, Úc. Đối với các phim IMAX 3D, khán giả phải
        dùng kính 3D loại lớn bao trùm nửa mặt để có thể cảm nhận trọn vẹn hiệu ứng nổi từng chi
        tiết của hình ảnh. Hiện tại, kích thước màn hình IMAX lớn nhất được ghi nhận cho cụm rạp
        Traumpalast Leonberg, Đức với kỷ lục kích thước màn hình rộng 38.8m, cao 21m, tổng diện tích
        lên đến 814.2m².
      </p>
      <p>
        Mang đến hiệu ứng nghe nhìn vượt trội so với các công nghệ chiếu phim khác, định dạng IMAX
        đã góp phần lớn vào doanh thu của các siêu bom tấn như loạt phim siêu anh hùng nhà Marvel:
        Avengers: Infinity War, Avengers: Endgame; Avatar: The Way of Water; loạt phim Star Wars..
        mới đây nhất là Oppenheimer,….
      </p>
      <p>
        Đặc biệt, trong những năm gần đây, thay vì hệ thống IMAX dùng đèn Xenon, IMAX tiến thêm một
        bước dài với công nghệ IMAX Laser. Đây chắc chắn là đột phá ấn tượng hàng đầu suốt chiều dài
        nửa thế kỉ phát triển của IMAX.
      </p>
      <p>
        Máy chiếu IMAX Laser sáng hơn 60% so với máy chiếu thông thường, thể hiện đa màu đa sắc hơn,
        đem tới độ tương phản tốt nhất từ trước đến nay. Các lợi thế này giúp hình ảnh chi tiết, rõ
        ràng và đạt mức chân thật tối đa. Công nghệ IMAX Laser đưa khán giả khám phá sắc màu chân
        thực chưa từng có trên màn ảnh rộng, mở ra chân trời mới trong thưởng thức điện ảnh. Ngoài
        ra, ánh sáng của đèn Laser sáng hơn nhiều so với đèn Xenon, chẳng những tối ưu các trải
        nghiệm điện ảnh 2D mà còn nâng tầm khi xem phim 3D.
      </p>
      <p>Trải nghiệm tại rạp IMAX Laser được đánh giá là trải nghiệm điện ảnh tốt nhất hiện nay.</p>
      <h3>Bảng Giá Vé Rạp IMAX: Tất cả Những Gì Bạn Cần Biết</h3>
      <p>
        Giá vé rạp IMAX được Galaxy Sala tính toán kĩ lưỡng để mang lại lợi ích tối đa cho người
        dùng. Với chi phí phù hợp nhất để trải nghiệm rạp IMAX. Quý khách có thể tra cứu thông tin
        giá vé IMAX tại{' '}
        <Link className="text-[#034ea2]" to="/cinemas/cinex-thiso-mall-sala">
          ĐÂY
        </Link>
        .
      </p>
      <h3>Đánh Giá Các Dịch Vụ và Tiện Ích Tại Rạp IMAX Galaxy Cinema Sala</h3>
      <p>
        Phòng chiếu Galaxy Sala có diện tích 466m2 với 289 chỗ ngồi. Không gian được điều chỉnh tối
        ưu, ưu tiên sự thoải mái thư giãn, đem tới trải nghiệm điện ảnh tốt hơn.
      </p>
      <p>
        Thay vì trình chiếu hai máy, mỗi máy đem lại chất lượng hình ảnh 2K, phòng chiếu IMAX Laser
        tại Galaxy Sala sử dụng máy chiếu Laser tối tân – chỉ 01 máy chiếu nhưng đem đến chất lượng
        hình ảnh 4K. Hệ thống loa 12 kênh tân tiến, đảm bảo hài lòng cả những đôi tai khó tính nhất.
      </p>
      <p>
        Ghế tại Galaxy Sala đều được bọc da kĩ lưỡng. Da được xử lí qua nhiều công đoạn, đem lại cảm
        giác thư thái nhất cho quý khách. Dù thưởng thức các tác phẩm 90 phút, 120 phút hay ngồi đến
        180 phút xem các siêu phẩm như Oppenheimer… khán giả yêu phim đều cảm thấy thư giãn.
      </p>
      <p>
        Là hệ thống rạp chiếu phim nổi tiếng về chất lượng phục vụ, Galaxy Cinema luôn chú trọng
        dịch vụ IMAX và tiện ích IMAX, dành tặng những trải nghiệm tuyệt vời cho những quý khách lựa
        chọn IMAX.
      </p>
      <h3>Hướng Dẫn Chọn Ghế Ngồi Tốt Nhất Tại Rạp IMAX</h3>
      <p>
        Chọn ghế rạp IMAX là một câu hỏi khó. Bởi lẽ, khi đã chọn rạp IMAX nghĩa là quý khách yêu
        cầu rất cao cho trải nghiệm tại rạp phim.
      </p>
      <p>
        Ở các rạp IMAX thông thường, vị trí VIP thường nằm từ hàng E tới J. Tuy nhiên, tại rạp IMAX
        Laser Galaxy Sala - với không gian được tính toán chi tiết và cẩn thận, dù ngồi ở vị trí
        nào, quý khách cũng có trải nghiệm tốt nhất! Vì vậy, tại Galaxy Sala, quý khách không cần
        hướng dẫn ghế ngồi IMAX, chỉ cần chọn chỗ tuỳ thích và cảm nhận.
      </p>
      <p>
        Rạp IMAX Laser - Galaxy Sala: Tầng 3, Thiso Mall Sala, 10 Mai Chí Thọ, Phường Thủ Thiêm,
        Thành phố Thủ Đức, Thành phố Hồ Chí Minh. Đây là rạp IMAX Laser đầu tiên tại Việt Nam;
      </p>
      <p>
        Rạp IMAX Laser - Galaxy CineX – Hanoi Centre: Tầng 3, tòa Nam, TTTM Hanoi Centre (Tiến Bộ
        Plaza) – 175 Nguyễn Thái Học, phường Ô Chợ Dừa, Hà Nội.
      </p>
    </>
  )
}
function NowShowingInformation() {
  return (
    <>
      <h2 className="section-title">Phim Đang Chiếu</h2>
      <p>
        Tháng 10 – tháng của những bộ phim gây sợ hãi tột độ. Trại Buôn Người chắc chắn sẽ là bá chủ
        đầu tháng, vậy ngôi vương giữa tháng và cuối tháng Halloween này sẽ thuộc về tác phẩm nào?
        Quỷ Ăn Tạng 4, Án Mạng Xém Hoàn Hảo hay Án Mạng Karaoke?
      </p>
      <h3>Trại Buôn Người</h3>
      <p>
        Lấy cảm hứng từ những sự việc có thật, Trại Buôn Người kể về thân phận khốn cùng của những
        người bị chính đồng bào lừa sang Catnation làm việc. Họ phải bán rẻ lương tâm, trở thành kẻ
        tiếp tay cho những ông trùm lừa đảo. Nếu không làm hoặc chẳng đủ chỉ tiêu, họ nhận mưa đòn
        roi, tra tấn, đối mặt với địa ngục trần gian…
      </p>
      <p>
        “Ở đây, họ không phải là con người. Họ là hàng hóa, là công cụ kiếm tiền. Và khi không còn
        giá trị sử dụng, họ sẽ bị ném vào các lồng sắt, như những con vật chờ bị loại bỏ.”
      </p>
      <p>
        Vì cứu em gái (Minh Kiên), Ny (Steven Nguyễn) trở thành “nhân viên” mới của Trại buôn người
        do Tài (Quách Ngọc Ngoan) điều hành. “Mọi thứ chỉ thay đổi khi một trong số họ đứng lên, kéo
        tất cả vùng dậy!”
      </p>
      <p>Phim mới Trại Buôn Người khởi chiếu 25.09.2026 tại các rạp chiếu phim toàn quốc.</p>
      <h3>Quỷ Ăn Tạng 4: Hổ Tinh</h3>
      <p>
        Sau 3 phần quá thành công, Quỷ Ăn Tạng tiếp tục ra mắt phần 4. Lần này, bộ phim mới sẽ đưa
        chúng ta quay ngược thời gian trở lại lần gặp gỡ đầu tiên giữa anh Yak đẹp trai bị quỷ mê và
        trung sĩ Paphan. Cả hai cùng dấn thân vào nhiệm vụ sinh tử: dẫn đầu đoàn quân truy tìm một
        người đàn ông mất tích. Tiến vào vùng rừng núi nguy hiểm, Yak và Paphan phải đối đầu với kẻ
        thù sở hữu khả năng biến hóa khôn lường – đó là Hổ tinh ăn thịt người của vùng Khao Khwang.
        Không thứ vũ khí nào có thể giết được nó, đôi mắt của nó quấy nhiễu con người. Trong tình
        huống ngàn cân treo sợi tóc, hai con người can đảm phải sát cánh chiến đấu cùng nhau.
      </p>
      <p>
        Kết hợp hoàn hảo giữa các chất liệu hấp dẫn: Kinh dị, hành động và hài hước, thương hiệu Tee
        Yod / Quỷ Ăn Tạng ăn khách cả Thái Lan lẫn Việt Nam. Ở phần phim mới này, nam chính vẫn là
        ngôi sao hạng A Nadech Kugimiya. Cùng với Henry’s First Dates, Death Whisperer: Saming The
        Werebeast là tác phẩm trở lại của Nadech sau khi kết hôn cùng ngọc nữ Yaya Urassaya. Ongart
        Cheamcharoenpornkul cũng trở lại với vai trung sĩ Paphan luôn tận tình quan tâm gia đình Yad
        ở các phần Quỷ Ăn Tạng trước. Hai ngôi sao trẻ - Bow Maylada và Bible Wichapas thủ vai các
        nhân vật quan trọng trong phần này.
      </p>
      <p>
        Phim mới Quỷ Ăn Tạng 4: Hổ Tinh suất chiếu sớm 14-15.10, khởi chiếu 16.10.2026 tại các rạp
        chiếu phim toàn quốc.
      </p>
      <h3>Án Mạng Xém Hoàn Hảo</h3>
      <p>
        Một vụ án mạng gần như hoàn hảo đã xảy ra, nạn nhân là nữ diễn viên nổi tiếng còn nghi phạm
        là nàng Tiktoker ngôn tình triệu view.
      </p>
      <p>
        Tỉnh dậy giữa phim trường lạnh lẽo, đầu thì đau như búa bổ nên mất trí nhớ tạm thời, Trinh
        phát hiện tình địch nổi danh đã đi đời nhà ma. Khi thám tử Đại được cô thuê theo dõi vụ
        ngoại tình lẻn vào giúp đỡ thì cả hai không may bị bảo vệ bắt quả tang. “Đôi đũa lệch” phải
        cùng nhau chạy trốn cảnh sát, vừa bị sát thủ rình rập thủ tiêu. Trong quá trình phá án đầy
        “khói lửa” vì cãi nhau, Đại và Trinh vô tình lật tẩy một bí mật động trời.
      </p>
      <p>
        Án Mạng Xém Hoàn Hảo quy tụ dàn diễn viên trẻ trung Anh Tú Atus, DJ Mie, Vũ Ngọc Anh, Ma Ran
        Đô cùng hai tên tuổi thực lực Huy Khánh, Long Đẹp Trai…
      </p>
      <p>
        Phim mới Án Mạng Xém Hoàn Hảo dự kiến khởi chiếu 09.10.2026 tại các rạp chiếu phim toàn
        quốc.
      </p>
      <h3>Chị Chị Em Em 3</h3>
      <p>
        Chị Chị Em Em – thương hiệu phim tâm lí xen lẫn li kì từng gây sốt với dàn diễn viên đình
        đám ở phần 1 (Thanh Hằng, Chi Pu, Lãnh Thanh) và phần 2 (Minh Hằng, Ngọc Trinh) sẽ trở lại
        vào tháng 10 năm nay với dàn cast trong mơ: Kỳ Duyên, Chi Pu, Ninh Dương Lan Ngọc, Steven
        Nguyễn, Quốc Anh và NSND Lê Khanh. Nhà sản xuất Will Vũ đồng hành cùng đạo diễn Nguyễn Hữu
        Hoàng – từng gây sốt với Ma Da (2024).
      </p>
      <p>
        Mối tình tay 5 phức tạp giữa các nhân vật sẽ là chất liệu hoàn hảo lôi kéo khán giả đến rạp
        bên cạnh những ngôi sao đang hot nhất hiện nay. Nhà sản xuất Will Vũ tiết lộ Chị Chị Em Em
        vẫn trung thành với đặc trưng của thương hiệu: gợi cảm, táo bạo, các ngôi sao nữ làm trung
        tâm. Mỗi phần Chị Chị Em Em mang tinh thần khác biệt, không trùng lặp và đủ độc đáo để làm
        phim độc lập.
      </p>
      <p>
        Bối cảnh Bắc bộ xưa là thử thách khá lớn cho đoàn làm phim. Ngoài ra, đạo diễn Nguyễn Hữu
        Hoàng cũng chia sẻ các diễn viên đều rất cầu toàn, anh vừa áp lực vừa cảm thấy may mắn khi
        được cộng tác cùng.
      </p>
      <p>
        Phim mới Chị Chị Em Em 3 dự kiến khởi chiếu 30.10.2026 tại các rạp chiếu phim toàn quốc.
      </p>
      <h3>Án Mạng Karaoke</h3>
      <p>
        Một đoàn người rủ nhau đi thiền chữa lành trên núi, mỗi kẻ mang một tâm trạng khác nhau. Mâu
        thuẫn ngầm bùng lên dữ dội khi một người bị sát hại. Người phụ nữ giàu có, hách dịch và tham
        lam chết cạnh chiếc micro karaoke mà bà ta thích nhất. Ai là thủ phạm?
      </p>
      <p>
        Theo motip thường thấy trong các siêu phẩm thám tử lừng danh quen thuộc, thủ phạm chắc chắn
        nằm trong những người có mặt trên núi!
      </p>
      <p>
        Hài hước, kinh dị, li kì và không kém phần giật gân, Án Mạng Karaoke gây chú ý ngay từ khi
        mới tung poster. Phim gợi tò mò cũng như đánh trúng vào tâm lí bức xúc với việc karaoke gây
        ồn ào của rất nhiều người. Phim quy tụ dàn diễn viên thực lực: NSƯT Đại Nghĩa, Vân Dung,
        Phương Dung, Tiểu Bảo Quốc, Tuyền Mập, Thanh Sơn, Ngọc Thảo, Quỳnh Lí, Tạ Lâm… Án Mạng
        Karaoke cũng là tác phẩm trở lại của hoa hậu Đoàn Thiên Ân sau bộ phim trăm tỉ Hẹn Em Ngày
        Nhật Thực.
      </p>
      <p>
        Phim mới Án Mạng Karaoke dự kiến khởi chiếu 30.10.2026 tại các rạp chiếu phim toàn quốc.
      </p>
    </>
  )
}
function UpcomingInformation() {
  return (
    <>
      <h2 className="section-title">Phim Sắp Chiếu</h2>
      <p>
        Galaxy Cinema luôn cập nhật nhanh nhất những bộ phim chiếu rạp mới nhất, hấp dẫn nhất sắp ra
        mắt trong thời gian tới. Các bộ phim sắp chiếu tại Galaxy Cinema luôn đủ mọi thể loại được
        ưa chuộng nhất bao gồm hành động, kinh dị, phiêu lưu, hoạt hình…phù hợp cho mọi lứa tuổi,
        đến từ Hollywood và nhiều quốc gia khác, thật dễ dàng để lựa chọn phim hay theo sở thích của
        bạn tại website Galaxy Cinema.
      </p>
      <p>
        Mỗi bộ phim mới cập nhật lên website sẽ hiển thị đầy đủ thông tin từ tựa phim, nội dung
        phim, ngày công chiếu giúp bạn thuận tiện trong việc theo dõi. Ngoài ra, Galaxy Cinema sẽ
        luôn cập nhật và tạo thuận tiện giúp bạn nhanh tay đặt lấy suất phim mới nhất, phù hợp nhất
        để thưởng thức.
      </p>
      <p>
        2026 – năm trở lại của hàng loạt thương hiệu điện ảnh lớn. Tác phẩm nào sẽ trở thành ông vua
        phòng vé tại các rạp chiếu phim Việt Nam? Cùng điểm qua loạt phim mới không thể không ra rạp
        năm nay nhé!
      </p>
      <h3>Toy Story 5</h3>
      <p>
        Toy Story là thương hiệu hoạt hình hiếm hoi giữ được chất lượng và sức hút suốt gần thập kỉ.
        Sau bốn phần phim, thương hiệu đình đám thu về hơn 3,28 tỷ USD tại các phòng vé toàn cầu.
        Sau Toy Story 4 thắng tượng vàng Oscar 2019, tưởng rằng loạt phim đã nói lời tạm biệt người
        hâm mộ. Thế nhưng, khi Toy Story 5 tung teaser, cả thế giới chấn động bởi mở màn vô cùng
        “điên rồ” từ Pixar. Nhóm bạn Buzz, Woody và Jessie sẽ phải đối mặt cùng kẻ thù nguy hiểm hơn
        tất cả phản diện mà họ từng chiến thắng – thiết bị điện tử. Liệu đây có phải là ngày tàn của
        đồ chơi?
      </p>
      <p>Phim mới Toy Story 5 dự kiến khởi chiếu 19.06.2026.</p>
      <h3>Supergirl</h3>
      <p>
        Chỉ ít phút xuất hiện ở cuối phim Superman, "Supergirl" Kara Zor-El dễ dàng khiến khán giả
        phát cuồng bởi vẻ ngoài đáng yêu, trái ngược hẳn người anh Superman nghiêm nghị. Milly
        Alcock hoàn toàn lột xác so với vai diễn Rhaenyra Targaryen thời trẻ trong House Of The
        Dragon.
      </p>
      <p>
        Tuy Superman không đạt được doanh thu tỉ USD nhưng con số 617 triệu USD cho viên gạch đầu
        tiên của loạt phim mới cũng đủ làm ngài giám đốc James Gunn và người hâm mộ hài lòng. Dẫu
        vậy, ở giai đoạn phim siêu anh hùng đang thoái trào như hiện tại, một bộ phim đầu tư khủng
        cộng thêm vai chính là diễn viên còn khá mới vẫn là bài toán mạo hiểm mà WB và DC Comics
        phải giải. Hãy cùng chờ xem James Gunn sẽ tung chiêu bài độc lạ nào để kéo khán giả ra rạp
        thưởng thức Supergirl.
      </p>
      <p>
        Ngoài Milly Alcok, dàn diễn viên Supergirl gồm Matthias Schoenaerts, Eve Ridley, David
        Krumholtz, Emily Beecham. Đặc biệt, phim có sự tham gia của Jason Momoa.
      </p>
      <p>Phim mới Supergirl dự kiến khởi chiếu 26.06.2026.</p>
      <h3>Minions 3</h3>
      <p>
        Franchise Despicable Me là thương hiệu hoạt hình đình đám hàng đầu thế giới. Chỉ với bốn
        phần Kẻ Trộm Mặt Trăng và hai phần Minions, Gru và đám Minions đã cuỗm đến hơn 5,6 tỷ USD
        tại các rạp chiếu phim toàn cầu. Chưa kể doanh thu khổng lồ từ các mặt hàng ăn theo. Chính
        vì vậy, dù chất lượng phim gặp không ít lời chê bai, chẳng có lí do gì để Universal trì hoãn
        việc ra mắt phần tiếp theo của Minions.
      </p>
      <p>
        Đám chuối vàng làm gì trên màn ảnh đâu quan trọng, Rotten Tomatoes có chấm phim mới cao hơn
        55% (Minions) hay 69% (Minions: The Rise Of Gru) hay không cũng chẳng quan trọng nốt. Chúng
        ta vẫn ra rạp xem chúng bất chấp chất lượng phim. Vì đó là Minions!
      </p>
      <p>Phim mới Minions 3 dự kiến khởi chiếu 01.07.2026.</p>
      <h3>The Odyssey</h3>
      <p>
        Sau Oppenheimer thắng đến bảy tượng vàng Oscar và mang về cho bản thân giải Đạo diễn xuất
        sắc nhất, Christopher Nolan trở lại màn ảnh bằng sử thi của Homer – Odyssey. Sau mười năm
        ròng rã chiến đấu rồi tiêu diệt thành Troy, người anh hùng Odysseus cùng các đồng đội giương
        buồm trở về quê nhà. Không ai ngờ tới, chuyến đi này cũng mất đến mười năm với hàng loạt
        biến cố khủng khiếp xảy ra.
      </p>
      <p>
        Christopher Nolan là một trong những đạo diễn nổi danh nhất hiện tại. The Odyssey còn là dự
        án trở lại sau khi thắng tượng vàng. Chẳng có gì ngạc nhiên khi dàn diễn viên phim mới lại
        hùng hậu đến vậy. Phim quy tụ dàn diễn viên khủng gồm: Tom Holland, Anne Hathaway, Robert
        Pattinson, Lupita Nyong'o, Zendaya và Charlize Theron.
      </p>
      <p>
        Người được chọn thủ vai người anh hùng mưu mẹo Odysseus là ngôi sao có 3 đề cử Oscar diễn
        xuất – Matt Damon.
      </p>
      <p>Phim mới The Odyssey dự kiến khởi chiếu 17.07.2026.</p>
      <h3>Spider-Man: Brand New Day</h3>
      <p>
        Cậu nhóc khu Brooklyn xuất hiện lần đầu ở Captain America: Civil War sắp có phim riêng thứ
        4. Sau sai lầm chẳng thể cứu vãn ở phần cũ, Peter Parker gần như mất hết tất cả. Người dì
        yêu thương, bạn thân, bạn gái và cả những người đồng đội cùng vào sinh ra tử. Kí ức về cậu
        bị xóa sạch. Ở phần phim mới, Người Nhện không-còn-nhí sẽ đối mặt mọi thứ như thế nào?
      </p>
      <p>
        Bên cạnh đó, diễn biến ở Spider-Man: Brand New Day trình chiếu vào tháng 7 liệu có liên kết
        trực tiếp Avengers: Doomsday?
      </p>
      <p>
        Ngay cả trong giai đoạn các fan bớt cuồng nhiệt với vũ trụ điện ảnh Marvel, thương hiệu
        Spider-Man vẫn giữ sức hút mãnh liệt. Liệu phim riêng siêu anh hùng hiếm hoi thực hiện đến
        phần thứ 4 này có còn hấp dẫn? Đây là bài toán khó cho Tom Holland và ekip!
      </p>
      <p>Phim mới Spider-Man: Brand New Day dự kiến khởi chiếu 31.07.2026.</p>
      <h3>Dune: Part Three</h3>
      <p>
        Năm 2021, Dune ra mắt và đạt doanh thu hơn 429 triệu USD. Năm 2024, Dune: Part Two thu về
        hơn 715 triệu USD tại phòng vé toàn cầu. Doanh thu tăng, chất lượng phim cũng tăng từ điểm
        83% tươi ngon ở phần 1 lên 92% (Dune: Part Two). Thương hiệu phim khoa học viễn tưởng do nhà
        văn Frank Herbert chấp bút được nhà làm phim Denis Villeneuve chuyển thể khó chỗ nào chê
        trên màn ảnh rộng. Dĩ nhiên, không thể không kể đến dàn diễn viên tài năng: Rebecca
        Ferguson, Josh Brolin, Stellan Skarsgård, Dave Bautista, Charlotte Rampling, Javier Bardem,
        Austin Butler, Léa Seydoux và Zendaya… Nổi bật nhất chắc chắn là một trong những diễn viên
        trẻ xuất sắc nhất hiện nay, ứng cử viên hàng đầu cho tượng vàng Oscar 2026 – Timothée
        Chalamet.
      </p>
      <p>
        Sau diễn biến gây sốc ở cuối phần 2, con đường phía trước của Paul Atreides ra sao? Cô em
        gái Alia Atreides (Anya Taylor-Joy) sẽ mang đến tương lai không ai ngờ tới!
      </p>
      <p>Phim mới Dune: Part Three dự kiến khởi chiếu 18.12.2026.</p>
      <h3>Avengers: Doomsday</h3>
      <p>
        Thoáng chốc, đỉnh cao Vũ trụ điện ảnh Marvel – Avengers: Endgame đã trôi qua bảy năm. Suốt
        bảy năm đó, dù chất lượng phim vẫn tốt, với hàng loạt tác phẩm được đánh giá “tươi ngon”
        trên Rotten Tomatoes, Marvel Studios không thể tái hiện thành công năm 2019 lần nữa. Thậm
        chí, nhiều lần, các tác phẩm xuất sắc lại rơi vào cảnh thua lỗ đáng tiếc như Thunderbolts
        (2025).
      </p>
      <p>
        Quyết tâm xóa dớp, Marvel Studios mời Robert Downey Jr. trở lại. “Công thần” khai sinh MCU
        quay về không phải bằng hình ảnh nhà tỉ phú Tony Stark mà ở vai trò mới – siêu phản diện
        Doctor Doom. Bên cạnh đó, cựu “Captain America” Steve Rogers - Chris Evans cũng tái xuất
        trong trailer mới. Hiện nay, Avengers: Doomsday đã ra mắt 4 teaser với Steve Rogers, Thor,
        “Black Panther” Shuri và sự trở về của đứa con lâu năm từ 20th Century Fox – X-Men.
      </p>
      <p>
        Vẫn còn quá sớm để nói rằng Avengers: Doomsday sẽ giúp MCU lấy lại ánh hào quang năm cũ
        nhưng chắc chắn rằng sở hữu một dàn nhân vật hùng hậu như thế, bất cứ người hâm mộ nào cũng
        sẵn sàng ra rạp ít nhất hai lần.
      </p>
      <p>Phim mới Avengers: Doomsday dự kiến khởi chiếu 18.12.2026.</p>
    </>
  )
}
