# Ảnh đại diện món trong thư viện

Cập nhật: 2026-10-14. Chủ dự án chọn Supabase Storage private; mỗi món có một ảnh tùy chọn. Phạm vi này không thêm ảnh chụp riêng cho từng dòng nhật ký, nhận diện ảnh hoặc gửi ảnh AI.

## Cách dùng

- Tạo/sửa món → chọn file, kéo thả vào vùng ảnh hoặc copy ảnh rồi Ctrl+V/⌘V trong form → xem trước → lưu. Có Đổi ảnh/Gỡ ảnh; thay đổi chỉ có hiệu lực khi lưu món. Dán ảnh chỉ xử lý file ảnh do paste event cung cấp; dán văn bản vào tên/mô tả giữ nguyên. Không đọc clipboard nền hoặc fetch URL ảnh kéo từ web.
- Nhận JPG/PNG/WebP tối đa 15 MB, ảnh tối đa 40 megapixel. HEIC chưa hỗ trợ; báo chọn/đổi JPG.
- Frontend vẽ lại ảnh thành JPEG (loại bỏ metadata gốc), giữ tỷ lệ, không phóng ảnh nhỏ, cạnh dài tối đa 768 px. Thử ba mức chất lượng hữu hạn, đầu ra ≤512 KB.
- Thư viện, thêm nhanh, picker và Món đã ăn dùng thumbnail với object-fit cover. Nhật ký lấy ảnh đại diện hiện tại từ thư viện theo ID, kể cả món đã ẩn; tên/dinh dưỡng vẫn lấy snapshot. Thay/gỡ ảnh thư viện cập nhật hình hiển thị nhật ký nhưng không đổi số liệu. Không có ảnh hoặc tải lỗi thì giữ icon; tên món luôn hiện cạnh thumbnail.
- Lỗi xử lý/upload/lưu giữ nội dung form và ảnh đã chọn để retry hoặc gỡ ảnh lưu món trước. Món đã lưu trước đó không bị thay đổi khi upload thất bại.
- Kích thước ảnh tăng 1,5 lần: thumbnail thường 42→63 px, nhật ký mobile 38→57 px, thêm nhanh 34→51 px, preview form 96→144 px. Dành chỗ trong layout, không dùng transform scale gây chồng nội dung; icon không có ảnh giữ kích thước cũ.

## Lưu trữ và quyền

- File trong bucket food-images, private, JPEG ≤524288 bytes. Gói Free hiện có 1 GB Storage; không dùng Image Transformations hay paid fallback.
- Food chỉ lưu photo_path: user_id/food_id/image_id.jpg; mỗi lần chọn ảnh có ID mới. Backend constraint kiểm tra prefix user/food, trigger kiểm tra object tồn tại và có thể đọc theo quyền người gọi.
- Policy Storage SELECT/INSERT/DELETE yêu cầu Google identity và thư mục thuộc auth.uid(). INSERT kiểm tra định dạng path. Không có UPDATE policy; upload không upsert.
- Upload trước → commit Food theo version → dọn file cũ sau xác nhận. Storage DELETE từ chối xóa ảnh đang được Food tham chiếu.
- Upload retry dùng lại image_id, đối chiếu nội dung nếu phản hồi trước bị mất, không ghi đè ảnh của lần sửa khác.
- Đọc bằng SDK download có JWT, tạo Blob URL trong phiên; cache download tách theo service của từng tài khoản. URL được revoke khi component unmount/đổi ảnh, không lưu URL/token trong database.
- Không thêm ảnh vào snapshot nhật ký. Đổi/gỡ ảnh thư viện không thay dinh dưỡng hoặc snapshot cũ. Demo giữ data URL JPEG cục bộ, không dùng Storage hay tự nhập vào online.

## Migration và kiểm chứng

- File được tạo bằng CLI migration new, sau đó khớp timestamp với history do apply_migration trả về: 20261013205110_food_images.sql. Đã áp dụng hosted, xác nhận bucket/private/limits, column/trigger/policies và đánh giá policy upload với path hợp lệ. Không upload ảnh hoặc sửa món thật thay chủ dự án.
- Legacy initial/allow_google_accounts đã áp dụng nhưng chưa có baseline history. Với database mới: initial → allow_google_accounts → food_images; không db push/reset theo thứ tự file hiện tại.
- 85 test đạt, gồm RLS ảnh trên PGlite (schema Storage/auth mô phỏng), giới hạn/path, tỷ lệ ảnh, retry upload và cache SDK mock. Chưa kiểm chứng vòng upload/download qua Google session thật hoặc UI điện thoại/laptop do công cụ trình duyệt bị chặn.
- Nếu upload thành công nhưng commit Food thất bại rồi người dùng bỏ draft, có thể còn file chưa tham chiếu. Không tự xóa khi chưa rõ kết quả commit để tránh mất ảnh đã được server lưu. Ảnh cũ được dọn sau commit; cleanup lỗi báo rõ. Chưa có job dọn orphan tự động.

## Nguồn

- [Private buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals)
- [Storage access control](https://supabase.com/docs/guides/storage/security/access-control)
- [Giới hạn Free](https://supabase.com/pricing)
