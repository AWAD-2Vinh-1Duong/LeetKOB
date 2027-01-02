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
