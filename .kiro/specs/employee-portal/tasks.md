# Implementation Plan: Employee Portal

## Overview

Employee Portal được triển khai với kiến trúc phân quyền dựa trên vai trò (Role-Based Access Control), phân biệt rõ ràng giữa ADMIN (truy cập toàn bộ dữ liệu) và EMPLOYEE/TEAM_LEAD (chỉ truy cập dữ liệu cá nhân). Backend sử dụng NestJS với JWT authentication và role-based guards, frontend sử dụng React với conditional rendering theo role. Database sử dụng Prisma ORM với SQLite.

Chiến lược triển khai ưu tiên: Authentication & Authorization trước → Profile Management → Job/Salary Tracking → Testing.

## Tasks

- [x] 1. Thiết lập Authentication và Authorization Infrastructure
  - [x] 1.1 Cập nhật Auth Module với JWT payload chứa role claim
    - Sửa `JwtStrategy` trong `server/src/auth/jwt.strategy.ts` để extract role từ JWT token
    - Cập nhật `AuthService.login()` trong `server/src/auth/auth.service.ts` để include role, name trong JWT payload
    - Đảm bảo JWT token expires sau 24 giờ
    - _Requirements: 1.4, 1.5_

  - [ ]* 1.2 Write property test for JWT token contains user identity (Property 4)
    - **Property 4: JWT Token Contains User Identity**
    - **Validates: Requirements 1.4**
    - Test với fast-check: generate random user, tạo JWT token, verify token chứa đầy đủ userId, email, role, name

  - [ ]* 1.3 Write property test for token expiration (Property 5)
    - **Property 5: Token Expiration After 24 Hours**
    - **Validates: Requirements 1.5**
    - Test với fast-check: generate JWT token, mock time travel 24+ hours, verify token bị reject

  - [x] 1.4 Implement RolesGuard với role validation
    - Cập nhật `RolesGuard` trong `server/src/auth/roles.guard.ts`
    - Extract user.role từ JWT token trong request
    - Check user.role against @Roles() decorator requirements
    - Return 403 Forbidden nếu role không match
    - _Requirements: 10.3, 10.4, 10.9_

  - [ ]* 1.5 Write property test for role-based authorization (Property 47, 48)
    - **Property 47: Non-Admin Authorization Enforcement**
    - **Property 48: Admin Unrestricted Access**
    - **Validates: Requirements 10.1, 10.2, 10.3, 10.4**
    - Test với fast-check: generate random users với roles khác nhau, verify ADMIN access all data, EMPLOYEE/TEAM_LEAD bị block 403 khi access data khác

- [x] 2. Implement Personal Profile Management Endpoints
  - [x] 2.1 Create GET /api/auth/users/:userId endpoint với role filtering
    - Implement controller method trong `server/src/auth/auth.controller.ts`
    - Apply @UseGuards(JwtAuthGuard, RolesGuard) và @Roles(['ADMIN', 'EMPLOYEE', 'TEAM_LEAD'])
    - Nếu user.role !== 'ADMIN' và userId !== user.id từ token, return 403
    - Nếu ADMIN hoặc userId === user.id, return user profile (exclude password)
    - Include: id, name, email, role, department, phone, baseSalary, bankNumber, bankName, bankHolder, avatarUrl, bankQRCode
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8_

  - [ ]* 2.2 Write property test for non-admin profile access (Property 6)
    - **Property 6: Non-Admin Users Access Only Own Profile**
    - **Validates: Requirements 2.1, 2.3, 2.5, 2.7**
    - Test với fast-check: generate EMPLOYEE/TEAM_LEAD user, attempt access other userId, verify 403

  - [ ]* 2.3 Write property test for admin profile access (Property 7)
    - **Property 7: Admin Users Access Any Profile**
    - **Validates: Requirements 2.2, 2.4, 2.6, 2.8**
    - Test với fast-check: generate ADMIN user, access random userIds, verify 200 và data correct

  - [x] 2.4 Create PATCH /api/auth/users/:userId endpoint với validation
    - Implement update method trong `server/src/auth/auth.controller.ts`
    - Apply same guards: JwtAuthGuard, RolesGuard
    - Validate: phone (10-11 digits), bank fields required if updating bank info
    - Nếu user.role !== 'ADMIN' và userId !== user.id, return 403
    - Update: phone, bankNumber, bankName, bankHolder, avatarUrl, bankQRCode
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.9, 3.11_

  - [ ]* 2.5 Write property test for profile update authorization (Property 9, 10)
    - **Property 9: Non-Admin Users Update Only Own Profile**
    - **Property 10: Admin Users Update Any Profile**
    - **Validates: Requirements 3.1, 3.2, 3.11**
    - Test với fast-check: generate users với roles khác nhau, attempt update, verify authorization rules

  - [ ]* 2.6 Write unit tests for profile update validation
    - Test phone format validation (10-11 digits)
    - Test bank info required fields validation
    - Test successful update persists changes
    - _Requirements: 3.4, 3.5_

