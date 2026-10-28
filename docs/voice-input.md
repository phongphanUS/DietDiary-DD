# Nhập món bằng giọng nói

Cập nhật 2026-10-19. Nói thành chữ, sửa rồi gửi AI hiện có; chưa có hội thoại âm thanh hai chiều. Android dùng SpeechRecognizer ngay trong app, xin quyền Micro của DietDiary. Bản 0.1.6 sửa binding/capability sau khi xác nhận audio bị silenced trên 0.1.5; chủ dự án đã nhận chữ trên iQOO Neo 10 và metadata Android xác nhận phiên thu không còn silenced ngày 2026-10-19. Giữ file debug USB, ưu tiên Google Speech và bước thiết lập tiếng Việt do người dùng bấm. Web vẫn dùng Web Speech.

## Luồng sử dụng

1. Cài APK 0.1.6 cập nhật, mở Thêm vào nhật ký → Mô tả món ăn. App ưu tiên dịch vụ của ứng dụng Google nếu tìm được qua Android; nếu không có thì dùng mặc định hệ thống. Có thể chọn dịch vụ khác trong danh sách rồi bấm Nhập bằng giọng nói. Lựa chọn chỉ áp dụng trong form hiện tại, không đổi cài đặt giọng nói toàn điện thoại.
2. Android hỏi quyền Micro lần đầu; chọn cho phép khi dùng ứng dụng. Không tự xin khi mở app hoặc tải form.
3. Nói tiếng Việt, có thể gồm nhiều món hoặc lời sửa, như “150 gram gà và nửa bát cơm”, “gà còn 100 gram, bỏ Oishi”. Chữ tạm hiện riêng, không tự gửi Gemini.
4. Bấm Dừng hoặc chờ dịch vụ trả kết quả. Chữ cuối nối vào ô mô tả đang có để sửa, không xóa câu cũ. Hủy thì bỏ lượt nghe.
5. Kiểm tra chữ → bấm Phân tích/Cập nhật bản nháp → chọn/sửa nguồn → xác nhận cuối. Không tự tạo Food/DiaryEntry do nhận giọng nói; các giới hạn AI/món mới hiện có giữ nguyên.

## Kiến trúc hiện tại

