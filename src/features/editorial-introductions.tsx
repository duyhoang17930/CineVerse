import type { DirectoryKind } from './catalog-pages'
export function LibraryIntroduction({ kind }: { kind: DirectoryKind }) {
  return (
    <section className="container-page space-y-5 py-12 text-sm leading-7">
      <h2 className="section-title">CineVerse CINEMA</h2>
      {kind === 'actors' ? (
        <ActorIntroduction />
      ) : kind === 'directors' ? (
        <DirectorIntroduction />
      ) : kind === 'library' ? (
        <CinemaLibraryIntroduction />
      ) : kind === 'monthly' ? (
        <p>
          Phim hay tháng là tập hợp những bộ phim chiếu rạp hay nhất, mới nhất, được công chiếu
          trong tháng. Những bộ phim thuộc đủ các thể loại hành động, lãng mạn, kinh dị, sử thi...
          chất lượng, được đánh giá cao, hứa hẹn mang đến những giờ phút giải trí tuyệt vời trong
          rạp chiếu bóng. Phim hay tháng sẽ cung cấp đầy đủ thông tin phim, dễ dàng thuận tiện để
          các bạn có thể tìm kiếm vừa lựa chọn bộ phim phù hợp nhất để thưởng thức cùng gia đình và
          bạn bè.
        </p>
      ) : kind === 'reviews' ? (
        <>
          <p>
            Những khi tới rạp chiếu phim để thưởng thức các tác phẩm đang làm mưa làm gió, ít nhiều
            gì ở phía người xem luôn đọng lại nhiều cảm xúc và suy nghĩ. Có những phim khiến công
            chúng bàn tán suốt về ý nghĩa thật sự mà nó mang tới. Cũng có lúc người ta nhăn nhó bởi
            vì quá nhiều tình tiết phức tạp được cài cắm, bắt buộc cần có kiến thức nền về điện ảnh
            mới có thể thấu hiểu.
          </p>
          <p>
            Điện ảnh ngay từ những ngày đầu hình thành đã được xem là loại hình giải trí vô cùng
            tiềm năng. Trải nghiệm do phim ảnh mang tới là muôn vạn điều thú vị. Có lẽ vậy nên với
            những ai chỉ xem phim trên tinh thần “vui là chính”, thì chỉ cần đấy không phải một tác
            phẩm quá tệ đã đủ làm hài lòng họ. Lại có khán giả cho rằng điện ảnh là một loại hình
            nghệ thuật bao quát hết tất cả các hình thức nghệ thuật khác, họ xem phim để khám phá,
            tìm tòi tầng tầng lớp lớp ý nghĩa ẩn sâu sau những câu thoại và cảnh quay.
          </p>
          <p>
            Đắn đo khi lựa chọn phim để xem, hoặc muốn hiểu rõ hơn về các thông điệp ẩn mà đạo diễn
            cài cắm. CineVerse Cinema sẽ cho bạn vài gợi ý với những bài bình luận phim mới nhất, đi
            cùng các đánh giá kèm sự phân tích mang tính chuyên môn đối với những tác phẩm đang ra
            mắt tại rạp chiếu phim. Được viết bởi những cây bút có kinh nghiệm và chuyên sâu về kiến
            thức điện ảnh, bạn sẽ dễ dàng tìm được những bài bình luận hoặc phân tích với đa dạng
            thể loại từ hành động, tình cảm…, đến khoa học viễn tưởng, kinh dị.
          </p>
        </>
      ) : (
        <>
          <p>
            Thế giới điện ảnh được ví như một vùng đất đang phát triển mở rộng mỗi ngày. Nói đến
            điện ảnh thì càng đi sâu sẽ càng khám phá ra nhiều khía cạnh mới.
          </p>
          <p>
            Sẽ có người thích thú với vai trò của đạo diễn. Muốn hiểu rõ xem đạo diễn cần làm những
            công việc gì, nguyên nhân và động lực gì khiến họ gắn bó làm nghề. Bên cũng có lúc lại
            muốn biết lý do vì sao những nhà làm phim kia lại có thể sáng tạo nhiều câu chuyện thú
            vị đến thế.
          </p>
          <p>
            Nói về diễn viên, đời tư của các ngôi sao luôn là điều khiến công chúng tò mò. Họ thay
            đổi nhà cửa, mua thêm siêu xe…, thậm chí là cuộc sống tình cảm có vấn đề. Tất cả đều là
            những tin tức luôn hấp dẫn mọi người.
          </p>
          <p>
            Một tác phẩm đang chiếu tại rạp chiếu phim và được bàn tán khắp nơi. Bạn tự hỏi rằng nó
            có hay không, có nên cuốn theo số đông để thử trải nghiệm, nhưng giờ bạn cần một lời gợi
            ý hoặc một lời khuyên khách quan nhất, phải làm sao?
          </p>
          <p>
            Bạn vô tình xem được một thước phim cũ, cảm thấy nó quá tuyệt vời, càng bất ngờ hơn khi
            trong quá khứ phim từng càn quét vô số giải thường. Giờ đây khi muốn hiểu rõ hơn về
            thông điệp của phim, những câu chuyện bí mật phía sau hậu trường. Liệu phải làm thế nào?
          </p>
          <p>
            Tại sao các đạo diễn lại sử dụng góc máy như thế kia trên phim, vì sao người diễn viên
            này lại có thể đóng đạt như vậy? Tìm câu trả lời ở đâu bây giờ?
          </p>
          <p>
            Chào mừng bạn đến thư viện điện ảnh CineVerse Cinema, nơi cung cấp các bài viết về những
            thước phim kinh điển, thông tin hậu trường thú vị của những phim hay và các bom tấn đang
            chiếu tại CineVerse Cinema.
          </p>
        </>
      )}
    </section>
  )
}
export function ActorIntroduction() {
  return (
    <>
      <p>
        Tom Holland đang yêu nhau với Zendaya, Robert Pattinson liệu có thể tạo nên một vai Batman
        đáng nhớ, vì sao Emily Blunt từ chối vai diễn Black Widow…? Method Acting là gì? Vì sao các
        diễn viên luôn tôn sùng kỹ thuật diễn xuất theo hướng Method Acting? Đôi mắt của Lương Triều
        Vỹ ẩn chứa điều gì mà khiến cho tất cả phải đắm say? Có bao nhiêu người từng có thời tuổi
        thơ gắn liền với Tinh Gia, ai là người dám tự nhận mình là đệ tử của Thần Bài Cao Tiến?
      </p>
      <p>
        Có những cái tên mà khi nhắc đến luôn được xem là sự bảo chứng cho doanh thu phòng vé. Ngược
        lại, có nhiều cá nhân mà chỉ cần nghe đến cũng phải thốt lên “ôi đúng là thuốc độc phòng
        vé”. Bên cạnh đó, lại có những nhân vật từng nổi đình đám, nhưng rồi suốt bao lâu chẳng còn
        thấy ai nhắc đến.
      </p>
      <p>
        Các diễn viên điện ảnh thường được mệnh danh là “tắc kè hoa”. Lý do là bởi sự hóa thân đa
        dạng của họ trong từng loại vai khác nhau. Cũng là con người ấy, có thể ở phút trước còn
        khiến biết bao người căm phẫn, nhưng chỉ sau vài khoảnh khắc lại mang đến sự thương xót và
        đồng cảm ở người xem. Khán giả đôi khi cũng bàng hoàng nhận ra “bản chất thật” của người
        hùng trên phim chỉ bằng biểu cảm xuất sắc của người nghệ sĩ. Tất cả đem lại nhiều trạng thái
        cảm xúc lẫn lộn tới mức choáng ngợp. Làm thế nào lại có thể diễn một cách tài tình như vậy!
      </p>
      <p>
        Yêu thích một diễn viên nào đó, mê mệt bởi vai diễn nào đấy bấy lâu. Thế nhưng quá nhiều
        nguồn thông tin khiến bạn bị rối. Không sao cả, CineVerse Cinema sẽ đem đến những thông tin
        khái quát chuẩn xác nhất về các diễn viên nổi tiếng xuất hiện trong những thước phim hay
        đang công phá rạp chiếu.
      </p>
    </>
  )
}
export function DirectorIntroduction() {
  return (
    <>
      <p>
        Thích thú thể loại phim gangster, thanh toán đẫm máu giữa các băng đảng thì xin mời bước vào
        thế giới bọn tội phạm - du đãng do Martin Scorsese tạo nên. Đã là fan của dòng phim kinh dị,
        ít nhất của sẽ từng nghe qua những cái tên như Alfred Hitchcock, Sam Raimi, James Wan. Say
        mê những câu chuyện độc đáo, có nội dung đánh đố người xem thì Christopher Nolan hay David
        Fincher sẽ không làm bạn thất vọng. Hoặc với những ai tìm hiểu điện ảnh Châu Á, loạt cảnh
        hành động và cơn mưa đạn bay do Ngô Vũ Sâm dàn dựng tuyệt đối sẽ mê hoặc bất cứ người nào
        khó tính nhất.
      </p>
      <p>
        Mỗi đạo diễn luôn có một biệt tài riêng, theo đuổi triết lý riêng và áp dụng tư duy lẫn suy
        nghĩ của mình vào mỗi bộ phim. Từ đấy, thông qua những tác phẩm được ra mắt, họ gửi gắm vào
        đấy nhiều thông điệp, nhưng lý tưởng có khi gây tranh cãi hoặc cực đoan đến mức bị tẩy chay.
        Lại có những vị đạo diễn mà cuộc đời họ để lại biết bao di sản, nguồn cảm hứng cho thế hệ
        sau. Dòng chảy của điện ảnh cứ thế mà phát triển, những gì tinh hoa nhất từ người đi trước
        luôn được lớp trẻ thừa kế và phát triển. Tất cả đều vì mục đích làm ra những tác phẩm để
        đời, có ý nghĩa và giá trị trường tồn theo thời gian.
      </p>
      <p>
        Say mê với những góc máy tuyệt hảo, rùng mình bởi những câu chuyện đầy tính sáng tạo, thành
        công của một cuốn phim hay phần nào đến từ tài năng của người đạo diễn. Đây là nơi CineVerse
        Cinema tôn vinh và tri ân những vị đạo diễn tài ba, tất cả thông tin và tiểu sử của các nhà
        làm phim lừng danh cũng được cập nhật đầy đủ và chính xác nhất.
      </p>
    </>
  )
}
export function CinemaLibraryIntroduction() {
  return (
    <>
      <p>
        Bạn là một người mê phim, bạn thích khám phá bí mật phía sau hậu trường của các bom tấn, bạn
        thần tượng nhà làm phim nào đấy bởi tư duy vượt thời đại, phong cách quay phim đặc biệt và
        những câu chuyện đầy mới lạ, bạn ngưỡng mộ một ngôi sao bởi khả năng diễn xuất cực đỉnh…
        Thậm chí nếu bạn muốn tìm hiểu sâu hơn về điện ảnh, các trào lưu chủ nghĩa từng tạo tiếng
        vang trong lịch sử, sự ra đời của các thể loại và bản sắc riêng của từng nền điện ảnh đến từ
        các quốc gia khác nhau.
      </p>
      <p>
        Chào mừng đến chuyên trang điện ảnh, nơi được xem như một thư viện với đầy đủ các thông tin
        về những bộ phim, đạo diễn, diễn viên dành cho người yêu phim. Tại đây bạn dễ dàng tìm hiểu
        được tiểu sử của vị đạo diễn yêu thích, có được thông tin bên lề của các bộ phim hay đang
        chiếu tại rạp. Ngoài ra nếu đam mê những tác phẩm kinh điển trong quá khứ, vẫn có những bài
        bình luận với hạng mục Phim Kinh Điển.
      </p>
      <p>
        Đối với những ai có hứng thú tìm hiểu đời tư của các minh tinh hạng A, CineVerse Cinema cũng
        luôn cập nhật các tin tức nóng hổi từ họ. Bên cạnh đó còn bao gồm các bài phân tích mang
        tính chuyên môn, các chủ đề giúp nâng cao kiến thức điện ảnh cũng được giới thiệu qua loạt
        bài Ký Sự Điện Ảnh.
      </p>
      <p>
        CineVerse Cinema – rạp chiếu được trang bị hệ thống âm thanh và hình ảnh hàng đầu Việt Nam, tự
        hào là Trạm Điện Ảnh sẵn sàng đưa bạn vào thế giới Phim Như Sống – Sống Như Phim, cùng những
        chuyến tàu với trải nghiệm thú vị tuyệt vời nhất trên màn ảnh.
      </p>
    </>
  )
}
