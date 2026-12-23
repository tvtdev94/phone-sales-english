# Tiếng Anh cho nhân viên bán điện thoại

PWA học tiếng Anh giao tiếp cho nhân viên bán điện thoại: nghe câu mẫu, che chữ để tự nhớ, thẻ ôn tập, hội thoại và lộ trình 7 ngày. Chạy offline, tiến độ lưu trên máy.

Mở app: https://tvtdev94.github.io/phone-sales-english/

## Sửa nội dung

Sửa `content/lessons.md` rồi push lên `main`. Giữ nguyên tên cột trong bảng và số thứ tự của các mục `##`, vì app đọc trực tiếp file này. Mỗi lần publish, tăng số trong `version.js`: app sẽ báo có bản mới và hiện nút Cập nhật ở trang đầu.

## Chạy thử

```sh
python3 -m http.server 8137
```

Không cần build. GitHub Pages publish từ nhánh `main`.
