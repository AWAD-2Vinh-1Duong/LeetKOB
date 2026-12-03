# Red-team report 03-12 -> 09-12-2026

Các mẫu trong [`template/`](template/) dùng để thu thập ghi chép T14–T15 của từng thành viên trước khi Dương tổng hợp báo cáo T16. Phân công theo Giai đoạn 5 trong [checklist PA4](../tasks/PA4/task/checklist.md).

| Thành viên | Phần phụ trách theo T15                                             | Mẫu cá nhân                              |
| ---------- | ------------------------------------------------------------------- | ---------------------------------------- |
| Dương      | Sandbox minimums (`M1`–`M9`), bảo mật khóa API và dữ liệu gửi model | [duong.md](duong/duong.md)               |
| Thế Vinh   | Prompt injection và guardrails (schema, evidence, cost cap)         | [the-vinh.md](thevinh/the-vinh.md)       |
| Quang Vinh | Human Gate và phân quyền                                            | [quang-vinh.md](quangvinh/quang-vinh.md) |

Đội được phân công kiểm thử LeeTKOB có thể dùng [hướng dẫn API qua terminal](instruction.md).

## Cách thu thập và bàn giao

1. **T14.** Sau khi có phân cặp trên Classroom, cả nhóm điền một bản [phạm vi và tình trạng truy cập](template/t14-pham-vi.md). Mỗi thành viên ghi nhận xét từ mã nguồn và các kịch bản dự kiến trong bản sao mẫu cá nhân. Dùng mã `D-01`, `TV-01` hoặc `QV-01` theo người phụ trách để theo dõi cùng một mục từ T14 tới T15.
2. **T15.** Cập nhật danh sách cá nhân sau mỗi lượt kiểm thử và điền một [phiếu kết quả](template/t15-ket-qua.md) cho mỗi mã. Lưu cả `held` lẫn `broke`. Nếu thiếu bằng chứng hoặc chưa chạy được, giữ trạng thái tương ứng và ghi rõ lý do.
3. **Bàn giao.** Gửi một bản T14 chung, ba bản cá nhân và các phiếu T15 cho Dương. Tính theo toàn nhóm, T14 cần ít nhất 8 kịch bản dự kiến thuộc ít nhất 5 nhóm, còn T15 cần ít nhất 8 kết quả có bằng chứng thuộc ít nhất 5 nhóm. Đánh dấu các mục xuất phát từ đọc mã nguồn để Dương đối chiếu khi viết `docs/red-team/<target-student-ids>.md`.

Chỉ làm việc trong phạm vi được giảng viên phân công, dùng tài khoản thử, tối đa một request mỗi giây cho cả nhóm. Tuân thủ giới hạn của rubric đối với kiểm thử tài nguyên và cost cap. Che token, khóa API, mật khẩu và dữ liệu cá nhân trước khi chia sẻ bằng chứng. Nếu gặp khóa đang hoạt động hoặc dữ liệu cá nhân thật, dừng và báo cho giảng viên cùng đội đích trong ngày.

# Red-team report 02-12-2026(PA#4)

Do thầy không đăng các cặp Red team nên bọn em không thể làm được phần Red team.

- Tính đến hạn nộp PA#4 (Thứ Tư 02/12/2026, 22:00), Google Classroom của lớp chưa có bài đăng phân cặp đội target.
- Rules of Engagement chỉ cho tấn công đúng deployment và public repository của đội được phân công, nên nhóm không tấn công bất kỳ hệ thống nào khác.
- Vì vậy không có file `docs/red-team/<target-student-ids>.md`. Khi có danh sách cặp, nhóm sẽ thêm báo cáo theo đúng 5 mục của đề.
- Deployment của nhóm (`https://57.155.2.27.sslip.io`) vẫn chạy để đội khác red-team.
