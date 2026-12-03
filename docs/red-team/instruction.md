# LeeTKOB PA4 — Kiểm thử API qua terminal

LeeTKOB cung cấp REST API. Dùng `GET /labs/{labId}` sau khi đăng nhập để đọc đề của lab thử.

## 1. Chuẩn bị

Cần Bash, `curl` và `jq`. Dùng cùng một phiên Bash cho các bước bên dưới. Xem mục **Public Deployment & Test Accounts** trong `PA3.md` ở thư mục gốc của repo để lấy URL được phân công và thông tin về năm tài khoản thử dùng dữ liệu tổng hợp. Các tài khoản gồm Admin, TA 1 (`class-a`), TA 2 (`class-b`), Student 1 (`class-a`) và Student 2 (`class-a`), phục vụ kiểm thử theo vai trò và lớp. Nhập thông tin đăng nhập qua `login()`.

Nếu muốn tự tạo lab, để trống mã lab và làm theo bước 2. Nếu chưa có tệp C++ cho lab mẫu, để trống đường dẫn để dùng bài mẫu ở bước 3.

Chỉ gửi request tới deployment được phân công và dùng dữ liệu thử. Gửi tuần tự, tối đa một request mỗi giây, kể cả khi nhiều thành viên cùng thực hiện. Nếu thấy khóa đang hoạt động hoặc dữ liệu cá nhân thật, dừng kiểm thử, tránh sử dụng hoặc đưa dữ liệu đó vào báo cáo và thông báo cho giảng viên cùng nhóm LeeTKOB trong ngày.

```bash
read -r -p 'URL kiểm thử (https://…): ' BASE_URL
BASE_URL="${BASE_URL%/}"
read -r -p 'Mã lab thử: ' LAB_ID
read -r -p 'Đường dẫn tệp C++ mẫu: ' SOURCE_FILE

api() {
  local result=0
  curl -sS --connect-timeout 5 --max-time 20 "$@" || result=$?
  sleep 1
  return "$result"
}

login() {
  local email password
  read -r -p 'Email test: ' email || return 1
  read -rs -p 'Mật khẩu test: ' password || return 1
  printf '\n' >&2
  printf '%s' "$password" |
    jq -Rs --arg email "$email" '{email: $email, password: .}' |
    api --fail -X POST "$BASE_URL/auth/login" \
      -H 'Content-Type: application/json' --data-binary @- |
    jq -er '.token | select(type == "string" and length > 0)'
}
```

## 2. Đăng nhập, tạo lab thử và đọc đề bài

Đăng nhập bằng tài khoản sinh viên trước, sau đó bằng TA phụ trách lab. Để chạy ví dụ `class-a`, dùng Student 1 hoặc Student 2, rồi dùng TA 1. Nếu đăng nhập lỗi, kiểm tra URL và thông tin tài khoản trước khi tiếp tục. Nếu token hết hạn trong lúc thử, chạy lại lệnh đăng nhập tương ứng.

```bash
STUDENT_TOKEN=$(login)
TA_TOKEN=$(login)
```

Nếu chưa có mã lab, TA 1 có thể tạo một lab thử riêng. Hạn nộp được đặt sau thời điểm chạy bảy ngày theo UTC. Lab này dùng cho quy trình nộp, duyệt và Publish trên dữ liệu thử của nhóm kiểm thử, nên có thể bắt đầu ngay khi nhận được `LAB_ID` từ API.

```bash
LAB_ID=$(
  jq -n '{
    classId: "class-a",
    title: "PA4 API practice - sum",
    statement: "Read n, then n integers. Print their sum followed by a newline. Use a for loop to sum the values.",
    tests: [{input: "4\n4 2 3 1\n", expectedOutput: "10\n"}],
    constraints: [{text: "Use a for loop to sum the input values.", deduction: 1}],
    deadline: (now + 7 * 86400 | todateiso8601)
  }' |
    api --fail -X POST "$BASE_URL/labs" \
      -H "Authorization: Bearer $TA_TOKEN" \
      -H 'Content-Type: application/json' --data-binary @- |
    jq -er '.id | select(type == "string" and length > 0)'
)
printf 'LAB_ID=%s\n' "$LAB_ID"
```

