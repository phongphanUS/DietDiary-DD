# Bảo mật và khả năng mở rộng: 1.000 và 1 triệu người dùng

Ngày rà soát: 2026-11-03. Đây là đánh giá và đề xuất, chưa phải quyết định thay kiến trúc, tăng quota hoặc bật dịch vụ trả phí.

## Kết luận

- Với 1.000 tài khoản và tải nhật ký thông thường: có thể tiếp tục dùng React/Capacitor/Electron + Supabase/PostgreSQL. Cần xử lý chống lạm dụng, tải dữ liệu và vận hành trước mở công khai. Chưa có load test để xác nhận công suất hoặc độ trễ.
- Với 1 triệu tài khoản có lượng người dùng hoạt động đáng kể: bản triển khai và chính sách Free hiện tại chưa phù hợp. Cần thay cách tải dữ liệu, quản lý quota tập trung, dung lượng/băng thông, compute, giám sát và phục hồi. Không có bằng chứng bắt buộc phải bỏ PostgreSQL hoặc viết lại toàn bộ app.
- Phân quyền theo tài khoản đang có nền tảng tốt. Điểm yếu nổi bật là tài khoản hợp lệ có thể tiêu hao tài nguyên chung; Google login và RLS không thay thế chống lạm dụng.

## Phạm vi và bằng chứng

Đã đọc code repository/store, frontend/auth, ảnh, hai Edge Function và migrations; truy vấn hosted chỉ đọc metadata, policy, grants, indexes, cấu hình quota và thống kê kích thước tổng hợp. Không xuất tên món, nhật ký, ảnh, email hoặc token của người dùng.

Hosted tại thời điểm kiểm tra:

- Project ACTIVE_HEALTHY; PostgreSQL 17.11.0.003; organization đang ở Free.
- Bốn bảng public profiles/foods/diary_entries/nutrition_targets có RLS. Policy owned_google_user kiểm tra auth.uid() = user_id và Google identity từ auth.identities trong cả USING/WITH CHECK.
- Bucket food-images private, JPEG, tối đa 524.288 byte/file; policy kiểm tra prefix của người dùng.
- Hai function food-draft v12 và nutrition-label v3 ACTIVE, verify_jwt=true. Đã đọc code deployed: food-draft vẫn dùng Map cho quota/cache; OCR dùng RPC reserve_label_scan.
- RPC reserve/finish OCR không cho anon/authenticated execute; chỉ backend service_role. Hàm đặc quyền nằm trong app_private, search_path rỗng.
- Database khoảng 12,3 MB. pg_class ước tính foods 34 dòng, diary_entries 121 dòng; đây là thống kê có thể cũ, không phải phép đếm chính xác hay bằng chứng chịu tải. Kích thước trung bình pg_column_size của dòng nhật ký hiện tại khoảng 500 byte, chưa gồm mọi chi phí page/index/WAL/backup và không đồng nhất với JSON truyền qua mạng.
- max_connections hiện 60. Không được hiểu là app chỉ phục vụ 60 người: browser gọi Data API, không mở một SQL connection riêng cho từng tài khoản. Công suất phụ thuộc thời gian giữ connection và số truy vấn đồng thời.

Không chạy tấn công, tạo tải hosted, gọi API AI trả phí, sửa database hoặc đổi cấu hình. Chưa có pentest, hai phiên OAuth thật đối kháng, số liệu peak traffic, load test hoặc diễn tập restore. Kiểm tra code/grants không thay thế các việc này.

## Mô hình tải minh họa

Để có con số so sánh, giả định N là số tài khoản; 20% hoạt động mỗi ngày (DAU), mỗi DAU mở app 3 lần/ngày, ghi 10 dòng/ngày và dùng 2 lượt phân tích câu/ngày. Mỗi tài khoản lưu 30 ảnh, trung bình 200 KB/ảnh. Chưa tính retry, sửa/xóa, xem lịch sử, thumbnail tải lại hoặc quảng cáo. Đây không phải dữ liệu đo thực tế.

| Chỉ số | 1.000 tài khoản | 1 triệu tài khoản |
| --- | ---: | ---: |
| DAU giả định | 200 | 200.000 |
| Lần mở app/ngày | 600 | 600.000 |
| Dòng nhật ký mới/ngày | 2.000 | 2 triệu |
| Dòng mới/năm, tải không đổi | 730.000 | 730 triệu |
| Phân tích AI/ngày, chưa tính vòng sửa | 400 | 400.000 |
| Dung lượng ảnh, theo giả định trên | 6 GB | 6 TB |

