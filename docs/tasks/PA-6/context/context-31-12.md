# PA#6 — 31/12/2026 (UTC+7) — Thế Vinh

- Đối chiếu phân công trong `SELF_ASSESSMENT_REPORT.md` với lịch sử tại `b0b0afc`. Bổ sung commit triển khai submit, Review Queue, Dockerfile checker và phân biệt nhánh demo PR #40 với lịch sử dev. Làm rõ phạm vi dashboard và ghi nhận cả hai thành viên theo mục Tool: none của nhóm.
- Cập nhật F7 và mục 4 theo snapshot ngày 23/12. Đối chiếu trigger CI, snapshot branch protection và AI log trên `fix/pa6-prep`. Không thay đổi cấu hình CI hay quyền GitHub. Giữ F7 ở 3/6 và W1.1 ở 2/4, tổng 95/100. Quang Vinh phụ trách brief gốc của PR #16.
- Thêm [hướng dẫn G4](../g4-demo.md) và mục mới trong `AI-LOG.md`. Kiểm tra 41/41 test offline và chạy thêm worker in-memory với hai lab. Bài A3 bị chặn đúng lý do, B1 vẫn gọi model giả. Chưa thao tác VPS hoặc xác nhận cấu hình live.

## Kiểm chứng G4 trên VPS

- Dùng tài khoản demo và nộp thêm 3 bài vào lab V2. Đối chiếu log Observer với Review Queue của TA1, không quyết định hoặc Publish. Lưu 6 ảnh tại `submission/assets/g4/` và cập nhật `g4-demo.md`, `AI-LOG.md`, `SELF_ASSESSMENT_REPORT.md`.
- F7 lên 6/6, Build 60/60, Workflow 38/40, tổng tự đánh giá 98/100. Sau khi Thế Vinh khôi phục ngưỡng, Observer xác nhận API hiển thị 0.25 USD/lab. Đã thêm ảnh `08-production-cap-restored.jpg`, dẫn từ báo cáo và hướng dẫn G4, cập nhật AI log và chuẩn bị PR vào `dev`. Chưa kiểm tra lại worker ở ngưỡng mới.

## Brief của PR #16 — Quang Vinh

- Tìm lại nguyên văn brief trong phiên Codex ngày 24/11 trên máy Quang Vinh và lưu vào [`pr16-brief.md`](../pr16-brief.md). Giờ commit trong phiên khớp với `b154004` đến `e90f102`.
- `SELF_ASSESSMENT_REPORT.md`: W1.1 dẫn tới brief và lên 4/4, W1.4 thêm ví dụ của chính PR #16, bỏ dòng thiếu brief ở mục 4. Workflow 40/40, tổng tự đánh giá 100/100, chờ cả nhóm xác nhận.
