# Spec Delta

## Purpose

Cung cấp nơi tra cứu chung có nguồn dinh dưỡng rõ ràng. Người dùng có thể dùng một kết quả để tạo món riêng hoặc ghi lượng đã ăn vào nhật ký.

## ADDED Requirements

### Requirement: Tab tra cứu trong điều hướng chính

Ứng dụng MUST có tab **Tra cứu** trong điều hướng chính trên desktop và điện thoại. Tab này mở kho dinh dưỡng chung, còn tab **Thư viện** mở danh sách món riêng của tài khoản.

#### Scenario: Mở kho dinh dưỡng từ điều hướng

- **WHEN** một tài khoản đã đăng nhập chọn **Tra cứu** trên desktop hoặc điện thoại
- **THEN** ứng dụng hiển thị màn tìm kiếm trong kho chung và đánh dấu **Tra cứu** là tab đang mở

### Requirement: Tra cứu chung bằng tên món

Ứng dụng MUST cho tài khoản đã đăng nhập tìm trong kho tra cứu bằng tên tiếng Việt có dấu hoặc không dấu. Tên trùng được ưu tiên và người dùng được tự chọn biến thể hoặc cách chế biến. Giao diện hiển thị tổng số kết quả đúng theo phạm vi tra cứu và cho tải phần tiếp theo.

#### Scenario: Tìm ức gà không dấu

- **WHEN** người dùng tìm `uc ga` và kho có bản ghi ức gà sống và ức gà chín
- **THEN** ứng dụng trả về các kết quả phù hợp với nhãn chế biến để người dùng phân biệt
- **AND** ứng dụng không tự áp dụng một kết quả khi người dùng chưa chọn

#### Scenario: Duyệt kho có hơn 24 món phù hợp

- **WHEN** người dùng mở kho hoặc tìm từ khóa có hơn 24 kết quả
- **THEN** ứng dụng hiện tổng số kết quả, tối đa 24 món mỗi trang và cho lùi, tiến hoặc chọn số trang
- **AND** khi đổi từ khóa hoặc phạm vi, ứng dụng tải từ đầu

#### Scenario: Gợi ý khi gõ sai một từ

- **WHEN** tìm theo từ khóa không có kết quả và có món khớp sau một sửa lỗi chữ nhỏ
- **THEN** ứng dụng ghi rõ **kết quả gần đúng** và để người dùng xem, chọn món

#### Scenario: Chưa tìm thấy dữ liệu phù hợp

- **WHEN** kho không có kết quả khớp từ khóa hoặc gợi ý gần đúng nào
- **THEN** ứng dụng báo không có kết quả và cho mở form nhập trực tiếp

### Requirement: Số liệu kho chung có cơ sở và nguồn kiểm chứng được

Mỗi kết quả có thể sử dụng MUST có đủ kcal, protein, carbs, fat, lượng cơ sở, đơn vị và thông tin truy xuất nguồn. Bản ghi đại diện theo món hoặc khẩu phần phải hiển thị nhãn ước tính và giả định liên quan.

#### Scenario: Món tham khảo trên 100 ml

- **WHEN** người dùng xem kết quả có cơ sở 100 ml
- **THEN** giao diện hiển thị bốn chỉ tiêu trên 100 ml cùng nguồn dữ liệu

#### Scenario: Bản ghi khẩu phần đại diện

- **WHEN** kết quả món nấu sẵn mô tả một khẩu phần đại diện từ nguồn đã kiểm tra
- **THEN** giao diện hiển thị kích thước hoặc định nghĩa khẩu phần, nhãn ước tính và giả định có liên quan

#### Scenario: Dữ liệu nguồn thiếu macro

- **WHEN** một bản ghi nguồn có kcal nhưng thiếu một hoặc nhiều macro
- **THEN** bản ghi chưa đủ điều kiện xuất hiện như kết quả có thể sử dụng, và trường thiếu không bị tự điền 0

### Requirement: Tạo bản sao trong thư viện cá nhân

