# Self-assessment — PA#5 (Final Build, Running and Observed)

Submitted by: `23120242` — Nguyễn Văn Bình Dương  
Group work:

- `23120190` — Nguyễn Lê Thế Vinh: Observability (Azure Monitor / structured logs / tracing / SLO & alert), Incident Post-mortem, `PA5.md`, `AI-LOG.md`.
- `23120202` — Phạm Quang Vinh: Appeals (contract, backend API, tests, frontend UI), Publishing polish & Real-time SSE.
- `23120242` — Nguyễn Văn Bình Dương: Azure VM deployment (`pa5`), `/version` & rollback docs, `k6` load test (`load/` + `load/RESULT.md`), walkthrough video, `ACCESS.md` & packaging.

Tổng điểm tự đánh giá: `<TỔNG_ĐIỂM>` / 100

> **Nguyên tắc tự đánh giá (rút kinh nghiệm từ PA#4):** Chỉ tự chấm điểm cho phần **có bằng chứng thực tế trong repo hoặc đã dry-run trực tiếp trên deployment**. Mọi giới hạn hoặc phần chưa kiểm chứng đầy đủ phải ghi rõ trong mục _What we did not manage_.

| Criterion                                  |     Max |           I claim | Evidence (file, commit, PR, screenshot, or URL)                                                                                                                                                        |
| :----------------------------------------- | ------: | ----------------: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Public deployment of `pa5`              |      10 |          `<điểm>` | URL `https://57.155.2.27.sslip.io`, endpoint `/version` khớp SHA tag `pa5`, hướng dẫn deploy & rollback trong `PA5.md` mục 1, tài khoản trong `ACCESS.md` (chỉ trong `.zip`).                          |
| 2. Publishing, appeals & real-time results |      20 |          `<điểm>` | `docs/contract/appeals.md`, `backend/src/modules/appeals/`, `frontend/src/features/appeals/`, SSE endpoint `GET /submissions/:id/events`, trích dẫn FAQ trong `PA5.md` mục 3, video walkthrough mục 7. |
| 3. Logs, metrics & traces (+ SLO & alert)  |      20 |          `<điểm>` | `pino` + `request_id`/`traceparent` xuyên `judge_jobs`, dashboard link `<url>`, SLO & bằng chứng alert firing khớp log trong `PA5.md` mục 4, kiểm tra không lộ API key/PII.                            |
| 4. Load test: 80 concurrent submissions    |      20 |          `<điểm>` | `load/` + `load/Dockerfile` (`k6`), `load/RESULT.md` (80/80 final, 0 duplicate, 0 `5xx`, giữ nguyên sandbox M1–M9), ảnh dashboard lúc chạy & commit tối ưu `<sha>`.                                    |
| 5. One incident post-mortem                |      20 |          `<điểm>` | `docs/postmortem/2026-12-02-9router-model-id-change.md` (đủ 7 mục: Summary, Impact, Timeline, Detection, Root cause, Fix, Follow-up).                                                                  |
| 6. `AI-LOG.md`                             |      10 |          `<điểm>` | Entry PA#5 ở trên cùng file `AI-LOG.md` (các mục _Changed / Rejected_ thực tế + chi phí thực 1 lab đọc từ metrics).                                                                                    |
| **Tổng**                                   | **100** | **`<TỔNG_ĐIỂM>`** | `<c1> + <c2> + <c3> + <c4> + <c5> + <c6> = <TỔNG_ĐIỂM>`.                                                                                                                                               |

## What we did not manage

- `<Ghi trung thực các hạn chế còn tồn tại, ví dụ: phần nào mới chỉ chạy local, câu hỏi FAQ chưa có phản hồi từ TA/PO, hoặc giới hạn tài nguyên trên Azure VM khi load test...>`

## What we would do differently

- `<Ghi ngắn gọn bài học vận hành của nhóm khi chuyển từ PA#4 sang PA#5.>`

## Evidence for PA#4 CI Feedback (Bonus Reference)

- `pull_request.branches: [main, dev]` trong `.github/workflows/ci.yml`
- Bằng chứng branch protection `main` & `dev`: `docs/tasks/PA5/submission/assets/branch-protection-main.json`, `docs/tasks/PA5/submission/assets/branch-protection-dev.json` và ảnh `.png` tương ứng.
