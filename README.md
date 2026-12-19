# VocabApp — phiên bản 1.9

Ứng dụng học 5 ngôn ngữ với giáo trình, truyện, âm nhạc và video.
Bản cập nhật từ V1.7, thư viện Free gồm đúng 12 nội dung.

## Mở trên máy tính
1. Giải nén toàn bộ gói vào thư mục mới.
2. Dùng VS Code Live Server mở index.html (không mở file://; danh mục tải bằng fetch).
3. Đăng nhập bằng các tài khoản đã có và được duyệt. Bản này giữ config Firebase, Worker và dữ liệu D1 hiện tại.
4. Kiểm tra Truyện → Có sẵn · Free (5 truyện); Video → Âm nhạc (5 mục) / Video kể chuyện (2 mục).
5. Mở từng mục, đổi cặp Nhật, Anh, Trung, Hàn với tiếng Việt, bấm Giải thích từ vựng. Nội dung dùng chung không gọi AI.
6. Kiểm tra Admin → Nội dung và xem trước giao diện Free/Standard/VIP.

## Triển khai
- Sao lưu thư mục app hiện hành; triển khai toàn bộ thư mục mới (index.html ở gốc), bao gồm free-content/.
- Không cần đổi hoặc tạo lại Firebase, Worker, D1, config.js hay tài khoản. File worker.mjs, schema.sql và migration giữ nguyên, không chạy migration.
- Nếu triển khai đè bằng Git, xóa các file sample-content/, sample-library.js và preview-video.html cũ khỏi repo để tránh tồn tại nội dung đã bỏ.
- Media được tối ưu từ nguồn anh gửi. Phải phục vụ file MP3/MP4 có MIME phù hợp và hỗ trợ HTTP Range để tua.
- Cập nhật trình duyệt/PWA và làm mới cache nếu app cũ vẫn được hiển thị.

## Nội dung và bảo trì
free-content/catalog.json là danh mục, free-content/01.json–12.json là dữ liệu.
covers.png là sprite 4×3: thứ tự ảnh từ trái qua phải, từ trên xuống dưới.
01–05: truyện, văn bản gốc và năm ngôn ngữ.
06–09: MP3; 10–12: MP4.
Mỗi mục có từ/cụm từ của bốn ngôn ngữ, phiên âm, nghĩa và giải thích bằng tiếng Việt.
Tab Âm nhạc chỉ hiện 5 mục Free; hai link cá nhân không còn xuất hiện trong danh sách chung. Link người dùng đã lưu vẫn truy cập được qua + Link.
Bảng từ vựng trở lại 3 cột Từ vựng / Cách đọc / Nghĩa. Bấm Giải thích để xem ghi chú chi tiết; tổng 672 mục từ vẫn được giữ nguyên.
Video 11 và 12 có sẵn 28 và 16 mốc phụ đề theo phân đoạn hình ảnh, dịch Nhật, Anh, Trung, Hàn và Việt. Phụ đề mặc định là nội dung trên hình, không phải chép nguyên văn thuyết minh.
Bài 07 có phụ đề Trung–Việt theo LRC gốc; chưa kiểm chứng bằng nghe. Các bài 06, 08–10 chưa có phụ đề đồng bộ; ứng dụng không hiển thị văn bản giả làm lời hát. Mở Phụ đề & đồng bộ để nhập tệp .lrc/.srt/.vtt của từng ngôn ngữ, hoặc .json song ngữ dạng {"cues":[{"start":0,"end":3,"ja":"...","vi":"..."}]} (giây). Có thể thêm phụ đề cho cả 7 mục. Tệp được giữ trên thiết bị theo tài khoản/mục. Nội dung mặc định dùng free-content/06.json–12.json, trường cues.
Phụ đề chọn theo thời gian thực tế của trình phát, hỗ trợ tua, tốc độ phát, lặp câu và chỉnh độ trễ ±0,5 giây. Muốn cung cấp sẵn lời đồng bộ cho toàn bộ người dùng, cần bản LRC/SRT/JSON khớp bản nhạc và quyền sử dụng phù hợp.
Tên mục 06, 08, 10 là tên biên tập, chưa xác nhận tên bài hát chính thức.
Cách đọc truyện tự động và phát âm từ vựng phụ thuộc giọng đọc trình duyệt/thiết bị.
Tài nguyên dùng chung được mở cho Free, Standard và VIP. Truyện/link riêng, dữ liệu học, cài đặt và yêu thích đang lưu cục bộ theo tài khoản; không xóa dữ liệu của người học. Kiểm tra quyền sử dụng thương mại của nhạc và media trước khi cung cấp công khai.
Yêu cầu nâng cấp vẫn do Admin duyệt; chưa có cổng thanh toán trực tuyến.
