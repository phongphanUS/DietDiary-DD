# Nhập món bằng giọng nói

Cập nhật 2026-10-15. Đã chốt: nói thành chữ, sửa rồi gửi AI hiện có; chưa có hội thoại âm thanh hai chiều. Sau phản hồi trên iQOO Neo 10, chủ dự án đã chọn chuyển Android từ hộp thoại ngoài sang SpeechRecognizer ngay trong app, xin quyền Micro của DietDiary. Web vẫn dùng Web Speech.

## Luồng sử dụng

1. Cài APK 0.1.2 cập nhật, mở Thêm vào nhật ký → Mô tả món ăn → Nhập bằng giọng nói.
2. Android hỏi quyền Micro lần đầu; chọn cho phép khi dùng ứng dụng. Không tự xin khi mở app hoặc tải form.
3. Nói tiếng Việt, có thể gồm nhiều món hoặc lời sửa, như “150 gram gà và nửa bát cơm”, “gà còn 100 gram, bỏ Oishi”. Chữ tạm hiện riêng, không tự gửi Gemini.
4. Bấm Dừng hoặc chờ dịch vụ trả kết quả. Chữ cuối nối vào ô mô tả đang có để sửa, không xóa câu cũ. Hủy thì bỏ lượt nghe.
5. Kiểm tra chữ → bấm Phân tích/Cập nhật bản nháp → chọn/sửa nguồn → xác nhận cuối. Không tự tạo Food/DiaryEntry do nhận giọng nói; các giới hạn AI/món mới hiện có giữ nguyên.

## Kiến trúc hiện tại

- domain/speech-input.ts quản lý phiên, trạng thái và nối chữ tối đa 2.000 ký tự; kết quả muộn không thay input sau hủy/đóng hoặc lẫn sang phiên khác.
- platform/speech.ts chọn adapter; platform/system-speech.ts đăng ký listener trước nhận giọng nói, khớp sessionId, trả chữ tạm, chờ kết quả cuối và dọn listener. Stop/cancel gửi xuống native theo đúng ID.
- Android plugin DietDiarySpeech dùng SpeechRecognizer mặc định của máy; vi-VN, câu tự do, partial results. Không mở Activity nhận giọng nói bên ngoài, không dùng Web Speech trong WebView, không thêm SDK/provider trả phí.
- Manifest khai RECORD_AUDIO theo quyết định mới của chủ dự án và queries android.speech.RecognitionService. Capacitor PermissionCallback xin quyền khi bấm; không ghi file, không giữ audio buffer, không tự tải model/ngôn ngữ. Lần bị từ chối có lỗi rõ và nút mở cài đặt Micro của DietDiary. Đã có quyền thì nút cài đặt mở phần dịch vụ nhập giọng nói Android.
- Một lượt native đang hoạt động hoặc chờ quyền sẽ chặn lượt khác. Sau khi được cấp quyền, chỉ bắt đầu nếu lượt đó vẫn còn hiệu lực; hủy trong lúc xin quyền không tự bắt đầu thu âm khi callback về muộn.
- Native giới hạn khởi tạo dịch vụ 10 giây, nghe 45 giây từ ready, chờ kết quả cuối 8 giây. Dừng gửi stopListening; Hủy gửi cancel/destroy. Khi app pause/stop/destroy hoặc component đóng/đổi tab nhập, dọn lượt nghe; dialog xin quyền không bị coi là một lượt đã bắt đầu thu âm.
- Lỗi quyền, micro đang bận/không truy cập được, ngôn ngữ, mạng, timeout, thiếu service và bridge được phân biệt; UI có Kiểm tra lại và Cài đặt Micro/giọng nói. Không khóa vĩnh viễn nút chỉ vì lần kiểm tra đầu chưa hỗ trợ. Logcat chỉ stage/mã lỗi, không transcript/audio/identity.
- Web SpeechRecognition/webkitSpeechRecognition chỉ khi trình duyệt hỗ trợ và secure context. HTTP localhost có thể dùng; HTTP IP LAN bị tắt và có hướng dẫn HTTPS/APK/nhập chữ. Dừng/Hủy, nghe tối đa 45 giây và chờ kết thúc 8 giây. Ẩn trang/đổi tab nhập/đóng component hủy web capture.
- UI khóa gửi AI/lưu draft trong lượt nghe. Lỗi, rỗng hoặc quá dài giữ nội dung cũ; không âm thầm cắt câu làm mất số lượng. Chỉ kết quả cuối được nối vào input.