- [ ] 3. Checkpoint - Ensure authentication and profile tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 4. Implement Image Upload với Compression
  - [x] 4.1 Create image compression utility trên frontend
    - Tạo function `compressImage(file: File, maxWidth: number, quality: number): Promise<string>`
    - Sử dụng Canvas API để resize và compress
    - Avatar: max 300px width, 70% quality
    - QR Code: max 400px width, 70% quality
    - Additional 50% compression nếu total size > 10MB
    - File location: `client/src/utils/imageCompression.ts` (create new file)
    - _Requirements: 3.6, 3.7, 3.8_

  - [ ]* 4.2 Write property test for image compression (Property 14, 15, 16)
    - **Property 14: QR Code Image Compression**
    - **Property 15: Avatar Image Compression**
    - **Property 16: Additional Compression for Large Images**
    - **Validates: Requirements 3.6, 3.7, 3.8**
    - Test với fast-check: generate random image sizes, verify compression reduces size appropriately

  - [x] 4.3 Update Profile Update API để handle oversized uploads
    - Backend validation: check total payload size
    - Return 413 Payload Too Large nếu quá limit
    - _Requirements: 3.10_

  - [ ]* 4.4 Write property test for oversized upload rejection (Property 17)
    - **Property 17: Oversized Upload Rejection**
    - **Validates: Requirements 3.10**
    - Test với fast-check: generate payloads quá limit, verify 413 error

- [x] 5. Implement Password Change Functionality
  - [x] 5.1 Create POST /api/auth/change-password endpoint
    - Implement trong `server/src/auth/auth.controller.ts`
    - Apply @UseGuards(JwtAuthGuard)
    - Request body: { currentPassword, newPassword, passwordConfirmation }
    - Validate: all fields required, newPassword >= 8 chars, passwords match
    - Verify currentPassword với bcrypt.compare
    - Hash newPassword với bcrypt (min 10 rounds)
    - Update user password trong database
    - Invalidate current JWT token (future: implement token blacklist)
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_

  - [ ]* 5.2 Write property test for password change validation (Property 18-23)
    - **Property 18: Password Change Requires All Fields**
    - **Property 19: Current Password Must Be Correct**
    - **Property 20: New Password Minimum Length**
    - **Property 21: Password Confirmation Must Match**
    - **Property 22: Password Change Updates Hash**
    - **Property 23: Password Change Invalidates Session**
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7**
    - Test với fast-check: generate random password change requests, verify all validation rules

- [ ] 6. Checkpoint - Ensure profile and password features work correctly
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Implement Job Assignment Tracking với Role-Based Filtering
  - [x] 7.1 Create GET /api/jobs endpoint với role filtering
    - Implement trong `server/src/jobs/jobs.controller.ts`
    - Apply @UseGuards(JwtAuthGuard, RolesGuard) và @Roles(['ADMIN', 'EMPLOYEE', 'TEAM_LEAD'])
    - Query params: month, year, userId (optional, ADMIN only)
    - Nếu user.role !== 'ADMIN': filter jobs where assignments.some({ userId: user.id })
    - Nếu user.role === 'ADMIN': allow filter by userId param or return all
    - Sort by date descending
    - Include: job title, date, location, shiftTime, status, assignments
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7_

  - [ ]* 7.2 Write property test for job filtering by role (Property 24, 25)
    - **Property 24: Non-Admin Users See Only Own Jobs**
    - **Property 25: Admin Users Access All Jobs with Filtering**
    - **Validates: Requirements 5.1, 5.2, 5.6, 5.7**
    - Test với fast-check: generate jobs với assignments random, verify EMPLOYEE chỉ thấy own jobs, ADMIN thấy all

  - [ ]* 7.3 Write unit tests for job list features
    - Test job response contains required fields (Property 26)
    - Test jobs sorted by date descending (Property 27)
    - Test date filtering by month/year (Property 28)
    - Test job count matches results (Property 29)
    - _Requirements: 5.3, 5.4, 5.5, 5.8_

  - [x] 7.4 Implement JobAssignment filtering trong job response
    - Nếu user.role !== 'ADMIN': chỉ include assignments where userId === user.id
    - Nếu user.role === 'ADMIN': include all assignments
    - Assignment fields: role, roleTitle, dailyPay, status
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [ ]* 7.5 Write property test for assignment pay visibility (Property 31, 32)
    - **Property 31: Non-Admin Users See Only Own Pay**
    - **Property 32: Admin Users See All Assignments and Pay**
    - **Validates: Requirements 6.2, 6.3**
    - Test với fast-check: generate jobs with multiple assignments, verify pay visibility by role

