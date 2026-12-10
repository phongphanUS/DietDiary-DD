# Điều tra lỗi build và lựa chọn phát hành

Cập nhật: 2026-11-12. Phạm vi là chẩn đoán và đề xuất, chưa đổi kiến trúc hoặc nơi phát hành.

## Bằng chứng trực tiếp

Đã kiểm tra bằng Node trong cùng môi trường chạy lệnh của agent, không gọi AI hoặc dùng credential:

| Phép kiểm tra | Kết quả |
| --- | --- |
| DNS github.com | ENOTFOUND |
| DNS registry.npmjs.org | ENOTFOUND |
| DNS google.com | ENOTFOUND |
| TCP client → server tạm cùng tiến trình, 127.0.0.1 | EACCES |

NSIS cần tải công cụ từ GitHub, vì vậy DNS lỗi làm quá trình đóng gói dừng. Gradle daemon đã mở địa chỉ 127.0.0.1 trong log, nhưng client báo không kết nối được. Probe độc lập cho thấy môi trường từ chối kết nối loopback; đây là bằng chứng mạnh giải thích lỗi Gradle và các kiểm thử HTTP local bị treo. Chưa xác định cơ chế sandbox cụ thể phát sinh các hạn chế này, không suy ra mạng của cả máy người dùng bị hỏng.

Không đổi DNS hệ thống, firewall, quyền mạng hoặc tắt bảo vệ để vượt giới hạn. Các lượt chỉ đổi JVM args vẫn có thể tạo single-use daemon; --no-daemon không bảo đảm loại bỏ tiến trình đó. Đổi nhà cung cấp updater không tự xử lý lỗi build/mạng trong môi trường này.

Kiểm tra lại ở terminal thường: `node scripts/check-build-connectivity.mjs`. Script không truy cập credential hoặc đổi cấu hình. Exit 0 chỉ khi ba lookup và loopback đều thành công. Nếu đạt, chạy Build-DietDiary.cmd để build/chuẩn bị bản phát hành bằng script hiện có. Sau đó chủ dự án chạy terminal thường: cả Windows/Android exit 0; agent đã đối chiếu hai bản cài và 11 file phát hành có chữ ký/hash hợp lệ. Điều này xác nhận build hoạt động ngoài sandbox; chưa thử updater/cài đè thật.

## Hướng đề xuất

| Hướng | Đánh đổi |
| --- | --- |
| Giữ updater và build trên máy phát triển bằng terminal thường | Ít thay đổi nhất; cần xác nhận quyền mạng và cache trên máy đó, chưa có bằng chứng build ngoài sandbox thành công. |
| GitHub Actions build + GitHub Releases chứa bản cài/manifest | Tách build khỏi môi trường hiện tại, chủ dự án bấm chạy khi muốn phát hành. Cần quyền repository, bảo quản signer Android/RSA trong Secrets, kiểm tra quota và chặn chi vượt hạn mức. Chưa tạo workflow/push/upload khóa hoặc chạy Actions. |
| OTA giao diện | Có lợi cho thay đổi web, vẫn cần bản nền và APK khi đổi native; không giải quyết giới hạn mạng của công cụ build. |

Ưu tiên đề xuất dài hạn: giữ kiểm tra chữ ký trong updater, dùng Actions để build và Releases làm nguồn tải. Nếu mã nguồn cần riêng tư, có thể dùng repository phát hành riêng công khai chỉ chứa binary/manifest; không tự đổi quyền repository hiện có. Chưa chốt hay tạo repo/phát hành công khai. Cần thống nhất một lần về khâu build/phát hành trước khi triển khai phần phụ thuộc.

Actions tiêu chuẩn cho public repository được miễn phí; private repository dùng hạn mức tài khoản và có thể phát sinh phí khi vượt. Không mặc định tài khoản còn quota hoặc đã tắt chi vượt; phải kiểm tra trước khi chạy. Releases hỗ trợ file dưới 2 GiB, phù hợp kích thước hiện có; app không được nhúng token GitHub riêng tư để tải release.

Nguồn tra ngày 2026-11-12: [Gradle daemon](https://docs.gradle.org/current/userguide/gradle_daemon.html), [electron-builder v26 NSIS](https://www.electron.build/v26/docs/nsis/), [Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [GitHub Releases](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases).