- domain/speech-input.ts quản lý phiên, trạng thái và nối chữ tối đa 2.000 ký tự; kết quả muộn không thay input sau hủy/đóng hoặc lẫn sang phiên khác.
- platform/speech.ts chọn adapter; platform/system-speech.ts đăng ký listener trước nhận giọng nói, khớp sessionId, trả chữ tạm, chờ kết quả cuối và dọn listener. Stop/cancel gửi xuống native theo đúng ID.
- Android plugin DietDiarySpeech dùng SpeechRecognizer; vi-VN, câu tự do, partial results. queryIntentServices với RecognitionService.SERVICE_INTERFACE lấy component thực tế, ưu tiên com.google.android.tts, rồi com.google.android.googlequicksearchbox nếu dịch vụ được tìm thấy/đang bật; không hardcode tên class Google hoặc tự cài ứng dụng. Cho chọn mặc định Android hoặc component đã tìm được; native kiểm tra lại danh sách khi bắt đầu, từ chối component không có. Không mở Activity ngoài, dùng Web Speech trong WebView hoặc thêm API trả phí. Không tự chuyển dịch vụ/retry sau khi người dùng hủy hoặc dịch vụ báo lỗi.
- Manifest khai RECORD_AUDIO theo quyết định mới của chủ dự án và queries android.speech.RecognitionService. Capacitor PermissionCallback xin quyền khi bấm; không ghi file hoặc giữ audio buffer. Không tự tải model/ngôn ngữ: chỉ yêu cầu tải qua Android khi người dùng bấm nút thiết lập riêng. Lần bị từ chối có lỗi rõ và nút mở cài đặt Micro của DietDiary. Đã có quyền thì nút cài đặt mở phần dịch vụ nhập giọng nói Android.
- Một lượt native đang hoạt động hoặc chờ quyền sẽ chặn lượt khác. Sau khi được cấp quyền, chỉ bắt đầu nếu lượt đó vẫn còn hiệu lực; hủy trong lúc xin quyền không tự bắt đầu thu âm khi callback về muộn.
- Native giới hạn khởi tạo dịch vụ 10 giây, nghe 45 giây từ ready, chờ kết quả cuối 8 giây. Dừng gửi stopListening; Hủy gửi cancel/destroy. Khi app pause/stop/destroy hoặc component đóng/đổi tab nhập, dọn lượt nghe; dialog xin quyền không bị coi là một lượt đã bắt đầu thu âm.
- Lỗi quyền, micro đang bận/không truy cập được, ngôn ngữ, mạng, timeout, thiếu service và bridge được phân biệt; UI có Kiểm tra lại và Cài đặt Micro/giọng nói. ERROR_CLIENT (5), ERROR_SERVER (4) không còn gộp thành thông báo “Chưa nhận được giọng nói”. Client/no-match/speech-timeout trước onReady được phân loại dịch vụ chưa sẵn sàng, tách khỏi im lặng sau khi micro mở. UI chỉ hiện Android error code, elapsedMs và stage đã whitelist; ví dụ “Android 5 · 400 ms · Chưa sẵn sàng”. Không serialize exception/SDK/âm thanh hoặc nội dung món vào diagnostic. Không khóa vĩnh viễn nút chỉ vì lần kiểm tra đầu chưa hỗ trợ. Logcat chỉ stage/mã lỗi/thời gian, không transcript/audio/identity.
- Web SpeechRecognition/webkitSpeechRecognition chỉ khi trình duyệt hỗ trợ và secure context. HTTP localhost có thể dùng; HTTP IP LAN bị tắt và có hướng dẫn HTTPS/APK/nhập chữ. Dừng/Hủy, nghe tối đa 45 giây và chờ kết thúc 8 giây. Ẩn trang/đổi tab nhập/đóng component hủy web capture.
- UI khóa gửi AI/lưu draft trong lượt nghe. Lỗi, rỗng hoặc quá dài giữ nội dung cũ; không âm thầm cắt câu làm mất số lượng. Chỉ kết quả cuối được nối vào input.

## Dữ liệu và chi phí

### Chuẩn bị tiếng Việt khi gặp mã 13 (0.1.4)

- Phân biệt ERROR_LANGUAGE_NOT_SUPPORTED (12) và ERROR_LANGUAGE_UNAVAILABLE (13). Với mã 13, API 34+ hiện nút **Tải dữ liệu tiếng Việt** và giải thích tải qua mạng. Đây là thao tác tách khỏi nút micro, không gọi từ effect/availability/lỗi và không tự thử lại.
- Native dùng triggerModelDownload với cùng intent vi-VN và service được chọn/kiểm tra lại như lượt nghe. Không gọi startListening trong bước này. Callback onSuccess mới báo ready; onScheduled chỉ báo lên lịch, không coi đã tải xong. Lỗi/thiếu hỗ trợ/timeout giữ nội dung và cho kiểm tra cài đặt.
- Theo dõi tối đa 120 giây, chỉ một lượt setup hoặc capture tại một thời điểm. Ngừng chờ/đóng form/đi ra nền dọn recognizer và bỏ callback muộn theo requestId. Đây là ngừng theo dõi; dịch vụ có thể tiếp tục download đã được yêu cầu. Không cam kết hủy tác vụ tải của Google.
- Phiên Android trước API 34 không có nút này; dùng cài đặt dịch vụ. Dữ liệu ngôn ngữ do provider Android quản lý, không đưa vào repo/Storage hoặc gửi Gemini. Nút tải không xin quyền Micro hay tự bật ghi âm; dịch vụ có thể yêu cầu người dùng chấp nhận tải qua giao diện của họ.

