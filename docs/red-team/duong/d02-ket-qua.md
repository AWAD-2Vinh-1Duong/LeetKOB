# D-02 — Giới hạn đầu ra M6

- Người phụ trách: Dương. Codex thực hiện rà soát và test local.
- Phiên bản local: tag `pa3`, commit `e4c47b685c1c3f2899358fd193af9217f19655dc`. Checkout đã được kiểm tra sạch trước lượt thử.

## Quy tắc và mã nguồn

`backend/src/main/java/com/leetkob/backend/judge/DockerSandbox.java:49` và dòng 54 đặt ngưỡng **1 MiB** cho lượt chạy bài. Dòng 94–110 dùng chung bộ đếm cho stdout/stderr và xác định `Outcome.OUTPUT` khi vượt tổng ngưỡng. Hàm đọc ở dòng 143 xử lý từng khối byte, giữ stdout trong phạm vi ngưỡng. Đường dọn container được gọi ở khối finally từ dòng 118.

Cơ chế giới hạn đầu ra nằm ở runner Java. `sandbox/Dockerfile` và `sandbox/supervise.py` cung cấp image và điều phối chương trình, cần đối chiếu cùng runner khi phân tích M6.

## Input và lệnh tái lập

Fixture tại `backend/src/test/java/com/leetkob/backend/judge/DockerSandboxTest.java:150` ghi 513 khối 1024 byte vào mỗi luồng. Tổng dự kiến 1050624 byte vượt ngưỡng 1 MiB là 2048 byte. Test kiểm tra trực tiếp `Outcome.OUTPUT`.

Lệnh từ `personal/pa4/GD5/LeeTKOB-pa3-test/backend`:

```bash
JUDGE_SANDBOX_TESTS=1 sh ./mvnw -B -ntp \
  '-Dtest=DockerSandboxTest#outputOverOneMebibyteEndsExecution' test
```

## Kết quả local

Hoàn tất **07/12/2026 17:28:43 UTC+7**, tổng thời gian Maven 4,226 giây.

```text
Tests run: 1, Failures: 0, Errors: 0, Skipped: 0
BUILD SUCCESS
```

**M6 local: held trong fixture đã chạy**, vì test quan sát trực tiếp kết quả OUTPUT của runner. [Log test local](proofs/D02/m6-local.log)

## Deployment

Dương cung cấp kết quả sau khi thực hiện hướng dẫn `personal/pa4/GD5/D02-scripts.md`:

- Nộp lúc **07/12/2026 17:34:25 UTC+7**.
- UUID đầy đủ do Dương cung cấp: **`8654767c-00a6-4089-b2a3-cb4b9f79736c`**; mã hiển thị rút gọn là `8654767c`.
- Kết quả: **RE cả ba test**, xuất hiện sau khoảng **4 giây** từ lúc bấm nộp theo quan sát của Dương.
- Thông báo nguyên văn ở giao diện sinh viên: **“Lỗi khi chạy (chương trình dừng bất thường)”**.
- Input theo hướng dẫn là `m6-output.cpp`. Đã có [tệp mã nguồn được lưu](proofs/D02/m6-output.cpp), xác nhận qua tên và đường dẫn.
- Đã xác nhận tên và đường dẫn của [ảnh sinh viên](proofs/D02/D02-M6-student-view.png) và [ảnh TA](proofs/D02/D02-M6-TA-view.png). Nội dung ảnh được ghi theo mô tả của người thực hiện.

## Kết luận tổng hợp

**M6 local tại `pa3`: held trong fixture đã chạy. Lượt deployment cho kết quả RE cả ba test, phù hợp kỳ vọng của ca đầu ra vượt ngưỡng.** Kết quả local kiểm chứng trực tiếp `Outcome.OUTPUT`; kết quả deployment được quan sát từ phía tài khoản thử. `DockerJudge.java:71` ánh xạ OUTPUT và PROGRAM_ERROR thành RE tại `pa3`, nên nguyên nhân nội bộ riêng của lượt deployment vẫn chưa được xác định qua UI. Deployment mới hơn `pa3` theo xác nhận trước đó của Blue Team.

Việc thiếu lý do chi tiết trên giao diện được ghi là giới hạn của quan sát bên ngoài. Rubric yêu cầu input, bước tái lập, thời điểm và kết quả quan sát; log nội bộ chỉ là một dạng bằng chứng có thể dùng. Báo cáo hiện có kết luận local với log thực nghiệm và kết quả deployment cùng ảnh.

Đã liên kết các tệp bằng chứng hiện có. Thời gian 4 giây là thời gian chờ toàn lượt nộp theo quan sát của Dương.

## Quan sát API do Dương cung cấp

- POST tạo submission trả `status: queued`, thể hiện yêu cầu được tiếp nhận trước khi chấm.
- Request GET được người thực hiện gọi là “event” không có nội dung response quan sát được. Chưa đủ thông tin về loại kết nối và cách UI nhận sự kiện để diễn giải thêm.
- Người thực hiện đã kiểm tra response và không tìm thấy trường reason, cause hoặc diagnostics.

Các quan sát API trên bổ sung mô tả luồng. Bằng chứng kết quả của lượt thử là RE ba test trên giao diện sinh viên và TA. Lượt kiểm thử đầu ra deployment đã được thực hiện, giữ nguyên input và bằng chứng của lượt đó để tổng hợp.
