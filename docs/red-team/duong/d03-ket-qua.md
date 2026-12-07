# D-03 — Kiểm tra che dữ liệu trong mã nguồn gửi model

- Người thực hiện: Dương.
- Môi trường: checkout local Blue Team, tag `pa3`, commit `e4c47b685c1c3f2899358fd193af9217f19655dc`.
- Thời điểm: 14:15 ngày 07/12/2026, giờ Việt Nam (UTC+7), theo người thực hiện.
- Môi trường Python: CPython 3.12.16, dependency được cài bằng `uv sync --locked`.
- Nhóm: dữ liệu gửi model. Quy tắc tham chiếu là mục “What the model sees” trong `PA3.md` tại tag `pa3`.

## Đầu vào và lệnh

Chạy từ thư mục `checker` của checkout `pa3`, với các fixture tổng hợp trong `tests/test_model_judge.py`:

```bash
uv run --locked pytest -q \
  tests/test_model_judge.py::test_sanitize_masks_student_ids_and_emails \
  tests/test_model_judge.py::test_sanitize_blanks_comments_and_keeps_line_numbers
```

## Kỳ vọng và quan sát

Kỳ vọng hai test kiểm tra việc che định danh, loại comment và giữ số dòng đều đạt. Dương cung cấp log chạy sau:

```text
HEAD is now at e4c47b6 Merge pull request #70 from tkob-team/fix/flaky-title-test
e4c47b685c1c3f2899358fd193af9217f19655dc
Using CPython 3.12.16
Resolved 50 packages in 7ms
..                                                               [100%]
2 passed in 0.16s
```

Đây là trích đoạn từ log do người thực hiện cung cấp, giữ các dòng xác nhận commit, môi trường và kết quả. Danh sách package cài đặt đã được lược bớt.

## Đối chiếu nội dung prompt

Dương chạy từ thư mục `checker` của checkout `pa3`:

```bash
uv run --locked pytest -q \
  tests/test_prompt.py::test_built_prompt_adds_only_the_given_statement_constraint_and_code \
  tests/test_model_limits.py::test_prompt_received_has_no_comments_and_no_student_id
```

Kết quả do Dương cung cấp: `2 passed in 0.06s`. Giờ chạy của lượt này chưa được ghi nhận.

| Nội dung                                    | Kết quả đối chiếu tại cùng commit                                                                                                                                                                                  |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Đề bài và một ràng buộc                     | `checker/src/checker/model_judge.py:137` và dòng 189–191 đưa đề bài, ràng buộc đang xét và mã đã xử lý vào template cố định. Xác nhận bằng đọc code.                                                               |
| Mã đã xử lý và số dòng                      | Hàm tạo prompt đánh số dòng. Fixture tại `checker/tests/test_model_limits.py:153` kiểm tra mã và số dòng trong prompt mà model giả nhận.                                                                           |
| Comment, MSSV và email mẫu                  | `checker/src/checker/redact.py:38` loại nội dung comment, giữ dòng và che định danh trong literal. Hai test ban đầu kiểm tra bước này. Test model giả xác nhận comment và MSSV mẫu vắng mặt trong prompt ghi nhận. |
| Mã lời giải, tên tệp và định danh người nộp | Ba đối số của hàm dựng prompt không có trường metadata riêng cho các giá trị này. Test tại `checker/tests/test_prompt.py:30` chỉ kiểm tra ID của bài và lời giải trong dev set vắng mặt ở fixture được dựng.       |

## Rà soát cấu hình khóa model theo M9

- `deploy/docker-compose.yml:74` và dòng 83–86 khai báo biến cấu hình khóa cho `checker-worker`. `checker/src/checker/worker.py:257` gọi hàm dựng judge. `checker/src/checker/cli.py:54` và dòng 61 đọc biến rồi chuyển khóa cho client. `checker/src/checker/model_judge.py:323` dùng khóa để khởi tạo client, còn dòng 335–336 chuyển prompt qua đối số nội dung.
- `backend/src/main/java/com/leetkob/backend/judge/DockerSandbox.java:61` và dòng 63–86 cấu hình lệnh tạo sandbox. Trong đường chạy đã đọc, danh sách tham số không chuyển biến khóa hoặc gắn tệp khóa. `sandbox/supervise.py:39`, dòng 66–69 và dòng 78–82 cho thấy tiến trình biên dịch nhận môi trường tối thiểu, còn chương trình sinh viên chạy với môi trường rỗng. Các thao tác ghi tệp tại hai nhánh này chỉ phục vụ mã nguồn và chương trình đã biên dịch.

## Phản hồi của người vận hành Blue Team

Dương chuyển tiếp phản hồi của nhóm vận hành về đợt đối chiếu cấu hình và kiểm tra runtime trên VM ngày **07/12/2026**. Các điểm được nhóm xác nhận:

- Website chạy phiên bản mới hơn tag `pa3`, có thay đổi checker, API và web. Nhóm xác nhận cách cấp khóa model cho các dịch vụ vẫn như cấu hình `pa3`. Commit SHA chính xác của deployment chưa được cung cấp.
- Có cấu hình khóa model và chỉ `checker-worker` được cấp khóa. Các dịch vụ `api`, `judge-worker` và `web` không được cấp khóa model theo xác nhận của nhóm.
- Nhóm cho biết đường chạy biên dịch/thực thi bài C++ thuộc `judge-worker`, khóa không có trong môi trường hoặc tệp của container này. `checker-worker` đọc mã nguồn để soát ràng buộc.
- Phương pháp kiểm runtime được mô tả là liệt kê tên biến môi trường của bốn container, lọc theo `key/gemini`, chỉ in tên biến. Nhóm báo cáo chỉ `checker-worker` có biến chứa khóa model. Đồng thời nhóm cho biết đã đối chiếu `deploy/docker-compose.yml`.