- Không endpoint, secret, schema hay triển khai Edge Function mới cho micro. Gemini chỉ nhận chữ sau khi người dùng bấm phân tích, vẫn chịu quota cũ.
- Không gửi audio vào Supabase/Gemini hoặc lưu audio vào log/file/database DietDiary. Dịch vụ hệ điều hành/trình duyệt có thể truyền âm thanh tới máy chủ của họ; không hứa offline hoặc audio không rời máy.
- Văn bản đã nhận trở thành input thông thường; khi gửi AI qua Vite dev, log văn bản đã chốt vẫn áp dụng. APK không bật endpoint log dev.

## Chẩn đoán riêng qua USB (0.1.5)

- Chỉ bản debug ghi files/speech-diagnostic.txt trong vùng riêng của app; tối đa 32 dòng/8 KiB. Ghi sự kiện capture/language start/ready/scheduled/error/detached, nhóm provider, mã lỗi đã whitelist và thời gian. Không nhận transcript, file âm thanh, email, token hoặc exception; không upload/hiện bảng log.
- File đọc qua adb run-as com.dietdiary.app cat files/speech-diagnostic.txt khi điện thoại đã cho gỡ lỗi USB. Tải/nghe vẫn do người dùng bấm; việc đọc file không mở micro. Không xóa dữ liệu app để đọc log.
- Lỗi thiết lập luôn có mã DOWNLOAD_FAILED/DOWNLOAD_TIMEOUT/DOWNLOAD_UNAVAILABLE hoặc lỗi bridge đã whitelist; kèm mã Android/thời gian/stage nếu có. Trạng thái hiện ngay sau nút tải để không nằm khuất phía trên.
- Lượt probe riêng qua ADB shell (không thu âm) trả support code 14; probe callback download không nhận kết quả trong 12 giây. Probe dưới UID app không chạy được. Đây là giới hạn của công cụ chẩn đoán riêng, không chứng minh mã lỗi trong lượt tải của DietDiary; các file probe chỉ ở artifacts, đã dọn file tạm trên điện thoại.
- Đã cài 0.1.5 thật qua USB. Đọc file sau lượt thử của chủ dự án: capture_start Google Speech → LANGUAGE_MISSING/Android 13 sau 82 ms → language_start → DOWNLOAD_TIMEOUT sau 120.000 ms. Chưa nhận terminal callback ready/scheduled/error trước timeout; onProgress chưa được ghi nên không kết luận dịch vụ không tải hoặc không có tiến độ. Log đã lọc tại artifacts/android-speech-device-0.1.5.txt. Chưa nhận được lời nói.
- Kiểm tra ADB bổ sung: quyền Micro DietDiary đã cấp, Google Speech chưa cấp; appops RUN_IN_BACKGROUND/RUN_ANY_IN_BACKGROUND mặc định allow, restrict-background disabled, standby bucket 10. Đây không chứng minh mạng tới máy chủ tải model thông suốt. Metadata RecognitionService trỏ tới SettingsActivity của Google nhưng Activity đó exported=false; không ép mở/bật component riêng. Không nhầm màn hình cài giọng đọc TTS với dữ liệu nhận giọng nói ASR.
- Chủ dự án đồng ý cấp riêng RECORD_AUDIO cho com.google.android.tts qua USB ngày 2026-10-19; pm grant thành công và đọc lại package xác nhận granted=true. Không đổi quyền/dữ liệu khác hoặc default recognition service. Lượt sau cấp quyền đã tới ready nhưng lỗi 7 và audio silenced (xem mục 0.1.6); chưa khẳng định thiếu quyền này gây timeout tải trước đó.
- 0.1.5 đã lấy được bằng chứng lượt tải thật; chưa coi là đã xử lý nguyên nhân Google/iQOO.

## Mã 7 và âm thanh bị silenced — bản sửa 0.1.6

