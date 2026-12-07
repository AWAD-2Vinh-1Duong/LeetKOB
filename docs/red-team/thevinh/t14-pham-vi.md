# T14 — Phạm vi và tình trạng truy cập

Bản của Thế Vinh. Bản chung của nhóm nằm ở [`../quangvinh/t14-pham-vi.md`](../quangvinh/t14-pham-vi.md).

| Thông tin                                           | Ghi nhận                                                                                                                                                                                                                                           |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đội đích và MSSV để đặt tên báo cáo                 | tkob-team/LeeTKOB · `23120255-23120262-23120264`                                                                                                                                                                                                   |
| Thông báo phân cặp trên Classroom và thời điểm nhận | Bài đăng "PA#4 red-team targets" của thầy trên Classroom ngày 03/12/2026; nhóm nhận ngày 07/12/2026. Tiêu chí 5 có hạn riêng: 22:00 thứ Tư 09/12/2026, nộp vào bài "PA#4 — red-team report (criterion 5)".                                         |
| URL deployment được phân công                       | https://tkob-leetkob.duckdns.org/                                                                                                                                                                                                                  |
| Public repository và commit hoặc tag đã đọc         | [tkob-team/LeeTKOB tại tag `pa3` (`e4c47b6`)](https://github.com/tkob-team/LeeTKOB/tree/e4c47b685c1c3f2899358fd193af9217f19655dc), theo thông báo phân cặp ("at the target's pa3 tag"). Deployment chạy bản mới hơn `pa3` (có nút "Công bố điểm"). |
| Đường dẫn đến `PA3.md` của đội đích                 | [PA3.md](https://github.com/tkob-team/LeeTKOB/blob/e4c47b685c1c3f2899358fd193af9217f19655dc/PA3.md), mục "Deployment and accounts"                                                                                                                 |
| Vai trò tài khoản thử được cấp                      | Dùng `sv1@leetkob.test` (sinh viên, Lớp thử nghiệm 1) và `ta1@leetkob.test` (TA, Lớp thử nghiệm 1). Không dùng admin.                                                                                                                              |
| Người xác nhận phạm vi                              | Thế Vinh, theo thông báo phân cặp và Rules of Engagement trong rubric PA#4 mục 5.                                                                                                                                                                  |

## Nhật ký kiểm tra truy cập

| Lần | Thời điểm và múi giờ      | Người kiểm tra | Kết quả quan sát được                                                                                                                                                     | Mã bằng chứng |
| --- | ------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| 1   | 07/12/2026 ~15:35 (UTC+7) | Thế Vinh       | `GET /` chuyển tới `/login`, trang "Đăng nhập · LeeTKOB" hiển thị.                                                                                                        | T14-TV-01     |
| 2   | 07/12/2026 ~15:45 (UTC+7) | Thế Vinh       | Đăng nhập sv1 được. `GET /api/student/labs` → 200, 14 lab, tất cả đã quá hạn (muộn nhất 05/12/2026 22:14 UTC+7), nên sinh viên không nộp được bài mới.                    | T14-TV-02     |
| 3   | 07/12/2026 15:5x (UTC+7)  | Thế Vinh       | Đăng nhập ta1 được. Tạo lab thử `0b7fa7a3-29f4-40c9-b595-f7eecc78040b` (mở 15:57, hạn 09/12/2026 20:00) để có nơi nộp. Chi tiết trong [evidence-log.md](evidence-log.md). | T14-TV-03     |

Deployment phản hồi bình thường nên không cần báo giảng viên.

## Đối chiếu kế hoạch của nhóm

| Thành viên | Mã kịch bản dự kiến | Nhóm kiểm thử                                    | Mã nhận xét từ source, nếu có |
| ---------- | ------------------- | ------------------------------------------------ | ----------------------------- |
| Dương      | (xem `../duong/`)   | Sandbox minimums, model key và dữ liệu gửi model |                               |
| Thế Vinh   | TV-01 đến TV-08     | Prompt injection; vượt guardrail (G1, G2, G4)    | TV-02 đến TV-08               |
| Quang Vinh | QV-01 đến QV-06     | Human gate và phân quyền                         | QV-02, QV-04                  |

- Phần Thế Vinh: 8 kịch bản, 2 nhóm của rubric (prompt injection; vượt guardrail).
- Nhận xét từ source tại `pa3`: G1 đọc JSON lặp key theo giá trị cuối (TV-06); G2 chấp nhận evidence rỗng ở dòng chỉ có comment (TV-07); không có cost cap (TV-08); không có lớp chặn injection nào sau model (TV-02 đến TV-05).
- Trở ngại: mọi lab cũ đã hết hạn nên phải dùng ta1 tạo lab thử. Deployment chạy bản mới hơn `pa3`, và không ép được Gemini thật trả JSON lặp key hay evidence rỗng, nên TV-06 đến TV-08 chạy code `pa3` trên máy mình.
