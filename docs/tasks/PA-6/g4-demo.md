# PA#6 · F7 — Kiểm chứng giới hạn chi phí theo lab (Thế Vinh)

**Trạng thái ngày 31/12/2026** — Đã kiểm chứng offline trên `0ca8fb3`. [Ảnh chụp dữ liệu PA#5 ngày 23/12](../PA5/submission/assets/observability-evidence-2026-12-23.json) ghi `spend.capPerLabUsd: null`. Chưa có bằng chứng mới từ VPS.

## Giải thích khi vấn đáp

[Worker](../../../backend/src/modules/grading/service/judge-worker.service.js) chạy hard rules trước. Với các ràng buộc còn lại, worker kiểm tra tổng chi phí đã ghi cho đúng lab trước khi gọi model. [Truy vấn PostgreSQL](../../../backend/src/modules/grading/repository/judge-jobs.repository.postgres.js) cộng `llm_call_logs.cost_usd` qua `submissions.lab_id` từ đầu lab. Dashboard chỉ thống kê chi phí 24 giờ gần nhất.

Một lần gọi có thể đưa tổng vượt ngưỡng. Từ bài kế tiếp, worker giữ kết quả hard rules, trả `unsure` kèm lý do `cost cap:` cho từng ràng buộc ngữ nghĩa và ghi `model.skipped`. TA quyết định trong Review Queue. Ngưỡng này dùng chi phí ước tính theo token của ứng dụng, độc lập với hạn mức của nhà cung cấp.

## Chạy lại offline

Từ thư mục gốc với Node.js 22 và các dependency đã cài, chạy lệnh sau. Các test dùng model giả.

```bash
node --test --test-reporter=spec backend/tests/grading/{constraint-judge-guardrails,evidence-guardrail,cost-cap,prompt-injection,no-model-deduction}.test.js
```

Kết quả ngày 31/12 là 41/41 test đạt. Riêng [cost-cap.test.js](../../../backend/tests/grading/cost-cap.test.js) có 5 test gồm chạm đúng ngưỡng, dưới ngưỡng, tách chi phí giữa các lab, tắt giới hạn và CLI checker.

Trong lần kiểm tra bổ sung bằng worker và repository trong bộ nhớ, model giả ghi 0.0006 USD/lần, ngưỡng 0.001 USD/lab. Không gọi provider hay chạy sandbox. Bảng ghi số lần gọi cộng dồn trên cả hai lab.

| Bài | Số lần gọi | Log của worker  | Đề xuất ngữ nghĩa                                    |
| --- | ---------: | --------------- | ---------------------------------------------------- |
| A1  |          1 | `model.call`    | `pass`                                               |
| A2  |          2 | `model.call`    | `pass`                                               |
| A3  |          2 | `model.skipped` | `unsure` — `cost cap: lab spent 0.0012 of 0.001 USD` |
| B1  |          3 | `model.call`    | `pass`                                               |

## Demo trên VPS dành cho người vận hành

1. Ưu tiên môi trường demo riêng. Cùng một ngưỡng áp dụng cho tất cả lab, mỗi lab có tổng riêng. Chỉ đổi khi không có lượt chấm đang chạy và không ảnh hưởng lớp khác. Ghi lại phiên bản từ `GET /api/version` và cấu hình ban đầu để khôi phục.
2. Mức đề xuất cho buổi demo bình thường là 0.25 USD/lab dựa trên [Run #2](../../../load/RESULT.md) (0.0433824 USD cho 80 bài). Để thử chặn, người vận hành có thể tạm đặt `LLM_COST_CAP_PER_LAB_USD` ở mức 0.001 USD/lab và tạo lại hai container `api`, `worker` với cùng cấu hình và metadata bản đang chạy. Restart đơn thuần không nạp lại biến từ Compose. Không thay đổi billing.
3. Dùng tài khoản observer xem `GET /api/observability/overview` qua giao diện trình duyệt. Xác nhận `spend.capPerLabUsd` đúng ngưỡng. Bước này chỉ xác nhận cấu hình API.
4. Tạo lab A mới còn hạn, có test chức năng và ít nhất một ràng buộc ngữ nghĩa như yêu cầu cài đặt merge sort. Nộp các bài qua test chức năng, mỗi lần dùng khóa idempotency mới. Đợi chấm xong từng bài. Theo dõi `model.call` và cộng `fields.costUsd` đến khi tổng đạt ngưỡng. Nếu chi phí luôn bằng 0, dừng và kiểm tra cấu hình đơn giá cùng số token được ghi. Số lần gọi thực tế tùy bài.
5. Nộp thêm một bài cùng lab. Lọc `GET /api/observability/logs?submissionId=<id>` theo ID mới. Kiểm tra có `model.skipped` với `fields.reason` bắt đầu bằng `cost cap:`, không có `model.call` cho bài đó. TA mở Review Queue và đối chiếu cùng ID, `unsure` và cùng lý do. Trường hợp `model unavailable` cũng ghi `model.skipped` nhưng không chứng minh G4.
6. Thử một bài tương tự ở lab B mới để xác nhận `model.call` vẫn chạy. Khôi phục ngưỡng đã thống nhất cho cả API và worker, kiểm tra lại overview, phiên bản và một bài dưới ngưỡng, kể cả khi demo bị gián đoạn.

Chỉ lưu bằng chứng đã lọc gồm thời gian, SHA, ngưỡng, bí danh lab và bài, sự kiện, chi phí, verdict và lý do tương ứng. Không chia sẻ thông tin đăng nhập, header, mã nguồn sinh viên hoặc toàn bộ phản hồi. Khi có bằng chứng live, cập nhật đồng thời dòng F7, tổng Build, tổng nhóm ở cả hai vị trí và mục 4 của báo cáo.
