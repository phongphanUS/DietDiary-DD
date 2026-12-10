# DietDiary — Brief sản phẩm

Cập nhật 2026-12-07. Supabase chính có Ghi trực tiếp và kho Tra cứu gồm 1.005 bản ghi USDA đã xuất bản. Tra cứu ưu tiên đúng tên và biến thể, có tổng kết quả, phân trang và nhãn gợi ý gần đúng trong giao diện mới. Xem [bàn giao](openspec/changes/DIETDIARY-APPLY-HANDOFF.md).

Mốc 2026-12-01: [giao diện 0.1.3](design.md) gom số liệu ngày, làm rõ luồng ghi và tạo món, giữ nháp khi đổi chế độ nhập và đưa mục cập nhật ra trang đăng nhập. Xem [Windows cá nhân](docs/windows-personal.md).

Yêu cầu mới ngày 2026-11-12: bỏ mô tả OCR tự sinh ở món quét mới và dọn đúng đoạn đó trong món đã lưu; hỗ trợ nhiều khẩu phần cá nhân cho từng món (ví dụ gói 30/68/150 g), scale từ cơ sở dinh dưỡng gốc, áp dụng cả món nhập tay và quét nhãn. Đã triển khai khẩu phần trong mã nguồn và hosted schema; đã xóa mô tả OCR của 24 món cũ đúng tài khoản. Chủ dự án yêu cầu triển khai updater Android/Windows: mã nguồn đã có, nguồn tải công khai còn chờ chấp thuận. Chủ dự án đã build thành công Windows 0.1.2/Android 0.1.8 trong terminal thường; agent đã verify package/hash và gói phát hành, chưa publish hoặc thử cập nhật thật. Trạng thái và tiêu chí nghiệm thu: [cập nhật và khẩu phần](docs/updates-and-servings.md).

Ngày cập nhật: 2026-11-12. Trạng thái: yêu cầu cốt lõi đã được chủ dự án xác nhận; các đề xuất và quyết định còn mở được ghi riêng.

Quy ước cập nhật: chủ dự án cho phép Codex chủ động sửa brief, rules và tài liệu liên quan khi cần hoặc khi có ý tưởng/yêu cầu mới. Yêu cầu đã chốt được cập nhật vào nội dung chính; ý tưởng đang cân nhắc được ghi riêng. Giữ các tài liệu nhất quán và thông báo ngắn về thay đổi đáng chú ý; xem AGENTS.md.

## 1. Mục tiêu

Ứng dụng nhật ký ăn uống cá nhân, tính calories và macro theo ngày. Người dùng xây thư viện món của riêng mình, sau đó tái sử dụng để ghi món thường ăn nhanh hơn. Phiên bản đầu phục vụ chủ dự án, dùng được trên điện thoại và laptop với cùng dữ liệu.

Macro trong bản đầu gồm protein, carbohydrate (carbs) và fat, đơn vị gram. Calories hiển thị theo kcal.

