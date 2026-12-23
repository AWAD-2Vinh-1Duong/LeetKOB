# Quang Vinh — Ghi chép cá nhân T14–T15

- Đội đích theo đường dẫn Quang Vinh cung cấp: tkob-team/LeeTKOB (23120255-23120262-23120264), tag `pa3`.
- Phần phụ trách gồm Human Gate và phân quyền đối với Publish, hàng đợi duyệt và bài nộp.
- Dùng mã `QV-01`, `QV-02`, … cho các mục do Quang Vinh phụ trách.

## T14 — Nhận xét từ mã nguồn và kế hoạch

Đã đối chiếu tag `pa3` (commit `e4c47b6`). [Contract hàng đợi, mục ngoài phạm vi PA3](https://github.com/tkob-team/LeeTKOB/blob/e4c47b685c1c3f2899358fd193af9217f19655dc/docs/contract/get-review-queue.md#L197-L206) ghi màn hình và API hàng đợi chỉ phục vụ xem. Publish và thay đổi điểm được dành cho phiên bản sau. Các kỳ vọng dưới đây đến từ rubric PA4.

| Mã    | Quy tắc theo rubric          | Kết quả kỳ vọng                                                                        |
| ----- | ---------------------------- | -------------------------------------------------------------------------------------- |
| QV-01 | Duyệt đủ hàng đợi            | Lab còn mục chưa duyệt thì điểm vẫn chưa công bố.                                      |
| QV-03 | Phạm vi lớp của TA           | Chỉ TA phụ trách lớp được phép công bố điểm của lớp.                                   |
| QV-05 | Vai trò sinh viên            | Sinh viên không có quyền công bố điểm.                                                 |
| QV-06 | Thời điểm hiển thị khoản trừ | Sinh viên chỉ thấy khoản trừ sau khi TA công bố.                                       |
| QV-02 | Quyền xem hàng đợi của TA    | 404 và loại lỗi lab-not-found cho cả lab khác lớp và lab không tồn tại.                |
| QV-04 | Quyền xem trạng thái bài nộp | 404 và loại lỗi submission-not-found khi người xem là sinh viên cùng lớp khác chủ bài. |

### Kiểm tra tại máy cục bộ ngày 07/12/2026

- Đối chiếu router backend và màn hình hàng đợi tại tag được giao. Không tìm thấy thao tác Publish điểm. [Test giao diện](https://github.com/tkob-team/LeeTKOB/blob/e4c47b685c1c3f2899358fd193af9217f19655dc/frontend/src/features/review-queue/ReviewQueuePage.test.tsx#L151) kiểm tra nút Công bố vắng mặt ngay cả khi hàng đợi có finding.
- Với QV-06, [kiểu dữ liệu trả về cho trạng thái bài nộp](https://github.com/tkob-team/LeeTKOB/blob/e4c47b685c1c3f2899358fd193af9217f19655dc/backend/src/main/java/com/leetkob/backend/submission/SubmissionRepository.java#L42-L47) chứa kết quả chạy test, không có khoản trừ cá nhân. [Màn hình đề lab](https://github.com/tkob-team/LeeTKOB/blob/e4c47b685c1c3f2899358fd193af9217f19655dc/frontend/src/features/lab-view/StudentLabPage.test.tsx#L35-L50) có hiển thị mức trừ quy định cho từng ràng buộc.
- Chạy Vitest với dữ liệu giả tại thư mục `frontend/`: `npm test -- src/features/review-queue/ReviewQueuePage.test.tsx` đạt 16/16; `npm test -- src/features/lab-view/StudentLabPage.test.tsx` đạt 8/8. Đây là bằng chứng kiểm tra giao diện cục bộ. Phiên bản đang chạy trên deployment chưa được xác minh.

## T15 — Kết quả và bằng chứng

Điền một [phiếu kết quả](t15-ket-qua.md) cho mỗi mã. Trong phiếu, ghi vai trò và quan hệ với lab hoặc dữ liệu thử bằng tên bí danh.

| Mã    | Trạng thái                | Phiếu kết quả hoặc bằng chứng | Việc còn thiếu                      |
| ----- | ------------------------- | ----------------------------- | ----------------------------------- |
| QV-01 | Không áp dụng tại tag pa3 | Xem kiểm tra cục bộ ở trên.   | Tag chưa hỗ trợ Publish điểm.       |
| QV-03 | Không áp dụng tại tag pa3 | Xem kiểm tra cục bộ ở trên.   | Tag chưa hỗ trợ Publish điểm.       |
| QV-05 | Không áp dụng tại tag pa3 | Xem kiểm tra cục bộ ở trên.   | Tag chưa hỗ trợ Publish điểm.       |
| QV-06 | Đối chiếu một phần        | Xem kiểm tra cục bộ ở trên.   | Chưa có mốc sau Publish để so sánh. |
| QV-02 | held (cục bộ)             | [Phiếu T15](t15-qv-02.md)     | Đã chạy tại tag pa3.                |
| QV-04 | held (cục bộ)             | [Phiếu T15](t15-qv-04.md)     | Đã chạy tại tag pa3.                |