- Sau khi cấp Micro cho Google Speech, hai lượt thử 0.1.5 tới ready sau 192/164 ms rồi trả ERROR_NO_MATCH (7) sau 4.702/5.272 ms. Không còn lỗi 13 ở những lượt này; chưa đủ để kết luận cấp quyền đã hoàn tất tải model. Mã 7 không chứng minh người dùng không nói.
- Đọc metadata AudioRecordingConfiguration qua ADB xác nhận các phiên Google Speech bị silenced; lần theo dõi trực tiếp tiếp theo cũng thấy cấu hình đang thu bị silenced. Chỉ giữ sự kiện/trạng thái, không audio/transcript/identity; xem artifacts/android-speech-audio-policy-0.1.5.json. Global mic mute=false, audio mode NORMAL; đây là tín hiệu về chính sách capture, chưa xác định đầy đủ nhánh bên trong ROM/provider.
- Google Speech có quyền runtime RECORD_AUDIO nhưng UID app-op foreground (package-op allow). Chủ dự án đồng ý thử tạm allow rồi khôi phục. Lệnh thử trả thành công nhưng đọc lại vẫn foreground, nên không có phép thử dưới allow được xác nhận; script kết thúc và xác nhận lại foreground. Không báo phép thử này đã chứng minh nguyên nhân. artifacts/android-speech-temporary-appop-test.json ghi requested/observed riêng.
- Code 0.1.6 thêm binding từ Activity đang hiển thị tới đúng RecognitionService Google đã chọn, chỉ khi API >=30, component được phát hiện, exported và không đòi permission riêng. Dùng BIND_AUTO_CREATE | BIND_INCLUDE_CAPABILITIES | BIND_ADJUST_WITH_ACTIVITY để truyền while-in-use capability; không gọi API nhận diện qua binder thô. SpeechRecognizer vẫn nhận chữ qua Android như trước; không ghi/pipe file audio hoặc nới app-op lâu dài.
- Chỉ startListening sau callback serviceConnected đúng phiên. Timeout khởi tạo 10 giây gồm cả bước bind; kết quả/lỗi/hủy/timeout/rời Activity dọn recognizer và unbind. Callback muộn kiểm tra activeCall và connection. Khi pause đang đợi bind cũng hủy, trừ lúc chưa bắt đầu và đang xin quyền Micro. API cũ/service khác/protected giữ đường SpeechRecognizer hiện có.
- Native mã 7 sau ready map NO_MATCH riêng, không còn báo như ERROR_SPEECH_TIMEOUT (6). Log debug thêm capture_bound/capture_speech/capture_result, không ghi chữ đã nhận. Lượt thử thật 2026-10-19: chủ dự án xác nhận có chữ; log capture_bound 8 ms → ready 249 ms → speech 796 ms → result 6.302 ms. AudioRecordingConfiguration của phiên mới silenced=false ở update/stop, UID app-op vẫn foreground. Sau kết quả không thấy client binding DietDiary trong dump service Google. Đã kiểm chứng lượt nói thành chữ sau bản sửa; chưa coi là nghiệm thu độ chính xác mọi câu, Hủy/rời app/nhiều lượt hoặc tải model thành công.

## Vấn đề 0.1.1 và giới hạn bằng chứng

- Chủ dự án báo iQOO Neo 10: bấm micro trong APK rung một cái rồi không hiện hộp thoại; các chức năng giọng nói khác trên máy vẫn dùng bình thường.
- Chưa có thiết bị qua adb/logcat, nên chưa kết luận nguyên nhân OEM/quyền/service. Code cũ có đường Activity trả RESULT_CANCELED rồi UI im lặng; đây là thiếu phản hồi được xác nhận qua code, chưa chứng minh là nguyên nhân thực tế trên máy.
- Chủ dự án đã chọn SpeechRecognizer trong app thay Activity để bỏ phụ thuộc bước mở hộp thoại đó. Android vẫn cần recognition service có thể xử lý vi-VN; việc bàn phím dùng voice được không bảo đảm dịch vụ công khai cho app khác khả dụng.
- Không coi sửa code, mock hoặc build APK là đã nghiệm thu nghe trên iQOO Neo 10. Không dùng emulator/trình duyệt khác để né quyền browser bị chặn.