Ứng dụng MUST cho người dùng xác nhận tạo bản sao của kết quả trong thư viện cá nhân. Bản sao giữ cơ sở dinh dưỡng và thông tin nguồn. Trong tab **Thư viện**, chủ sở hữu có thể sửa tên, cơ sở, macro và khẩu phần của bản sao.

#### Scenario: Lưu món để dùng lại

- **WHEN** người dùng chọn **Thêm vào thư viện cá nhân** và xác nhận dữ liệu
- **THEN** ứng dụng báo thêm thành công và món xuất hiện trong tab **Thư viện** của tài khoản
- **AND** thao tác chỉ tạo món cá nhân

#### Scenario: Tùy chỉnh bản sao trong thư viện

- **WHEN** người dùng mở **Thư viện**, chọn món vừa thêm và chỉnh tên, macro hoặc khẩu phần
- **THEN** ứng dụng lưu thay đổi vào bản sao của tài khoản và giữ dữ liệu kho chung như tại thời điểm chỉnh sửa

### Requirement: Ghi trực tiếp kết quả vào ngày

Ứng dụng MUST cho người dùng chọn ngày và lượng ăn từ kết quả tra cứu. Khi xác nhận đủ kcal, protein, carbs và fat, ứng dụng ghi dòng độc lập với thư viện cá nhân và giữ dữ liệu đã xác nhận trong lịch sử.

#### Scenario: Ghi theo lượng đã ăn

- **WHEN** người dùng chọn một kết quả trên 100 g, nhập 150 g rồi xác nhận **Ghi vào ngày**
- **THEN** nhật ký của ngày đã chọn cộng số liệu theo hệ số 1,5
- **AND** thư viện cá nhân không có món mới từ thao tác này

#### Scenario: Kho chung được cập nhật sau khi ghi

- **WHEN** dữ liệu của món trong kho thay đổi sau khi người dùng đã ghi
- **THEN** tên, cơ sở và số liệu của dòng nhật ký cũ vẫn lấy từ bản chụp đã lưu

### Requirement: Xác nhận đúng phiên bản kết quả và thử lại an toàn

Hệ thống MUST giữ nhất quán giữa dữ liệu người dùng xem trước và dữ liệu được ghi hoặc sao chép. Thử lại cùng một xác nhận sau lỗi kết nối phải tạo tối đa một bản ghi.

#### Scenario: Bản ghi đổi trước khi xác nhận

- **WHEN** nguồn trở nên không khả dụng hoặc số liệu kho đổi sau khi người dùng đã mở bản xem trước
- **THEN** ứng dụng giữ lựa chọn của người dùng, báo trạng thái và yêu cầu xem lại số liệu khả dụng trước khi lưu

#### Scenario: Mất phản hồi sau khi đã tạo bản sao

- **WHEN** backend đã tạo bản sao nhưng người dùng chưa nhận được phản hồi và thử lại cùng thao tác
- **THEN** thư viện cá nhân vẫn có đúng một bản sao do thao tác đó tạo ra

### Requirement: Kho chung có quyền đọc và cập nhật rõ ràng

Hệ thống MUST cho tài khoản hợp lệ tra cứu các bản ghi đã kiểm tra. Chỉ luồng nhập dữ liệu được cấp quyền mới có thể cập nhật kho. Tìm kiếm kho chung không trả dữ liệu thư viện riêng của tài khoản khác.

#### Scenario: Người dùng gửi yêu cầu sửa kho chung

- **WHEN** một tài khoản người dùng cố sửa, thêm hoặc xóa dữ liệu kho chung qua API
- **THEN** hệ thống từ chối yêu cầu và giữ dữ liệu tra cứu

#### Scenario: Nhập lại cùng một lô đã kiểm tra

- **WHEN** người vận hành nhập lại cùng dữ liệu và mã bản ghi từ nguồn được phép tái sử dụng
- **THEN** kho không tạo bản ghi lặp cho cùng nguồn và mã thực phẩm