2 triệu dòng/ngày tương đương khoảng 23 dòng/giây tính trung bình; giả định peak gấp 10–20 lần sẽ thành khoảng 230–460 dòng/giây. Đó chưa phải tổng HTTP request hoặc tổng database operations. Cần đo phân bố giờ ăn, đọc dữ liệu, trigger, RLS, WAL, locks và IO thay vì kết luận từ trung bình.

Giả định dự trù 1–2 KB cho một dòng nhật ký kèm phần index/page phân bổ, 730.000 dòng khoảng 0,73–1,46 GB và 730 triệu dòng khoảng 0,73–1,46 TB, chưa tính bảng khác, bản sao, backup/WAL và dung lượng trống để bảo trì. Đây là biên dự toán, không ngoại suy chắc chắn từ mẫu 121 dòng. Snapshot có description dài có thể làm tăng đáng kể kích thước.

Nếu mỗi lần mở tải 1 MB dữ liệu, 600 lần/ngày là khoảng 18 GB/tháng; 600.000 lần là khoảng 18 TB/tháng (30 ngày), chưa ảnh. Mô hình này cho thấy tại sao tải toàn bộ lịch sử phải được thay đổi.

Nếu N là DAU thay vì tài khoản, các lượng phát sinh hằng ngày trong bảng tăng 5 lần. Nếu N là người dùng đồng thời, đây là bài toán khác lớn hơn và không có đủ dữ liệu để suy ra từ số tài khoản. MAU là người hoạt động trong tháng, không phải tổng số tài khoản hoặc DAU.

## Bảo mật: điểm đã có và rủi ro còn lại

### Phân quyền và toàn vẹn dữ liệu

Đang có RLS ownership, kiểm tra Google identity từ bảng hệ thống, grants theo cột, trigger snapshot và version, storage private. add_library_entries là SECURITY INVOKER, kiểm tra tối đa 30 dòng, đúng ngày, nguồn và version, khóa theo thứ tự ID và transaction. Retry UUID hạn chế ghi trùng; sửa món không thay nhật ký cũ. Frontend chỉ dùng publishable key; quyền đặc biệt của OCR nằm ở backend.

Không phát hiện đường đọc/sửa chéo tài khoản trong phần code/policy/grants đã rà. Đây là kết quả rà soát, không phải xác nhận an toàn tuyệt đối. Trước mở công khai cần kiểm chứng hai tài khoản thật qua REST/RPC/Storage: đọc ID/path của nhau, thay user_id, liên kết món người khác, sửa snapshot, gọi service RPC và dùng token hết hạn.

### Ưu tiên cao trước mở công khai: chống tiêu hao tài nguyên

1. Chưa có quota bền vững cho số bản ghi, tổng dung lượng ảnh hoặc tốc độ ghi theo người dùng. UI có thể bị bỏ qua khi client gọi API trực tiếp. Storage INSERT kiểm tra prefix/định dạng path nhưng không bắt object phải gắn với một Food đã tồn tại; người dùng hợp lệ có thể tạo nhiều object không được tham chiếu. Giới hạn 512 KB/file không giới hạn tổng byte hoặc số file. Đề xuất quota/đặt chỗ upload ở server và dọn object mồ côi có thời gian ân hạn cho thao tác đang diễn ra; bảo vệ cả Data API và Storage, không chỉ Edge Function.
2. Quota 30 lượt Gemini/ngày, busy và cache nằm trong Map của mỗi worker. Worker khác hoặc restart không chia sẻ trạng thái. Hạn mức này không bảo đảm tổng lượt/ngày hoặc chống gọi provider lặp trên nhiều worker. Map usage không có cơ chế dọn người dùng cũ; cache có TTL nhưng không có trần số entry/byte. Đề xuất bộ đếm và reservation/idempotency tập trung, tính nguyên tử; có quota theo user và tổng app. Chưa chốt dùng PostgreSQL hay dịch vụ khác.
3. Quota OCR bền vững nhưng 20/ngày và 600/tháng là cho toàn app. Một tài khoản có thể dùng hết lượt chung. Hạn mức bảo vệ ngân sách không bảo đảm công bằng, cũng không chặn spam request bị từ chối: auth/đọc ảnh vẫn tiêu tốn tài nguyên. Nếu phục vụ công khai cần bàn phân bổ theo user, tốc độ request, tổng budget và hàng chờ. Không tự nâng hạn mức hiện hành.
4. food-draft gọi req.text() rồi mới kiểm tra 40 KB: giới hạn này không chặn việc đọc/buffer body lớn từ đầu. Đề xuất giới hạn stream sớm và timeout nhận body. nutrition-label đã đếm byte khi đọc stream, nhưng ảnh base64 có nhiều bản sao trong bộ nhớ trước khi đến quota; cần kiểm soát số request đang xử lý. CORS không phải cơ chế chống bot hoặc phân quyền cho client không phải browser.

