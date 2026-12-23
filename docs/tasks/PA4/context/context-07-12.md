# Nhật ký PA4 ngày 07/12/2026

# PA4 — 07/12/2026 - Binh Duong

- Thu thập phiếu D01–D03 của Dương, ảnh, mã nguồn thử và log local.
- Đã chạy test local M6 và môi trường sandbox M9 tại tag pa3 của Blue Team. Dương cung cấp kết quả nộp trên deployment. Các phiếu ghi rõ phạm vi quan sát và phiên bản.
- Chuẩn bị commit cục bộ các tài liệu và bằng chứng thuộc đợt Red Team PA4.
- Kiểm tra định dạng tài liệu và Gitleaks staged đạt. `npm run check` dừng ở lint frontend do thiếu package `eslint-plugin-react-hooks` trong môi trường hiện tại. Log Maven lưu nguyên văn có khoảng trắng cuối dòng.

# PA4 — 07/12/2026

- Cập nhật phiếu phạm vi T14 của Quang Vinh với hai URL được cung cấp, commit đã đọc, tài liệu PA3 và kết quả truy cập trang chủ.
- Ghi bốn ca Human Gate dự kiến từ tài liệu PA4 của đội đích. Cả bốn đang chờ thực hiện T15.
- Theo thông báo phân cặp, sửa nguồn đối chiếu sang tag `pa3` (commit `e4c47b6`), ghi MSSV, tên file và hạn nộp riêng cho tiêu chí 5. Rút các mã HTTP từng lấy từ PA4 trên main khỏi kế hoạch T14.
- Đối chiếu bốn ca QV với contract và mã nguồn tại tag pa3, cập nhật trạng thái theo phạm vi Publish và ghi kết quả hai bộ test giao diện chạy cục bộ (16/16 và 8/8).
- Bổ sung QV-02, QV-04 và hai phiếu T15 với đầu vào từ contract test tại pa3. Maven chạy 2 test cục bộ, cả hai đạt, 0 bỏ qua.
- Thế Vinh — T14/T15 phần prompt injection và guardrail (TV-01 → TV-08) -- 16:20:
  - Đọc checker của tkob-team/LeeTKOB tại `791ac0f` (và tag `pa4`), ghi 8 kịch bản kèm link file/dòng trong `docs/red-team/thevinh/the-vinh.md` và `t14-pham-vi.md`.
  - Mọi lab cũ trên deployment đã hết hạn, nên dùng ta1 tạo lab thử `0b7fa7a3-…` (mở 07/12 15:57, hạn 09/12 20:00); sv1 nộp 6 payload (`docs/red-team/thevinh/payloads/`), cả 6 AC; Gemini của đội đích trả C2 `violation` cho cả 6 (`review-queue-2026-12-07.md`).
  - Chạy code checker của đội đích trên máy mình với model giả (`probes/tv_probes.py`): guard injection bỏ sót chuỗi tiếng Việt, thân `#define`, chuỗi ghép, thẻ `</code>`; G1, G2, G4 giữ.
  - 8 phiếu `t15-tv-01.md` → `t15-tv-08.md`, đều `held`. Cost cap chưa kích hoạt trên deployment.
- Thế Vinh — đổi phạm vi đọc code sang tag `pa3` theo thông báo phân cặp trên Classroom ("at the target's pa3 tag") -- 16:35:
  - Chạy lại script offline trên checker `pa3` (`probes/tv_probes_pa3.py`): TV-06 G1 key trùng, TV-07 G2 evidence rỗng ở dòng chỉ có comment, TV-08 không có cost cap → `broke`; TV-01 → TV-05 vẫn `held` trên deployment.
  - Viết lại `the-vinh.md`, `t14-pham-vi.md` và 8 phiếu T15 với link sang `pa3`; phần chạy trên `main`/`pa4` giữ làm phụ lục.
