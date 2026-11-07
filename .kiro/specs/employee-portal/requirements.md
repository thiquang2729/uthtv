# Requirements Document

## Introduction

Employee Portal là cổng thông tin nhân viên của kênh truyền thông UTH-TV, hỗ trợ CẢ ADMIN và NHÂN VIÊN THƯỜNG với hệ thống phân quyền dựa trên vai trò (role-based access control).

Hệ thống phân quyền theo vai trò:

**1. ADMIN Role:**
- Xem và quản lý dữ liệu của TẤT CẢ nhân viên trong tổ chức
- Tra cứu thông tin cá nhân, lịch làm việc, bảng công của bất kỳ nhân viên nào
- Tổng hợp báo cáo toàn bộ dữ liệu lương và thù lao của toàn công ty
- Quản trị và phê duyệt các bản ghi chấm công và kỳ lương

**2. EMPLOYEE và TEAM_LEAD Role:**
- Chỉ xem và quản lý dữ liệu CỦA CHÍNH MÌNH
- Tự quản lý tài khoản cá nhân, thông tin ngân hàng
- Theo dõi lịch làm việc và bảng công CÁ NHÂN
- Không có quyền xem hoặc truy cập dữ liệu của nhân viên khác

**QUAN TRỌNG:** Hệ thống phân quyền nghiêm ngặt dựa trên role field trong User model. Người dùng với role = "ADMIN" có quyền truy cập toàn bộ dữ liệu. Người dùng với role = "EMPLOYEE" hoặc "TEAM_LEAD" chỉ truy cập được dữ liệu của chính họ.

## Glossary

- **Employee_Portal**: Cổng thông tin nhân viên - giao diện và hệ thống backend với phân quyền theo vai trò
- **Authentication_System**: Hệ thống xác thực và phân quyền người dùng
- **User**: Nhân viên hoặc cộng tác viên của UTH-TV
- **User_Role**: Vai trò của người dùng, bao gồm ADMIN, TEAM_LEAD, EMPLOYEE
- **ADMIN**: Vai trò quản trị viên, có quyền xem và quản lý dữ liệu của tất cả nhân viên
- **EMPLOYEE**: Vai trò nhân viên thường, chỉ truy cập được dữ liệu của chính mình
- **TEAM_LEAD**: Vai trò trưởng nhóm, về quyền truy cập trong Employee Portal tương đương EMPLOYEE
- **Role_Based_Access_Control**: Cơ chế kiểm soát truy cập dựa trên vai trò người dùng
- **Job**: Sự kiện hoặc dự án thực tế mà nhân viên được phân công tham gia
- **Job_Assignment**: Bản ghi phân công nhân viên vào một Job cụ thể với vai trò và mức thù lao
- **Daily_Pay**: Mức thù lao phát sinh trong ngày cho một Job assignment
- **Salary_Period**: Kỳ lương (tháng/quý) dùng để tổng hợp và tính toán tiền công
- **Fixed_Salary**: Lương cứng cố định hàng tháng của nhân viên
- **Variable_Pay**: Tổng thù lao phát sinh từ các Job assignments trong kỳ
- **Direct_Payout**: Khoản chi khác (thưởng, chi sự kiện) ngoài lương cứng và thù lao Job
- **Password_Change**: Chức năng thay đổi mật khẩu tài khoản cá nhân

## Requirements

### Requirement 1: Xác Thực và Đăng Nhập An Toàn

**User Story:** Là một nhân viên, tôi muốn đăng nhập an toàn vào hệ thống bằng email và mật khẩu được cấp, để truy cập thông tin cá nhân và dữ liệu bảng công của mình.

#### Acceptance Criteria

1. WHEN a User provides valid email and password, THE Authentication_System SHALL authenticate the User and grant access to Employee_Portal
2. WHEN a User provides invalid credentials, THE Authentication_System SHALL reject the login attempt and return an error message
3. THE Authentication_System SHALL hash and securely store User passwords using bcrypt with minimum 10 salt rounds
4. WHEN a User successfully authenticates, THE Authentication_System SHALL generate a JWT token with User identity information
5. THE Authentication_System SHALL enforce session timeout after 24 hours of inactivity
6. WHEN an authentication token expires, THE Employee_Portal SHALL redirect the User to the login page

### Requirement 2: Xem Thông Tin Cá Nhân

**User Story:** Là một nhân viên hoặc quản trị viên, tôi muốn tra cứu thông tin hồ sơ nhân viên bao gồm mã nhân viên, email, số điện thoại, khối chuyên môn và thông tin ngân hàng, để kiểm tra và quản lý dữ liệu nhân sự.

