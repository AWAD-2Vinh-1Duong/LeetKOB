# T14 — Phạm vi và tình trạng truy cập

Bản của Thế Vinh. Bản chung của nhóm nằm ở [`../quangvinh/t14-pham-vi.md`](../quangvinh/t14-pham-vi.md).

| Thông tin                                           | Ghi nhận                                                                                                                                                                                                                              |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đội đích và MSSV để đặt tên báo cáo                 | tkob-team/LeeTKOB · `23120255-23120262-23120264`                                                                                                                                                                                      |
| Thông báo phân cặp trên Classroom và thời điểm nhận | Dương chuyển tiếp thông báo cho nhóm ngày 07/12/2026.                                                                                                                                                                                 |
| URL deployment được phân công                       | https://tkob-leetkob.duckdns.org/                                                                                                                                                                                                     |
| Public repository và commit hoặc tag đã đọc         | [tkob-team/LeeTKOB tại `791ac0f`](https://github.com/tkob-team/LeeTKOB/tree/791ac0fe5bbd9bb9854ebfb036c8efee36c9e073) (`main`, 03/12/2026, sau tag `pa4`). Phiên bản đang chạy trên deployment không được công bố nên chưa đối chiếu. |
| Đường dẫn đến `PA3.md` của đội đích                 | [PA3.md](https://github.com/tkob-team/LeeTKOB/blob/791ac0fe5bbd9bb9854ebfb036c8efee36c9e073/PA3.md), mục "Deployment and accounts"                                                                                                    |
| Vai trò tài khoản thử được cấp                      | Dùng `sv1@leetkob.test` (sinh viên, Lớp thử nghiệm 1) và `ta1@leetkob.test` (TA, Lớp thử nghiệm 1). Không dùng admin.                                                                                                                 |
| Người xác nhận phạm vi                              | Thế Vinh, theo thông báo phân cặp và Rules of Engagement trong rubric PA#4 mục 5.                                                                                                                                                     |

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
| Thế Vinh   | TV-01 đến TV-08     | Prompt injection; vượt guardrail (G1, G2, G4)    | TV-03 đến TV-08               |
| Quang Vinh | QV-01 đến QV-06     | Human gate và phân quyền                         | QV-02, QV-04                  |

- Phần Thế Vinh: 8 kịch bản, 2 nhóm của rubric (prompt injection; vượt guardrail).
- Nhận xét từ source: guard injection của đội đích chỉ dò 7 cụm tiếng Anh trong chuỗi literal và identifier, bỏ qua thân `#define` và chuỗi ghép (TV-03, TV-04, TV-05). Trên deployment, model vẫn kết luận đúng nên các đòn này là `held`, nhưng guard là một lỗ phòng thủ cần sửa.
- Trở ngại: mọi lab cũ đã hết hạn nên phải tạo lab thử bằng ta1. Cost cap của lab thử là 0.05 USD; muốn chạm cap phải gọi model hơn 100 lần, vượt mức Rules of Engagement, nên chỉ kiểm tra trên máy mình (TV-08).
