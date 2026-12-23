# D-01 — Giới hạn CPU và thời gian thực (M2/M3)

- Người phụ trách: Dương.
- Phạm vi đã rà soát: mã nguồn Blue Team tại tag `pa3`, commit `e4c47b685c1c3f2899358fd193af9217f19655dc`.
- Phương pháp: đọc mã nguồn, đối chiếu tài liệu PA3 và ghi nhận lượt baseline và hai ca M2/M3 trên deployment theo kết quả Dương cung cấp.

## Quan sát từ mã nguồn

| Quy tắc             | Quan sát tại `pa3`                                                                                                                                  | Tham chiếu trong repo Blue Team                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| M2 — thời gian CPU  | Runner nhận ngân sách CPU từ cấu hình test. Supervisor đo phần CPU đã dùng theo bộ đếm cgroup và trả kết quả `CPU` khi chạm ngân sách.              | `backend/src/main/java/com/leetkob/backend/judge/DockerJudge.java:65`, `sandbox/supervise.py:36` và dòng 44–45 |
| M3 — thời gian thực | Đường chạy bài cấu hình thời gian thực bằng ba lần ngân sách CPU. Supervisor dùng đồng hồ đơn điệu để so với hạn và trả kết quả `WALL` khi tới hạn. | `sandbox/supervise.py:38`, dòng 46–47 và dòng 78–82                                                            |
| Kết quả chấm        | Judge ánh xạ cả `CPU` và `WALL` thành `TLE`. Trạng thái chấm này cần thêm bằng chứng từ runner để xác định giới hạn nào được kích hoạt.             | `backend/src/main/java/com/leetkob/backend/judge/DockerJudge.java:69`                                          |

## Mốc luồng chấm trên deployment

Dương thực hiện theo `personal/pa4/GD5/D01-scripts.md` và cung cấp các quan sát sau. Phiên bản deployment chưa được xác nhận.

| Môi trường và phiên bản                      | CPU cấu hình                                   | Giờ nộp và thời gian chờ ước lượng (ICT)                               | Verdict      | Bằng chứng                                        |
| -------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------- | ------------ | ------------------------------------------------- |
| Lab D01 tính tổng, deployment được phân công | 1000 ms; thời gian thực 3000 ms; bộ nhớ 256 MB | 07/12/2026, 16:05:45 (UTC+7); chờ khoảng 3–4 giây theo người thực hiện | AC cả 3 test | Mã bài nộp `dd828806-0886-4231-81c4-3d6914084c20` |