#### Acceptance Criteria

1. WHEN a User with EMPLOYEE or TEAM_LEAD role accesses the personal profile section, THE Employee_Portal SHALL display ONLY that User's own full name, email, employee ID, role, and department
2. WHEN a User with ADMIN role accesses the profile section, THE Employee_Portal SHALL allow the User to select and view profile information of ANY employee in the system
3. WHEN a User with EMPLOYEE or TEAM_LEAD role views personal profile, THE Employee_Portal SHALL display ONLY their own contact phone number if provided
4. WHEN a User with ADMIN role views an employee profile, THE Employee_Portal SHALL display that employee's contact phone number if provided
5. WHEN a User with EMPLOYEE or TEAM_LEAD role views personal profile, THE Employee_Portal SHALL display ONLY their own bank account information including bank name, account number, and account holder name
6. WHEN a User with ADMIN role views an employee profile, THE Employee_Portal SHALL display that employee's bank account information
7. WHEN a User with EMPLOYEE or TEAM_LEAD role views personal profile, THE Employee_Portal SHALL display ONLY their own bank QR code image and avatar image if uploaded
8. WHEN a User with ADMIN role views an employee profile, THE Employee_Portal SHALL display that employee's bank QR code image and avatar image if uploaded
9. WHEN bank account information is not provided for any profile, THE Employee_Portal SHALL display a prompt message indicating missing information

### Requirement 3: Cập Nhật Thông Tin Cá Nhân

**User Story:** Là một nhân viên hoặc quản trị viên, tôi muốn cập nhật thông tin nhân viên như số điện thoại, thông tin ngân hàng, mã QR chuyển khoản và ảnh đại diện, để đảm bảo thông tin luôn chính xác và thuận tiện cho việc nhận lương.

#### Acceptance Criteria

1. WHEN a User with EMPLOYEE or TEAM_LEAD role clicks the edit button in personal profile, THE Employee_Portal SHALL display an editable form with ONLY their own current information
2. WHEN a User with ADMIN role clicks the edit button, THE Employee_Portal SHALL allow editing of the selected employee's information
3. THE Employee_Portal SHALL allow updating phone number, bank name, bank account number, and account holder name
4. THE Employee_Portal SHALL validate phone number format to be 10 or 11 digits
5. THE Employee_Portal SHALL require bank name, account number, and account holder name to be non-empty strings when updating bank information
6. WHEN a User uploads a QR code image, THE Employee_Portal SHALL compress the image to maximum 400px width at 70% quality
7. WHEN a User uploads an avatar image, THE Employee_Portal SHALL compress the image to maximum 300px width at 70% quality
8. WHEN compressed images still exceed 10MB total size, THE Employee_Portal SHALL apply additional compression at 50% quality
9. WHEN a User submits valid updated information, THE Employee_Portal SHALL save the changes and display a success confirmation
10. WHEN image upload exceeds server size limit, THE Employee_Portal SHALL display an error message indicating file size is too large
11. WHEN a User with EMPLOYEE or TEAM_LEAD role attempts to update another employee's profile via API, THE Employee_Portal SHALL reject the request with 403 Forbidden error

### Requirement 4: Đổi Mật Khẩu Tài Khoản

**User Story:** Là một nhân viên, tôi muốn tự thay đổi mật khẩu tài khoản cá nhân, để bảo vệ tài khoản của mình và nâng cao tính bảo mật.

#### Acceptance Criteria

1. WHEN a User accesses the password change function, THE Employee_Portal SHALL require the User to provide current password, new password, and password confirmation
2. THE Employee_Portal SHALL validate that the current password matches the stored password hash
3. THE Employee_Portal SHALL validate that new password is at least 8 characters long
4. THE Employee_Portal SHALL validate that new password matches password confirmation
5. WHEN password validation passes, THE Authentication_System SHALL hash the new password using bcrypt and update the User record
6. WHEN password change succeeds, THE Employee_Portal SHALL display a success message and invalidate the current session token
7. WHEN current password is incorrect, THE Employee_Portal SHALL reject the change and display an error message

### Requirement 5: Theo Dõi Danh Sách Job Tham Gia

**User Story:** Là một nhân viên hoặc quản trị viên, tôi muốn xem danh sách chi tiết các Job (sự kiện/dự án) được phân công theo ngày/tháng, để nắm rõ lịch làm việc và nhiệm vụ.

#### Acceptance Criteria

