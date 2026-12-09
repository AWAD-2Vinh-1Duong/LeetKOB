# Nhật ký PA4 ngày 09/12/2026

- Cập nhật README red-team theo phiếu và bằng chứng hiện có của Dương, Thế Vinh và Quang Vinh. Ghi rõ phạm vi pa3/local/deployment, các ca Publish không áp dụng và phần tổng hợp T16 còn chờ.
- Kiểm tra liên kết nội bộ và bảo toàn nội dung báo cáo ngày 02/12.

- Hoàn tất T16: tạo báo cáo chính thức 23120255-23120262-23120264.md bằng tiếng Việt, 14 ca thuộc 5 nhóm, 11 held có giới hạn và 3 broke chỉ trên pa3 local. Chép nguyên văn C++ và probe tái lập; giữ timestamp, HTTP/verdict và nguồn mã tại SHA cố định.
- Đối chiếu đủ phiếu ba thành viên, input/log và 9 ảnh Dương. Ghi rõ M2 thiếu timestamp, TLE không phân biệt CPU/WALL, RE không xác định nguyên nhân live, tên ảnh D02 đảo vai trò và hai giờ baseline khác nhau. Xác nhận phiên bản Blue Team thực tế nằm trong D03; phiếu phạm vi dùng làm nguồn phân cặp.
- Cập nhật README đánh dấu T16 hoàn tất và chuyển ghi chú 02/12 thành lịch sử; giữ các chỉnh sửa có sẵn. Không tạo lưu lượng tấn công mới, không push.

- Khôi phục dependency đúng package-lock bằng npm ci (không thay dependency/lockfile) để xử lý lỗi môi trường thiếu eslint-plugin-react-hooks. npm run format thêm hai dòng trống theo Prettier vào context-07-12.md.

- Xác minh: npm run check ngoài sandbox đạt lint, format:check, typecheck và toàn bộ 270 test backend + 32 test frontend, không fail/skip. Lượt trong sandbox thất bại ở tiến trình test backend; giữ kết quả đó riêng, không đổi code/test để làm xanh. Kiểm tra đủ 5 tiểu mục cho từng ca và liên kết nội bộ của báo cáo.
