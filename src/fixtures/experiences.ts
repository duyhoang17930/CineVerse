export const premiumVenues = [
  {
    slug: 'thiso-phan-huy-ich',
    name: 'CineVerse Thiso Mall Phan Huy Ích',
    address:
      'Tầng 4, TTTM Thiso Mall Trường Chinh - Phan Huy Ích - 385 Phan Huy Ích, Phường An Hội Tây, TP.HCM',
    image: 'galaxy-thiso-mall-phan-huy-ich-cfe4829f.jpg',
  },
  {
    slug: 'gold-coast',
    name: 'CineVerse Cine+ Gold Coast Nha Trang',
    address: 'Tầng 8, TTTM Gold Coast - Số 1 Trần Hưng Đạo, Phường Nha Trang, Tỉnh Khánh Hòa',
    image: 'cinemunch-eatery-8-a09f1dd2.jpg',
  },
  {
    slug: 'vincom-vinh',
    name: 'CineVerse Vincom Plaza Vinh',
    address:
      'Tầng L5, Tòa nhà Vincom Plaza Vinh, đường Quang Trung, Phường Thành Vinh, Tỉnh Nghệ An, Việt Nam',
    image: 'galaxy-vincom-plaza-vinh-3cd71b15.jpg',
  },
  {
    slug: 'aeon-hue',
    name: 'CineVerse Aeon Mall Huế',
    address: 'Tầng 4, TTTM AEON Mall Huế, Số 8 Đường Võ Nguyên Giáp, Phường An Cựu, TP.Huế',
    image: 'galaxy-aeon-mall-hue-ae1235f5.jpg',
  },
  {
    slug: 'hanoi-centre',
    name: 'CineVerse CineX - Hanoi Centre',
    address:
      'Tầng 3, tòa Nam, Trung tâm thương mại Hanoi Centre (Tiến Bộ plaza) – Số 175 Nguyễn Thái Học, phường Ô Chợ Dừa, Hà Nội',
    image: 'galaxy-cinex-hanoi-centre-44f2bf33.jpg',
  },
  {
    slug: 'cinex-thiso-mall-sala',
    name: 'CineVerse CineX - Sala',
    address: 'Tầng 3, TTTM Thiso Mall Sala - Số 10 Đường Mai Chí Thọ, Phường An Khánh, TP.HCM',
    image: 'galaxy-cinex-sala-2e5620ef.jpg',
  },
  {
    slug: 'parc-mall',
    name: 'CineVerse Parc Mall',
    address: 'Tầng 4, TTTM Parc Mall - 547-549 Tạ Quang Bửu, Phường Chánh Hưng, TP.HCM',
    image: 'galaxy-parc-mall-419bccb1.jpg',
  },
]
export const premiumTechnology = [
  { name: 'ONYX X DOLBY ATMOS', image: 'onyx-x-dolby-atmos-98508586.png' },
  { name: 'IMAX WITH LASER', image: 'imax-with-laser-b82ea398.webp' },
]
export const premiumStyles = [
  { name: 'ROMÁNTICO', image: 'romantico-5d0fa050.jpg' },
  { name: 'LAGOM', image: 'lagom-d19f2dcf.jpg' },
  { name: 'AQUALIS', image: 'aqualis-99aee129.jpg' },
  { name: 'LAURUS', image: 'laurus-3bd83692.jpg' },
  { name: 'CINE DE KIDS', image: 'cine-de-kids-36c06637.jpg' },
]
export type Amenity = {
  slug: string
  name: string
  image: string
  gallery: string[]
  venues: string[]
  description: string[]
  benefits: { title: string; body: string }[]
}
export const amenities: Amenity[] = [
  {
    slug: 'boulevard-lounge',
    name: 'BOULEVARD LOUNGE',
    image: 'boulevard-lounge-c67a022a.jpg',
    gallery: [
      'boulevard-lounge-c67a022a.jpg',
      'boulevard-lounge-2-b7898700.jpg',
      'boulevard-lounge-c67a022a.jpg',
      'boulevard-lounge-4-b3aa9dfb.jpg',
      'boulevard-lounge-5-4c8b9f6f.jpg',
      'boulevard-lounge-6-2b37db26.jpg',
      'boulevard-lounge-7-8e849ebc.jpg',
      'boulevard-lounge-8-e1d5d1cb.jpg',
      'boulevard-lounge-9-c5c7dc20.jpg',
      'boulevard-lounge-10-7147e333.jpg',
      'boulevard-lounge-11-3aae2bd0.jpg',
      'boulevard-lounge-12-8742f0db.jpg',
    ],
    venues: ['cinex-thiso-mall-sala', 'hanoi-centre'],
    description: [
      'Lấy cảm hứng từ vẻ hào nhoáng và đầy mê hoặc của những sân khấu Broadway danh giá, Boulevard Lounge được kiến tạo như một không gian phòng chờ đậm chất thượng lưu, nơi sự tinh tế hòa quyện cùng cảm giác ấm cúng trong từng chi tiết nội thất, và quầy bar cao cấp trở thành điểm nhấn của trải nghiệm.',
      'Tại đây, mỗi khoảnh khắc đều được nâng tầm với dịch vụ chuẩn mực, nơi thực đơn được tuyển chọn kỹ lưỡng và những ly cocktail/mocktail được pha chế điêu luyện bởi đội ngũ bartender giàu kinh nghiệm. Đi cùng là những món bánh nhẹ tinh tuyển, góp phần hoàn thiện một hành trình thưởng thức trọn vẹn.',
      'Không chỉ là nơi dừng chân trước giờ chiếu, Boulevard Lounge còn là chốn riêng tư lý tưởng để thư giãn, trò chuyện và tận hưởng những phút giây tinh tế. Một điểm hẹn phong cách dành cho những cuộc gặp gỡ đầy cảm hứng—nơi mỗi ly đồ uống, mỗi khoảnh khắc đều góp phần tạo nên một trải nghiệm điện ảnh đậm dấu ấn và khó quên.',
    ],
    benefits: [
      {
        title: 'Không gian đẳng cấp & chuẩn mực dịch vụ khác biệt',
        body: 'Không gian lounge tách biệt, tinh tế và riêng tư, mang đến trải nghiệm chuẩn mực và đẳng cấp.',
      },
      {
        title: 'Trải nghiệm ẩm thực chuẩn Bar hiện đại',
        body: 'Thưởng thức cocktail/mocktail chuẩn vị cùng tuyển chọn bánh nhẹ tinh tế trong không gian bar cao cấp.',
      },
      {
        title: 'Điểm hẹn tinh tế trước giờ xem phim',
        body: 'Điểm dừng chân lý tưởng để thư giãn, gặp gỡ và tận hưởng khoảnh khắc riêng tư trước suất chiếu.',
      },
    ],
  },
  {
    slug: 'cine-de-play',
    name: 'CINE DE PLAY',
    image: 'cine-de-play-ea123538.jpg',
    gallery: [
      'cine-de-play-ea123538.jpg',
      'cine-de-play-2-80feb46c.jpg',
      'cine-de-play-3-6f6e35bb.jpg',
      'cine-de-play-4-304de59a.jpg',
      'cine-de-play-5-47f933fd.jpg',
      'cine-de-play-ea123538.jpg',
      'cine-de-play-7-8b37736c.jpg',
      'cine-de-play-8-85b9c89b.jpg',
      'cine-de-play-9-0de977fd.jpg',
      'cine-de-play-10-2778e686.jpg',
      'cine-de-play-11-ffb36f6a.jpg',
      'cine-de-play-12-52ab3a11.jpg',
      'cine-de-play-13-2a5a71b7.jpg',
      'cine-de-play-14-a793c595.jpg',
      'cine-de-play-15-7015b964.jpg',
    ],
    venues: [
      'thiso-phan-huy-ich',
      'parc-mall',
      'vincom-vinh',
      'gold-coast',
      'hanoi-centre',
      'aeon-hue',
    ],
    description: [
      'CINE DE PLAY ra đời như một ốc đảo giải trí thu nhỏ ngay trong khuôn viên sảnh rạp dành riêng cho khán giả nhí, đáp ứng nhu cầu giải trí trong khi chờ đợi.',
      'Khu vực vui chơi với nhà bóng đầy sắc màu, hấp dẫn cùng thiết kế đệm lót sàn êm ái và an toàn, khuyến khích các bé tự do vận động và thỏa sức sáng tạo trước giờ vào xem phim.',
      'CINE DE PLAY không chỉ là một khu vui chơi trong rạp mà còn là nơi lưu giữ những khoảnh khắc tràn ngập niềm vui và thư giãn cho cả gia đình.',
    ],
    benefits: [
      {
        title: 'Khu vui chơi ngay trong rạp chiếu phim',
        body: 'Khu vui chơi ngay trong khuôn viên rạp chiếu phim, không gian giải trí cho trẻ nhỏ và cả gia đình trong thời gian chờ đợi đến giờ chiếu.',
      },
      {
        title: 'Thiết kế an toàn cho bé',
        body: 'Yếu tố an toàn được ưu tiên với đồ chơi đa dạng nhằm khuyến khích các bé vận động và tự do trải nghiệm.',
      },
      {
        title: 'Trải nghiệm trọn vẹn cho cả gia đình',
        body: 'Biến khoảng thời gian chờ đợi thành niềm vui và sự thư giãn cho cả gia đình, mang đến sự trọn vẹn và đáng nhớ cho mỗi buổi xem phim.',
      },
    ],
  },
  {
    slug: 'cinemunch-eatery',
    name: 'CINEMUNCH EATERY',
    image: 'cinemunch-gallery-1.webp',
    gallery: [
      'cinemunch-gallery-1.webp',
      'cinemunch-eatery-2-7efbe273.jpg',
      'cinemunch-gallery-3.webp',
      'cinemunch-eatery-4-16b17af7.jpg',
      'cinemunch-eatery-5-ddbf0db5.jpg',
      'cinemunch-eatery-6-1e894425.jpg',
      'cinemunch-eatery-7-fdfd4fc3.jpg',
      'cinemunch-eatery-8-a09f1dd2.jpg',
    ],
    venues: [
      'parc-mall',
      'thiso-phan-huy-ich',
      'vincom-vinh',
      'hanoi-centre',
      'cinex-thiso-mall-sala',
      'gold-coast',
    ],
    description: [
      'Sẵn sàng đánh thức mọi giác quan tại CineMunch Eatery — nơi ẩm thực giao thoa cùng điện ảnh, kiến tạo một hành trình trải nghiệm trọn vẹn và đầy cảm hứng ngay trong lòng rạp chiếu.',
      'Thực đơn được tuyển chọn phong phú, cân bằng giữa sự tiện lợi và tinh tế, từ những lựa chọn nhẹ nhàng với các loại bánh ngọt đến các món ăn vặt với công thức riêng mang dấu ấn đặc biệt — tất cả được thiết kế để chiều lòng mọi khẩu vị, trong mọi khoảnh khắc trước giờ chiếu.',
      'Với sự tiện nghi tối ưu và lựa chọn đa dạng phù hợp cho mọi đối tượng, CineMunch Eatery không chỉ là điểm dừng chân ẩm thực, mà còn là mảnh ghép hoàn hảo cho trải nghiệm giải trí “all-in-one” tại các hệ thống rạp chiếu phim của CineVerse.',
    ],
    benefits: [
      {
        title: 'Ẩm thực giao thoa điện ảnh',
        body: 'CineMunch Eatery mang đến trải nghiệm độc đáo khi kết hợp ẩm thực và điện ảnh, đánh thức mọi giác quan ngay trong lòng rạp chiếu.',
      },
      {
        title: 'Thực đơn đa dạng & dấu ấn riêng',
        body: 'Thực đơn phong phú từ bánh ngọt đến đồ ăn vặt đặc biệt, được thiết kế tinh tế để chiều lòng mọi khẩu vị.',
      },
      {
        title: 'Trải nghiệm giải trí all-in-one hoàn hảo',
        body: 'Với sự tiện nghi tối ưu và lựa chọn phù hợp mọi đối tượng, CineMunch không chỉ là điểm ăn uống mà còn là mảnh ghép lý tưởng cho hành trình giải trí trọn vẹn tại CineVerse.',
      },
    ],
  },
  {
    slug: 'didim-playground',
    name: 'DIDIM PLAYROUND',
    image: 'didim-playround-a7f890eb.jpg',
    gallery: [
      'didim-playround-a7f890eb.jpg',
      'cine-de-play-2-80feb46c.jpg',
      'didim-playround-3-c58316bc.jpg',
      'didim-playround-a7f890eb.jpg',
      'cine-de-play-4-304de59a.jpg',
      'cine-de-play-14-a793c595.jpg',
      'cine-de-play-15-7015b964.jpg',
    ],
    venues: ['gold-coast', 'hanoi-centre'],
    description: [
      'DIDIM PLAYGROUND là một trong những công nghệ tiên phong lần đầu tiên xuất hiện tại Việt Nam, mang đến một trải nghiệm thể chất hoàn toàn mới cho khán giả nhí tại khu vui chơi Cine De Play.',
      'Với hệ thống cảm biến thông minh và nền tảng kỹ thuật số, DIDIM biến sàn nhà thành một “sân chơi ảo”, nơi các bé có thể tham gia các thử thách vận động, trò chơi tương tác và các hoạt động thi đấu vui nhộn mà không cần thiết bị cầm tay hay dụng cụ phức tạp.',
      'Hệ thống trò chơi của DIDIM Playground thích hợp cho các bé yêu vận động ở mọi lứa tuổi, các bé có thể chơi cùng nhau hoặc chơi cùng gia đình mà không giới hạn số lượng và thời gian chơi.',
    ],
    benefits: [
      {
        title: 'Tăng cường vận động và tương tác',
        body: 'Hệ thống công nghệ tương tác hiện đại, khuyến khích người chơi vận động thể chất và giải phóng năng lượng trước giờ xem phim.',
      },
      {
        title: 'Kích thích sáng tạo không giới hạn',
        body: 'Hệ thống trò chơi vô cùng đa dạng và linh hoạt, không chỉ kích thích vận động mà còn làm tăng sự sáng tạo trong quá trình chơi của các bé.',
      },
      {
        title: 'Tận hưởng thời gian cùng gia đình',
        body: 'Biến khoảng thời gian chờ xem phim thành khoảnh khắc vui vẻ và gắn kết trọn vẹn giữa các thành viên trong gia đình.',
      },
    ],
  },
]
export const parcGallery = [
  'galaxy-parc-mall-419bccb1.jpg',
  'galaxy-parc-mall-2-e47aa586.jpg',
  'galaxy-parc-mall-3-73d7585d.jpg',
  'galaxy-parc-mall-4-c71eaff6.jpg',
  'galaxy-parc-mall-5-01b586ef.jpg',
  'cine-de-play-5-47f933fd.jpg',
  'cine-de-play-ea123538.jpg',
  'galaxy-parc-mall-8-7ed884dc.jpg',
  'parc-mall-gallery-9.webp',
  'galaxy-parc-mall-10-6fec99cc.jpg',
  'galaxy-parc-mall-11-083c9449.jpg',
  'galaxy-parc-mall-419bccb1.jpg',
  'galaxy-parc-mall-13-c831a2aa.jpg',
  'galaxy-parc-mall-14-e1b2e4ce.jpg',
  'galaxy-parc-mall-15-21ea72ff.jpg',
]