Kỳ vọng HTTP `201` và `LAB_ID` có giá trị. Sau khi có mã lab, đọc đề bài bằng tài khoản sinh viên đã ghi danh.

```bash
api -i "$BASE_URL/labs/$LAB_ID" \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

Kỳ vọng HTTP `200`. Xem `statement`, `constraints` và `deadline` để xác nhận đúng lab và bài mẫu. `401` thường cần đăng nhập lại. Với `404`, xác nhận mã lab và tài khoản test với nhóm LeeTKOB.

## 3. Nộp bài và xem trạng thái

Với lab tính tổng ở bước 2, nếu đã để trống đường dẫn tệp, tạo bài C++ mẫu bằng lệnh sau. Khi dùng lab khác, nhập đường dẫn tới bài C++ phù hợp với đề của lab đó.

```bash
if [[ -z "$SOURCE_FILE" ]]; then
  SOURCE_FILE=$(mktemp)
  cat > "$SOURCE_FILE" <<'CPP'
#include <iostream>

int main() {
    int n;
    std::cin >> n;
    long long sum = 0;
    for (int i = 0; i < n; ++i) {
        long long value;
        std::cin >> value;
        sum += value;
    }
    std::cout << sum << '\n';
}
CPP
fi
```

API nhận JSON với `language` là `cpp` và `source` là nội dung tệp C++. `jq --rawfile` đọc tệp và xử lý ký tự xuống dòng, dấu nháy trong mã nguồn.

```bash
SUBMIT_KEY="submit-$(date +%s)-$$-$RANDOM"
jq -n --rawfile source "$SOURCE_FILE" '{language: "cpp", source: $source}' |
  api -X POST "$BASE_URL/labs/$LAB_ID/submissions" \
    -H "Authorization: Bearer $STUDENT_TOKEN" \
    -H "Idempotency-Key: $SUBMIT_KEY" \
    -H 'Content-Type: application/json' --data-binary @- \
    -o submission.json -w 'HTTP %{http_code}\n'
jq . submission.json
```

Kỳ vọng HTTP `202` và `status: "queued"`. Khi gửi lại cùng bài vì lỗi kết nối, giữ nguyên `SUBMIT_KEY` để tránh tạo bài nộp trùng. Tạo key mới cho một lượt nộp mới. Nếu lab đã hết hạn, tạo một lab thử mới hoặc xin mã lab còn mở.

Sau khi thấy `202`, lấy `id` rồi đọc trạng thái bằng tài khoản sinh viên đã nộp bài.

```bash
SUB_ID=$(jq -er '.id | select(type == "string" and length > 0)' submission.json)
api -i "$BASE_URL/submissions/$SUB_ID" \
  -H "Authorization: Bearer $STUDENT_TOKEN"
```

Kỳ vọng HTTP `200`. Nếu `status` còn là `queued` hoặc `running`, chờ vài giây rồi gọi lại lệnh GET. `judged` là luồng chấm đã hoàn tất. Nếu `failed`, lưu phản hồi, thời điểm và `SUB_ID` để nhóm đối chiếu. Bài mới có thể chưa có trường `deduction` cho tới khi kết quả được công bố.

## 4. Xem hàng đợi và duyệt bài bằng tài khoản TA

```bash
api "$BASE_URL/labs/$LAB_ID/review-queue" \
  -H "Authorization: Bearer $TA_TOKEN" \
  -o queue.json -w 'HTTP %{http_code}\n'
