# TTHCM! Arena — Web Ôn Tập & Thi Thử 45p Tư Tưởng Hồ Chí Minh

Ứng dụng web ôn tập và luyện thi môn **Tư tưởng Hồ Chí Minh** theo phong cách **Kahoot** — gồm đầy đủ **300 câu hỏi trắc nghiệm** (6 chương), **6 câu tự luận trọng tâm + đề cương Chương 2–5**, và chế độ **Thi thử 45 phút**.

## Tính năng nổi bật

- **🎮 Ôn tập kiểu Kahoot**: 4 ô đáp án 3D màu sắc + hình khối đặc trưng (`▲ ◆ ● ■`), tính chuỗi Streak ăn điểm, âm thanh phản hồi (Web Audio API), pháo giấy chúc mừng, phím tắt `1-4`/`A-D` và `Enter`.
- **⏱️ Thi thử 45 phút**: Bốc đề cân đối tỷ lệ 6 chương, đồng hồ đếm ngược `45:00`, bảng điều hướng câu hỏi, gắn cờ xem lại (`F`), tự động nộp bài khi hết giờ và chấm điểm hệ 10 kèm phân tích từng chương.
- **📝 Ôn tập Tự luận**: Đầy đủ 6 câu hỏi trọng tâm kèm nháp nhanh ý chính, checklist từ khóa ăn điểm, trích dẫn Hồ Chí Minh và đề cương chi tiết Chương 2–5.
- **🔥 Bộ đề thông minh**: Tự động gom **Câu hay sai**, **Câu đã đánh dấu (⭐)** và tìm kiếm không dấu trong **Ngân hàng 300 câu**.

## Cấu trúc dự án

- `index.html` — Khung ứng dụng chính
- `styles.css` — Giao diện Kahoot Purple Stage & Chế độ Đọc Sáng
- `app.js` — Toàn bộ logic ôn tập, thi thử 45p, tự luận và lưu tiến độ `localStorage`
- `data/questions.js` — Dữ liệu 300 câu hỏi trắc nghiệm chuẩn hóa từ `scripts/build_data.py`
- `data/essays.js` — Dữ liệu 6 câu tự luận trọng tâm & đề cương Chương 2–5
- `vercel.json` — Cấu hình triển khai tĩnh trên Vercel