- [x] 8. Implement Salary Overview với Role-Based Aggregation
  - [x] 8.1 Create GET /api/payroll/matrix endpoint với filtering
    - Implement trong `server/src/payroll/payroll.controller.ts`
    - Apply @UseGuards(JwtAuthGuard, RolesGuard)
    - Query params: month, year, userId (optional, ADMIN only)
    - Nếu user.role !== 'ADMIN': chỉ calculate cho user.id từ token
    - Nếu user.role === 'ADMIN': allow filter by userId or calculate for all active users
    - Return: MatrixRow[] với fixedSalary, totalWorkDays, totalVariablePay, totalDirectPayout, totalSalary
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

  - [x] 8.2 Implement salary calculation logic trong PayrollService
    - Calculate fixedSalary từ user.baseSalary
    - Calculate variablePay: sum of APPROVED job assignments' dailyPay
    - Calculate directPayout: sum of DirectPayout amounts trong period
    - Calculate totalSalary = fixedSalary + variablePay + directPayout
    - Count workDays: unique dates với approved assignments
    - Include payoutSource field
    - _Requirements: 7.7, 7.8, 7.9, 9.3, 9.4_

  - [ ]* 8.3 Write property test for salary overview filtering (Property 33, 34)
    - **Property 33: Non-Admin Salary Overview Shows Own Data Only**
    - **Property 34: Admin Salary Overview Respects Employee Filter**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 7.6**
    - Test với fast-check: generate users và salary data, verify filtering by role

  - [ ]* 8.4 Write property test for salary arithmetic (Property 35)
    - **Property 35: Total Salary Arithmetic**
    - **Validates: Requirements 7.7**
    - Test với fast-check: generate random salary components, verify totalSalary = sum

  - [ ]* 8.5 Write property test for work days count (Property 37)
    - **Property 37: Work Days Count Based on Approved Assignments**
    - **Validates: Requirements 7.9**
    - Test với fast-check: generate assignments with various statuses, verify workDays count

  - [ ]* 8.6 Write property test for approved assignments only (Property 46)
    - **Property 46: Variable Pay Includes Only Approved Assignments**
    - **Validates: Requirements 9.3, 9.4**
    - Test với fast-check: generate assignments with PENDING/APPROVED/REJECTED statuses, verify only APPROVED counted

- [ ] 9. Checkpoint - Ensure job and salary features work correctly
  - Ensure all tests pass, ask the user if questions arise.

- [ ] 10. Implement Historical Payroll Query
  - [x] 10.1 Enhance GET /api/payroll/matrix để support historical periods
    - Extend existing endpoint để work với any month/year (past or current)
    - Maintain same role-based filtering logic
    - Return salary period status, approvedAt, isLocked fields
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [x] 10.2 Add period status information to response
    - Include SalaryPeriod.status (DRAFT, IN_REVIEW, APPROVED, PAID)
    - Include SalaryPeriod.approvedAt timestamp
    - Include SalaryPeriod.isLocked flag
    - _Requirements: 8.8, 8.9, 8.10, 9.2_

  - [ ]* 10.3 Write property test for historical payroll filtering (Property 38, 39)
    - **Property 38: Historical Payroll Filtered by Role**
    - **Property 39: Admin Historical Payroll with Filtering**
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5, 8.6**
    - Test với fast-check: generate past periods, verify role-based access

  - [ ]* 10.4 Write unit tests for period status fields
    - Test period includes all salary components (Property 41)
    - Test period shows approval status (Property 41)
    - Test period shows payment status (Property 42)
    - Test locked period indicator (Property 43)
    - _Requirements: 8.7, 8.8, 8.9, 8.10_