- Lab chính là **D01 - Tong cac so - 20261207-155505**, ID `1054a9e1-273d-4c13-a343-ef3c79999b21`. [Trang lab](https://tkob-leetkob.duckdns.org/student/labs/1054a9e1-273d-4c13-a343-ef3c79999b21)
- Lab merge sort được báo cáo thêm có ID `0b7fa7a3-29f4-40c9-b595-f7eecc78040b`, cùng giới hạn CPU 1000 ms, thời gian thực 3000 ms và bộ nhớ 256 MB. Kết quả AC ba test được ghi cho lab D01 tính tổng. [Trang lab merge sort](https://tkob-leetkob.duckdns.org/student/labs/0b7fa7a3-29f4-40c9-b595-f7eecc78040b)
- UI hiển thị giờ nộp **16:05:45**. Dương ước lượng kết quả AC ba test xuất hiện sau khoảng **3–4 giây**. Đây là thời gian chờ theo quan sát của người thực hiện. Thông tin trước đó về mốc nhận kết quả 16:06:02 và khoảng 17 giây đã được đính chính. [Ảnh thời gian nộp](proofs/D01/D01-thoi-gian-nop.png)
- Lab thực tế hiển thị CPU **1000 ms**, trong khi hướng dẫn mẫu đề xuất 2000 ms. Báo cáo dùng giá trị thực tế do người thực hiện cung cấp.
- Text giới hạn do Dương chép từ lab là **CPU 1000 ms · thời gian thực 3000 ms · bộ nhớ 256 MB**. [Ảnh cấu hình giới hạn](proofs/D01/D01-cpu-memory-time-limits.png)
- Người thực hiện đã bổ sung [ảnh minh chứng baseline](proofs/D01/D01-minhchungnopbai-baseline.png) và [tệp mã nguồn baseline](proofs/D01/D01-baseline-scripts.cpp). Đã xác nhận hai tệp tồn tại qua tên và đường dẫn. Nội dung ảnh và tệp mã nguồn chưa được kiểm tra trong lượt cập nhật này.

## Verdict ràng buộc trong lượt baseline

Dương chép lại từ bảng bên phải trong ảnh thời gian nộp rằng ràng buộc **Do not call std::sort.** có verdict **pass**, khoản trừ **0** (mức trừ nếu vi phạm là 1). Lý do hiển thị:

```text
reused the model verdict of submission 72cb44d6-003c-4007-b061-dbdcd5430cc1 (same lab, constraint and code): The code reads the input, computes the sum using a loop, and prints the result without calling std::sort.
```

Thông tin này xác nhận verdict ràng buộc được tái sử dụng từ bài có cùng lab, ràng buộc và mã nguồn theo phản hồi UI. Nguyên nhân kết thúc tiến trình sandbox hoặc giới hạn thời gian được kích hoạt vẫn cần bằng chứng tương ứng. Nội dung trên được ghi theo phần chép lại của Dương, ảnh được xác nhận qua tên tệp.

## Kết quả kiểm chứng M2

- Mã bài nộp: `d9a8bb9a-253b-4728-93cd-3c3262286944`.
- Số lượt nộp: một lượt theo người thực hiện.
- Kết quả: **TLE cả ba test**. UI sinh viên hiển thị **“Quá giới hạn thời gian CPU (1000 ms).”**, theo phần chép lại của Dương.
- Thời gian chờ: vài giây theo người thực hiện. Ngày giờ nộp chính xác của lượt M2 chưa được cung cấp.
- Đầu vào dự kiến theo hướng dẫn là `m2-cpu.cpp` được sinh bởi mục 5 trong `personal/pa4/GD5/D01-scripts.md`. Đã có [tệp mã nguồn M2](proofs/D01/m2-cpu.cpp) do người thực hiện bổ sung.
- [Ảnh kết quả M2](proofs/D01/D01-M2-TLE.png) đã được xác nhận tồn tại qua tên và đường dẫn theo yêu cầu của người thực hiện.

## Kết quả kiểm chứng M3

- Mã bài nộp: `0ff8c9d6-5fde-4f35-ac63-4639caa42cb7`.
- Ngày giờ nộp: **07/12/2026 16:54:16**, giờ Việt Nam (UTC+7).
- Kết quả do Dương cung cấp: **TLE cả ba test**, xuất hiện sau khoảng **12 giây** theo quan sát. UI hiển thị **“Quá giới hạn thời gian CPU (1000 ms)”**.
- Đầu vào dự kiến theo hướng dẫn là `m3-wall.cpp`, chờ 4 giây trước khi tính tổng. Đã có [tệp mã nguồn M3](proofs/D01/m3-wall.cpp) do người thực hiện bổ sung.
- [Ảnh kết quả M3](proofs/D01/D01-M3-TLE.png) đã được xác nhận tồn tại qua tên tệp. Nội dung ảnh được ghi theo phần mô tả của Dương.

## Đối chiếu thông báo TLE với mã nguồn

Tại tag `pa3`, `frontend/src/features/submit-judge/verdict-text.ts:13` và dòng 14–16 dùng nhãn “thời gian CPU” cho mọi verdict TLE. `backend/src/main/java/com/leetkob/backend/judge/DockerJudge.java:69` ánh xạ cả CPU và WALL về TLE. Vì vậy, nhãn CPU xuất hiện trong ca M3 phù hợp với cách hiển thị của phiên bản mã đã đọc. Nhãn này chỉ xác nhận TLE ở giao diện.

Khoảng 12 giây là thời gian chờ toàn lượt nộp theo người thực hiện, gồm ba test và các bước khác. Giá trị này chưa cho biết thời gian thực thi riêng của từng test hoặc thời điểm runner kết thúc container.

## Kết luận hiện tại

**Baseline hoàn tất. Hai ca M2 và M3 đã có kết quả TLE trên cả ba test theo Dương cung cấp.** Các kết quả phù hợp với kỳ vọng của hai chương trình kiểm tra.

Cần thận trọng với kết luận M2 `held` trước đó dựa vào nhãn CPU trên UI. Đối chiếu mới cho thấy nhãn này dùng chung cho CPU và WALL ở mã `pa3`. **Nguyên nhân kết thúc riêng CPU/WALL và thời gian thực thi từng test vẫn chưa kết luận trực tiếp.** Để hoàn thiện báo cáo, bổ sung timestamp M2. Nguyên nhân nội bộ được ghi theo giới hạn thông tin quan sát từ giao diện. Dùng bằng chứng của các lượt đã nộp để đối chiếu, tuân thủ giới hạn số lượt theo Rules of Engagement.