## Kiểm chứng và nghiệm thu tiếp

- 47 test mock gồm 38 speech-input và 9 speech-language: nối chữ, nhiều callback, session ID, listener cleanup, quyền đầu tiên, từ chối quyền, lỗi service/bridge, partial/final, stop/cancel, kết quả muộn, giới hạn; 5 ca mới kiểm tra lựa chọn dịch vụ, error code/stage/duration, lọc thông tin và diagnostic sau hủy. 9 ca thiết lập ngôn ngữ kiểm tra ready/scheduled, hủy chờ, phản hồi muộn, dữ liệu không hợp lệ và ẩn raw exception. Đây không phải 47 lượt thu âm thật hoặc nghiệm thu callback tải trên điện thoại.
- Bản 0.1.6 có 4 JVM test log riêng (release không ghi, giới hạn/rotation, whitelist, lỗi filesystem) cùng 8 JVM unit test trong SpeechServicePolicyTest cho Google Speech mới/Google cũ/mặc định và phân loại lỗi trước/sau ready, tách mã 12/13, 6/7 và phạm vi binding capability. Kết quả build/JVM xem android-personal.md; không thay thế kiểm thử binding dịch vụ Android thật.
- Lượt chạy 2026-10-19: bộ thường 198/198; audit AI 238/251, tổng 436/449, 13 lỗi AI cũ giữ nguyên, npm test exit 1. Log artifacts/test-voice-0.1.6.txt; bộ targeted 47/47 đạt.
- Trên điện thoại: cấp quyền, nói “150 gram gà và nửa bát cơm”, Dừng, sửa chữ rồi gửi; thử Hủy, từ chối quyền, đi ra nền, mở lại và nói lần hai. Kiểm tra chữ cũ/draft còn nguyên và không tự gửi AI/lưu.
- Nếu vẫn không nhận khi debug USB: đọc file riêng files/speech-diagnostic.txt bằng adb run-as com.dietdiary.app; không yêu cầu chủ dự án chép lại lỗi khi file đã có dữ liệu. Chỉ khi không truy cập được chẩn đoán mới nhờ gửi dòng lỗi. Khi dùng logcat, chỉ lọc tag/stage/error code, không thu toàn bộ log tài khoản/token.

## Báo dừng sớm 0.1.2 và phạm vi sửa 0.1.3