## Dữ liệu và chi phí

- Không endpoint, secret, schema hay triển khai Edge Function mới cho micro. Gemini chỉ nhận chữ sau khi người dùng bấm phân tích, vẫn chịu quota cũ.
- Không gửi audio vào Supabase/Gemini hoặc lưu audio vào log/file/database DietDiary. Dịch vụ hệ điều hành/trình duyệt có thể truyền âm thanh tới máy chủ của họ; không hứa offline hoặc audio không rời máy.
- Văn bản đã nhận trở thành input thông thường; khi gửi AI qua Vite dev, log văn bản đã chốt vẫn áp dụng. APK không bật endpoint log dev.

## Vấn đề 0.1.1 và giới hạn bằng chứng

- Chủ dự án báo iQOO Neo 10: bấm micro trong APK rung một cái rồi không hiện hộp thoại; các chức năng giọng nói khác trên máy vẫn dùng bình thường.
- Chưa có thiết bị qua adb/logcat, nên chưa kết luận nguyên nhân OEM/quyền/service. Code cũ có đường Activity trả RESULT_CANCELED rồi UI im lặng; đây là thiếu phản hồi được xác nhận qua code, chưa chứng minh là nguyên nhân thực tế trên máy.
- Chủ dự án đã chọn SpeechRecognizer trong app thay Activity để bỏ phụ thuộc bước mở hộp thoại đó. Android vẫn cần recognition service có thể xử lý vi-VN; việc bàn phím dùng voice được không bảo đảm dịch vụ công khai cho app khác khả dụng.
- Không coi sửa code, mock hoặc build APK là đã nghiệm thu nghe trên iQOO Neo 10. Không dùng emulator/trình duyệt khác để né quyền browser bị chặn.

## Kiểm chứng và nghiệm thu tiếp

- 33 test speech-input qua mock (13 bổ sung/cập nhật so với bản đầu): nối chữ, nhiều callback, session ID, listener cleanup, quyền đầu tiên, từ chối quyền, lỗi service/bridge, partial/final, stop/cancel, kết quả muộn và giới hạn. Đây không phải 33 lượt thu âm thật hoặc kiểm thử Java runtime trên máy.
- Bộ thường 184/184; audit AI 238/251, tổng 422/435, 13 lỗi AI cũ giữ nguyên, npm test exit 1. Log artifacts/test-voice-0.1.2.txt. Build/chữ ký xem android-personal.md.
- Trên điện thoại: cấp quyền, nói “150 gram gà và nửa bát cơm”, Dừng, sửa chữ rồi gửi; thử Hủy, từ chối quyền, đi ra nền, mở lại và nói lần hai. Kiểm tra chữ cũ/draft còn nguyên và không tự gửi AI/lưu.
- Nếu vẫn không nhận: ghi đúng lỗi hiển thị và trạng thái dịch vụ. Khi cần logcat, chỉ lọc tag DietDiarySpeech (stage/error code), không thu toàn bộ log tài khoản/token.

## Nguồn

- [Android SpeechRecognizer](https://developer.android.com/reference/android/speech/SpeechRecognizer)
- [Android RecognitionListener](https://developer.android.com/reference/android/speech/RecognitionListener)
- [Capacitor runtime permission và plugin](https://capacitorjs.com/docs/plugins/android)
- [Web SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)