Mục tiêu trong quá trình phát triển (cập nhật 2026-12-09) là vừa xây DietDiary phù hợp nhu cầu, vừa học cách xây và vận hành app qua công việc thực tế. Mỗi lượt làm việc có phần giải thích ngắn gắn với việc đang làm. Chủ dự án cùng bàn các lựa chọn và đánh đổi trước quyết định kiến trúc quan trọng. Xem [hướng dẫn phối hợp](AGENTS.md#cùng-xây-app-và-học-qua-từng-việc).

## 2. Yêu cầu đã xác nhận

- Tích hợp OCR 2026-10-27: tab Chụp nhãn trong Thêm món, GPT-5.6 Luna original/medium qua backend; 20 lượt/ngày và 600/tháng toàn app, tính lỗi/không retry tự động, đặt lại theo giờ Việt Nam. Ảnh chỉ tạm trong form, không Storage/log/ảnh đại diện; draft sửa/xác nhận mới lưu thư viện. Bộ đếm/migration và function đã hosted; chủ dự án đã đặt key và thử3 lượt hosted success; chưa đối chiếu độ đúng từng số, nghiệm thu UI/camera hoặc lưu Food thật. Xem [triển khai nhãn](docs/nutrition-label-implementation.md) và [quyết định quan trọng](docs/decisions.md).

- Ngày 2026-10-26: đóng gói Windows cá nhân, chủ dự án chọn Electron. Bộ cài .exe chứa giao diện, không cần Vite; dùng chung tài khoản/dữ liệu Supabase, Google login trình duyệt ngoài quay lại app. Chưa auto-update/Microsoft Store. Giới hạn bản đầu: micro Windows chưa hỗ trợ, nhập chữ/AI giữ luồng hiện có. Xem [Windows cá nhân](docs/windows-personal.md).

- Đăng nhập bằng Google. Mọi tài khoản Google được dùng app sau đăng nhập, không cần chủ dự án duyệt UUID; mỗi tài khoản có thư viện, nhật ký và mục tiêu riêng.
- Tính năng AI cũng cho mọi tài khoản Google sau đăng nhập, không giới hạn UUID chủ dự án. Mỗi tài khoản chỉ dùng thư viện/draft của mình; vẫn có giới hạn request và quota Gemini Free.
- Đã chốt ngày 2026-10-15: mọi câu tự nhiên qua AI, cùng một lối nhập/draft/tìm-chọn nguồn. Bỏ hai tab AI/parser riêng; chọn/+ trực tiếp từ thư viện không gọi AI. Tên gần chỉ gợi ý để chọn, không tự đổi loại món; macro nguồn thư viện có ưu tiên. Xem docs/natural-language-implementation.md về phần đã nối và giới hạn.
- Đã chốt ngày 2026-10-15: nhập bằng giọng nói trong phần AI, tiếng Việt; sau lỗi hộp thoại APK 0.1.1 trên iQOO Neo 10, chủ dự án chọn SpeechRecognizer ngay trong DietDiary và cho xin quyền Micro khi bấm, thay mở Activity ngoài. Web dùng nhận giọng nói trình duyệt khi hỗ trợ. Nói → chữ có thể sửa → người dùng bấm Phân tích/Cập nhật bản nháp → xác nhận cuối; không tự gửi/lưu, chưa cần AI nói lại. Không API trả phí/file audio; dịch vụ có thể xử lý trên máy chủ. Bản 0.1.3 ngày 2026-10-19 bổ sung tìm/chọn dịch vụ đã cài, ưu tiên Google nếu có và chi tiết lỗi Android/thời gian/stage sau báo lỗi dừng khoảng 0,4 giây; chưa xác nhận nguyên nhân trên iQOO. Bản 0.1.4 bổ sung ưu tiên com.google.android.tts và nút tải dữ liệu tiếng Việt khi người dùng bấm (API 34+); không tự tải hoặc tự bật micro sau thiết lập. Đã kiểm tra ADB và chủ dự án báo mã 13 sau khi cài/chọn Google Speech; chưa xác nhận tiếng Việt đã tải/nhận được lời nói. Bản 0.1.5 bổ sung file chẩn đoán debug riêng, tối đa 32 sự kiện bước/mã lỗi/thời gian/provider, không nội dung/identity/audio, để đọc qua USB; trạng thái tải hiện cạnh nút. Sau khi cấp quyền Google Speech đã tới ready nhưng trả mã 7; metadata Android xác nhận audio silenced. Bản 0.1.6 dùng binding while-in-use từ Activity tới service Google đã chọn, dọn theo phiên và khi rời app; không thêm audio recorder/cloud hoặc quyền nền lâu dài. 47 test mock và 12 JVM test policy/log đạt. Ngày 2026-10-19, chủ dự án xác nhận có chữ trên iQOO Neo 10; log có kết quả và audio silenced=false, UID app-op vẫn foreground. Đã xác nhận lượt nói thành chữ; chưa nghiệm thu toàn bộ Hủy/rời app/nhiều lượt hoặc tải model. Xem docs/voice-input.md.
- Trong môi trường phát triển Vite, tự lưu log AI vào artifacts/ai-debug.jsonl trên laptop để debug input, draft trước, phản hồi AI trước đối chiếu thư viện, số liệu cuối/tổng, thời gian từng bước và lỗi. Thử từ điện thoại qua cùng Vite cũng ghi về laptop; không cần bảng log/sao chép/tải trên UI. Không bật ghi file trong build/preview, không lưu database hoặc nội dung món vào log Supabase. Không đính kèm key/token, email hoặc hồ sơ cơ thể; artifacts bị chặn truy cập qua web và bỏ khỏi Git.
- Danh tính trên giao diện dùng tên Google; nếu thiếu tên dùng Gmail/email đăng nhập. Không cần bước tự đặt tên hoặc tạo hồ sơ riêng. Tên/email chỉ để hiển thị, không cấp quyền.
- Dùng trên điện thoại và laptop; ưu tiên đồng bộ dữ liệu giữa thiết bị.
- Thư viện món riêng theo tài khoản, ban đầu có thể trống.
- Giao diện được xây lại theo UI/UX Pro Max: tối, tối giản, chữ dễ đọc, vùng bấm phù hợp điện thoại. Quy chuẩn tại design-system/dietdiary/MASTER.md; không thêm biểu đồ phức tạp.
- Audit AI ngày 2026-10-15 theo yêu cầu chủ dự án: 251 ca code/mock/PGlite/replay, 238 đạt và 13 thất bại thuộc 9 nhóm; 48 tình huống model thật mới ở mức kế hoạch. Log đã xác nhận phân tích nhiều món/sửa/chọn nguồn thật, chưa xác nhận commit UI mới. Đề xuất sửa tại docs/ai-edge-case-audit.md chưa được coi là quyết định kiến trúc hay quyền triển khai migration.
- Lưu món với calories, protein, carbs, fat và đơn vị; ưu tiên g và ml, hỗ trợ khẩu phần khi có cơ sở quy đổi phù hợp.
- Thêm món bằng nhập số liệu thủ công hoặc chọn “Tôi không biết macro món này”.
- Quét ảnh nhãn dinh dưỡng (nutrition label) để điền thông tin và tạo sản phẩm trong thư viện, yêu cầu từ 2026-10-15. Trần chi phí quét nhãn đã chốt ngày 2026-10-20: tối đa 300.000 VND/1.000 lần quét (300 VND/lần), ưu tiên độ chính xác trong trần này. Dự toán phải tính cả lượt lỗi, thử lại, đối chiếu và thuế/phí liên quan, không chỉ lần lưu thành công. Trần vận hành này không phải quyền tự chi cho benchmark: trước mọi đợt thử API trả phí mới phải nêu dự toán và được chủ dự án xác nhận tổng ngân sách đợt thử. Đã chọn Luna, ảnh tạm và hạn mức 20/ngày, 600/tháng toàn app; không tự bật billing hoặc chi tiêu không giới hạn. AI điền draft, người dùng sửa/xác nhận một lần trước lưu. Xem [đánh giá quét nhãn](docs/nutrition-label-scan.md).
- Lượt thử 2026-10-15 đã gọi API thật trên 18 ảnh (10 mã sản phẩm + mẫu FDA/biến thể): Gemini 3.8 Flash đúng dữ liệu 13/13 phản hồi nhưng gặp 503/quota 429; GPT-4o mini high đúng 16/18, low 6/18. Đây là bộ thử nhỏ, chưa đủ chọn model theo độ chính xác. Đề xuất ưu tiên Gemini vì miễn phí đã được xem lại sau quyết định 2026-10-20; cần so sánh ứng viên bằng nhãn mới, lỗi cột/cơ sở và khả năng báo thiếu. Chưa nghiệm thu camera/UI. Xem [báo cáo thử nhãn](docs/nutrition-label-benchmark.md).
- Ngày 2026-10-26, chủ dự án đồng ý thử OCR thư viện miễn phí local trên 26 ảnh hiện có; hoàn tất báo cáo 2026-10-27, phí API 0. PaddleOCR có 119/124 giá trị số đáp án xuất hiện trong OCR (không phải độ chính xác OCR), nhưng đúng đủ dữ liệu với parser prototype v2 mới 9/26 ảnh; hai cấu hình Tesseract + parser 0/26, Sol cũ 24/26. V2 cải tiến trên bộ đã biết, chưa kiểm chứng độc lập. Phạm vi chỉ benchmark/prototype local, chưa tích hợp web, chưa chốt thay Sol. Xem [thử OCR local](docs/nutrition-label-local-ocr-2026-10-26.md).
- Ngày 2026-10-27 đã duyệt thử Luna trên cùng 26 ảnh/cấu hình Sol với trần tổng 5.000 VND. Sau hai lỗi xác thực và chủ dự án lưu key mới, đã chạy đủ: Luna đúng 22/26 (16/18 cũ, 6/8 bổ sung), có hai ca không khớp mà không cảnh báo; Sol cũ 24/26. Phí token Luna suy khoảng 637 VND cho 26 lượt, ~24.499 VND/1.000 lượt, chưa hóa đơn/thuế/phí. Không dùng hết tiền dư để chạy thêm, không retry tự động/fallback. Sau khi xem kết quả, chủ dự án chọn Luna để áp dụng cho quét nhãn, chấp nhận các ca ảnh khó trong bộ thử; chưa nghiệm thu tích hợp production. Cần tách đơn vị đọc được khỏi lượng chưa rõ, giữ draft sửa/xác nhận; không sửa điểm lịch sử 22/26 để coi thành kiểm chứng mới. Xem [kết quả Luna](docs/nutrition-label-luna-2026-10-27.md).
- Ngày 2026-10-20 đã thử API thật sau khi cập nhật key: Astra khớp đáp án/quy tắc 18/18 ảnh cũ và 7/8 ảnh mới; Sol 17/18 và 7/8. Ảnh mới bị lóa che lượng khiến Astra trả 140 g, Sol 190 g, cả hai không cảnh báo; chưa xác minh lượng thật, không coi kết quả model mạnh là bảo đảm chính xác. Argon vẫn 429, chưa chấm được. Phí suy từ token: khoảng 958.000 VND/1.000 lượt Astra và 393.000 VND/1.000 lượt Sol ở detail=original trên bộ này; chưa là hóa đơn. Astra/Sol ở cấu hình đã thử đều vượt trần mới 300.000 VND/1.000 lần quét, nên không còn là đề xuất triển khai trong ngân sách. Chưa chốt kiến trúc/provider hay triển khai UI. Xem [báo cáo ứng viên](docs/nutrition-label-candidates-2026-10-20.md).
- Luồng chưa biết macro dùng thông tin người dùng cung cấp để tạo bản ước tính; chỉ hỏi thêm khi mơ hồ làm thay đổi đáng kể loại món hoặc kết quả. Không bắt khai đủ nguyên liệu/gram mới tiếp tục.
- Chấp nhận độ chính xác tương đối khi không cân đo: “một đĩa”, “nửa bát”, “lưng bát” dùng khẩu phần đại diện theo món/ngữ cảnh để tạo ngay draft kcal/macro có nhãn ước tính, giả định ngắn và cho sửa. Không bắt hỏi/xác nhận riêng từng quy đổi; một lần xác nhận draft cuối là đủ. Lượng cân đo cụ thể vẫn được giữ đúng, không bị ước lượng ghi đè.
- Người dùng có thể trao đổi, bổ sung và sửa nhiều lần; chỉ lưu món khi họ xác nhận đã ổn.
- Có mục tiêu kcal và macro theo ngày. Nếu đã biết macro, nhập trực tiếp và áp dụng, không bắt khai thêm thông tin cơ thể.
- Kcal mặc định tính từ macro; có thể nhập kcal riêng và được báo khi lệch.
- Macro gợi ý theo cân nặng: giảm cân P=1,8 g/kg, F=0,85 g/kg; giữ cân P=1,8 g/kg, F=1 g/kg; tăng cân P=1,9 g/kg, F=1 g/kg. Carbs = (kcal mục tiêu − 4P − 9F)/4. Đây là preset DietDiary do chủ dự án chọn, có thể chỉnh trước khi lưu; không gọi là chuẩn chung.
- Nếu chưa biết mục tiêu, chọn giữ cân/tăng cân/giảm cân, nhập thông tin cần cho công thức và nhận gợi ý có thể sửa.
- Tính TDEE bằng Mifflin–St Jeor × hệ số vận động, nhập tuổi/chiều cao/cân nặng/giới tính. Giữ cân dùng TDEE; tăng/giảm cân dùng mức cộng/trừ kcal người dùng nhập. Xem kết quả rồi chuyển calories sang form mục tiêu, nhập macro và xác nhận lưu; macro tự động dùng preset theo cân nặng do chủ dự án chọn, có thể chỉnh trước khi lưu.
- Nội dung UI ngắn và trực tiếp: nhãn, số liệu, hướng dẫn thao tác hoặc lỗi. Bỏ khẩu hiệu/đoạn động viên, khối “Mục tiêu là một hướng dẫn”, ghi chú dưới sidebar và mô tả thừa ở mục thêm từ thư viện.
- Nhật ký chia theo ngày; từng dòng hiển thị món, lượng ăn, kcal và từng macro. Sửa được ngày trước.
- Ghi nhật ký bằng câu tự nhiên dùng LLM phân tích đầu vào: nhận diện một/nhiều món, lượng, đơn vị, chế biến và thông tin còn thiếu; hỗ trợ cả món chưa có trong thư viện như “phở”. Hỏi bổ sung, cho trả lời không biết, hiện giả định/nguồn và bản nháp để chỉnh/xác nhận. Món thư viện dùng đúng Food đã lưu, mặc định mỗi thành phần là một dòng riêng; món mới ghi nhật ký rồi mới đề nghị lưu thư viện. Micro đã nối vào ô mô tả theo yêu cầu mới, chuyển lời nói thành chữ trước khi gửi. Lưu nhóm an toàn và retry không nhân đôi. Đã nối mọi câu qua Gemini Free → tìm/chọn nguồn → draft sửa/xác nhận món thư viện. Món mới vẫn chỉ preview; chưa nối snapshot độc lập/lời mời lưu thư viện. Đã có draft thật ở bản trước, chưa đánh giá đầy đủ chất lượng model/UI mới.
- Mỗi món trong thư viện có tối đa một ảnh đại diện tùy chọn, để dễ nhìn và chọn. Cho chọn file, kéo thả hoặc dán ảnh bằng Ctrl+V/⌘V, xem trước/thay/gỡ ảnh khi tạo hoặc sửa món; hiện trong thư viện, picker và phần Món đã ăn (lấy ảnh hiện tại theo ID món, giữ nguyên snapshot dinh dưỡng). Đã chốt Supabase Storage riêng tư, thu nhỏ ở frontend, đồng bộ qua tài khoản. Ảnh chụp riêng cho từng dòng nhật ký vẫn là mong muốn cho bước sau.
- Giao diện tiếng Việt, tối, tối giản, nền đen tuyệt đối #000000 và bề mặt xám trung tính. Ngày 2026-12-08 chủ dự án yêu cầu áp dụng năm quy tắc giao diện, ưu tiên bo góc và khoảng cách, dùng màu xanh dương dịu hiện có cho hành động chính, tiêu điểm và mục đang chọn. Xem [thiết kế giao diện](design.md).
- Riêng quét nhãn dinh dưỡng ưu tiên độ chính xác trong trần 300.000 VND/1.000 lần quét (300 VND/lần), gồm chi phí lỗi/thử lại/đối chiếu và thuế/phí; đã chọn Luna và giới hạn 20/ngày, 600/tháng toàn app; không tự bật billing. Các luồng khác vẫn ưu tiên dịch vụ miễn phí, không tự chuyển sang trả phí khi lỗi/quota.
- Bản đầu cần mạng; chưa yêu cầu ghi offline rồi đồng bộ.
- Đã chốt 2026-10-15: tạo Android APK dùng cá nhân bằng Capacitor, giữ giao diện/logic/backend hiện có, chưa sửa các lỗi AI audit; phân phối rộng/Google Play/App Store tính sau. APK chứa web assets, không phụ thuộc Vite/laptop; Google login dùng trình duyệt hệ thống và callback riêng. Xem docs/android-personal.md.

## 3. Các luồng chính

### 3.1. Đăng nhập và mục tiêu

1. Đăng nhập Google, tải dữ liệu tài khoản; thư viện mới hiển thị trạng thái trống và nút thêm món.
2. Chọn “Tôi đã biết mục tiêu” hoặc “Giúp tôi tính mục tiêu”.
3. Đã biết: nhập protein/carbs/fat, xem kcal tính từ macro, tùy chọn nhập kcal riêng. Cho chỉnh ngay trong cài đặt sau này.
4. Chưa biết: chọn mục tiêu, nhập tuổi, chiều cao, cân nặng, thông tin dùng cho công thức và mức vận động. Xem cách tính và kết quả tham khảo, chỉnh rồi xác nhận.
5. Đề xuất UX: cho ghi nhật ký trước và thiết lập mục tiêu sau; khi chưa có mục tiêu chỉ hiện lượng đã ăn.

### 3.2. Tạo món bằng số liệu có sẵn

1. Nhập tên, cơ sở dinh dưỡng (ví dụ trên 100 g hoặc 100 ml), kcal, protein, carbs và fat.
2. Có thể ghi sống/chín, cách chế biến, nguồn số liệu và ảnh.
3. Xem lại, kiểm tra đơn vị, xác nhận và lưu vào thư viện riêng.
4. Lưu vào thư viện và thêm vào nhật ký là hai hành động khác nhau; nếu làm cả hai phải thể hiện rõ.

### 3.3. Tạo món khi chưa biết macro

1. Nhập tên món, chọn mức độ hiểu: biết khá rõ nguyên liệu / biết một phần / chỉ biết tên hoặc khẩu phần. Đây là đề xuất cách trình bày, không phải danh sách cứng.
2. Với lượng tương đối, ưu tiên tạo draft bằng khẩu phần/công thức đại diện có nhãn ước tính. Chỉ hỏi thích ứng khi thiếu thông tin quyết định loại món hoặc có mâu thuẫn lớn; cho trả lời “không biết” và tiếp tục với giả định được hiển thị. Không bắt trả lời đủ nguyên liệu/gram/dầu/sốt mới được xem kết quả.
3. Tra nguồn dinh dưỡng hoặc dùng AI trong hạn mức miễn phí. Với món phối hợp, dùng dữ liệu nguyên liệu và công thức tính khi có thể.
4. Trả bản nháp gồm khẩu phần/cơ sở tính, kcal, macro, giả định, nguồn thật khi có và nhãn ước tính.
5. Người dùng chỉnh trực tiếp hoặc bổ sung bằng lời; hệ thống tính lại, giải thích thay đổi liên quan và cho xem lại.
6. Lặp lại đến khi người dùng bấm “Đã ổn, lưu món”. Không có giới hạn số lần sửa ở mức sản phẩm; hạn mức nhà cung cấp vẫn được áp dụng.
7. Hủy thì không tạo món trong thư viện. Lỗi/hết hạn mức thì giữ bản nháp, cho nhập thủ công hoặc thử lại; không chuyển sang trả phí.
8. AI tự sinh số liệu không đồng nghĩa đã tìm nguồn trên web. Không bịa nguồn, không biến dữ liệu chưa biết thành số 0, không cam kết độ chính xác tuyệt đối.

### 3.4. Ghi nhật ký

1. Mặc định mở hôm nay theo múi giờ người dùng; chọn được ngày khác, bao gồm ngày trước.
2. Tìm món trong thư viện riêng, chọn lượng g/ml hoặc khẩu phần đã định nghĩa.
3. Tính theo lượng ăn, xem trước rồi thêm. Với đơn vị mặc định có thể thêm nhanh; vẫn sửa được lượng sau đó.
4. Mỗi dòng: tên món, lượng ăn và đơn vị, kcal, protein, carbs, fat, ảnh nếu có.
5. Hiển thị tổng ngày và mục tiêu cạnh nhau bằng số/thanh tiến độ đơn giản.
6. Sửa lượng, đổi ngày hoặc xóa dòng sẽ cập nhật tổng các ngày liên quan.
7. Dùng lại món đã lưu không cần gọi AI hay tra web lại.
8. Đề xuất quy tắc lịch sử: sửa món trong thư viện chỉ tác động lần ghi mới; dòng nhật ký cũ giữ số liệu tại lúc ghi, trừ khi người dùng sửa dòng đó.
9. Với món chưa có trong thư viện, chọn **Ghi món → Nhập trực tiếp**. Nhập kcal, protein, carbs và fat trên một lượng tính bằng g/ml hoặc cho cả phần đã ăn. Điền 0 nếu chỉ tiêu thực tế bằng 0. Xem trước rồi ghi vào ngày đã chọn. Có thể sửa lượng, đổi ngày hoặc xóa dòng trong nhật ký. Thao tác ghi này chỉ lưu vào nhật ký.

### 3.5. Tái sử dụng nguyên liệu đã có — bổ sung từ lượt thử

- Chủ dự án nêu ví dụ mì trứng và ham đều đã có trong thư viện, ăn 100 g mì trứng sống và 70 g ham.
- Với thành phần đã lưu, lấy dinh dưỡng của chính bản ghi người dùng, kiểm tra cơ sở sống/chín và scale theo lượng; không hỏi lại macro hoặc tự thay bằng kết quả web khác.
- AI phân tích tên/lượng/bao gói; resolver thư viện dùng chung nhận tên không dấu/khác thứ tự/phi lê-file-phile và gợi ý tên gần để chọn. “1 gói Oishi bí đỏ 68g” là 68 g; “2 gói, mỗi gói 68g” là 136 g; không coi basis 30 g là một gói. Cần kiểm chứng extraction bằng model thật, không chỉ test parser cũ. Nhiều biến thể hoặc lượng mỗi gói/tổng chưa rõ phải chọn/làm rõ trước xác nhận.
- Có thể ghi thành hai dòng rồi cộng vào tổng ngày. Chỉ hỏi thêm dầu/sốt hoặc thành phần chưa được bao gồm nếu có ảnh hưởng đến kết quả.
- Đề xuất UX: cho chọn nhiều món đã lưu trong một lượt và lưu tổ hợp thường ăn. Việc lưu công thức/tổ hợp lâu dài chưa được xác nhận là bắt buộc trong MVP.
- Dữ liệu thư viện trong ví dụ là tình huống mô phỏng; prototype hiện có fixture minh họa, chưa có bản ghi mì/ham thật do chủ dự án cung cấp.

### 3.6. Tra cứu dinh dưỡng

Mở tab **Tra cứu** để duyệt kho hoặc tìm theo tên có dấu, không dấu, một số tên vùng miền và cách chế biến. Ưu tiên tên trùng và nội dung hiển thị trên thẻ. Nếu chỉ tìm được kết quả sau khi sửa một lỗi gõ nhỏ, hiện nhãn **gần đúng**. Hiện tổng số kết quả trong phạm vi đã chọn, tối đa 24 món mỗi trang. Có thể chuyển trang liền kề hoặc chọn số trang. Thẻ hiển thị bốn chỉ tiêu, lượng cơ sở, đơn vị và ghi chú khi khẩu phần là ước tính. Nguồn được lưu cùng dữ liệu. Sau khi xem lại, chọn **Thêm vào thư viện** để chỉnh bản sao trong **Thư viện món**, hoặc chọn **Ghi vào ngày** và nhập lượng đã ăn. Xem [phạm vi dữ liệu và cách nhập lô](docs/nutrition-catalog.md).

Cập nhật 2026-12-07. Kho đã bổ sung 1.000 bản ghi USDA, ưu tiên thịt, cá và tinh bột. Dữ liệu xuất bản phải có đủ bốn chỉ tiêu và qua bộ lọc chênh lệch kcal so với macro. Các biến thể món Việt cần nguồn đối chiếu được cùng khẩu phần hoặc công thức đại diện nêu rõ.

**Tra cứu riêng** dành cho tài khoản chủ dự án. Quyền xem và dùng món được kiểm tra phía máy chủ. Lô món Việt của Viện Dinh dưỡng chờ xác nhận quyền sử dụng. Khi có xác nhận, chỉ nhập món qua bộ lọc và có đủ kcal, đạm, béo, bột đường trên cùng khẩu phần ghi rõ.

## 4. Phạm vi phiên bản đầu

### Bắt buộc

- Google login, dữ liệu cá nhân và đồng bộ khi online.
- Thư viện món: tìm, thêm, sửa; món không còn dùng có thể ẩn mà không làm mất nhật ký.
- Cơ sở dinh dưỡng/đơn vị rõ ràng, tính khẩu phần và tổng ngày đúng.
- Nhật ký theo ngày, thêm/sửa/xóa và ghi cho ngày trước.
- Mục tiêu tự nhập hoặc trợ giúp tính, có xác nhận trước khi áp dụng.
- Luồng ước tính có hỏi thêm, xem lại, chỉnh nhiều lần và xác nhận; cần kiểm chứng tích hợp miễn phí thực tế.
- Giao diện responsive, tiếng Việt, dark mode, trạng thái trống/đang tải/lỗi rõ ràng.
- Ảnh đại diện món trong thư viện: tùy chọn, riêng tư, có thể thay/gỡ; thiếu hoặc lỗi ảnh dùng icon dự phòng. Không gửi ảnh AI.

### Ưu tiên tiếp theo

- Ảnh chụp riêng cho dòng nhật ký; ảnh đại diện thư viện đã triển khai trong đợt hiện tại.
- Xuất dữ liệu sao lưu và khôi phục: đề xuất, chưa được yêu cầu bắt buộc.

### Chưa thuộc phạm vi

- Viết lại giao diện native/App Store/Google Play công khai, offline sync, biểu đồ nâng cao, chia sẻ công khai, mạng xã hội. APK Android cá nhân bằng Capacitor đã được yêu cầu trong đợt hiện tại.
- Ước tính macro từ ảnh món ăn, barcode, lập thực đơn và tư vấn điều trị. Đọc số liệu in trên nhãn dinh dưỡng là luồng riêng đã triển khai bằng Luna; xem mục yêu cầu đã xác nhận và docs/nutrition-label-implementation.md.
- Phân loại sáng/trưa/tối/ăn vặt, ghi cảm xúc/cân nặng hằng ngày: chưa được xác nhận, không mặc định thêm.

## 5. Công nghệ và trạng thái triển khai

- Frontend prototype local đã chọn React + TypeScript + Vite. Có thể bổ sung PWA sau, không đồng nghĩa hỗ trợ offline.
- App có nhật ký/thư viện/mục tiêu tự nhập, Google auth và lớp lưu online đã nối trong code. Demo riêng tại ?demo=1 vẫn lưu trên trình duyệt; Đã gộp nhập câu qua Gemini và nối xác nhận món thư viện; món mới chỉ preview. Đã nhận draft thật ở bản trước, chưa nghiệm thu model/prompt/UI mới. Chưa hoàn tất kiểm chứng login/CRUD hosted/hai thiết bị với tài khoản chủ dự án. Xem README.md và design.md.
- Backend đã chốt: Supabase Auth (Google) + PostgreSQL + Data API, chỉ dùng gói Free. Chưa cần một server API riêng; Gemini Free qua Edge Function food-draft đã chọn cho lượt thử preview, đã xác nhận một lượt nhận bản nháp qua API thật; tiếp theo kiểm chứng vòng sửa/nhiều món. Xem docs/architecture.md và docs/supabase-setup.md.
- Project hosted DietDiary có schema/RLS và URL/Publishable key khớp project; Google provider bật. Đã áp dụng allow_google_accounts, mọi tài khoản Google có thể dùng dữ liệu riêng, không cần duyệt UUID. UI nối auth/repository, lưu từng bản ghi có version, phản hồi sau server, giữ input khi lỗi. Đã xác nhận thêm món/nhật ký hosted; chưa kiểm chứng account Google thứ hai hoặc đầy đủ CRUD/hai thiết bị.
- Quyền dùng app kiểm tra Google identity và quyền sở hữu user_id trong database; không cần duyệt từng tài khoản. Bảng members cũ không còn quyết định quyền.
- Các bảng và ảnh phải kiểm soát quyền theo chủ sở hữu; thiết kế có user_id từ đầu dù bản đầu chỉ có một người dùng.
- Gọi AI/tra dữ liệu qua backend; khóa bí mật không nằm trong frontend.
- Nguồn nguyên liệu có thể dùng USDA FoodData Central. Mức phù hợp với món Việt cần thử, không giả định danh mục đủ mọi món.
- Đã chọn Gemini Free qua backend Supabase cho lượt thử. Function food-draft và UI preview đã có; Secrets đã hoạt động ở lượt thử nhận bản nháp thật; chưa đánh giá đầy đủ các câu thử. Xem docs/gemini-setup.md. Kiểm tra điều kiện tài khoản/khu vực, quota, dữ liệu gửi và chính sách dữ liệu trước khi tích hợp.
- Không đính kèm Google identity, toàn bộ nhật ký hoặc hồ sơ cơ thể trong yêu cầu ước tính món. Chỉ gửi thông tin món cần thiết.
- Giữ adapter cho nguồn dữ liệu/AI để thay provider mà không đổi mô hình dữ liệu hoặc luồng xác nhận.

## 6. Tiêu chí nghiệm thu

1. Đăng nhập cùng Google trên điện thoại và laptop thấy cùng dữ liệu sau khi tải lại; tài khoản khác không đọc/sửa được.
2. Tài khoản mới có thư viện trống thật, không trộn fixture/demo với dữ liệu thật.
3. Món 200 kcal, P=10 g, C=20 g, F=8 g trên 100 g: ăn 150 g cho 300 kcal, P=15 g, C=30 g, F=12 g. Kcal nguồn được giữ dù khác 4/4/9.
4. Món theo ml được scale theo ml; không tự chuyển g sang ml nếu thiếu hệ số riêng của món.
5. Thêm/sửa/xóa dòng cập nhật đúng tổng ngày; lưu rồi tải lại không mất dữ liệu hoặc nhân đôi dòng khi retry.
6. Sửa ngày trước không ghi nhầm sang hôm nay. Asia/Ho_Chi_Minh là múi giờ mặc định đề xuất cho chủ dự án.
7. Thay dinh dưỡng món trong thư viện không âm thầm thay tổng nhật ký cũ.
8. Bản ước tính chưa xác nhận không xuất hiện như món đã lưu; sửa nhiều lần vẫn dùng bản cuối người dùng xác nhận.
9. Provider miễn phí lỗi/hết quota vẫn giữ nội dung đã nhập và không phát sinh gọi trả phí.
10. Mục tiêu nhập P=100 g, C=200 g, F=60 g mặc định cho 1740 kcal. Nhập kcal riêng khác thì hiện chênh lệch, không tự sửa macro.
11. Thay mục tiêu có ngày hiệu lực; ngày trước vẫn dùng mục tiêu có hiệu lực vào ngày đó (đề xuất quy tắc lịch sử).
12. Ở màn hình rộng 360 px và laptop không tràn ngang; biểu mẫu và nút chính thao tác được bằng bàn phím và cảm ứng.
13. Với 70 kg, 2000 kcal: giảm cân P126/F59,5/C240,125 g; giữ cân P126/F70/C216,5 g; tăng cân P133/F70/C209,5 g. Kcal không đủ cho protein/fat thì báo lỗi, không tạo carbs âm; chỉ lưu sau xác nhận.
14. Món có thể lưu không ảnh, thêm/thay/gỡ một ảnh; thư viện và picker hiện thumbnail. Upload lỗi giữ form, không đổi dữ liệu đã lưu. Ảnh được thu nhỏ tối đa 768 px, JPEG ≤512 KB; server giới hạn MIME/dung lượng và quyền tài khoản, không public bucket.
15. Với thư viện như ca thử của chủ dự án: “1 goi oishi bi do 68g” và “500g dui toi ga phi le khong da” chọn đúng món đã lưu khi khớp duy nhất, dùng đúng cơ sở 30 g/100 g để scale. Không tự chọn khi nhiều màu/sống-chín/có-không da phù hợp, không lấy dữ liệu AI thay món thư viện. Ca thử dùng fixture từ ảnh để kiểm tra, không tạo dữ liệu thật.
16. Nền trang/sidebar/đăng nhập đen #000000; thẻ, modal và preview calories/TDEE dùng xám trung tính. Nhãn/nút chính đạt contrast tối thiểu 4,5:1; viền input/focus đạt 3:1. Hover, lỗi, trạng thái đang chọn và icon dự phòng dùng cùng tokens, không còn màu xanh lá từ CSS prototype. Kiểm tra trực quan trên điện thoại/laptop còn chờ quyền trình duyệt.

## 7. Lộ trình đề xuất

1. Chốt phương pháp tính mục tiêu và thử tính khả thi của nguồn dinh dưỡng/AI miễn phí với vài món thường ăn; ghi kết quả thật.
2. Chốt stack, dựng giao diện tối bằng fixture tách biệt; thiết kế nhật ký và thư viện món.
3. Google Auth, lưu dữ liệu và luồng món thủ công → nhật ký → đồng bộ.
4. Mục tiêu và tích hợp ước tính thật, vòng sửa/xác nhận, kiểm tra lỗi/quota.
5. Ảnh, kiểm tra trên điện thoại/laptop, dùng thử hằng ngày và sửa thao tác bất tiện.

Không coi demo luồng AI bằng dữ liệu giả là hoàn thành tính năng ước tính.

## 8. Quyết định còn mở

- Rà soát ngày 2026-11-03 theo yêu cầu phân tích bảo mật/scalability ở 1.000 và 1 triệu người dùng: [báo cáo và lộ trình đề xuất](docs/security-scalability-2026-11-03.md). Chưa chạy load test, chưa chốt quota mới, đổi kiến trúc, mở công khai hoặc bật trả phí; các con số tải là kịch bản giả định.

- Ngày 2026-10-29: chủ dự án hỏi về tính năng quảng cáo để tạo doanh thu. Đang thảo luận nền tảng/phạm vi phát hành và hình thức quảng cáo; chưa chốt nhà cung cấp, vị trí, phần thưởng hoặc quyền mở rộng quota AI. Chưa cho phép tạo tài khoản dịch vụ, phát hành công khai hoặc tích hợp quảng cáo thật; quyết định dùng cá nhân hiện hành vẫn giữ đến khi bàn và thay đổi rõ ràng.

- Ngày 2026-10-28: sau khi xem các bản thảo UI và bản thử HTML, chủ dự án quyết định giữ giao diện hiện tại, bỏ qua việc thay đổi giao diện theo các bản thảo. Các bản thảo trong thư mục cục bộ `docs/ui-drafts/` chỉ lưu làm tham khảo; không phải yêu cầu triển khai hoặc quy chuẩn mới.

- Brainstorm ngày 2026-10-28: các ý tưởng ăn lại/tổ hợp, món gần đây/ghim, khẩu phần cá nhân, công thức/chia mẻ, lọc theo macro, tổng kết tuần, ghi chú và backup được tổng hợp tại [ý tưởng tính năng](docs/feature-ideas.md). Chỉ là đề xuất để cân nhắc, chưa thay phạm vi hoặc được chọn triển khai.

- Quét nhãn dinh dưỡng: ưu tiên độ chính xác trong trần đã chốt 300.000 VND/1.000 lần quét ngày 2026-10-20; đã chọn Luna và giới hạn 20 lượt/ngày, 600 lượt/tháng toàn app. Còn cần nghiệm thu camera/UI, độ đúng số liệu và lưu món thật. Giữ luồng đọc ảnh → draft có cơ sở/đơn vị → sửa/xác nhận một lần → lưu thư viện. Ảnh quét do người dùng chủ động gửi là luồng riêng, không tự gửi ảnh đại diện đã lưu lên AI. Xem [đánh giá quét nhãn và tiêu chí nghiệm thu đề xuất](docs/nutrition-label-scan.md).
- Chính sách mọi câu qua AI đã chốt và luồng món thư viện đã nối. Còn cần kiểm chứng chất lượng/độ trễ model thật và UI xác nhận mới; schema nhật ký độc lập cho món mới chưa chốt. Không tự coi bí đao=bí đỏ hoặc gửi toàn bộ thư viện cho AI. Xem docs/food-logging-review.md và docs/natural-language-implementation.md.

- Đề xuất pipeline LLM output theo schema → tìm ứng viên/đối chiếu thuộc tính → đổi lượng/validation → draft/xác nhận. Vector search là công cụ tìm ứng viên, không đảm bảo đúng món; khẩu phần “bát/lưng bát” cần quy đổi riêng hoặc giả định được duyệt. Gemini Free qua backend đã chọn cho lượt thử; nguồn dinh dưỡng tham khảo, embedding và hạ tầng bổ sung chưa chốt. Đánh giá chi tiết trong docs/natural-language-diary.md; không tự chuyển sang OpenAI trả phí/FastAPI/Chroma/Milvus.
- Giai đoạn đầu câu chữ → món thư viện → draft/xác nhận đã triển khai; micro đã nhận được chữ trên iQOO Neo 10 ngày 2026-10-19, chưa nghiệm thu đầy đủ Hủy/rời app/nhiều lượt hoặc tải model. Món mới cần tra/ước tính, lưu nhật ký độc lập rồi đề nghị lưu thư viện; Gemini Free đã nhận draft qua API thật, còn schema/lưu món mới là bước tiếp theo. Mì và ham mặc định thành hai dòng. Xem [luồng câu tự nhiên](docs/natural-language-diary.md).

- Hosting frontend còn mở, đã chọn Gemini Free cho lượt thử; backend đã chọn Supabase Free và frontend React + TypeScript + Vite. Kiểm chứng cấu hình và tích hợp thật trước khi coi là hoàn thành.
- Đã triển khai TDEE theo Mifflin–St Jeor và năm hệ số vận động thông dụng, mức tăng/giảm calories người dùng nhập. Preset macro theo cân nặng đã chọn; không gọi một tỷ lệ chung là “macro chuẩn”. Xem docs/nutrition.md.
- Ghi chú ngày và ảnh riêng cho dòng nhật ký vẫn còn mở. Ảnh đại diện thư viện đã được chọn triển khai; không tự mở rộng thành nhận diện ảnh.
- Google provider bật, UI auth/online đã nối và database mở cho mọi Google identity với dữ liệu riêng; tiếp theo thử account thứ hai, đầy đủ CRUD hosted và đồng bộ thiết bị. Hướng dẫn trong docs/supabase-setup.md.

Những điểm này không cản việc dựng giao diện và mô hình dữ liệu; cần giải quyết trước phần triển khai phụ thuộc vào chúng.

## 9. Tài liệu và nguồn tham khảo

- [Quy tắc cho Codex](AGENTS.md)
- [Chạy và kiểm tra bản mẫu](README.md)
- [Thiết kế giao diện](design.md)
- [Mô hình dữ liệu và quy tắc tính](docs/data-model.md)
- [Kiến trúc và trạng thái Supabase](docs/architecture.md)
- [Tạo project và cấu hình Supabase](docs/supabase-setup.md)
- [Dinh dưỡng và thiết kế ước tính](docs/nutrition.md)
- [Kết quả thử luồng với ba món thực tế](docs/flow-trial.md)
- [Supabase Google Auth](https://supabase.com/docs/guides/auth/social-login/auth-google)
- [USDA FoodData Central API](https://fdc.nal.usda.gov/api-guide/)
- [Gemini API pricing/free tier](https://ai.google.dev/gemini-api/docs/pricing)

Nguồn dịch vụ được kiểm tra ngày 2026-10-13; điều kiện có thể thay đổi, cần đọc lại khi triển khai.
