# Tiếng Anh cho nhân viên bán điện thoại

PWA học tiếng Anh giao tiếp cho nhân viên bán điện thoại: nghe câu mẫu, che chữ để tự nhớ, thẻ ôn tập, hội thoại và lộ trình 7 ngày. Chạy offline, tiến độ lưu trên máy.

Mở app: https://tvtdev94.github.io/phone-sales-english/

## Sửa nội dung

Sửa `content/lessons.md` rồi push lên `main`. Giữ nguyên tên cột trong bảng và số thứ tự của các mục `##`, vì app đọc trực tiếp file này.

## Publish bản mới

```sh
node release.mjs 1.2.0   # số phiên bản mới, chạy sau khi sửa xong mọi file
git commit -am "..." && git push
```

Bắt buộc chạy `release.mjs`, vì app chỉ nhận bản mới khi mọi file khớp mã hash trong `sw.js`. App sẽ báo có bản mới và hiện nút Cập nhật ở trang đầu.

## Chạy thử

```sh
python3 -m http.server 8137
```

Không cần build. GitHub Pages publish từ nhánh `main`.