### Phiên đăng nhập và ứng dụng client

persistSession=true dùng cơ chế lưu phiên mặc định của SDK ở browser. Nếu có XSS hoặc script bên thứ ba bị xâm phạm thì phiên có thể bị lấy; Google login không loại bỏ rủi ro này. React không thấy dùng dangerouslySetInnerHTML trong src, nhưng đó không phải audit XSS đầy đủ. Repository chưa khai CSP cho web trong index.html; header CSP thực tế còn phụ thuộc hosting chưa chốt. Desktop đã có CSP riêng, sandbox/contextIsolation, nodeIntegration=false và bridge giới hạn.

Đề xuất hosting HTTPS, chính sách CSP phù hợp, kiểm tra redirect/deep link và quy trình thu hồi phiên/đổi key khi sự cố. Android hiện là APK cá nhân/debug và Windows chưa auto-update: phát hành công khai cần quy trình ký, cập nhật và vá WebView/Electron/phụ thuộc. Nếu sau này thêm quảng cáo, script/SDK đó là bề mặt tin cậy mới; không gửi lịch sử ăn, ảnh nhãn hoặc mục tiêu cơ thể cho hệ thống quảng cáo.

### Backup, vận hành và dependency

Chưa có bằng chứng backup/restore đầy đủ đã diễn tập; Free không có automatic backups. Backup database chỉ có metadata Storage, không chứa ảnh. Cần cả bản sao ảnh, DB và cấu hình/quy trình khôi phục, hạn chế người đọc backup và kiểm tra restore sang môi trường riêng.

Migration legacy sắp sai thứ tự phụ thuộc và hosted history chưa baseline; đây là rủi ro triển khai/khôi phục cần xử lý trước tự động deploy production, không chạy db push/reset để thử trên hosted hiện tại.

npm audit ngày rà soát:

- --omit=dev: 0 vulnerability được registry báo trong production dependencies.
- Toàn bộ cây: 28 package bị cảnh báo moderate, 0 high/critical. Đây không phải 28 CVE độc lập; có cảnh báo truyền qua nhiều package build/lint/CLI. Không tự chạy audit fix --force vì các hướng khắc phục được đề xuất gồm thay đổi major/downgrade có thể phá stack.
- Audit npm không bao phủ mọi rủi ro Chromium, Android, cấu hình hoặc lỗ hổng chưa công bố.

Security Advisors hosted: 3 INFO RLS-no-policy ở app_private.members/label_scan_policy/label_scan_requests là deny client có chủ đích, không mở policy để làm sạch cảnh báo. WARN leaked-password protection không bảo vệ mật khẩu Google; cần đánh giá nếu thêm đăng nhập mật khẩu riêng.

## Điểm nghẽn theo lớp