1. WHEN a User with EMPLOYEE or TEAM_LEAD role accesses the job list section, THE Employee_Portal SHALL display ONLY Job_Assignments where that User is assigned
2. WHEN a User with ADMIN role accesses the job list section, THE Employee_Portal SHALL allow filtering and viewing Job_Assignments of ANY employee or ALL employees
3. THE Employee_Portal SHALL display for each Job: job title, date, location, shift time, and assignment status
4. THE Employee_Portal SHALL sort jobs by date in descending order with most recent jobs first
5. THE Employee_Portal SHALL allow filtering jobs by month and year
6. WHEN a User with EMPLOYEE or TEAM_LEAD role selects a month and year, THE Employee_Portal SHALL display only jobs where that User participated within the period
7. WHEN a User with ADMIN role selects a month and year, THE Employee_Portal SHALL display jobs based on the selected employee filter (specific employee or all employees)
8. THE Employee_Portal SHALL display the total count of jobs in the filtered result set

### Requirement 6: Xem Vai Trò và Mức Đơn Giá Riêng Cho Từng Job

**User Story:** Là một nhân viên hoặc quản trị viên, tôi muốn xem rõ vai trò/nhiệm vụ trong từng Job cụ thể, số ca/buổi thực hiện và mức đơn giá thù lao, để hiểu rõ công việc và mức thu nhập tương ứng.

#### Acceptance Criteria

1. FOR EACH Job_Assignment in the displayed job list, THE Employee_Portal SHALL display the assigned role and role title
2. WHEN a User with EMPLOYEE or TEAM_LEAD role views a Job, THE Employee_Portal SHALL display ONLY that User's Daily_Pay amount for their specific assignment
3. WHEN a User with ADMIN role views a Job with multiple assignments, THE Employee_Portal SHALL display Daily_Pay amounts for ALL assigned employees
4. THE Employee_Portal SHALL display the shift time or work duration for each Job_Assignment
5. THE Employee_Portal SHALL display the approval status of each Job_Assignment as a status tag
6. WHEN a Job_Assignment status is APPROVED, THE Employee_Portal SHALL highlight the Daily_Pay with success styling
7. WHEN a Job_Assignment status is PENDING, THE Employee_Portal SHALL display a pending indicator

### Requirement 7: Theo Dõi Tổng Tiền Công Tích Lũy Theo Kỳ

**User Story:** Là một nhân viên hoặc quản trị viên, tôi muốn xem tổng tiền công tích lũy theo từng kỳ (tháng/quý) bao gồm lương cứng, thù lao Job và các khoản chi khác, để nắm rõ tổng thu nhập dự kiến trong kỳ đó.

#### Acceptance Criteria

1. WHEN a User with EMPLOYEE or TEAM_LEAD role accesses the salary overview section, THE Employee_Portal SHALL display ONLY that User's own Fixed_Salary for the current period
2. WHEN a User with ADMIN role accesses the salary overview section, THE Employee_Portal SHALL display Fixed_Salary for the selected employee or aggregated data for all employees
3. WHEN a User with EMPLOYEE or TEAM_LEAD role views salary overview, THE Employee_Portal SHALL calculate total Variable_Pay by summing ONLY that User's APPROVED Job_Assignment Daily_Pay amounts
4. WHEN a User with ADMIN role views salary overview, THE Employee_Portal SHALL calculate Variable_Pay based on the selected employee filter
5. WHEN a User with EMPLOYEE or TEAM_LEAD role views salary overview, THE Employee_Portal SHALL display total Direct_Payout amounts allocated ONLY to that User
6. WHEN a User with ADMIN role views salary overview, THE Employee_Portal SHALL display Direct_Payout amounts based on the selected employee filter
7. THE Employee_Portal SHALL calculate total expected salary as the sum of Fixed_Salary, Variable_Pay, and Direct_Payout
8. THE Employee_Portal SHALL display the payout source information indicating who will transfer the salary
9. THE Employee_Portal SHALL display the count of work days based on number of approved Job_Assignments
10. WHEN Fixed_Salary is zero, THE Employee_Portal SHALL display it as zero VND without hiding the field

### Requirement 8: Tra Cứu Lịch Sử Chấm Công Chi Tiết

**User Story:** Là một nhân viên hoặc quản trị viên, tôi muốn tra cứu chi tiết lịch sử các Job đã hoàn thành và số tiền công thực nhận trong các kỳ trước, để theo dõi quá trình làm việc và đối chiếu với khoản thanh toán thực tế.

#### Acceptance Criteria

