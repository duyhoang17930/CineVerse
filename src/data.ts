import manifest from './data/asset-manifest.json'
import type { Article, Cinema, Movie, Person, Product, Promotion } from './types'

type AssetManifest = { byAlias: Record<string, string[]> }
const assets = manifest as AssetManifest

export function routeSlug(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export function assetFor(label: string, fallback = '/assets/reference/fallback-poster.svg') {
  const key = label.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  if (assets.byAlias[key]?.[0]) return assets.byAlias[key][0]
  const partial = Object.keys(assets.byAlias).filter((alias) => alias.includes(key) || key.includes(alias)).sort((a, b) => Math.abs(a.length - key.length) - Math.abs(b.length - key.length))[0]
  return (partial && assets.byAlias[partial]?.[0]) || fallback
}

export const movies: Movie[] = [
  {
    slug: 'an-mang-karaoke', title: 'Án Mạng Karaoke', poster: assetFor('an-mang-karaoke'), score: 7.8, age: 'T16', duration: 96, release: '21/10/2026', genres: ['Kinh dị', 'Hài đen'], country: 'Việt Nam', director: 'Hoàng Lê', cast: ['Đại Nghĩa', 'Đoàn Thiên Ân', 'Vân Dung', 'Thanh Sơn', 'Trịnh Thảo'], status: 'now-showing',
    synopsis: 'Một người phụ nữ mê hát karaoke bất ngờ trở thành nạn nhân trong vụ án mạng tại căn homestay biệt lập. Những người hàng xóm lần lượt bị cuốn vào một chuỗi bí mật vừa tréo ngoe vừa rùng rợn.',
  },
  {
    slug: 'coi-nguyen', title: 'Cõi Nguyền', poster: assetFor('the-curse'), score: 7.2, age: 'T18', duration: 104, release: '23/10/2026', genres: ['Kinh dị'], country: 'Việt Nam', director: 'Lê Hoàng', cast: ['Quốc Trường', 'Bảo Anh'], status: 'now-showing', synopsis: 'Một chuyến trở về tưởng như bình thường đánh thức lời nguyền cũ và những điều gia đình đã cố chôn giấu.'
  },
  {
    slug: 'ngu-mieu-pha-an', title: 'Ngự Miêu Phá Án', poster: assetFor('the-royal-cat'), score: 9, age: 'T13', duration: 118, release: '22/10/2026', genres: ['Hành động', 'Phiêu lưu'], country: 'Trung Quốc', director: 'Trần Gia Thượng', cast: ['Tiêu Chiến', 'Trang Đạt Phi'], status: 'now-showing', synopsis: 'Một vụ án kỳ lạ mở ra cuộc truy tìm sự thật giữa chốn cung đình.'
  },
  {
    slug: 'hybe-cheering-party', title: 'Hybe Cheering Party', poster: assetFor('hybe-cheering-party'), score: 9, age: 'T13', duration: 110, release: '28/10/2026', genres: ['Âm nhạc', 'Sự kiện'], country: 'Hàn Quốc', director: 'HYBE', cast: ['HYBE Artists'], status: 'now-showing', synopsis: 'Đại tiệc cổ vũ dành cho người hâm mộ trên màn ảnh rộng.'
  },
  {
    slug: 'enhypen-world-tour', title: "ENHYPEN World Tour 'Blood Saga'", poster: assetFor('enhypen-world-tour-blood-saga'), score: 9.5, age: 'T13', duration: 130, release: '29/10/2026', genres: ['Âm nhạc', 'Sự kiện'], country: 'Hàn Quốc', director: 'HYBE', cast: ['ENHYPEN'], status: 'now-showing', synopsis: 'Trải nghiệm concert tour của ENHYPEN tại rạp.'
  },
  {
    slug: 'txt-world-tour', title: "TXT World Tour 'Act : Tomorrow'", poster: assetFor('txt-world-tour-act-tomorrow'), score: 9.6, age: 'K', duration: 125, release: '30/10/2026', genres: ['Âm nhạc', 'Sự kiện'], country: 'Hàn Quốc', director: 'HYBE', cast: ['TOMORROW X TOGETHER'], status: 'now-showing', synopsis: 'Một đêm diễn đầy năng lượng được đưa lên màn ảnh lớn.'
  },
  {
    slug: 'seventeen-world-tour', title: 'SEVENTEEN World Tour [New_]', poster: assetFor('seventeen-world-tour-new'), score: 9.7, age: 'T13', duration: 140, release: '31/10/2026', genres: ['Âm nhạc', 'Sự kiện'], country: 'Hàn Quốc', director: 'PLEDIS', cast: ['SEVENTEEN'], status: 'now-showing', synopsis: 'Concert tour với âm thanh và hình ảnh sống động.'
  },
  {
    slug: 'oan-linh-doi-mang', title: 'Oán Linh Đòi Mạng', poster: assetFor('perumahan-laddaland'), score: 7.2, age: 'T18', duration: 102, release: '23/10/2026', genres: ['Kinh dị'], country: 'Thái Lan', director: 'Sophon Sakdaphisit', cast: ['Nadech Kugimiya'], status: 'now-showing', synopsis: 'Một gia đình chuyển đến khu nhà mới và phát hiện câu chuyện kinh hoàng phía sau những bức tường.'
  },
  {
    slug: 'bambi-lanh-dia-san-moi', title: 'Bambi: Lãnh Địa Săn Mồi', poster: assetFor('bambi-the-reckoning'), score: 8.3, age: 'T16', duration: 82, release: '24/10/2026', genres: ['Kinh dị'], country: 'Anh', director: 'Dan Allen', cast: ['Roxanne McKee'], status: 'now-showing', synopsis: 'Khu rừng yên bình trở thành nơi sinh tồn trước một kẻ săn mồi không ngờ tới.'
  },
  {
    slug: 'gia-dinh-diep-vien-ma-trang', title: 'Gia Đình x Điệp Viên Mã: Trắng', poster: assetFor('spy-x-family-code-white'), score: 9.6, age: 'T13', duration: 110, release: '25/10/2026', genres: ['Hoạt hình', 'Hài'], country: 'Nhật Bản', director: 'Takashi Katagiri', cast: ['Takuya Eguchi', 'Atsumi Tanezaki'], status: 'now-showing', synopsis: 'Gia đình Forger bước vào một nhiệm vụ mới đầy bất ngờ.'
  },
  {
    slug: 'shaun-the-sheep', title: 'Shaun The Sheep: “Quái Lạ” Ghé Nhà', poster: assetFor('shaun-the-sheep'), score: 8.8, age: 'P', duration: 90, release: '26/10/2026', genres: ['Hoạt hình', 'Gia đình'], country: 'Anh', director: 'Steve Cox', cast: ['Justin Fletcher'], status: 'now-showing', synopsis: 'Shaun và đàn cừu gặp một vị khách lạ trong cuộc phiêu lưu mới.'
  },
  {
    slug: 'bi-mat-bi-chon-vui', title: 'Bí Mật Bị Chôn Vùi', poster: assetFor('buried-secrets'), score: 7.9, age: 'T16', duration: 108, release: '26/10/2026', genres: ['Bí ẩn', 'Kinh dị'], country: 'Hàn Quốc', director: 'Kim Jee-woon', cast: ['Kim Go-eun'], status: 'now-showing', synopsis: 'Cuộc điều tra kéo những bí mật tưởng đã ngủ yên trở lại.'
  },
  {
    slug: 'street-fighter', title: 'Street Fighter', poster: assetFor('street-fighter'), score: 9, age: 'T16', duration: 114, release: '05/11/2026', genres: ['Hành động'], country: 'Mỹ', director: 'Kitao Sakurai', cast: ['Andrew Koji', 'Noah Centineo'], status: 'coming-soon', imax: true, synopsis: 'Những chiến binh huyền thoại trở lại trong trận đấu quyết định.'
  },
  {
    slug: 'the-cat-in-the-hat', title: 'The Cat In The Hat', poster: assetFor('the-cat-in-the-hat'), score: 7.7, age: 'P', duration: 95, release: '12/11/2026', genres: ['Hoạt hình', 'Gia đình'], country: 'Mỹ', director: 'Alessandro Carloni', cast: ['Bill Hader'], status: 'coming-soon', synopsis: 'Mèo Mũ Đen mang đến một ngày vui nhộn không giống bất kỳ ngày nào.'
  },
  {
    slug: 'godzilla-minus-zero', title: 'Godzilla Minus Zero', poster: assetFor('godzilla-minus-zero'), score: 9.6, age: 'T13', duration: 125, release: '20/11/2026', genres: ['Hành động', 'Khoa học viễn tưởng'], country: 'Nhật Bản', director: 'Takashi Yamazaki', cast: ['Ryunosuke Kamiki'], status: 'coming-soon', imax: true, synopsis: 'Mối đe dọa khổng lồ trỗi dậy giữa một Nhật Bản đang tái thiết.'
  },
  {
    slug: 'avengers-doomsday', title: 'Avengers: Doomsday', poster: assetFor('avengers-doomsday'), score: 9.7, age: 'T13', duration: 145, release: '18/12/2026', genres: ['Hành động', 'Siêu anh hùng'], country: 'Mỹ', director: 'Anthony Russo, Joe Russo', cast: ['Robert Downey Jr.', 'Chris Hemsworth'], status: 'coming-soon', imax: true, synopsis: 'Các siêu anh hùng đối mặt với một mối đe dọa mới trên quy mô toàn vũ trụ.'
  },
  {
    slug: 'dune-part-three', title: 'Dune: Part Three', poster: assetFor('dune-3'), score: 8.7, age: 'T13', duration: 155, release: '25/12/2026', genres: ['Khoa học viễn tưởng', 'Phiêu lưu'], country: 'Mỹ', director: 'Denis Villeneuve', cast: ['Timothée Chalamet', 'Zendaya'], status: 'coming-soon', imax: true, synopsis: 'Hành trình của Paul Atreides bước sang chương mới.'
  },
  {
    slug: 'an-mang-xem-hoan-hao', title: 'Án Mạng Xém Hoàn Hảo', poster: assetFor('an-mang-xem-hoan-hao'), score: 8.1, age: 'T16', duration: 103, release: '27/10/2026', genres: ['Hài', 'Bí ẩn'], country: 'Việt Nam', director: 'Nguyễn Quang Dũng', cast: ['Thái Hòa', 'Thu Trang'], status: 'now-showing', synopsis: 'Một kế hoạch hoàn hảo bắt đầu rối tung bởi những tình huống không ai lường trước.'
  },
  {
    slug: 'trai-buon-nguoi', title: 'Trại Buôn Người', poster: assetFor('trai-buon-nguoi'), score: 8.4, age: 'T18', duration: 112, release: '18/10/2026', genres: ['Hành động', 'Tội phạm'], country: 'Việt Nam', director: 'Nguyễn Hữu Hoàng', cast: ['Thuận Nguyễn', 'Mạc Văn Khoa'], status: 'now-showing', synopsis: 'Một cuộc giải cứu khốc liệt phơi bày đường dây tội phạm xuyên biên giới.'
  },
  {
    slug: 'bts-arirang', title: "BTS World Tour 'Arirang' In São Paulo: Live Viewing", poster: assetFor('bts-world-tour-arirang-live-viewing'), score: 9.8, age: 'T13', duration: 130, release: '14/11/2026', genres: ['Âm nhạc', 'Sự kiện'], country: 'Hàn Quốc', director: 'HYBE', cast: ['BTS'], status: 'coming-soon', synopsis: 'Đêm diễn São Paulo được truyền trực tiếp đến rạp.'
  },
  {
    slug: 'chi-chi-em-em-3', title: 'Chị Chị Em Em 3', poster: assetFor('chi-chi-em-em-3'), score: 8.5, age: 'T16', duration: 110, release: '20/11/2026', genres: ['Tâm lý', 'Bí ẩn'], country: 'Việt Nam', director: 'Kathy Uyên', cast: ['Kaity Nguyễn', 'Vân Anh'], status: 'coming-soon', synopsis: 'Một mối quan hệ đầy bí mật và những lựa chọn khó khăn.'
  },
  {
    slug: 'clayface', title: 'Clayface', poster: assetFor('clayface'), score: 8.7, age: 'T18', duration: 120, release: '27/11/2026', genres: ['Kinh dị', 'Siêu anh hùng'], country: 'Mỹ', director: 'James Watkins', cast: ['Tom Rhys Harries'], status: 'coming-soon', synopsis: 'Một câu chuyện kinh dị về danh tính, tham vọng, và một gương mặt có thể biến đổi.'
  },
  {
    slug: 'cu-lai-vo-bau', title: 'Cua Lại Vợ Bầu', poster: assetFor('cua-lai-vo-bau'), score: 9, age: 'T16', duration: 102, release: '12/02/2021', genres: ['Hài', 'Gia đình', 'Tình cảm'], country: 'Việt Nam', director: 'Nhất Trung', cast: ['Trấn Thành', 'Ninh Dương Lan Ngọc', 'Khả Như', 'Hữu Châu'], status: 'now-showing', synopsis: 'Trọng Thoại và Nhã Linh yêu nhau đã bảy năm. Những lỗi lầm nhỏ tích tụ thành mâu thuẫn lớn, đúng lúc người cũ Quý Khánh xuất hiện trở lại.'
  },
  {
    slug: 'shang-chi', title: 'Shang Chi And The Ten Rings', poster: assetFor('shang-chi'), score: 8.5, age: 'T13', duration: 132, release: '03/09/2021', genres: ['Hành động', 'Siêu anh hùng'], country: 'Mỹ', director: 'Destin Daniel Cretton', cast: ['Simu Liu', 'Awkwafina'], status: 'now-showing', synopsis: 'Shang-Chi phải đối mặt với quá khứ mà anh từng nghĩ đã bỏ lại.'
  },
]

export const cinemas: Cinema[] = [
  { slug: 'nguyen-du', name: 'Galaxy Cinema Nguyễn Du', city: 'TP Hồ Chí Minh', address: '116 Nguyễn Du, Phường Bến Thành, TP.HCM', phone: '1900 2224', image: assetFor('galaxy-nguyen-du-1'), features: ['Dolby Atmos', 'Phòng chiếu hiện đại'], description: 'Cụm rạp trung tâm với vị trí thuận tiện, nhiều suất chiếu mỗi ngày và đầy đủ dịch vụ tại rạp.' },
  { slug: 'cinex-thiso-mall-sala', name: 'Galaxy CineX Thiso Mall Sala', city: 'TP Hồ Chí Minh', address: 'Tầng 3, TTTM Thiso Mall Sala - 10 Mai Chí Thọ, TP.HCM', phone: '1900 2224', image: assetFor('galaxy-cinex-sala'), features: ['CineX', 'Dolby Atmos', 'Boulevard Lounge'], description: 'Không gian điện ảnh cao cấp với khu vực chờ, trải nghiệm ẩm thực và nhiều tiện ích tại rạp.' },
  { slug: 'aeon-mall-thanh-khe', name: 'Galaxy CineX AEON Mall Thanh Khê', city: 'Đà Nẵng', address: 'Tầng 4, AEON Mall Thanh Khê, 46 Điện Biên Phủ, Đà Nẵng', phone: '1900 2224', image: assetFor('galaxy-cinex-hanoi-centre'), features: ['CineX', 'Phòng chiếu cao cấp'], description: 'Điểm hẹn xem phim mới tại Đà Nẵng, nằm trong trung tâm thương mại AEON Mall Thanh Khê.' },
  { slug: 'parc-mall', name: 'Galaxy Parc Mall', city: 'TP Hồ Chí Minh', address: 'Tầng 4, TTTM Parc Mall, 547-549 Tạ Quang Bửu, TP.HCM', phone: '1900 2224', image: assetFor('galaxy-parc-mall'), features: ['Cine de Kids', 'Cine de Play', 'CineMunch Eatery'], description: 'Không gian gia đình kết hợp xem phim, vui chơi và ẩm thực.' },
  { slug: 'hanoi-centre', name: 'Galaxy CineX - Hanoi Centre', city: 'Hà Nội', address: 'Tầng 3, Hanoi Centre, 175 Nguyễn Thái Học, Hà Nội', phone: '1900 2224', image: assetFor('galaxy-cinex-hanoi-centre'), features: ['CineX', 'Dolby Atmos'], description: 'Trải nghiệm điện ảnh cao cấp giữa trung tâm Hà Nội.' },
]

export const articles: Article[] = [
  { slug: 'an-mang-karaoke-review', title: '[Review] Án Mạng Karaoke: Thành Công Bất Ngờ Với Hài Đen', image: assetFor('review-an-mang-karaoke-thanh-cong-bat-ngo-voi-hai-den'), category: 'Bình luận phim', date: '27/10/2026', views: '879', excerpt: 'Án Mạng Karaoke mạnh dạn đánh vào chủ đề khó với phim chiếu rạp Việt – hài đen.', body: ['Án Mạng Karaoke mạnh dạn đánh vào chủ đề khó với phim chiếu rạp Việt – hài đen. Đạo diễn Hoàng Lê dùng cái chết của một phụ nữ mê karaoke ở vùng núi hoang vắng để mở ra hàng loạt bí mật đằng sau.', 'Bà Thủy cùng những người hàng xóm Trực, Vy và các nhân vật trong khu nghỉ dưỡng lần lượt trở thành mắt xích của một câu chuyện vừa tréo ngoe vừa khó đoán.', 'Bộ phim tạo được nhịp điệu riêng nhờ đặt tiếng cười cạnh sự căng thẳng. Những lựa chọn hình ảnh và diễn xuất giữ cho câu chuyện có màu sắc khác biệt trong mùa phim Việt.'] },
  { slug: 'shang-chi-chau-a', title: 'Shang Chi And The Ten Rings: Siêu Anh Hùng Châu Á Cần Được Biết Đến Nhiều Hơn', image: assetFor('shang-chi'), category: 'Blog điện ảnh', date: '27/10/2026', views: '14', excerpt: 'Shang Chi là siêu anh hùng châu Á đầu tiên của Marvel và chính thức bước vào vũ trụ điện ảnh năm 2021.', body: ['Shang Chi / Thượng Khí là siêu anh hùng châu Á đầu tiên của Marvel. Anh chính thức xuất hiện trong vũ trụ điện ảnh Marvel ở phim chiếu rạp Shang Chi And The Ten Rings (2021).', 'Bộ phim kết hợp võ thuật, thần thoại và câu chuyện về gia đình. Hành trình của Shang-Chi đặt nhân vật trước lựa chọn giữa quá khứ và cuộc sống mà anh muốn xây dựng.'] },
  { slug: 'phim-hay-thang-10', title: 'Phim Hay Tháng 10.2026: Mùa Chết Chóc', image: assetFor('phim-hay-thang-10-2026-mua-chet-choc'), category: 'Phim hay tháng', date: '01/10/2026', views: '0', excerpt: 'Tháng 10 – tháng của những bộ phim gây sợ hãi tột độ. Cùng điểm qua các tựa phim nổi bật tại rạp.', body: ['Tháng 10 – tháng của những bộ phim gây sợ hãi tột độ. Trại Buôn Người mở đầu bằng những cú đẩy cảm xúc mạnh, trong khi Án Mạng Karaoke mang đến màu sắc hài đen bất ngờ.', 'Lịch phim trong tháng còn có những câu chuyện bí ẩn, chuyến phiêu lưu gia đình và các sự kiện âm nhạc trên màn ảnh rộng.'] },
  { slug: 'sneakshow-la-gi', title: 'Những Điều Cần Biết Về Sneakshow', image: assetFor('sneakshow'), category: 'Blog điện ảnh', date: '20/10/2026', views: '13', excerpt: 'Sneakshow là suất chiếu đặc biệt diễn ra trước khi bộ phim chính thức ra rạp.', body: ['Sneakshow là suất chiếu đặc biệt, suất chiếu sớm diễn ra trước khi bộ phim điện ảnh chính thức ra rạp.', 'Khán giả có thể xem phim sớm hơn lịch khởi chiếu rộng rãi. Suất chiếu, rạp áp dụng và điều kiện vé tùy từng chương trình.'] },
]

export const promotions: Promotion[] = [
  { slug: 'mua-1-tang-1-bap-nuoc', title: 'Mua 1 Tặng 1 Bắp Nước Tại Galaxy CineO Coop Quang Trung', category: 'Bắp nước', image: assetFor('mua-1-tang-1-bap-nuoc-tai-galaxy-cineo-coop-quang-trung'), period: 'Ưu đãi tại Galaxy CineO Coop Quang Trung', excerpt: 'Thêm niềm vui cho buổi xem phim với ưu đãi bắp nước tại Galaxy CineO Coop Quang Trung.', conditions: ['Áp dụng tại Galaxy CineO Coop Quang Trung.', 'Vui lòng kiểm tra điều kiện và thời hạn tại quầy trước khi sử dụng.', 'Ưu đãi không quy đổi thành tiền mặt.'] },
  { slug: 'shopeepay-30k', title: 'Voucher ShopeePay Giảm Đến 30K Dành Tặng Các Stars', category: 'Thành viên', image: assetFor('voucher-shopeepay-giam-den-30k'), period: 'Ưu đãi thành viên', excerpt: 'Nhận ưu đãi khi thanh toán vé xem phim bằng ví điện tử ShopeePay.', conditions: ['Áp dụng theo điều kiện chương trình và phương thức thanh toán.', 'Số lượng mã có hạn.', 'Không áp dụng đồng thời với một số ưu đãi khác.'] },
  { slug: 'bap-ngot-vi-com', title: 'Bắp Ngọt Vị Cốm – Hương Vị Mùa Thu Hà Nội', category: 'Bắp nước', image: assetFor('bap-ngot-vi-com'), period: 'Ưu đãi mùa thu', excerpt: 'Thưởng thức vị bắp mới trong mùa phim tháng 10.', conditions: ['Sản phẩm áp dụng đến khi hết hàng.', 'Hình ảnh chỉ mang tính minh họa.'] },
  { slug: 'u22', title: 'Giá Vé U22 Chỉ Từ 45K', category: 'Ưu đãi vé', image: assetFor('cine-chao-u22'), period: 'Dành cho thành viên từ 22 tuổi trở xuống', excerpt: 'Giá vé ưu đãi và combo U22 tại các cụm rạp áp dụng.', conditions: ['Cần xuất trình giấy tờ tùy thân phù hợp.', 'Giá thay đổi theo rạp và ngày trong tuần.', 'Không áp dụng mua online hoặc một số suất chiếu đặc biệt.'] },
]

export const products: Product[] = [
  { slug: 'minion-stuart', title: 'Mô hình lắp ráp Minion - Jelly Factory Series - Stuart', image: assetFor('mo-hinh-lap-rap-minion-jelly-factory-series-stuart'), price: 179000, category: 'Movie-verse' },
  { slug: 'minion-kevin', title: 'Mô hình lắp ráp Minion - Jelly Factory Series - Kevin', image: assetFor('mo-hinh-lap-rap-minion-jelly-factory-series-kevin'), price: 179000, category: 'Movie-verse' },
  { slug: 'minion-otto', title: 'Mô hình lắp ráp Minion - Jelly Factory Series - Otto', image: assetFor('mo-hinh-lap-rap-minion-jelly-factory-series-otto'), price: 179000, category: 'Movie-verse' },
  { slug: 'conan-omamori', title: 'Bùa Hộ Mệnh Omamori Conan Movie 29', image: assetFor('bua-ho-menh-omamori-conan-movie-29'), price: 65000, category: 'Fan Wibu' },
  { slug: 'conan-popcorn', title: 'Mô hình Conan Popcorn Standee', image: assetFor('mo-hinh-conan-popcorn-standee-conan-movie-29'), price: 129000, category: 'Fan Wibu' },
  { slug: 'hello-kitty', title: 'Blindbag Hello Kitty', image: assetFor('blindbag-hello-kitty'), price: 229000, category: 'Inner Child' },
  { slug: 'capybara-cup', title: 'Ly nước Capybara', image: assetFor('ly-nuoc-capybara'), price: 350000, category: 'Inner Child' },
  { slug: 'bts-popcorn-tin', title: 'BTS ARIRANG Concert Edition Popcorn Tin', image: assetFor('bts-arirang-concert-edition-popcorn-tin'), price: 275000, category: '#Yolo' },
  { slug: 'summer-tote', title: 'Túi Tote Cine Chào Summer - BST Hè Đa Sắc', image: assetFor('tui-tote-cine-chao-summer'), price: 120000, category: 'Hè Đa Sắc' },
  { slug: 'summer-card-strap', title: 'Bộ dây đeo kèm card đựng thẻ Cine Chào Summer', image: assetFor('bo-day-deo-kem-card-dung-the-cine-chao-summer'), price: 90000, category: 'Hè Đa Sắc' },
]

export const people: Person[] = [
  { slug: 'tran-thanh', name: 'Trấn Thành', image: assetFor('tran-thanh'), role: 'Diễn viên', likes: '18.355', bio: 'Trấn Thành tên khai sinh Huỳnh Trấn Thành, là diễn viên hài, người dẫn chương trình, diễn viên lồng tiếng và diễn viên điện ảnh Việt Nam.', credits: ['Cua Lại Vợ Bầu', 'Mai', 'Thỏ Ơi!!', 'Bộ Tứ Báo Thủ', 'Nhà Bà Nữ'] },
  { slug: 'james-wan', name: 'James Wan', image: assetFor('james-wan'), role: 'Đạo diễn', likes: '69.005', bio: 'James Wan là nhà làm phim được biết đến với những tác phẩm kinh dị và các thế giới điện ảnh giàu hình ảnh.', credits: ['The Conjuring 2', 'Aquaman', 'Malignant', 'Insidious'] },
  { slug: 'chris-evans', name: 'Chris Evans', image: assetFor('chris-evans'), role: 'Diễn viên', likes: '156.165', bio: 'Chris Evans là diễn viên người Mỹ, được khán giả biết đến qua nhiều vai diễn điện ảnh và hình tượng Captain America.', credits: ['Avengers: Endgame', 'Captain America', 'Knives Out'] },
  { slug: 'margot-robbie', name: 'Margot Robbie', image: assetFor('margot-robbie'), role: 'Diễn viên', likes: '129.609', bio: 'Margot Robbie là diễn viên và nhà sản xuất phim người Úc.', credits: ['Barbie', 'I, Tonya', 'Once Upon a Time in Hollywood'] },
  { slug: 'le-bao-trung', name: 'Lê Bảo Trung', image: assetFor('le-bao-trung'), role: 'Đạo diễn', likes: '33.531', bio: 'Đạo diễn Việt Nam với nhiều phim điện ảnh dành cho khán giả gia đình.', credits: ['Nắng', 'Bảo Mẫu Siêu Quậy'] },
]

export const faq = [
  { category: 'Ưu đãi', q: 'Làm sao để sử dụng quà tặng tháng sinh nhật?', a: 'Quà tặng được gửi vào tài khoản thành viên đủ điều kiện trong tháng sinh nhật. Đăng nhập để kiểm tra mục ưu đãi và thời hạn sử dụng.' },
  { category: 'Đặt vé và thanh toán', q: 'Tôi có thể đổi hoặc hủy vé đã đặt không?', a: 'Chính sách đổi/hủy tùy theo loại vé và điều kiện đặt vé. Vui lòng kiểm tra thông tin ở bước xác nhận hoặc liên hệ bộ phận hỗ trợ.' },
  { category: 'Tài khoản thành viên', q: 'Làm sao để tích lũy điểm thành viên?', a: 'Đăng nhập tài khoản thành viên khi mua vé hoặc sản phẩm áp dụng. Điểm hiển thị theo giao dịch đủ điều kiện.' },
  { category: 'Đặt vé và thanh toán', q: 'Tôi có thể chọn ghế trước khi thanh toán không?', a: 'Có. Chọn suất chiếu để xem sơ đồ ghế, sau đó hoàn tất thanh toán trong thời gian giữ chỗ hiển thị.' },
  { category: 'Rạp và suất chiếu', q: 'Làm sao xem lịch chiếu tại một cụm rạp?', a: 'Mở mục Rạp / Giá vé, chọn khu vực và cụm rạp. Tại trang chi tiết rạp, chọn ngày để xem các phim và suất chiếu tham khảo.' },
  { category: 'Tài khoản thành viên', q: 'Làm sao liên hệ hỗ trợ?', a: 'Gọi 1900 2224 trong khung giờ hỗ trợ hoặc gửi nội dung qua biểu mẫu Góp Ý.' },
]

export const locations = ['TP Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'An Giang', 'Bà Rịa - Vũng Tàu', 'Bến Tre', 'Cà Mau', 'Đắk Lắk', 'Hải Phòng', 'Khánh Hòa', 'Nghệ An', 'Tây Ninh', 'Thừa Thiên Huế']
export const categories = ['Movie-verse', 'Fan Wibu', 'Inner Child', '#Yolo', 'Hè Đa Sắc']
export const amenityTabs = ['Boulevard Lounge', 'Cine de Play', 'Cinemunch Eatery', 'Didim Playground']