- [x] 11. Implement Audit Logging for Security
  - [x] 11.1 Create audit logging service
    - Implement `AuditService.log()` trong `server/src/audit/audit.service.ts`
    - Log entry fields: action, entity, entityId, userId, userName, role, details, createdAt
    - Actions: VIEW_PROFILE, VIEW_PAYROLL, UPDATE_PROFILE, CHANGE_PASSWORD, etc.
    - _Requirements: 10.8_

  - [x] 11.2 Add audit logging to profile and payroll endpoints
    - Log trong AuthController.getUser(), updateUser()
    - Log trong PayrollController.getMatrix()
    - Log trong AuthController.changePassword()
    - Include requestUser.id, requestUser.role, action details
    - _Requirements: 10.8_

  - [ ]* 11.3 Write property test for audit logging (Property 51)
    - **Property 51: Audit Logging for Data Access**
    - **Validates: Requirements 10.8**
    - Test với fast-check: perform random data access actions, verify audit logs created with correct fields

- [x] 12. Implement Assignment and Period Status Validation
  - [x] 12.1 Add status validation to JobAssignment và SalaryPeriod
    - Validate JobAssignment.status in ['PENDING', 'APPROVED', 'REJECTED']
    - Validate SalaryPeriod.status in ['DRAFT', 'IN_REVIEW', 'APPROVED', 'PAID']
    - Add validation in Prisma schema or application layer
    - _Requirements: 9.1, 9.2_

  - [ ]* 12.2 Write property tests for status values (Property 44, 45)
    - **Property 44: Assignment Status Valid Values**
    - **Property 45: Period Status Valid Values**
    - **Validates: Requirements 9.1, 9.2**
    - Test với fast-check: generate random status values, verify only valid ones accepted

- [ ] 13. Frontend: Implement EmployeePortal Component với Role-Based UI
  - [ ] 13.1 Update EmployeePortal component với role-aware rendering
    - File: `client/src/components/EmployeePortal.tsx`
    - Accept currentUser prop với role property
    - Nếu role === 'ADMIN': hiển thị employee selector dropdown
    - Nếu role !== 'ADMIN': hide selector, chỉ hiển thị personal data
    - _Requirements: 2.1, 2.2, 5.1, 5.2, 7.1, 7.2_

  - [ ] 13.2 Implement PersonalInfoCard component
    - Display: name, email, role, department, phone, bank info
    - Show "missing info" prompt nếu bank fields empty (Property 8)
    - Editable form cho update profile
    - _Requirements: 2.1-2.9, 3.1-3.11_

  - [ ] 13.3 Implement SalaryOverview component
    - Display: fixedSalary, variablePay, directPayout, totalSalary
    - Display: workDays count, payoutSource
    - Filter by month/year
    - _Requirements: 7.1-7.9_

  - [ ] 13.4 Implement JobsTable component
    - Display job list với filtering by month/year
    - Show: title, date, location, shiftTime, assignment role, dailyPay, status
    - Nếu ADMIN: show all assignments, nếu EMPLOYEE: show only own
    - _Requirements: 5.1-5.8, 6.1-6.5_

- [ ] 14. Frontend: Implement API Service Layer với JWT Token
  - [ ] 14.1 Create authenticated API utilities
    - File: `client/src/services/api.ts` (enhance existing)
    - Function `getAuthHeaders()` để include JWT token from localStorage
    - Handle 401 Unauthorized: redirect to login, clear token
    - Handle 403 Forbidden: display error message
    - _Requirements: 10.5, 10.6_

  - [ ] 14.2 Implement profile API calls
    - `profileApi.get(userId)`: GET /api/auth/users/:userId
    - `profileApi.update(userId, data)`: PATCH /api/auth/users/:userId
    - Include image compression before upload
    - Handle 413 Payload Too Large error
    - _Requirements: 2.1-2.9, 3.1-3.11_

  - [ ] 14.3 Implement job and payroll API calls
    - `jobsApi.getList(month, year, userId?)`: GET /api/jobs
    - `payrollApi.getMatrix(month, year, userId?)`: GET /api/payroll/matrix
    - _Requirements: 5.1-5.8, 7.1-7.9, 8.1-8.10_

  - [ ] 14.4 Implement password change API call
    - `authApi.changePassword(currentPassword, newPassword, passwordConfirmation)`: POST /api/auth/change-password
    - Handle success: logout user, redirect to login with message
    - _Requirements: 4.1-4.7_

