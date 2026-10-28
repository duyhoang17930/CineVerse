export type EditorialEntry = {
  slug: string
  title: string
  image: string
  views: number
  excerpt: string
  country?: string
  genre?: string
  year?: string
}
export const libraryEntries: EditorialEntry[] = [
  {
    slug: 'avengers-endgame',
    title: 'Avengers: Endgame',
    image: 'avengers-endgame-aed0702b.jpg',
    views: 2615499,
    excerpt:
      'Cú búng tay của Thanos đã khiến toàn bộ dân số biến mất một nửa. Các siêu anh hùng đánh mất bạn bè, người thân và đánh mất cả chính mình. Bộ sáu Avengers đầu tiên tứ tán. Iron Man kẹt lại ngoài không gian, Hawkeye mất tích. Thor, Captain America, Hulk và Black Widow đều chìm trong nỗi đau vô tận vì mất đi những người thân yêu. Họ phải làm gì để cứu vãn mọi chuyện ở Avengers: Hồi Kết?',
  },
  {
    slug: 'avengers-infinity-war',
    title: 'AVENGERS: INFINITY WAR',
    image: 'avengers-infinity-war-57b4b5e1.webp',
    views: 1342077,
    excerpt:
      'Biệt Đội Siêu Anh Hùng và đồng minh tiếp tục bảo vệ thế giới khỏi những mối đe dọa đến từ ngoài vũ trụ. Đối thủ lần này của họ là kẻ hùng mạnh nhất: Thanos.',
  },
  {
    slug: 'cua-lai-vo-bau',
    title: 'Cua Lại Vợ Bầu',
    image: 'cua-lai-vo-bau-020c31ac.jpg',
    views: 1059374,
    excerpt: '',
    country: 'Việt Nam',
    genre: 'Hài',
    year: '2021',
  },
  {
    slug: 'aquaman',
    title: 'Aquaman',
    image: 'aquaman-a701c7aa.webp',
    views: 930097,
    excerpt:
      'Arthur Curry là kết tinh tình yêu của một người đàn ông bình thường và vị nữ vương đại dương. Mặc dù không muốn dính líu vào cuộc tranh giành quyền lực của hoàng tộc nhưng rốt cuộc, anh vẫn phải đối mặt với người em cùng mẹ khác cha để quyết định xem ai sẽ là người ngồi lên ngai vàng.',
  },
  {
    slug: 'lat-mat-nha-co-khach',
    title: 'Lật Mặt: Nhà Có Khách',
    image: 'lat-mat-nha-co-khach-5cb44edf.webp',
    views: 806240,
    excerpt:
      'Dự án điện ảnh tiếp theo thuộc series phim Lật Mặt của đạo diễn Lý Hải là câu chuyện xoay quanh chuyến về thăm quê đầy trắc trở của Vy và những người bạn. Theo đó, tại nhà của Vy, nhóm bạn lần lượt gặp phải các tình huống vô cùng kỳ bí, lạ lùng. Đâu là lời giải đáp cho những bí ẩn đang rình rập quanh họ?',
  },
  {
    slug: 'captain-marvel',
    title: 'Captain Marvel',
    image: 'captain-marvel-adf2ee8d.webp',
    views: 789982,
    excerpt:
      'Không chỉ từng là một người lính thuộc quân đội Mỹ, Carol Denvers còn chính là Captain Marvel. Liệu bộ phim đầu tiên về nữ chiến binh đầy quyền uy và sức mạnh của vũ trụ điện ảnh Marvel có đáp ứng được mong đợi của khán giả?',
  },
  {
    slug: 'deadpool-2',
    title: 'DEADPOOL 2',
    image: 'deadpool-2-2a3cbb09.webp',
    views: 761910,
    excerpt:
      'Sau khi suýt chết, gã phản anh hùng Deadpool của chúng ta (Wade Wilson) theo đuổi giấc mơ trở thành người pha chế rượu nóng bỏng nhất của Mayberry đồng thời học cách đối mặt với sự thiếu thốn giác quan của mình. Xem ngay!',
  },
  {
    slug: 'venom',
    title: 'VENOM',
    image: 'venom-d14b5dbc.webp',
    views: 743427,
    excerpt:
      'Chàng phóng viên Eddie Brock bí mật theo dõi âm mưu xấu xa của một tổ chức và bị nhiễm phải Symbiote và trở thành quái vật Venom đầy nguy hiểm.',
  },
  {
    slug: 'hai-phuong',
    title: 'Hai Phượng',
    image: 'hai-phuong-3b959347.webp',
    views: 730020,
    excerpt: 'Hai Phượng do "đả nữ" Ngô Thanh Vân thủ vai chính sẽ ra rạp vào 22.02.2019.',
  },
  {
    slug: 'the-gioi-khung-long-vuong-quoc-sup-do',
    title: 'JURASSIC WORLD: FALLEN KINGDOM',
    image: 'jurassic-world-fallen-kingdom-b3db7346.webp',
    views: 715946,
    excerpt:
      'Khi tiến hành chiến dịch giải cứu những con khủng long khỏi tuyệt chủng vì thảm họa núi lửa, nhóm thám hiểm vô tình khám phá ra một âm mưu có thể khiến toàn bộ hành tinh đối mặt với một hiểm họa to lớn chưa từng thấy kể từ thời tiền sử.',
  },
  {
    slug: 'the-nun',
    title: 'THE NUN',
    image: 'the-nun-8880bbd7.webp',
    views: 676083,
    excerpt:
      'Sau The Conjuring 2, ma sơ Valak trở lại và đáng sợ hơn rất nhiều. The Nun hứa hẹn là một trong những phim kinh dị gây ám ảnh nhất trong năm 2018.',
  },
  {
    slug: 'lat-mat-ba-chang-khuyet',
    title: 'LẬT MẶT: BA CHÀNG KHUYẾT',
    image: 'lat-mat-ba-chang-khuyet-881c29ff.webp',
    views: 668582,
    excerpt:
      'Lật Mặt: Ba Chàng Khuyết là hành trình tìm lại người thân của ba người bạn Tâm - Đức - Lộc tuy kém may mắn phải chịu khuyết tật trên cơ thể và bị cha mẹ bỏ rơi từ nhỏ nhưng luôn lạc quan với cuộc đời. Xem ngay!',
  },
  {
    slug: 'chi-muoi-ba',
    title: 'Chị Mười Ba',
    image: 'chi-muoi-ba-9d5b8c3d.webp',
    views: 625897,
    excerpt:
      'Sau thành công của webdrama Thập Tam Muội, "hoa hậu hài" Thu Trang tiến công màn ảnh rộng bằng phim điện ảnh Chị Mười Ba.',
  },
  {
    slug: 'incredibles-2',
    title: 'INCREDIBLES 2',
    image: 'incredibles-2-fdd3575f.webp',
    views: 590447,
    excerpt:
      'Gia đình siêu nhân 2 kể về những cuộc phiêu lưu của gia đình siêu nhân Parrs. Nhà Parrs bao gồm bố Bob, còn được biết tới là Mr. Incredible có sức khỏe phi thường, Helen, vợ của Bob, hay Elastic Girl có khả năng co giãn cơ thể. Và con của họ: Violet có khả năng tàng hình và tạo ra trường bảo vệ, Dash với khả năng chạy siêu nhanh và Jack-Jack có khả năng biến đổi thành nhiều dạng khác nhau. Phần hai của phim tiếp nối sát nội dung của phần một, ngay khi cả gia đình chạm trán Undermine.',
  },
  {
    slug: 'chang-vo-cua-em',
    title: 'CHÀNG VỢ CỦA EM',
    image: 'chang-vo-cua-em-227cbc07.webp',
    views: 561149,
    excerpt:
      'Mai là một người tài năng và thành công khiến ai cũng phải ngưỡng mộ, ngoại trừ khả năng làm việc nhà. Sau nhiều lần thất bại, Mai cảm thấy rất hài lòng khi gặp được Ngọc. Tuy nhiên, cô không hề biết rằng người giúp việc thực sự đó lại là anh trai của Ngọc - Hùng - cũng chính là kẻ khó chịu mà cô hay chạm trán ở công viên. Liệu Mai sẽ làm gì sau khi phát hiện ra sự thật này?',
  },
]
export const actorEntries: EditorialEntry[] = [
  {
    slug: 'chris-evans',
    title: 'Chris Evans',
    image: 'chris-evans-ed5fba79.webp',
    views: 156165,
    excerpt:
      'Khác với Chris Hemsworth vẫn đang loay hoay trong hình tượng vị thần sấm sét, đa số người hâm mộ vẫn nhìn nhận rõ ràng, Chris Evans và Captain America là hai con người hoàn toàn khác nhau.',
  },
  {
    slug: 'margot-robbie',
    title: 'Margot Robbie',
    image: 'margot-robbie-7cafe43b.webp',
    views: 129609,
    excerpt:
      'Dĩ nhiên, có nhan sắc chẳng bao giờ là đủ để đảm bảo cho chiếc vé thành công tại Hollywood, Margot còn phải cố gắng nhiều. Nhưng ta biết, hiện nay nàng xứng đáng được coi là minh tinh hạng A!',
  },
  {
    slug: 'charlize-theron',
    title: 'Charlize Theron',
    image: 'charlize-theron-626ea042.webp',
    views: 105046,
    excerpt:
      'Bắt đầu từ vai diễn không có lời thoại, chỉ xuất hiện 3 giây trong một bộ phim hạng B, Charlize Theron nay đã trở thành nữ thần của Hollywood.',
  },
  {
    slug: 'robert-downey-jr',
    title: 'Robert Downey Jr.',
    image: 'robert-downey-jr-52d5c7d5.webp',
    views: 101701,
    excerpt:
      'Thành công lớn ở giai đoạn đầu sự nghiệp nhưng nghiện ngập từ bé, có phim kiếm cả tỉ đôla lại từng lang thang không xu dính túi, 2 lần đề cử Oscar đi kèm với những lần vào tù ra khám… Nếu phải chọn cuộc đời một ngôi sao để viết kịch bản phim, thì “cuộc đời của Robert Downey Jr” sẽ là kịch bản nằm ở tốp kịch tính và ăn khách nhất.',
  },
  {
    slug: 'hugh-jackman',
    title: 'Hugh Jackman',
    image: 'hugh-jackman-7fb57cfc.webp',
    views: 98717,
    excerpt:
      'Ngoài gương mặt đẹp trai, thân hình rắn chắc và số tài lẻ không đếm nổi, Hugh Jackman còn có một niềm tự hào mà khó minh tinh Hollywood nào không ganh tị.',
  },
  {
    slug: 'johnny-depp',
    title: 'Johnny Depp',
    image: 'johnny-depp-e10aaf5c.webp',
    views: 90912,
    excerpt:
      'Từng là một trong những nam diễn viên được trả thù lao nhiều nhất Hollywood, từng là cần câu lợi nhuận khổng lồ với hàng tỷ $ kiếm được, Johnny Depp nay chỉ còn là cái bóng trong hào quang quá khứ.',
  },
  {
    slug: 'jennifer-lawrence',
    title: 'Jennifer Lawrence',
    image: 'jennifer-lawrence-6f3c3618.webp',
    views: 87505,
    excerpt:
      'Sẽ rất lâu rất lâu nữa, nước Mỹ mới sinh ra một cô gái hội đủ cả nhan sắc, tài năng, cá tính và được thần may mắn chiếu cố như Jennifer Lawrence.',
  },
  {
    slug: 'dwayne-johnson',
    title: 'Dwayne Johnson',
    image: 'dwayne-johnson-c6b596e6.webp',
    views: 85937,
    excerpt:
      "Có nhiều biệt danh như The People's Champion, The Brahma Bull, The Great One… nhưng người ta thường nhớ đến Dwayne Johnson với cái tên The Rock.",
  },
  {
    slug: 'jason-statham',
    title: 'Jason Statham',
    image: 'jason-statham-0a9891ce.webp',
    views: 63925,
    excerpt:
      'Làm thế nào một anh hói đầu có thể sexy? Hãy nhìn Jason Statham và bạn sẽ hiểu đôi khi đàn ông hói còn đẹp trai gấp ngàn lần các anh chàng có tóc.',
  },
  {
    slug: 'scarlett-johansson',
    title: 'Scarlett Johansson',
    image: 'scarlett-johansson-87c3a4ac.webp',
    views: 62739,
    excerpt:
      'Nếu phải chọn ra một nữ diễn viên thành công nhất đầu thế kỷ 21 ở Hollywood, nhiều người sẽ không ngần ngại gọi tên Scartlett Johansson. Ở tuổi 36, “biểu tượng Sex” thời hiện đại của Kinh đô Ánh sáng đã đạt được gần như mọi danh vọng, tiền tài, và vị thế nhiều người phải mơ ước.',
  },
  {
    slug: 'cate-blanchett',
    title: 'Cate Blanchett',
    image: 'cate-blanchett-f15845a7.jpg',
    views: 62305,
    excerpt:
      'Có những người sinh ra đã được định sẵn trở thành ngôi sao, Cate Blanchett chính là một phụ nữ như thế.',
  },
  {
    slug: 'tom-hiddleston',
    title: 'Tom Hiddleston',
    image: 'tom-hiddleston-72aa0866.webp',
    views: 61929,
    excerpt:
      'Hiện nay, thế giới biết đến Tom Hiddleston với hai biệt danh - “Loki” và “bạn trai (cũ) của Taylor Swift”. Thế nhưng, các fan của Tom Hiddleston đều hiểu rằng, anh ấy có nhiều thứ thú vị hơn nhiều.',
  },
  {
    slug: 'chris-hemsworth',
    title: 'Chris Hemsworth',
    image: 'chris-hemsworth-7122c676.webp',
    views: 57219,
    excerpt:
      'Gần mười năm sau Achilles của Brad Pitt, thế giới lần nữa được chứng kiến một nam diễn viên với ngoại hình hoàn hảo như một vị thần Hy Lạp. Anh ấy là Chris Hemsworth.',
  },
  {
    slug: 'ryan-reynolds',
    title: 'Ryan Reynolds',
    image: 'ryan-reynolds-fb0ee0c1.webp',
    views: 52076,
    excerpt:
      'Được xem là “ca khó” của Hollywood trong một thời gian dài, Ryan Reynolds rốt cuộc cũng đã bước vào danh sách hạng A với Deadpool, bộ phim siêu anh hùng phá cách năm 2016.',
  },
  {
    slug: 'emilia-clarke',
    title: 'Emilia Clarke',
    image: 'emilia-clarke-5cd2f7d6.webp',
    views: 50856,
    excerpt:
      'Không như những cô tiểu thư Anh quốc kiểu mẫu khác, Emilia Clarke mang trong người nét sôi nổi phóng khoáng của cô gái vùng Đông Nam.',
  },
]
export const directorEntries: EditorialEntry[] = [
  {
    slug: 'james-wan',
    title: 'James Wan',
    image: 'james-wan-3139ae84.webp',
    views: 69004,
    excerpt:
      'Khi Hollywood vẫn còn bị chỉ trích về nạn phân biệt chủng tộc, khi những tài năng da màu đều phải chật vật để tìm chỗ đứng, một người đàn ông đã chứng minh rằng chỉ cần có khả năng kiệt xuất thì dù ở đâu hay bất cứ vị trí nào, bạn cũng sẽ tỏa sáng. Anh ấy là James Wan.',
  },
  {
    slug: 'le-bao-trung',
    title: 'Lê Bảo Trung',
    image: 'le-bao-trung-e1c76707.webp',
    views: 33531,
    excerpt:
      'Tốt nghiệp xuất sắc khoa đạo diễn TRƯỜNG ĐẠI HỌC SÂN KHẤU ĐIỆN ẢNH TP. HCM, TRƯỜNG ĐẠI HỌC ĐIỆN ẢNH HÀ NỘI, khóa học làm phim của TRƯỜNG UNIVERSITY SOUTHERN CALIFORNIA(USC) - HOA KỲ, Đạo diễn LÊ BẢO TRUNG đã thành công với nhiều phim điện ảnh đạt doanh thu cao.',
  },
  {
    slug: 'dong-dang-giao',
    title: 'Đồng Đăng Giao',
    image: 'ong-ang-giao-006533a0.webp',
    views: 32038,
    excerpt: 'đang cập nhật',
  },
  {
    slug: 'nsnd-tran-ngoc-giau',
    title: 'NSND Trần Ngọc Giàu',
    image: 'nsnd-tran-ngoc-giau-6b01de26.webp',
    views: 31682,
    excerpt: 'Đang cập nhật',
  },
  {
    slug: 'khieu-thu-dich-tieu-tinh',
    title: 'Khiếu Thú Dịch Tiểu Tinh',
    image: 'khieu-thu-dich-tieu-tinh-323081cd.webp',
    views: 31009,
    excerpt: 'Đang cập nhật',
  },
  {
    slug: 'vu-ngoc-phuong',
    title: 'Vũ Ngọc Phượng',
    image: 'vu-ngoc-phuong-ad0044b3.webp',
    views: 30683,
    excerpt: 'đang cập nhật',
  },
  {
    slug: 'viet-max',
    title: 'Việt Max',
    image: 'viet-max-46d2f3ae.webp',
    views: 28031,
    excerpt: 'Đang cập nhật',
  },
  {
    slug: 'nicholas-stoller',
    title: 'Nicholas Stoller',
    image: 'nicholas-stoller-a248f577.webp',
    views: 27981,
    excerpt: 'Đang cập nhật',
  },
  {
    slug: 'ham-tran',
    title: 'Hàm Trần',
    image: 'ham-tran-ffcabe87.webp',
    views: 18871,
    excerpt:
      'Hàm Trần hay Trần Hàm, tên thật Trần Quang Hàm (sinh năm 1974) là một người Mỹ gốc Việt nổi tiếng với vai trò đạo diễn phim, sản xuất phim, biên kịch phim và dựng phim',
  },
  {
    slug: 'lam-le-dung',
    title: 'Lâm Lê Dũng',
    image: 'lam-le-dung-24fdd40d.webp',
    views: 16055,
    excerpt: 'Đang cập nhật',
  },
  {
    slug: 'michael-bay',
    title: 'Michael Bay',
    image: 'michael-bay-54d97233.webp',
    views: 15484,
    excerpt:
      'Một nhà sản xuất có thể kiếm hàng tỷ $ dù phim nào ra rạp cũng bị “gạch đá” nặng nề. Một đạo diễn bị gọi là kẻ bất tài nhưng vẫn có thể mời được các ngôi sao hàng đầu vào phim của mình. Chỉ có thể là Michael Bay.',
  },
  {
    slug: 'anthony-russo',
    title: 'Anthony Russo',
    image: 'anthony-russo-25f03a66.webp',
    views: 13714,
    excerpt: 'Đang cập nhật',
  },
  {
    slug: 'patty-jenkins',
    title: 'Patty Jenkins',
    image: 'patty-jenkins-af73d9ef.webp',
    views: 13083,
    excerpt:
      'Không phải Zack Snyder vĩ đại, Patty Jenkins mới là đạo diễn bộ phim đầu tiên của DCEU đạt điểm “tươi ngon” trên Rotten Tomatoes.',
  },
  {
    slug: 'christopher-nolan',
    title: 'Christopher Nolan',
    image: 'christopher-nolan-1d48109a.jpg',
    views: 12851,
    excerpt:
      'Nổi tiếng với phong cách dựng phim hack não cùng lối kể chuyện thu hút và phi tuyến tính, biên kịch kiêm đạo diễn Christopher Nolan là nhà làm phim nổi tiếng hàng đầu hiện nay. Đôi lúc, tên tuổi Nolan còn lấn át cả dàn diễn viên nổi tiếng tham gia phim do ông thực hiện.',
  },
  {
    slug: 'nhat-trung',
    title: 'Nhất Trung',
    image: 'nhat-trung-35731775.jpg',
    views: 10830,
    excerpt: 'Đang cập nhật...',
  },
]