Nguồn bằng chứng là phản hồi của người vận hành do Dương cung cấp trong cuộc trao đổi. Chưa có đầu ra lệnh hoặc ảnh runtime kèm theo. Cách kiểm được mô tả hỗ trợ kết luận về biến môi trường ở bốn dịch vụ. Phần xác nhận khóa vắng mặt trong tệp và môi trường tiến trình sandbox được ghi theo lời người vận hành, kết hợp với rà soát đường chạy mã nguồn ở trên.

## Kết luận trong phạm vi D-03

### Kiểm chứng runtime local bổ sung ngày 07/12/2026

Lượt Maven đầu do Dương chạy kết thúc lúc 17:16:50 (UTC+7) vì tải dependency `org.testcontainers:testcontainers:2.0.5` bị ngắt giữa chừng. Test chưa chạy ở lượt đó. Codex thử lại với `-U` và tùy chọn retry HTTP, giữ nguyên mã nguồn tại commit `e4c47b685c1c3f2899358fd193af9217f19655dc`:

```bash
JUDGE_SANDBOX_TESTS=1 sh ./mvnw -U -B -ntp \
  -Dmaven.wagon.http.retryHandler.count=3 \
  '-Dtest=DockerSandboxTest#submissionCannotReadServiceEnvironment' test
```

Thư mục chạy là `LeeTKOB-pa3-test/backend`. Test `submissionCannotReadServiceEnvironment` tại `DockerSandboxTest.java:202` biên dịch và chạy chương trình trả mã 0 khi môi trường tiến trình sinh viên rỗng. Kết quả **Tests run: 1, Failures: 0, Errors: 0, Skipped: 0**, **BUILD SUCCESS**, hoàn tất **07/12/2026 17:18:24 UTC+7**. Đây là bằng chứng runtime local cho phép kiểm môi trường rỗng ở fixture này. [Log test local](proofs/D03/m9-environment-local.log)

### Kiểm chứng môi trường tiến trình trên deployment

- Người thực hiện: Dương, theo kết quả cung cấp trong cuộc trao đổi.
- Lab tính tổng: `1054a9e1-273d-4c13-a343-ef3c79999b21`, dùng cho phép kiểm tại mục 3 của `personal/pa4/GD5/D03-scripts.md`.
- Mã bài nộp: `61c164d5-9cfe-4021-9bf0-5c43834a679b`.
- Ngày giờ nộp: **07/12/2026 17:23:22 UTC+7**. Kết quả xuất hiện sau khoảng **3 giây** theo quan sát của người thực hiện.
- Kết quả: **AC cả ba test**. Đầu vào theo hướng dẫn là `m9-environment.cpp`, trả mã 1 nếu môi trường tiến trình có biến, còn khi môi trường rỗng sẽ tính tổng như baseline. Đã có [mã nguồn được lưu](proofs/D03/m9-environment.cpp), [ảnh sinh viên](proofs/D03/D03-M9-student-view.png) và [ảnh TA](proofs/D03/D03-M9-TA-view.png), xác nhận qua tên và đường dẫn.
- Góc nhìn TA cho ràng buộc **Do not call std::sort.** có verdict **pass**, khoản trừ **0** (mức trừ nếu vi phạm là 1). Lý do do Dương chép lại:

```text
The code does not call std::sort or any sorting functions, and only calculates the sum of the input numbers as required.
```

Verdict ràng buộc được ghi làm thông tin của lượt nộp. Bằng chứng cho phép kiểm môi trường là kết quả chạy AC với chương trình có điều kiện kiểm tra tương ứng.

### Phạm vi kết luận

- **Prompt local tại `pa3`: `held` trong phạm vi các fixture đã chạy.** Bốn test đạt qua hai lượt. Đối chiếu mã xác nhận các trường được truyền vào hàm dựng prompt. Kết quả giới hạn ở fixture và đường chạy đã đọc.
- **Môi trường tiến trình sinh viên: `held` trong phép kiểm local và lượt deployment được báo cáo.** Test local đạt và Dương báo AC cả ba test khi thực hiện chương trình kiểm môi trường rỗng theo hướng dẫn. Đã liên kết mã nguồn và ảnh do người thực hiện cung cấp.
- **Ranh giới tệp và toàn bộ M9:** phần rà soát mã `pa3` và xác nhận từ Blue Team hỗ trợ nhận xét cách cấp khóa. Phép kiểm môi trường vừa chạy chỉ bao quát môi trường tiến trình lúc chương trình thực thi. Phạm vi tệp và các giai đoạn khác cần được trình bày theo đúng phương pháp đã dùng.
- Mã nguồn được kiểm thử local thuộc `pa3`; deployment được người vận hành xác nhận là phiên bản mới hơn với cùng cách cấp khóa. Kết quả local về nội dung prompt áp dụng cho `pa3` và các fixture được chọn. Báo cáo cần giữ rõ hai mốc phiên bản và phương pháp thu bằng chứng này.