- [ ] 15. Frontend: Implement Password Change UI
  - [ ] 15.1 Create PasswordChangeModal component
    - Form fields: currentPassword, newPassword, passwordConfirmation
    - Client-side validation: all required, newPassword >= 8 chars, passwords match
    - Call authApi.changePassword()
    - On success: show message, logout, redirect to login
    - On error: display validation errors
    - _Requirements: 4.1-4.7_

- [x] 16. Backend: Implement Error Handling Middleware
  - [x] 16.1 Create global exception filter
    - Handle 401, 403, 400, 404, 409, 413, 500 errors
    - Return consistent error response format with statusCode, message, error
    - Log errors server-side với stack traces
    - Sanitize sensitive info from error responses
    - _Requirements: 10.7_

  - [ ]* 16.2 Write property test for password exposure prevention (Property 50)
    - **Property 50: No Password Exposure**
    - **Validates: Requirements 10.7**
    - Test với fast-check: call various endpoints, verify password field never in response

- [x] 17. Backend: Implement JWT Token Validation on All Protected Endpoints
  - [x] 17.1 Apply JwtAuthGuard to all protected controllers
    - AuthController: @UseGuards(JwtAuthGuard) on user endpoints
    - JobsController: @UseGuards(JwtAuthGuard) on all endpoints
    - PayrollController: @UseGuards(JwtAuthGuard) on all endpoints
    - DevicesController: @UseGuards(JwtAuthGuard) on all endpoints
    - _Requirements: 10.5, 10.6_

  - [ ]* 17.2 Write property test for JWT requirement (Property 49)
    - **Property 49: JWT Required on All Requests**
    - **Validates: Requirements 10.5, 10.6**
    - Test với fast-check: call protected endpoints without token hoặc invalid token, verify 401

  - [ ]* 17.3 Write property test for role from JWT only (Property 52)
    - **Property 52: Role from JWT Token Only**
    - **Validates: Requirements 10.10**
    - Test với fast-check: attempt to pass role in request params/body, verify system ignores and uses JWT role

- [ ] 18. Backend: Implement Authentication Property Tests
  - [ ]* 18.1 Write property test for valid credentials (Property 1)
    - **Property 1: Valid Credentials Grant Access**
    - **Validates: Requirements 1.1**
    - Test với fast-check: generate valid user credentials, verify authentication succeeds

  - [ ]* 18.2 Write property test for invalid credentials (Property 2)
    - **Property 2: Invalid Credentials Rejected**
    - **Validates: Requirements 1.2**
    - Test với fast-check: generate invalid credentials, verify authentication fails

  - [ ]* 18.3 Write property test for password hashing (Property 3)
    - **Property 3: Password Hashing with bcrypt**
    - **Validates: Requirements 1.3**
    - Test với fast-check: create users, verify passwords stored as bcrypt hashes with 10+ rounds

- [ ] 19. Backend: Implement Profile Property Tests
  - [ ]* 19.1 Write property test for missing bank info prompt (Property 8)
    - **Property 8: Missing Bank Info Shows Prompt**
    - **Validates: Requirements 2.9**
    - Test với fast-check: generate users with/without bank info, verify prompt indicator

  - [ ]* 19.2 Write property test for profile update persistence (Property 11)
    - **Property 11: Profile Update Persists Changes**
    - **Validates: Requirements 3.3, 3.9**
    - Test với fast-check: update profile with random valid data, query again, verify changes persisted

  - [ ]* 19.3 Write property test for phone validation (Property 12)
    - **Property 12: Phone Number Format Validation**
    - **Validates: Requirements 3.4**
    - Test với fast-check: generate various phone formats, verify only 10-11 digits accepted

  - [ ]* 19.4 Write property test for bank info required fields (Property 13)
    - **Property 13: Bank Info Required Fields**
    - **Validates: Requirements 3.5**
    - Test với fast-check: attempt updates with missing bank fields, verify rejection

- [ ] 20. Backend: Implement Job Assignment Property Tests
  - [ ]* 20.1 Write property test for job response fields (Property 26)
    - **Property 26: Job Response Contains Required Fields**
    - **Validates: Requirements 5.3**
    - Test với fast-check: query jobs, verify all required fields present

  - [ ]* 20.2 Write property test for job sorting (Property 27)
    - **Property 27: Jobs Sorted by Date Descending**
    - **Validates: Requirements 5.4**
    - Test với fast-check: generate random job dates, verify response sorted descending

  - [ ]* 20.3 Write property test for date filtering (Property 28)
    - **Property 28: Job Date Filtering**
    - **Validates: Requirements 5.5**
    - Test với fast-check: query with month/year, verify all returned jobs in range

  - [ ]* 20.4 Write property test for job count (Property 29)
    - **Property 29: Job Count Matches Results**
    - **Validates: Requirements 5.8**
    - Test với fast-check: query jobs, verify count field equals array length

  - [ ]* 20.5 Write property test for assignment fields (Property 30)
    - **Property 30: Assignment Contains Role and Daily Pay**
    - **Validates: Requirements 6.1, 6.4, 6.5**
    - Test với fast-check: query jobs with assignments, verify required fields present