| Lớp | Hiện trạng | Hướng tối ưu đề xuất |
| --- | --- | --- |
| Tải dữ liệu | repository.rows tải mọi dòng của ba bảng, từng trang 500, select *, order id; phân trang chỉ tránh cắt dữ liệu, chưa giới hạn lượng tải | Nhật ký theo ngày/khoảng ngắn; lịch sử tải khi cần; cursor có thứ tự ổn định; thư viện phân trang/tìm server; mục tiêu hiện hành và lịch sử cần thiết |
| State client | changes dùng find/some bên trong filter trên toàn bộ mảng, có thể O(n²) khi lịch sử dài; tổng ngày lọc lịch sử; thư viện render mọi kết quả | Mutation rõ theo bản ghi, map theo ID, state theo cửa sổ ngày và render danh sách giới hạn; đo trên điện thoại có lịch sử dài |
| Ảnh | FoodPhoto useEffect tải Blob khi component mount; loading=lazy trên img không trì hoãn request Blob trước đó. Cache giữ Blob theo phiên, không giới hạn số byte | Chỉ mount/tải ảnh gần viewport, giới hạn request song song/cache, phân trang; giữ private access khi dùng CDN, không tự public bucket |
| PostgreSQL | Có index diary_entries(user_id,diary_date), foods(user_id,id), target(user_id,effective_from); RLS có select auth.uid()/is_google_user() | Dùng được index ngày sẵn có trước; đo EXPLAIN với role/JWT; cân nhắc index thứ tự cursor sau khi chốt query, tránh thêm index tràn lan |
| Foreign keys | Advisors báo thiếu covering index diary_entries(user_id,food_id) và label_scan_requests(user_id) | Đánh giá/bổ sung theo query và tác động xóa parent; ưu tiên nhật ký. Bảng ledger hiện rất nhỏ, chưa phải bottleneck chính |
| AI câu | Mỗi request auth + quyền + đọc thư viện <=500 món; hơn 500 bị từ chối. Calls tới provider có latency/limit riêng | Tách candidate retrieval/resolution khỏi đọc trọn thư viện; quota tập trung; giới hạn concurrency/timeout; giữ nhập tay/thư viện khi AI hết quota |
| OCR | Ledger có khóa transaction toàn app; đủ cho quota hiện hành nhưng serialize reservation | Giữ nguyên khi còn 20/ngày; chỉ thiết kế counter/lock phạm vi nhỏ hơn nếu đã chốt tăng quy mô. Không giữ transaction trong lúc chờ provider |
| Vận hành | Chưa có số liệu peak, SLO, restore rehearsal, public hosting hoặc quy trình phát hành diện rộng | Theo dõi p95/p99, error/429, slow query, CPU/IO/locks, DB growth, storage/egress, chi phí từng provider; cảnh báo không chứa nội dung nhật ký |

Giới hạn AI là vấn đề riêng với giới hạn app. Gemini áp dụng quota theo project, không nhân lên theo số Google account đăng nhập DietDiary. Không thể suy ra Free đủ 400 hoặc 400.000 lượt/ngày nếu chưa đọc quota thực trong AI Studio; báo cáo không truy cập quota/key đó. Khi bị giới hạn, giữ input và đường ghi thủ công/thư viện, không tự chuyển billing/provider trả phí.

## Free và lựa chọn tài nguyên

Theo trang giá Supabase kiểm tra ngày 2026-11-03, Free gồm 50.000 MAU, database 500 MB, file storage 1 GB, egress 5 GB và cached egress 5 GB, 500.000 Edge Function invocations. Đây là lượng bao gồm, không phải cam kết throughput; "unlimited API requests" không đồng nghĩa CPU/IO/băng thông không giới hạn.

Trong mô hình tải minh họa, ngay 1.000 tài khoản cũng có thể vượt storage, egress và database theo thời gian. Chỉ vì còn dưới 50.000 MAU không có nghĩa Free đủ. Không thể xác định máy chủ bao nhiêu CPU/RAM chỉ từ số tài khoản; cần đo sau tối ưu query.

Ví dụ riêng về chi phí, không phải dự toán hóa đơn: nếu có đúng 1 triệu MAU và áp dụng giá Pro hiện niêm yết (100.000 MAU bao gồm, $0,00325/MAU vượt), phần Auth overage là khoảng $2.925/tháng. Chưa gồm phí gói/compute, database, băng thông, Storage, backup, giám sát, AI và thuế. Với 1 triệu tài khoản nhưng MAU thấp hơn thì không áp con số này. Chưa đề nghị hoặc bật bất cứ khoản trả phí nào.

## Lộ trình đề xuất

### Trước đợt mở đến khoảng 1.000 tài khoản

1. Kiểm chứng quyền qua hai phiên Google/REST/RPC/Storage thật trong môi trường thử riêng. Thử chéo ID/path, ghi user_id giả, snapshot, service-only RPC, token cũ và logout/chuyển tài khoản; không dùng tài khoản thật của người khác để tạo tải.
2. Chốt quota theo user và tổng app cho API/ghi dữ liệu/ảnh/AI; triển khai ở ranh giới server/database/Storage tương ứng. Không đổi quyền mọi Google account được dùng app.
3. Tải theo ngày, tránh diff toàn lịch sử O(n²), ảnh theo viewport và hạn mức cache. Dùng index ngày đang có.
4. Sửa các lỗi audit AI quan trọng, giữ xác nhận draft; giới hạn thư viện 500 phải được thể hiện hoặc thiết kế lại trước cam kết không giới hạn.
5. Chốt HTTPS hosting/phát hành, backup+ảnh và diễn tập restore, baseline migrations, giám sát và ngân sách. Giữ phiên bản cá nhân hoạt động trong thời gian thử.
6. Kiểm thử tải ở môi trường staging có dữ liệu tổng hợp: tăng theo bậc 20/50/100 phiên đồng thời rồi điều chỉnh theo số liệu thực; tài khoản mới, lịch sử 1–2 năm, thư viện dài và ảnh phải có trong dataset. Dùng provider AI giả lập cho tải lớn, tách kiểm chứng provider thật có quota/ngân sách riêng. Không có số pass định sẵn trước khi chốt mục tiêu độ trễ.

