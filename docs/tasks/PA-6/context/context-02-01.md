# PA#6 — 02/01/2027 (UTC+7) — Quang Vinh

## Task 2: lịch sử đổi quyết định của TA trước Publish (F8, FAQ-10)

- Contract `docs/contract/review-queue.md` revision 4, mục 3: `GET /labs/{labId}/review-queue/{verdictId}/history`.
- Migration `1796500000000_decision-history.sql` tạo bảng `decision_changes` (chỉ thêm dòng). Chưa chạy trên production, việc này do nhóm duyệt và thực hiện.
- `saveDecision` trong `judge-jobs.repository.postgres.js` khoá dòng verdict, rồi ghi quyết định và dòng lịch sử trong cùng một transaction. Cùng một người gửi lại đúng quyết định cũ thì không thêm dòng.
- Giao diện: `DecisionHistory.jsx` trong trang Review Queue, mới nhất ở trên.
- Quyết định có từ trước migration không có lịch sử, vì giá trị bị ghi đè trước đó không còn.

## Kiểm tra

- `npm run check`: 331 test backend, 44 test frontend đạt. Backend trên PostgreSQL 16 tạm: 393/393. Migration chạy up, down, up.
- Bỏ khoá dòng, tách transaction hoặc bỏ kiểm tra vai trò thì test tương ứng đỏ.
- Chrome trên máy local: TA đổi `unsure → violation → pass`, tải lại trang vẫn đủ 2 dòng. Sinh viên nhận 403, TA lớp khác nhận 404.

## Còn lại

- FAQ-10 còn cho TA đổi verdict nằm ngoài hàng chờ. API đã cho phép, giao diện chưa có chỗ mở các verdict `pass` không được lấy mẫu.
- Sau khi deploy, cập nhật mục 4 của `SELF_ASSESSMENT_REPORT.md` (dòng FAQ-10).

## Thế Vinh · Task 1 (F7)

- Thêm hợp đồng xử lý chỉ dẫn trong literal và bốn fixture C++ độc lập ở `backend/eval/injection-literals`. Không sửa hai bộ eval cũ.
- Chạy checker thật trong worker VPS, chỉ dùng dữ liệu tạm. Cả bốn verdict đều là violation, custom recall 6/6, không trừ nhầm hoặc unsure. Giữ prompt và sanitizer. Lưu tóm tắt ở `submission/assets/model/`, cách chạy và kết quả ở `model-checks.md`.

## Thế Vinh · Task 3 (F11)

- Viết hợp đồng `modelAlert` và probe, thêm test tại `backend/tests/observability/` trước code. Bốn test mới đỏ khi chưa triển khai. Các ca probe dùng HTTP stub trên loopback.
- API đếm `schema`, `timeout`, `model-error` trong span `model.call`, mặc định báo khi tỷ lệ vượt 20% trong 15 phút. Dùng lại bảng `obs_alerts`, tách lịch sử và giới hạn tần suất theo rule. Thẻ Observer đọc `modelAlert` từ overview.
- Thêm `backend/src/probe-model.js` kiểm tra danh sách model và JSON của completion. Chạy qua stdin trên worker VPS với ID sai trả 1, cấu hình thật trả 0. Không đổi cấu hình hay deploy.
- `npm run check` đạt 335 test backend, 44 frontend. Backend trên PostgreSQL 16 tạm đạt 398/398. Build Vite thành công từ bản sao tạm cùng dependency vì đường dẫn gốc có ký tự `#`. Observer local hiện Breached 75% và một bản ghi lịch sử khi mô phỏng 3 lỗi trên 4 lượt gọi.
- Cập nhật AI-LOG, mục 7 postmortem và `model-checks.md` kèm ảnh mô phỏng, hướng dẫn chạy sau deploy và commit `f13964b`. Cần review trước khi merge. GitHub báo Unknown owner ở dòng 2–4 của CODEOWNERS trên dev, cần nhóm xác nhận người duyệt.