- [ ] 21. Backend: Implement Salary Property Tests
  - [ ]* 21.1 Write property test for payout source (Property 36)
    - **Property 36: Salary Overview Includes Payout Source**
    - **Validates: Requirements 7.8**
    - Test với fast-check: query salary overview, verify payoutSource field present

  - [ ]* 21.2 Write property test for historical period components (Property 40)
    - **Property 40: Historical Period Includes All Salary Components**
    - **Validates: Requirements 8.7**
    - Test với fast-check: query historical periods, verify fixedSalary, variablePay, directPayout all present

  - [ ]* 21.3 Write property test for approval status (Property 41)
    - **Property 41: Historical Period Shows Approval Status**
    - **Validates: Requirements 8.8**
    - Test với fast-check: query periods, verify status and approvedAt fields present

  - [ ]* 21.4 Write property test for payment status (Property 42)
    - **Property 42: Historical Period Shows Payment Status**
    - **Validates: Requirements 8.9**
    - Test với fast-check: query periods, verify payment status indicated

  - [ ]* 21.5 Write property test for locked periods (Property 43)
    - **Property 43: Locked Period Indicator**
    - **Validates: Requirements 8.10**
    - Test với fast-check: query locked periods, verify isLocked flag present

- [ ] 22. Final Integration Testing và Wiring
  - [ ] 22.1 Test end-to-end authentication flow
    - Test: login → receive JWT → access protected endpoints → token expires → 401
    - Test: login → change password → old token invalid → login with new password
    - _Requirements: 1.1-1.6, 4.1-4.7_

  - [ ] 22.2 Test end-to-end role-based access flows
    - Test EMPLOYEE flow: login → view own profile → view own jobs → view own salary → attempt other user 403
    - Test ADMIN flow: login → select any employee → view their profile → view their jobs/salary
    - _Requirements: 2.1-2.9, 5.1-5.8, 7.1-7.9, 10.1-10.10_

  - [ ] 22.3 Test profile management flow
    - Test: view profile → update phone/bank info → upload avatar/QR → verify changes saved
    - Test: upload oversized image → receive 413 error → compress → upload success
    - _Requirements: 3.1-3.11_

  - [ ] 22.4 Test salary calculation accuracy
    - Create test data: users with fixed salary, job assignments (APPROVED/PENDING/REJECTED), direct payouts
    - Query salary overview, verify arithmetic correct: totalSalary = fixed + variable + direct
    - Verify only APPROVED assignments counted in variablePay
    - _Requirements: 7.7, 9.3, 9.4_

  - [ ] 22.5 Test audit logging functionality
    - Perform various actions: view profile, view payroll, update profile, change password
    - Query audit logs, verify all actions logged with correct userId, role, timestamp
    - _Requirements: 10.8_

  - [ ]* 22.6 Write integration tests for all critical user journeys
    - Test complete workflows from login to data access
    - Test error scenarios: invalid credentials, unauthorized access, validation failures
    - Test with various user roles and data scenarios

- [ ] 23. Final Checkpoint - Full System Validation
  - Ensure all tests pass (unit tests, property tests, integration tests)
  - Verify all 52 correctness properties validated
  - Verify all requirements covered by implementation
  - Ask the user if questions arise or if additional features needed

## Notes

- Tasks marked with `*` are optional property-based and unit tests that can be skipped for faster MVP
- Each task references specific requirements for traceability
- Property tests use fast-check with minimum 100 iterations each
- Backend implementation uses TypeScript with NestJS, frontend uses React with TypeScript
- Database uses Prisma ORM with SQLite
- JWT tokens contain role claim for role-based authorization
- All protected endpoints require JWT authentication and role validation
- ADMIN role has unrestricted access, EMPLOYEE/TEAM_LEAD roles restricted to own data only
- Checkpoints ensure incremental validation and allow user feedback at key milestones
