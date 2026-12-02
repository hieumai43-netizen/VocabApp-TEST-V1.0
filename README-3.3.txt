VocabularyApp 3.3 — Gemini
1. Worker hiện tại > Edit code > dán worker.mjs > Deploy.
2. Settings > Variables and Secrets: GEMINI_API_KEY (Secret). Thu hồi key đã lộ. Model mặc định gemini-2.5-flash; có thể đổi bằng GEMINI_MODEL nếu không còn hỗ trợ.
3. Mở URL Worker thật + /health: version vocab-story-3.3-gemini, keyConfigured true. Health chỉ kiểm tra cấu hình, không gọi Gemini.
4. Cập nhật stories.js lên GitHub (hoặc toàn bộ file web). Truyện > Thêm truyện > tải ảnh > URL Worker > Tạo truyện đa ngôn ngữ > kiểm tra > Lưu truyện.
5. Không bật billing nếu chỉ muốn dùng hạn mức miễn phí; kiểm tra model và quota trong AI Studio. Không tự chuyển nhà cung cấp. Worker công khai, cần xác thực và giới hạn lượt gọi trước khi chia sẻ. Không gửi ảnh nhạy cảm. Giọng đọc và lưu truyện như bản cũ.
6. Chưa kiểm thử API thật hoặc điện thoại.