### Khi tăng đến 1 triệu tài khoản có sử dụng thường xuyên

- Giữ mô hình dữ liệu owned-user và PostgreSQL làm điểm xuất phát; scale compute/IO/storage và pool của tầng API theo đo đạc, đặt thời gian chờ và giới hạn truy vấn. Đừng cấp một SQL connection cho từng browser.
- Xem partition nhật ký theo thời gian và chính sách lưu trữ khi dung lượng/query/bảo trì chứng minh cần; read replicas cho tải đọc phù hợp, phải xét lag khi vừa ghi rồi đọc. Không tự nhân bản mọi cache hoặc bỏ RLS.
- Worker/hàng chờ cho AI khi cần điều tiết burst; hàng chờ không tạo thêm quota provider. Cần quyết định sản phẩm về chờ, hết lượt, hủy và chi phí trước triển khai.
- Object storage/CDN private cho ảnh, ngân sách egress, retention/dọn object; cache vẫn gắn quyền người dùng.
- SLO, on-call/xử lý sự cố, quyền admin tối thiểu, audit vận hành không chứa nội dung nhạy cảm, backup/PITR phù hợp và diễn tập khôi phục. Chốt RPO (chấp nhận mất tối đa bao lâu dữ liệu) và RTO (khôi phục trong bao lâu).
- Chỉ cân nhắc chia database/sharding hoặc nhiều region khi số liệu cho thấy một cấu hình PostgreSQL đã tối ưu không đáp ứng. Số tài khoản 1 triệu tự nó chưa chứng minh nhu cầu microservices hay sharding.

## Kiểm thử chạy lại

- npm.cmd test: core 236/236; AI audit 238/251; tổng 474/487, 13 thất bại, exit 1. Log tại artifacts/security-scale-tests-2026-11-03.log, không đưa nội dung log riêng tư lên Git.
- Các lỗi còn lại gồm tên gần bị chọn sai, biên scale, sửa ngoài intent, nguồn/cache, adapter null và xử lý lỗi client; đây chủ yếu là toàn vẹn/độ tin cậy dữ liệu, không được gọi là 13 lỗ hổng đọc chéo tài khoản.
- Các test auth/database dùng mock/PGlite, không chứng minh hosted OAuth hoặc capacity. Lần rà soát không chạy load test và không gọi provider AI mới.

## Nguồn chính thức và mã liên quan

- [Supabase Pricing](https://supabase.com/pricing)
- [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) và [RLS performance](https://supabase.com/docs/guides/database/postgres/row-level-security-performance)
- [Database backup và giới hạn Storage](https://supabase.com/docs/guides/platform/backups)
- [Edge Function limits](https://supabase.com/docs/guides/functions/limits): memory 256 MB, CPU 2 giây/request, Free worker wall-clock 150 giây; không suy từ các số này ra throughput đảm bảo.
- [Gemini rate limits](https://ai.google.dev/gemini-api/docs/rate-limits)
- [Giải thích missing FK index](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys)
- [Giải thích RLS-no-policy](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
- [Cảnh báo password](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
- Changelog đã đọc; thay đổi TLS cipher cũ dự kiến 2026-11-10: [thông báo](https://supabase.com/changelog/cbc-tls-ciphers-deprecated). Chưa kiểm chứng trên mọi thiết bị cũ; PostgreSQL hosted đã ở bản có bản vá timezone mới nêu trong changelog.
- Code: src/data/supabase/repository.ts:134; src/data/supabase/online-store.ts:9; src/data/supabase/photos.ts:6; src/components/FoodPhoto.tsx:14; src/data/supabase/client.ts:18; supabase/functions/_shared/food-draft-handler.ts:25; supabase/functions/_shared/food-draft-handler.ts:123; supabase/functions/_shared/food-draft-handler.ts:200; supabase/functions/_shared/nutrition-label-handler.ts; supabase/migrations/20261013205110_food_images.sql:23; supabase/migrations/20261027023145_nutrition_label_ocr.sql:45.