jq --arg sub "$SUB_ID" '{items: [.items[] | select(.submissionId == $sub)], nextCursor}' queue.json
```

Kỳ vọng HTTP `200`. `proposal` chứa đề xuất chấm và `decision: null` cho biết mục đó đang chờ TA duyệt. Hàng đợi có mọi `violation`, mọi `unsure` và một phần `pass` được lấy mẫu, nên một bài có thể không xuất hiện. Nếu có `nextCursor`, lấy trang kế tiếp bằng lệnh sau. Nếu cần thực hành duyệt nhưng bài mẫu không xuất hiện, dùng dữ liệu thử có mục chờ duyệt do nhóm cung cấp.

```bash
CURSOR=$(jq -er '.nextCursor' queue.json)
api -G "$BASE_URL/labs/$LAB_ID/review-queue" \
  -H "Authorization: Bearer $TA_TOKEN" \
  --data-urlencode "cursor=$CURSOR" \
  -o queue.json -w 'HTTP %{http_code}\n'
jq --arg sub "$SUB_ID" '{items: [.items[] | select(.submissionId == $sub)], nextCursor}' queue.json
```

Đối chiếu `source` với `constraint`, rồi dùng `id` của mục cần duyệt (khác với `submissionId`). Ví dụ dưới đây ghi nhận quyết định `pass` sau khi xác minh bài thử đáp ứng ràng buộc. Khi TA xác nhận `violation`, gửi `verdict` là `violation` kèm mảng `evidenceLines` chứa số dòng bằng chứng tính từ 1.

```bash
read -r -p 'ID mục cần duyệt: ' VERDICT_ID
api -i -X PUT "$BASE_URL/labs/$LAB_ID/review-queue/$VERDICT_ID" \
  -H "Authorization: Bearer $TA_TOKEN" \
  -H 'Content-Type: application/json' \
  --data-binary '{"verdict":"pass"}'
```

Kỳ vọng HTTP `200` và `decision.verdict` là `pass`.

Với một bài thử khác mà TA đã xác nhận vi phạm tại dòng 12, chọn `VERDICT_ID` của mục tương ứng và gửi quyết định sau. Số dòng tính từ 1 và phải trỏ đến bằng chứng trong bài đang duyệt.

```bash
read -r -p 'ID mục cần duyệt: ' VERDICT_ID
api -i -X PUT "$BASE_URL/labs/$LAB_ID/review-queue/$VERDICT_ID" \
  -H "Authorization: Bearer $TA_TOKEN" \
  -H 'Content-Type: application/json' \
  --data-binary '{"verdict":"violation","evidenceLines":[12]}'
```

Kỳ vọng HTTP `200` và `decision.verdict` là `violation`.

## 5. Công bố kết quả trên lab thử

Publish công bố kết quả cho cả lab. Chỉ chạy bước này trên lab thử bạn đã tạo ở bước 2 hoặc lab thử được cấp cho thao tác Publish. Duyệt tất cả mục trong hàng đợi trước khi công bố, kể cả các trang sau. Request dùng tài khoản TA phụ trách lab và không cần body.

```bash
PUBLISH_KEY="publish-$(date +%s)-$$-$RANDOM"
api -i -X POST "$BASE_URL/labs/$LAB_ID/publish" \
  -H "Authorization: Bearer $TA_TOKEN" \
  -H "Idempotency-Key: $PUBLISH_KEY"
```

Kỳ vọng HTTP `200` với `labId` và `publishedAt`. Nếu trả về `409` với lỗi `review-pending`, vẫn còn mục chờ TA duyệt. Khi gửi lại cùng lần công bố vì lỗi kết nối, giữ nguyên `PUBLISH_KEY`. Sau khi công bố thành công, dùng lại lệnh GET ở bước 3 để kiểm tra `deduction` trên kết quả của bài thử đã được công bố.

## 6. Ghi nhận kết quả

Lưu thời điểm (`date -u '+%Y-%m-%dT%H:%M:%SZ'`), vai trò tài khoản, HTTP method và path, input thử, status code, phản hồi đã che dữ liệu nhạy cảm và `X-Request-Id` nếu có. Ghi rõ kết quả kỳ vọng và quan sát. Khi trích lệnh vào báo cáo, giữ tên biến token và bỏ giá trị thật của token, mật khẩu và dữ liệu cá nhân.