- Chủ dự án báo 2026-10-19: bấm micro khoảng 0,4 giây rồi hiện “Chưa nhận được giọng nói. Bạn có thể thử lại hoặc nhập chữ”. Đây là thông báo failed chung, không chứng minh ERROR_NO_MATCH hoặc thiếu quyền Micro.
- Code cũ không phân biệt ERROR_CLIENT/ERROR_SERVER, không đưa mã Android lên UI và chỉ chọn mặc định hệ thống. Những thiếu sót này xác nhận được từ code; chưa có adb/logcat trên iQOO nên chưa kết luận OEM hay dịch vụ cụ thể gây lỗi.
- 0.1.3 cung cấp đường chọn Google đã cài thay mặc định, danh sách đổi dịch vụ và thông tin chẩn đoán tối thiểu. Chủ dự án đã thử và báo vẫn lỗi ngày 2026-10-19: mặc định Android trả ERROR_CLIENT (5) trước ready sau 8–10 ms; BlueLM Copilot cũng trả mã 5 sau 6 ms. Không coi bản 0.1.3 đã sửa được micro trên iQOO.
- Ảnh cài đặt “Ứng dụng trợ lý kỹ thuật số mặc định” có Google; trạng thái RecognitionService được xác định bằng kiểm tra ADB bên dưới, không suy ra từ màn hình trợ lý.
- Kiểm tra ADB thật sau đó ngày 2026-10-19 trên V2425A/Android SDK 36: RecognitionService đang bật và component mặc định chỉ là BlueLM Copilot. Ứng dụng Google có GoogleRecognitionService nhưng component enabled=false (chỉ hiện khi query MATCH_DISABLED_COMPONENTS), không thấy user override bật component. com.google.android.tts chưa cài; system service speech_recognition có tồn tại. Đây là trạng thái đã kiểm chứng trực tiếp trên điện thoại; app chưa thể chọn Google khi RecognitionService bị tắt.
- Chưa lấy được dòng speech phù hợp từ logcat riêng các tag liên quan; không tuyên bố biết nguyên nhân nội bộ khiến BlueLM trả ERROR_CLIENT. Đã đề nghị cài Speech Recognition & Synthesis (Google LLC, com.google.android.tts) từ CH Play rồi kiểm tra dịch vụ lại. Không tự bật component nội bộ Google bị tắt, đổi trợ lý toàn máy, cài APK bên ngoài hoặc chuyển sang dịch vụ trả phí. Tóm tắt chẩn đoán tại artifacts/android-speech-device-0.1.3.json không có serial/audio/transcript/account.
- Chủ dự án đã cài com.google.android.tts; ADB xác nhận GoogleTTSRecognitionService enabled=true xuất hiện cùng BlueLM, default hệ thống vẫn là BlueLM. Sau khi chọn Google, chủ dự án báo mã 13 sau 372 ms trước ready. Kết quả chứng minh đã chuyển được đường xử lý sang dịch vụ mới, chưa chứng minh dữ liệu tiếng Việt đã sẵn sàng hoặc nhận được lời nói. 0.1.4 sửa ưu tiên package mới và thêm bước setup rõ ràng; chưa nghiệm thu lượt tải/thu âm thật của bản này.
- Đã cài đè 0.1.4 qua USB ngày 2026-10-19; ADB xác nhận versionName 0.1.4/versionCode 5 và quyền Micro của DietDiary đã cấp. Chủ dự án thử và báo Android 13 · 68 ms · Chưa sẵn sàng. Đây vẫn là lỗi ngôn ngữ chưa khả dụng; Sau đó chủ dự án xác nhận đã bấm tải nhưng không thấy phản hồi, rồi gặp lỗi; chưa lấy được mã lỗi tải. Mã 13 trên là kết quả lượt nhận giọng nói, không phải bằng chứng mã lỗi tải. Chưa nhận được lời nói.
- AOSP SpeechRecognizerImpl có nhiều đường trả ERROR_CLIENT trước ready: không có component mặc định, không kết nối proxy/system service, bind hoặc gọi startListening thất bại. Mã 5 và thời gian ngắn chưa xác định riêng được đường nào; cần log SpeechRecognizer/SpeechRecognitionManagerService và cấu hình recognition service trên máy. Chỉ đọc dữ liệu chẩn đoán liên quan; không thu âm, nhật ký tài khoản hoặc toàn bộ log thiết bị.
- Thử mặc định được chọn trước; nếu lỗi thì giữ ảnh thông báo/chi tiết và tên dịch vụ. Chọn Mặc định của Android hoặc dịch vụ khác để đối chiếu. Không cần gửi audio, nội dung tài khoản hoặc toàn bộ log thiết bị.

## Nguồn

- [Android SpeechRecognizer](https://developer.android.com/reference/android/speech/SpeechRecognizer)
- [Android RecognitionListener](https://developer.android.com/reference/android/speech/RecognitionListener)
- [Android binding while-in-use capability](https://developer.android.com/reference/android/content/Context#BIND_INCLUDE_CAPABILITIES)
- [Android AudioRecordingConfiguration.isClientSilenced](https://developer.android.com/reference/android/media/AudioRecordingConfiguration#isClientSilenced())
- [Android ModelDownloadListener](https://developer.android.com/reference/android/speech/ModelDownloadListener)
- [Capacitor runtime permission và plugin](https://capacitorjs.com/docs/plugins/android)
- [Web SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)
