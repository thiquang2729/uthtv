# Ảnh UTH-TV trên Cloudflare R2

Bucket riêng tư `uthtv` gắn vào Worker `uth-tv-images` qua biến `IMAGES`. Supabase vẫn quản lý đăng nhập, phiên UTH và bản ghi nghiệp vụ. Khi bật R2, các bản ghi mới chỉ giữ URL của Worker. Ứng dụng vẫn đọc ảnh cũ từ Supabase Storage, Base64 và liên kết bên ngoài.

| Nhóm | Đường dẫn | Người được xem |
| --- | --- | --- |
| Ảnh chấm công và nhận/trả thiết bị | `images/proof/` | Người tải lên và quản trị viên |
| Góp ý, báo lỗi | `images/feedback/` | Người tải lên và quản trị viên |
| Ảnh đại diện | `images/avatar/` | Thành viên có phiên hợp lệ |
| QR ngân hàng | `images/qr/` | Người tải lên và quản trị viên |

Worker nhận JPEG, PNG, GIF và WebP tối đa 5 MB sau khi nén. Mỗi yêu cầu cần phiên Supabase và mã phiên UTH hợp lệ. Ứng dụng chỉ gửi thông tin đăng nhập đến đúng địa chỉ Worker đã cấu hình. Trình duyệt nhận ảnh qua ứng dụng, nên mở trực tiếp URL của Worker trong thanh địa chỉ sẽ không hiển thị ảnh.

## Kiểm thử trên máy

Tại thư mục gốc UTH_TV, dùng Node.js 22.19 trở lên và chạy trong PowerShell.

```powershell
npm.cmd --prefix r2-worker run test:local
```

Bộ kiểm thử dùng Miniflare để ghi và đọc lại ảnh trong R2 mô phỏng. Phần xác thực Supabase được mô phỏng. Kiểm thử không tạo bucket hay sửa bản ghi thật. Lệnh kiểm tra định dạng thông tin R2 nếu có tệp `.env.r2`. Kết quả này không xác nhận hiệu lực hoặc quyền của token trên Cloudflare.

Trên máy mới, cài thư viện của client, chạy `npm.cmd --prefix r2-worker ci`, sau đó chạy `npm.cmd --prefix r2-worker run configure` một lần. Lệnh tạo cấu hình lấy URL Supabase và Publishable Key từ `client/.env.local`. Nếu thay dự án Supabase, cập nhật cả cấu hình Worker.

## Chạy thử với giao diện

Vercel production và môi trường phát triển dùng `VITE_R2_WORKER_URL=https://uth-tv-images.uth-tv-images.workers.dev`. Đặt biến này trong `client/.env.development.local` để bật R2 thật khi chạy Vite trên máy. Khi biến trống, ứng dụng dùng cách lưu cũ. Để chạy thử Worker mô phỏng, mở hai cửa sổ PowerShell tại thư mục gốc. Chỉ dùng các bản ghi thử nghiệm vì Supabase của ứng dụng vẫn là dịch vụ trực tuyến. URL ảnh mô phỏng chỉ dùng được trên máy đang chạy Worker.

Trong cửa sổ thứ nhất, chạy Worker cục bộ.

```powershell
npm.cmd --prefix r2-worker run dev
```

Trong cửa sổ thứ hai, dừng phiên Vite cũ nếu có rồi chạy ứng dụng ở cổng 5173.

```powershell
$env:VITE_R2_WORKER_URL = 'http://127.0.0.1:8787'
npm.cmd run dev
```

Đóng cửa sổ thứ hai để bỏ biến tạm. Khi R2 đã bật, nếu tải lên lỗi, ứng dụng báo lỗi và không tự chuyển ảnh về Supabase. Việc thay hoặc bỏ ảnh minh chứng khỏi bản ghi không tự xóa tệp cũ trong R2.

## Cấu hình và triển khai lại

1. Tệp `r2-worker/.env.r2` lưu cấu hình S3 và API cho công cụ phía máy chủ, được loại khỏi Git. Không thêm khóa vào biến `VITE_*`, thư mục client hoặc `wrangler.json`. Worker dùng liên kết bucket trực tiếp nên không cần khóa S3 khi phục vụ ảnh.
2. Xác nhận bucket riêng tư `uthtv` tồn tại trong tài khoản. Kiểm tra `account_id`, `SUPABASE_URL`, `SUPABASE_KEY`, `ALLOWED_ORIGINS` và RPC `current_app_role`. Với production, dùng đúng dự án Supabase của production và thêm origin của trang web vào danh sách cho phép.
3. Sau khi được phép triển khai, dùng `npm.cmd --prefix r2-worker run login` rồi `npm.cmd --prefix r2-worker run deploy`. Không dùng token chỉ có quyền R2 để triển khai Workers.
4. Đặt `VITE_R2_WORKER_URL` bằng địa chỉ HTTPS chính xác của Worker, không có đường dẫn. Để chỉ bật cho local, đặt trong `client/.env.development.local` rồi chạy lại Vite. Với Vercel, thêm đúng origin Worker vào `connect-src` trong cấu hình Vercel đang áp dụng trước khi build. Giữ ổn định tên miền Worker vì URL này được lưu trong cơ sở dữ liệu.
5. Kiểm tra bằng tài khoản thử, đối chiếu ảnh trong bucket và quyền xem QR. Ảnh cũ không tự chuyển sang R2.

Tham khảo [R2 trong Workers](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/) và [thông tin xác thực R2](https://developers.cloudflare.com/r2/api/tokens/).
