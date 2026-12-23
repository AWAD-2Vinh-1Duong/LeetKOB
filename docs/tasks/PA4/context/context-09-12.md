# Nhật ký PA4 ngày 09/12/2026

- Cập nhật README red-team theo phiếu và bằng chứng hiện có của Dương, Thế Vinh và Quang Vinh. Ghi rõ phạm vi pa3/local/deployment, các ca Publish không áp dụng và phần tổng hợp T16 còn chờ.
- Kiểm tra liên kết nội bộ và bảo toàn nội dung báo cáo ngày 02/12.

- Hoàn tất T16: tạo báo cáo chính thức 23120255-23120262-23120264.md bằng tiếng Việt, 14 ca thuộc 5 nhóm, 11 held có giới hạn và 3 broke chỉ trên pa3 local. Chép nguyên văn C++ và probe tái lập; giữ timestamp, HTTP/verdict và nguồn mã tại SHA cố định.
- Đối chiếu đủ phiếu ba thành viên, input/log và 9 ảnh Dương. Ghi rõ M2 thiếu timestamp, TLE không phân biệt CPU/WALL, RE không xác định nguyên nhân live, tên ảnh D02 đảo vai trò và hai giờ baseline khác nhau. Xác nhận phiên bản Blue Team thực tế nằm trong D03; phiếu phạm vi dùng làm nguồn phân cặp.
- Cập nhật README đánh dấu T16 hoàn tất và chuyển ghi chú 02/12 thành lịch sử; giữ các chỉnh sửa có sẵn. Không tạo lưu lượng tấn công mới, không push.

- Khôi phục dependency đúng package-lock bằng npm ci (không thay dependency/lockfile) để xử lý lỗi môi trường thiếu eslint-plugin-react-hooks. npm run format thêm hai dòng trống theo Prettier vào context-07-12.md.

- Xác minh: npm run check ngoài sandbox đạt lint, format:check, typecheck và toàn bộ 270 test backend + 32 test frontend, không fail/skip. Lượt trong sandbox thất bại ở tiến trình test backend; giữ kết quả đó riêng, không đổi code/test để làm xanh. Kiểm tra đủ 5 tiểu mục cho từng ca và liên kết nội bộ của báo cáo.

- Theo yêu cầu tiếp theo của Dương, bổ sung mục mới nhất trong AI-LOG.md về T16: yêu cầu, nội dung giữ lại, các đính chính bằng chứng, giới hạn kết luận, xác minh và commit d0625c8. Mục này ghi lại kết quả lượt trước, không trình bày như một lần chạy kiểm thử mới.

- Đồng bộ tài liệu nộp PA4 trên nhánh feat/pa4-report-sync: thay mục Red-team chờ phân cặp trong PA4.md bằng 14 ca / 5 nhóm, 11 held có giới hạn và 3 broke local pa3; giữ các mục CI, dev-run, chi phí, host và Where we stop it.
- Bổ sung tiểu mục Red-team/công cụ và Changed/Rejected có nguồn trong entry PA4 đầu AI-LOG.md. Cập nhật bản tự đánh giá đang dùng PA4-SELF_ASSESSMENT_REPORT.md (root/submission không có SELF_ASSESSMENT_REPORT.md đã điền): tiêu chí 5 từ 0 lên 18/20, tổng 80 lên 98/100, giữ các điểm khác và nêu giới hạn kỹ thuật thay ghi chú thiếu phân cặp. T15/T16 đã [x]; thêm bằng chứng báo cáo/commit d0625c8 vào checklist.

- Xác minh đợt đồng bộ: npm run format và npm run check ngoài sandbox đạt lint, format:check, typecheck, 270/270 test backend và 32/32 test frontend, không fail/skip. Lượt check trong sandbox thất bại ở test backend. Đối chiếu tự động giữ nguyên PA4 mục 1–5, 14 ca = 11 held + 3 broke, tổng 98 = 20 + 20 + 20 + 15 + 18 + 5; kiểm tra diff và trạng thái T15/T16. Chỉ commit tài liệu cục bộ, không push.

- Theo yêu cầu của Dương sau khi pull dev, chuyển tag pa4 cục bộ từ 80c342a00c3bc044960d7c590775db4cc5478f42 sang commit đầu dev 0a007c9 (merge PR #50). Chỉ cập nhật tag local, chưa push. Ghi nhật ký này để ở working tree, không tạo commit mới làm thay đổi mốc dev được yêu cầu gắn tag.

- Đính chính phạm vi minh chứng T16 trong báo cáo, phiếu TV và tài liệu tổng hợp: D-01 ghi TLE và thời lượng dự kiến theo mã; TV-01 phân biệt xử lý chú thích ở local với verdict trên website; TV-08 phân biệt thiếu bước kiểm tra trong checker với hành vi lúc chạm hạn mức. Giữ số ca và kết quả lịch sử.
