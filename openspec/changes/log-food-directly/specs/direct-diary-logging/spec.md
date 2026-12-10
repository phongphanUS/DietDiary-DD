# Spec Delta

## Purpose

Cho người dùng ghi một món có đủ số liệu dinh dưỡng vào ngày đã chọn ngay trong nhật ký, đồng thời giữ được cơ sở tính khi xem lại hoặc sửa lượng ăn.

## ADDED Requirements

### Requirement: Ghi món bằng số liệu nhập trực tiếp

Ứng dụng MUST cho nhập tên, số liệu dinh dưỡng và lượng ăn trong hộp ghi món. Sau khi người dùng xem trước và xác nhận, ứng dụng phải ghi một dòng vào ngày đã chọn mà không tạo món trong thư viện cá nhân.

#### Scenario: Nhập món theo 100 g

- **WHEN** người dùng đang xem một ngày trước đó, nhập 200 kcal, 10 g protein, 20 g carbs và 8 g fat trên 100 g, sau đó xác nhận đã ăn 150 g
- **THEN** ứng dụng tạo một dòng vào ngày đang xem với 300 kcal, 15 g protein, 30 g carbs và 12 g fat
- **AND** thư viện cá nhân không có thêm món từ thao tác này

#### Scenario: Số liệu cho phần đã ăn

- **WHEN** người dùng có đủ bốn số cho toàn bộ phần đã ăn và chọn cơ sở một phần
- **THEN** ứng dụng xem trước và ghi đúng các số đó cho một phần mà không yêu cầu trọng lượng tính bằng g hoặc ml

### Requirement: Dinh dưỡng đầy đủ và cơ sở tính hợp lệ

Ứng dụng MUST xác thực ở giao diện và khi lưu rằng kcal, protein, carbs và fat đều là số hữu hạn, không âm. Tên và ngày phải hợp lệ, lượng ăn và lượng cơ sở phải dương, đơn vị phải rõ và có cùng cơ sở quy đổi. Kcal đã nhập được giữ riêng với số suy ra từ các macro.

#### Scenario: Chỉ có kcal

- **WHEN** người dùng nhập sốt 150 kcal với các ô protein, carbs và fat còn trống
- **THEN** ứng dụng chỉ rõ phần còn thiếu và giữ nội dung trong form
- **AND** thao tác ghi không tạo dòng nhật ký, kể cả khi yêu cầu thiếu chỉ tiêu được gửi trực tiếp tới backend

#### Scenario: Macro thực tế bằng 0

- **WHEN** người dùng nhập rõ 0 cho một macro và cung cấp đủ dữ liệu hợp lệ còn lại
- **THEN** ứng dụng chấp nhận giá trị 0 và cho xác nhận dòng

#### Scenario: Đơn vị không khớp

- **WHEN** người dùng nhập lượng theo ml cho số liệu có cơ sở g mà chưa có quy đổi riêng cho món
- **THEN** ứng dụng yêu cầu cùng đơn vị cơ sở hoặc một quy đổi đã xác định trước khi tính và ghi

### Requirement: Dòng nhật ký giữ số liệu lúc xác nhận

Ứng dụng MUST lưu bản chụp tên, lượng cơ sở, đơn vị và bốn chỉ tiêu dinh dưỡng độc lập với nguồn món. Sửa lượng hoặc ngày phải giữ bản chụp và cập nhật tổng ngày theo lượng mới. Chủ sở hữu có thể xóa dòng qua thao tác nhật ký.

#### Scenario: Sửa lượng rồi đổi ngày

- **WHEN** người dùng đổi dòng từ 150 g thành 50 g và chuyển sang ngày khác
- **THEN** ứng dụng tính lại theo cơ sở trong bản chụp và cập nhật tổng của hai ngày bị ảnh hưởng

#### Scenario: Xóa dòng ghi trực tiếp

- **WHEN** chủ sở hữu xóa dòng đã ghi
- **THEN** dòng đó được bỏ khỏi nhật ký và tổng của ngày tương ứng giảm theo đúng số liệu của dòng

### Requirement: Lưu đúng tài khoản và thử lại an toàn

Hệ thống MUST giới hạn đọc, sửa và xóa theo chủ sở hữu dòng. Việc thử lại cùng thao tác sau lỗi kết nối phải tạo tối đa một dòng. Dữ liệu khác dùng lại mã của một lần ghi đã hoàn tất phải được báo xung đột.

#### Scenario: Mất phản hồi sau khi đã ghi

- **WHEN** backend lưu thành công nhưng giao diện mất phản hồi và gửi lại yêu cầu với cùng mã và dữ liệu
- **THEN** nhật ký vẫn chỉ có một dòng và tổng ngày chỉ cộng một lần

#### Scenario: Truy cập dòng của người khác

- **WHEN** một tài khoản gửi yêu cầu đọc, sửa hoặc xóa dòng của tài khoản khác
- **THEN** hệ thống từ chối thao tác và giữ dữ liệu của chủ sở hữu

### Requirement: Tương thích với dữ liệu và luồng ghi hiện có

Hệ thống MUST giữ khả năng đọc các dòng hiện có và ghi từ thư viện cá nhân. Bản ứng dụng đang được hỗ trợ phải đọc và tính được dòng ghi trực tiếp có đủ số liệu.

#### Scenario: Bản đang lưu hành đọc nhật ký sau khi có dòng mới

- **WHEN** tài khoản dùng một bản được hỗ trợ để mở ngày có cả dòng từ thư viện và dòng ghi trực tiếp
- **THEN** các dòng và tổng ngày vẫn hiển thị với đúng số liệu, cơ sở và lượng đã lưu