1. WHEN a User with EMPLOYEE or TEAM_LEAD role requests historical payroll data, THE Employee_Portal SHALL allow selection of past Salary_Periods by month and year for ONLY that User's own data
2. WHEN a User with ADMIN role requests historical payroll data, THE Employee_Portal SHALL allow selection of past Salary_Periods and filtering by ANY employee or ALL employees
3. FOR EACH selected past period with EMPLOYEE or TEAM_LEAD role, THE Employee_Portal SHALL display ONLY that User's completed jobs with dates, roles, and Daily_Pay amounts
4. FOR EACH selected past period with ADMIN role, THE Employee_Portal SHALL display completed jobs based on the selected employee filter
5. WHEN a User with EMPLOYEE or TEAM_LEAD role views past period, THE Employee_Portal SHALL display ONLY that User's total Variable_Pay earned
6. WHEN a User with ADMIN role views past period, THE Employee_Portal SHALL display Variable_Pay based on the selected employee filter or aggregated totals
7. THE Employee_Portal SHALL display Fixed_Salary and Direct_Payout amounts for the relevant employee(s) in each past period
8. THE Employee_Portal SHALL display the approval status and approval date of each past Salary_Period
9. THE Employee_Portal SHALL display whether each past period has been marked as paid
10. WHEN a Salary_Period is locked, THE Employee_Portal SHALL indicate that the period is finalized and no longer editable

### Requirement 9: Hiển Thị Trạng Thái Phê Duyệt Bảng Công

**User Story:** Là một nhân viên hoặc quản trị viên, tôi muốn biết trạng thái phê duyệt của từng bản ghi chấm công và kỳ lương, để hiểu liệu tiền công đã được xác nhận và sẵn sàng thanh toán hay chưa.

#### Acceptance Criteria

1. FOR EACH Job_Assignment in the system, THE Employee_Portal SHALL display the approval status as one of: PENDING, APPROVED, or REJECTED
2. FOR EACH Salary_Period in the system, THE Employee_Portal SHALL display the period status as one of: DRAFT, IN_REVIEW, APPROVED, or PAID
3. WHEN calculating Variable_Pay for any User, THE Employee_Portal SHALL include a Job_Assignment's Daily_Pay ONLY IF its status is APPROVED
4. WHEN calculating Variable_Pay for any User, THE Employee_Portal SHALL exclude Job_Assignment Daily_Pay IF its status is PENDING or REJECTED
5. WHEN a Salary_Period status is DRAFT or IN_REVIEW, THE Employee_Portal SHALL indicate that figures are preliminary and subject to change
6. WHEN a Salary_Period status is APPROVED, THE Employee_Portal SHALL indicate that figures are confirmed and ready for payment
7. WHEN a Salary_Period status is PAID, THE Employee_Portal SHALL indicate that payment has been completed for that period

### Requirement 10: Bảo Mật và Phân Quyền Dựa Trên Vai Trò

**User Story:** Là một người dùng hệ thống, tôi muốn đảm bảo rằng hệ thống kiểm soát quyền truy cập nghiêm ngặt dựa trên vai trò của tôi, để bảo vệ quyền riêng tư và tính bảo mật của thông tin nhạy cảm.

#### Acceptance Criteria

1. WHEN a User with EMPLOYEE or TEAM_LEAD role is authenticated, THE Employee_Portal SHALL enforce that User can ONLY access their OWN personal information and payroll data
2. WHEN a User with ADMIN role is authenticated, THE Employee_Portal SHALL allow that User to access and manage personal information and payroll data of ANY employee in the system
3. WHEN a User with EMPLOYEE or TEAM_LEAD role attempts to access another User's data via API endpoint or URL parameter, THE Employee_Portal SHALL reject the request with 403 Forbidden authorization error
4. WHEN a User with ADMIN role requests data, THE Employee_Portal SHALL validate the role from JWT token and grant access to all employee data
5. THE Employee_Portal SHALL validate JWT token on every API request and extract User identity and role from token claims
6. WHEN a JWT token is missing or invalid, THE Employee_Portal SHALL return 401 Unauthorized error
7. THE Employee_Portal SHALL not expose password hashes or sensitive security information in API responses
8. THE Employee_Portal SHALL log all access attempts to personal profile and payroll data for audit purposes with User identity, role, and timestamp
9. THE Employee_Portal SHALL verify User_Role on EVERY data access operation to enforce role-based authorization
10. WHEN checking authorization for data access, THE Employee_Portal SHALL use the role field from the JWT token claims, not from request parameters

