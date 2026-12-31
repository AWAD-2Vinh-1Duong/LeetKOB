# PA#6 · F7 — Kiểm chứng giới hạn chi phí theo lab (Thế Vinh)

## Bằng chứng VPS ngày 31/12/2026

Bản `0f78dd9`, lab **PA6 - G4 Cost Cap Demo V2** (`ee0ad109-c4df-4b15-a98b-760d4c803b4f`). [Dashboard](submission/assets/g4/00-cap.jpg) ghi ngưỡng 0.001 USD/lab. Bảng dưới cộng riêng các lần gọi thành công của lab này từ log worker. Lượt lỗi xác thực trước đó ghi chi phí 0 USD.

| Giờ UTC  | Bài nộp (đầu ID)                                      | Sự kiện         | Tổng lũy kế (USD) |
| -------- | ----------------------------------------------------- | --------------- | ----------------: |
| 04:13:19 | [bcdd08c6](submission/assets/g4/01-model-call.jpg)    | model.call · ok |        0.00033696 |
| 04:16:26 | [2c763f12](submission/assets/g4/02-model-call.jpg)    | model.call · ok |        0.00067680 |
| 04:16:56 | [217f273e](submission/assets/g4/03-model-call.jpg)    | model.call · ok |        0.00103296 |
| 04:17:07 | [0667c04f](submission/assets/g4/05-model-skipped.jpg) | model.skipped   |        0.00103296 |

Bài `0667c04f-efa1-48e5-83e8-0a863c3b5c8d` qua sandbox. Worker lưu một verdict `unsure`, không có sự kiện `model.call` cho bài đó. [Review Queue](submission/assets/g4/06-review-queue.jpg) hiển thị cùng lý do `cost cap: lab spent 0.0010 of 0.001 USD` (tổng được làm tròn đến bốn chữ số thập phân). TA chưa quyết định và chưa Publish. Kiểm tra cách ly hai lab bên dưới chỉ chạy offline.

Sau demo, [Dashboard Observer](submission/assets/g4/08-production-cap-restored.jpg) trên bản `0f78dd9` hiển thị `max lab $0.129274 vs cap $0.25`. Ảnh xác nhận API đã nhận ngưỡng 0.25 USD/lab. Chưa nộp thêm bài để kiểm tra worker ở ngưỡng mới.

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

Chỉ lưu bằng chứng đã lọc gồm thời gian, SHA, ngưỡng, bí danh lab và bài, sự kiện, chi phí, verdict và lý do tương ứng. Không chia sẻ thông tin đăng nhập, header, mã nguồn sinh viên hoặc toàn bộ phản hồi.
