# Design Document: Employee Portal

## Overview

Employee Portal là hệ thống cổng thông tin nhân viên cho kênh truyền thông UTH-TV, được thiết kế với kiến trúc phân quyền nghiêm ngặt dựa trên vai trò (Role-Based Access Control). Hệ thống phân biệt rõ ràng giữa hai nhóm người dùng chính:

1. **ADMIN**: Có quyền truy cập toàn bộ dữ liệu của tất cả nhân viên trong tổ chức
2. **EMPLOYEE/TEAM_LEAD**: Chỉ có quyền truy cập và quản lý dữ liệu của chính họ

### Core Capabilities

- **Authentication & Authorization**: Xác thực JWT-based với role claim, session management và password security
- **Role-Based Data Access**: Backend middleware kiểm tra role từ JWT token trên mọi request
- **Personal Profile Management**: Xem và cập nhật thông tin cá nhân (bao gồm avatar, QR code ngân hàng)
- **Job Assignment Tracking**: Theo dõi lịch làm việc và thù lao phát sinh theo từng Job
- **Salary Overview**: Tổng hợp lương cứng, biến động và thưởng theo kỳ
- **Historical Payroll**: Tra cứu lịch sử chấm công và thanh toán các kỳ trước
- **Approval Status Tracking**: Hiển thị trạng thái phê duyệt của Job assignments và Salary periods

### Key Design Decisions

**1. JWT Token với Role Claim**
- JWT payload chứa: user ID, email, role, name
- Backend extract role từ token để enforce authorization
- Token expiration: 24 hours
- Role được validate trên mỗi request, không tin tưởng client-side

**2. Backend Authorization Strategy**
- Guards kiểm tra role từ JWT token
- Decorators `@Roles()` để mark endpoints theo required roles
- Query filtering dựa trên role:
  - ADMIN: không filter, truy cập tất cả
  - EMPLOYEE/TEAM_LEAD: filter theo userId từ token

**3. Frontend Conditional Rendering**
- React components nhận `currentUser` với role property
- UI hiển thị khác nhau dựa trên role:
  - ADMIN: có dropdown/filter chọn nhân viên
  - EMPLOYEE/TEAM_LEAD: chỉ hiển thị dữ liệu cá nhân
- Client-side checks chỉ để UX, security thực sự ở backend

**4. Database Design với User.role Field**
- Prisma schema đã có User model với role field (ADMIN | TEAM_LEAD | EMPLOYEE)
- Role được lưu trực tiếp trong database, không phải derived
- Foreign key relationships cho Job assignments, Salary periods, Device assignments

## Architecture

### System Architecture

```mermaid
graph TB
    Client[React Client<br/>Employee Portal UI]
    Auth[Auth Module<br/>JWT Strategy]
    Guards[Authorization Guards<br/>Roles + JWT]
    API[NestJS API Server]
    Jobs[Jobs Service]
    Payroll[Payroll Service]
    Devices[Devices Service]
    AuditSvc[Audit Service]
    DB[(SQLite Database<br/>Prisma ORM)]
    
    Client -->|HTTP + JWT Token| API
    API --> Auth
    Auth --> Guards
    Guards -->|Validate Role| API
    API --> Jobs
    API --> Payroll
    API --> Devices
    API --> AuditSvc
    Jobs --> DB
    Payroll --> DB
    Devices --> DB
    AuditSvc --> DB
```

### Authentication Flow

```mermaid
sequenceDiagram
    participant User
    participant Client
    participant AuthController
    participant AuthService
    participant JwtService
    participant DB
    
    User->>Client: Enter email + password
    Client->>AuthController: POST /auth/login
    AuthController->>AuthService: validateUser(email, password)
    AuthService->>DB: Find user by email
    DB-->>AuthService: User record
    AuthService->>AuthService: bcrypt.compare(password, hash)
    AuthService-->>AuthController: User object
    AuthController->>JwtService: sign({email, sub, role, name})
    JwtService-->>AuthController: JWT token
    AuthController-->>Client: {access_token, user}
    Client->>Client: Store token in localStorage
    Client-->>User: Redirect to Portal
```

### Authorization Flow (Role-Based Data Access)

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant JwtGuard
    participant RolesGuard
    participant Service
    participant DB
    
    Client->>API: GET /api/payroll/matrix?month=9&year=2026<br/>Header: Authorization Bearer TOKEN
    API->>JwtGuard: Validate JWT
    JwtGuard->>JwtGuard: Extract {userId, role, email}
    JwtGuard->>API: Attach user to request
    API->>RolesGuard: Check @Roles(['ADMIN', 'EMPLOYEE'])
    RolesGuard->>RolesGuard: user.role in requiredRoles?
    RolesGuard-->>API: Authorized
    API->>Service: getMatrix(month, year, user)
    Service->>Service: if (user.role !== 'ADMIN')<br/>  filter data by userId
    Service->>DB: Query with filters
    DB-->>Service: Filtered data
    Service-->>API: Response data
    API-->>Client: JSON response
```

## Components and Interfaces

### Backend Components

#### 1. Auth Module

**Purpose**: Handle authentication, user management, and JWT token generation

**Key Classes**:
- `AuthService`: Validate credentials, generate JWT tokens, manage users
- `JwtStrategy`: Extract and validate JWT from request headers
- `RolesGuard`: Check user role against endpoint requirements
- `AuthController`: Expose login, user CRUD endpoints

**Interfaces**:
```typescript
interface JwtPayload {
  email: string;
  sub: string;      // userId
  role: string;     // ADMIN | TEAM_LEAD | EMPLOYEE
  name: string;
}

interface LoginResponse {
  access_token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
    department: string;
    baseSalary: number;
    bankNumber?: string;
    bankName?: string;
    bankHolder?: string;
    phone?: string;
    avatarUrl?: string;
    bankQRCode?: string;
  };
}
```

**Authorization Logic**:
```typescript
// RolesGuard implementation
canActivate(context: ExecutionContext): boolean {
  const requiredRoles = this.reflector.get<string[]>('roles', context.getHandler());
  if (!requiredRoles) return true;
  
  const { user } = context.switchToHttp().getRequest();
  if (!user) return false;
  
  return requiredRoles.includes(user.role);
}
```

#### 2. Payroll Module

**Purpose**: Calculate and manage salary data with role-based filtering

**Key Classes**:
- `PayrollService`: Aggregate salary data, calculate matrix
- `PayrollController`: Expose payroll endpoints with role guards

**Role-Based Data Filtering**:
```typescript
async getMatrix(month: number, year: number, requestUser: User) {
  // Get all users if ADMIN, or just current user if EMPLOYEE/TEAM_LEAD
  let usersToProcess: User[];
  
  if (requestUser.role === 'ADMIN') {
    usersToProcess = await this.prisma.user.findMany({ where: { active: true } });
  } else {
    // EMPLOYEE or TEAM_LEAD: only get their own data
    const user = await this.prisma.user.findUnique({ where: { id: requestUser.id } });
    usersToProcess = user ? [user] : [];
  }
  
  // Calculate matrix for filtered users
  const matrixRows = usersToProcess.map(user => {
    // Calculate fixed salary, variable pay, direct payouts for this user
    // ...
  });
  
  return { rows: matrixRows, summary, period };
}
```

**Interfaces**:
```typescript
interface MatrixRow {
  userId: string;
  name: string;
  role: string;
  department: string;
  fixedSalary: number;
  totalWorkDays: number;
  totalVariablePay: number;
  totalDirectPayout: number;
  totalSalary: number;
  payoutSource: string;
  dailyData: Record<number, { amount: number; jobs: any[] }>;
}

interface MatrixResponse {
  period: SalaryPeriod;
  month: number;
  year: number;
  daysInMonth: number;
  rows: MatrixRow[];
  summary: {
    totalFixedSalary: number;
    totalVariableSalary: number;
    totalDirectSalary: number;
    grandTotal: number;
  };
}
```

#### 3. Jobs Module

**Purpose**: Manage job assignments with role-based access control

**Key Classes**:
- `JobsService`: CRUD operations for jobs and assignments
- `JobsController`: Expose job endpoints with role guards

**Role-Based Job Filtering**:
```typescript
async getJobs(params: { month?: number; year?: number; userId?: string }, requestUser: User) {
  const where: any = {};
  
  // Date filtering
  if (params.month && params.year) {
    const monthStr = params.month < 10 ? `0${params.month}` : `${params.month}`;
    where.date = { startsWith: `${params.year}-${monthStr}` };
  }
  
  // Role-based filtering
  if (requestUser.role !== 'ADMIN') {
    // EMPLOYEE/TEAM_LEAD: only jobs where they are assigned
    where.assignments = {
      some: { userId: requestUser.id }
    };
  } else if (params.userId) {
    // ADMIN: can filter by any userId
    where.assignments = {
      some: { userId: params.userId }
    };
  }
  
  return this.prisma.job.findMany({ where, include: { assignments: true } });
}
```

#### 4. Devices Module

**Purpose**: Track device assignments to users

**Role-Based Device Filtering**:
```typescript
async getAssignments(requestUser: User) {
  const where: any = {};
  
  if (requestUser.role !== 'ADMIN') {
    // EMPLOYEE/TEAM_LEAD: only their own assignments
    where.operatorId = requestUser.id;
  }
  
  return this.prisma.deviceAssignment.findMany({ where, include: { device: true, job: true } });
}
```

#### 5. Audit Module

**Purpose**: Log all data access attempts for security audit

**Audit Log Entry**:
```typescript
interface AuditLogEntry {
  action: string;        // 'VIEW_PROFILE', 'VIEW_PAYROLL', 'UPDATE_PROFILE'
  entity: string;        // 'User', 'SalaryPeriod'
  entityId?: string;     // ID of accessed entity
  userId: string;        // Who performed the action
  userName: string;
  role: string;          // Role of the actor
  details?: string;      // Additional context
  createdAt: DateTime;
}
```

**Usage**:
```typescript
// Log every profile/payroll data access
await this.auditService.log({
  action: 'VIEW_PAYROLL',
  entity: 'SalaryPeriod',
  entityId: periodId,
  userId: requestUser.id,
  userName: requestUser.name,
  role: requestUser.role,
  details: `Viewed payroll for period ${month}/${year}`
});
```

### Frontend Components

#### 1. EmployeePortal Component

**Purpose**: Main portal interface with role-aware rendering

**Props**:
```typescript
interface EmployeePortalProps {
  currentUser: User | null;
  matrixData: MatrixResponse | null;
  onRefresh: () => void;
}
```

**Role-Based Rendering Logic**:
```typescript
const EmployeePortal: React.FC<EmployeePortalProps> = ({ currentUser, matrixData, onRefresh }) => {
  // For EMPLOYEE/TEAM_LEAD: find only their own row in matrix
  const userRow = matrixData?.rows.find(r => r.userId === currentUser?.id);
  
  // Calculate personal salary components
  const fixedSalary = userRow ? userRow.fixedSalary : currentUser?.baseSalary || 0;
  const variablePay = userRow ? userRow.totalVariablePay : 0;
  const directPayout = userRow ? userRow.totalDirectPayout : 0;
  
  // For ADMIN: show selector to pick which employee to view
  // For EMPLOYEE/TEAM_LEAD: hide selector, show only their data
  
  return (
    <div>
      {currentUser?.role === 'ADMIN' && (
        <EmployeeSelector onChange={handleEmployeeChange} />
      )}
      
      <PersonalInfoCard user={currentUser} />
      <SalaryOverview fixed={fixedSalary} variable={variablePay} direct={directPayout} />
      <JobsTable jobs={personalJobs} />
      <DevicesTable assignments={personalDevices} />
    </div>
  );
};
```

#### 2. API Service Layer

**Purpose**: Make authenticated API calls with JWT token

**Implementation**:
```typescript
// api.ts
const getAuthHeaders = () => {
  const token = localStorage.getItem('auth_token');
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
};

export const payrollApi = {
  getMatrix: async (month: number, year: number) => {
    const response = await fetch(`/api/payroll/matrix?month=${month}&year=${year}`, {
      headers: getAuthHeaders()
    });
    
    if (response.status === 403) {
      // Forbidden - role doesn't allow this
      throw new Error('Không có quyền truy cập dữ liệu này');
    }
    
    return response.json();
  }
};

export const authApi = {
  updateUser: async (userId: string, data: any) => {
    // Check: can only update own profile unless ADMIN
    const response = await fetch(`/api/auth/users/${userId}`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify(data)
    });
    
    if (response.status === 403) {
      throw new Error('Bạn không có quyền chỉnh sửa thông tin này');
    }
    
    return response.json();
  }
};
```

## Data Models

### Core Entities (Prisma Schema)

#### User Model
```prisma
model User {
  id                String             @id @default(cuid())
  email             String             @unique
  password          String             // bcrypt hashed
  name              String
  role              String             @default("EMPLOYEE") // ADMIN, TEAM_LEAD, EMPLOYEE
  department        String             @default("TECHNICAL")
  phone             String?
  avatarUrl         String?            // Base64 encoded image
  bankNumber        String?
  bankName          String?
  bankHolder        String?
  bankQRCode        String?            // Base64 encoded QR image
  baseSalary        Float              @default(0)
  active            Boolean            @default(true)
  createdAt         DateTime           @default(now())
  updatedAt         DateTime           @updatedAt

  jobAssignments    JobAssignment[]
  periodSalaries    UserPeriodSalary[]
  directPayouts     DirectPayout[]
  deviceAssignments DeviceAssignment[]
}
```

**Key Fields for Authorization**:
- `role`: Primary field for role-based access control
- `id`: Used to filter data for non-ADMIN users

#### SalaryPeriod Model
```prisma
model SalaryPeriod {
  id                 String             @id @default(cuid())
  month              Int
  year               Int
  title              String
  status             String             @default("DRAFT") // DRAFT, IN_REVIEW, APPROVED, PAID
  isLocked           Boolean            @default(false)
  approvedAt         DateTime?
  approvedBy         String?
  
  userPeriodSalaries UserPeriodSalary[]
  directPayouts      DirectPayout[]
  payoutRoutings     PayoutRouting[]

  @@unique([month, year])
}
```

**Status Flow**:
- DRAFT → IN_REVIEW → APPROVED → PAID
- Only APPROVED assignments count toward salary calculation

#### Job and JobAssignment Models
```prisma
model Job {
  id          String             @id @default(cuid())
  date        String             // YYYY-MM-DD
  title       String
  location    String?
  shiftTime   String?
  status      String             @default("COMPLETED")
  
  assignments JobAssignment[]
}

model JobAssignment {
  id           String   @id @default(cuid())
  jobId        String
  userId       String
  role         String   // MC, QUAY_PHIM, etc.
  roleTitle    String?
  dailyPay     Float    @default(0)
  status       String   @default("APPROVED") // PENDING, APPROVED, REJECTED
  
  job          Job      @relation(...)
  user         User     @relation(...)
}
```

**Authorization Query Pattern**:
```typescript
// EMPLOYEE/TEAM_LEAD: Filter by userId
const jobs = await prisma.job.findMany({
  where: {
    assignments: {
      some: { userId: currentUser.id }
    }
  },
  include: {
    assignments: {
      where: { userId: currentUser.id } // Only show their assignment
    }
  }
});

// ADMIN: No filter
const jobs = await prisma.job.findMany({
  include: {
    assignments: true // Show all assignments
  }
});
```

### Data Access Patterns by Role

#### ADMIN Access Pattern
```typescript
// No filtering - access all data
const allUsers = await prisma.user.findMany({ where: { active: true } });
const allJobs = await prisma.job.findMany({ include: { assignments: true } });
const allPeriods = await prisma.salaryPeriod.findMany();
```

#### EMPLOYEE/TEAM_LEAD Access Pattern
```typescript
// Filter everything by userId from JWT token
const currentUser = await prisma.user.findUnique({ where: { id: tokenUserId } });

const myJobs = await prisma.job.findMany({
  where: {
    assignments: { some: { userId: tokenUserId } }
  }
});

const myDevices = await prisma.deviceAssignment.findMany({
  where: { operatorId: tokenUserId }
});

const myPeriodSalary = await prisma.userPeriodSalary.findUnique({
  where: { periodId_userId: { periodId, userId: tokenUserId } }
});
```

### Image Storage Strategy

**Avatar and QR Code Images**:
- Stored as Base64 encoded strings directly in database
- Compressed before storage:
  - Avatar: max 300px width, 70% JPEG quality
  - QR Code: max 400px width, 70% JPEG quality
  - Additional compression to 50% if total size > 10MB
- Client-side compression using Canvas API before upload
- Validation: reject if compressed size still exceeds server limit (413 Payload Too Large)

**Compression Function** (Frontend):
```typescript
const compressImage = (file: File, maxWidth: number, quality: number): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = document.createElement('img');
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        if (width > maxWidth) {
          height = (height * maxWidth) / width;
          width = maxWidth;
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.src = e.target.result as string;
    };
    reader.readAsDataURL(file);
  });
};
```



## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Valid Credentials Grant Access

*For any* registered User with valid email and password, authenticating with those credentials should succeed and grant access to the Employee Portal with a valid JWT token.

**Validates: Requirements 1.1**

### Property 2: Invalid Credentials Rejected

*For any* authentication attempt with invalid credentials (wrong password, non-existent email, or malformed input), the Authentication System should reject the login and return an error without granting access.

**Validates: Requirements 1.2**

### Property 3: Password Hashing with bcrypt

*For any* User account created or password updated, the stored password hash should be a valid bcrypt hash with minimum 10 salt rounds, and the original plaintext password should never be stored.

**Validates: Requirements 1.3**

### Property 4: JWT Token Contains User Identity

*For any* successfully authenticated User, the generated JWT token should contain claims for user ID, email, role, and name, and these claims should accurately reflect the User's database record.

**Validates: Requirements 1.4**

### Property 5: Token Expiration After 24 Hours

*For any* JWT token generated, the token should be rejected as expired when used more than 24 hours after issuance, enforcing session timeout.

**Validates: Requirements 1.5**

### Property 6: Non-Admin Users Access Only Own Profile

*For any* User with EMPLOYEE or TEAM_LEAD role, requesting profile data should return ONLY that User's own personal information including name, email, role, department, phone, bank details, QR code, and avatar, never data from other users.

**Validates: Requirements 2.1, 2.3, 2.5, 2.7**

### Property 7: Admin Users Access Any Profile

*For any* User with ADMIN role and any employee ID in the system, requesting that employee's profile data should succeed and return complete profile information including all personal and bank details.

**Validates: Requirements 2.2, 2.4, 2.6, 2.8**

### Property 8: Missing Bank Info Shows Prompt

*For any* User profile where bank account information (bankName, bankNumber, or bankHolder) is null or empty, the profile response should include a prompt or indicator that bank information is missing.

**Validates: Requirements 2.9**

### Property 9: Non-Admin Users Update Only Own Profile

*For any* User with EMPLOYEE or TEAM_LEAD role, attempting to update profile information (phone, bank details, images) should succeed ONLY when updating their own user ID, and attempting to update another user's profile should return 403 Forbidden error.

**Validates: Requirements 3.1, 3.11**

### Property 10: Admin Users Update Any Profile

*For any* User with ADMIN role and any employee ID, updating that employee's profile information should succeed and persist the changes to the database.

**Validates: Requirements 3.2**

### Property 11: Profile Update Persists Changes

*For any* User updating their own profile with valid data (phone, bank name, account number, account holder), the update should succeed and subsequent profile queries should reflect the new values.

**Validates: Requirements 3.3, 3.9**

### Property 12: Phone Number Format Validation

*For any* phone number string provided during profile update, the system should accept it ONLY if it matches the pattern of 10 or 11 consecutive digits, rejecting all other formats.

**Validates: Requirements 3.4**

### Property 13: Bank Info Required Fields

*For any* profile update that includes bank information, the system should require bankName, bankNumber, and bankHolder to be non-empty strings, rejecting updates where any of these fields are empty or null.

**Validates: Requirements 3.5**

### Property 14: QR Code Image Compression

*For any* uploaded QR code image, the system should compress it to a maximum width of 400 pixels at 70% JPEG quality before storage, reducing file size while maintaining readability.

**Validates: Requirements 3.6**

### Property 15: Avatar Image Compression

*For any* uploaded avatar image, the system should compress it to a maximum width of 300 pixels at 70% JPEG quality before storage.

**Validates: Requirements 3.7**

### Property 16: Additional Compression for Large Images

*For any* upload where the compressed images still exceed 10MB total size, the system should apply additional compression at 50% quality to reduce the payload size.

**Validates: Requirements 3.8**

### Property 17: Oversized Upload Rejection

*For any* profile update where the total payload size exceeds the server's size limit, the system should reject the request with an error indicating the file size is too large, without persisting any changes.

**Validates: Requirements 3.10**

### Property 18: Password Change Requires All Fields

*For any* password change request, the system should require currentPassword, newPassword, and passwordConfirmation fields to be present and non-empty, rejecting requests missing any required field.

**Validates: Requirements 4.1**

### Property 19: Current Password Must Be Correct

*For any* password change attempt, the system should validate that the provided currentPassword matches the User's stored password hash, rejecting the change if the current password is incorrect.

**Validates: Requirements 4.2, 4.7**

### Property 20: New Password Minimum Length

*For any* password change request, the system should accept the new password ONLY if it is at least 8 characters long, rejecting shorter passwords.

**Validates: Requirements 4.3**

### Property 21: Password Confirmation Must Match

*For any* password change request, the system should verify that newPassword exactly matches passwordConfirmation, rejecting the change if they differ.

**Validates: Requirements 4.4**

### Property 22: Password Change Updates Hash

*For any* successful password change, the system should hash the new password using bcrypt and update the User record, and subsequent authentication should succeed with the new password but fail with the old password.

**Validates: Requirements 4.5**

### Property 23: Password Change Invalidates Session

*For any* User who successfully changes their password, the previous JWT session token should be invalidated and no longer grant access to protected endpoints.

**Validates: Requirements 4.6**

### Property 24: Non-Admin Users See Only Own Jobs

*For any* User with EMPLOYEE or TEAM_LEAD role, querying the job list should return ONLY jobs where that User has a JobAssignment, never jobs assigned exclusively to other users.

**Validates: Requirements 5.1, 5.6**

### Property 25: Admin Users Access All Jobs with Filtering

*For any* User with ADMIN role, querying the job list should allow filtering by any employee ID or viewing all jobs, and the response should include all JobAssignments matching the filter criteria.

**Validates: Requirements 5.2, 5.7**

### Property 26: Job Response Contains Required Fields

*For any* Job in the API response, the job object should contain title, date, location, shiftTime, and status fields, ensuring complete job information.

**Validates: Requirements 5.3**

### Property 27: Jobs Sorted by Date Descending

*For any* job list response, the jobs should be ordered by date in descending order with the most recent jobs appearing first.

**Validates: Requirements 5.4**

### Property 28: Job Date Filtering

*For any* job list query with month and year parameters, all returned jobs should have dates falling within the specified month and year.

**Validates: Requirements 5.5**

### Property 29: Job Count Matches Results

*For any* job list response, the returned count field should equal the actual number of job objects in the results array.

**Validates: Requirements 5.8**

### Property 30: Assignment Contains Role and Daily Pay

*For any* JobAssignment in a job response, the assignment should contain role, roleTitle, dailyPay, and status fields.

**Validates: Requirements 6.1, 6.4, 6.5**

### Property 31: Non-Admin Users See Only Own Pay

*For any* User with EMPLOYEE or TEAM_LEAD role viewing a Job, the response should include ONLY that User's JobAssignment and dailyPay, not the assignments or pay of other users on the same job.

**Validates: Requirements 6.2**

### Property 32: Admin Users See All Assignments and Pay

*For any* User with ADMIN role viewing a Job with multiple assignments, the response should include all JobAssignments with all users' dailyPay amounts visible.

**Validates: Requirements 6.3**

### Property 33: Non-Admin Salary Overview Shows Own Data Only

*For any* User with EMPLOYEE or TEAM_LEAD role accessing salary overview, the response should include ONLY that User's fixedSalary, variablePay (sum of their approved assignments), and directPayouts, never data from other users.

**Validates: Requirements 7.1, 7.3, 7.5**

### Property 34: Admin Salary Overview Respects Employee Filter

*For any* User with ADMIN role accessing salary overview with an employee filter, the response should include salary data ONLY for the selected employee(s), calculating fixedSalary, variablePay, and directPayouts based on that filter.

**Validates: Requirements 7.2, 7.4, 7.6**

### Property 35: Total Salary Arithmetic

*For any* User's salary overview, the totalSalary should equal the sum of fixedSalary, variablePay, and directPayout, maintaining arithmetic correctness.

**Validates: Requirements 7.7**

### Property 36: Salary Overview Includes Payout Source

*For any* salary overview response, the data should include a payoutSource field indicating who will transfer the salary (e.g., "Tâm chuyển", "Ngọc chuyển").

**Validates: Requirements 7.8**

### Property 37: Work Days Count Based on Approved Assignments

*For any* User's salary overview, the workDays count should equal the number of unique dates where that User has at least one APPROVED JobAssignment.

**Validates: Requirements 7.9**

### Property 38: Historical Payroll Filtered by Role

*For any* User with EMPLOYEE or TEAM_LEAD role querying historical payroll data for a past salary period, the response should include ONLY that User's jobs, assignments, and salary components for that period, never other users' data.

**Validates: Requirements 8.1, 8.3, 8.5**

### Property 39: Admin Historical Payroll with Filtering

*For any* User with ADMIN role querying historical payroll data with an employee filter, the response should include jobs, assignments, and salary components matching the selected employee(s) for the specified period.

**Validates: Requirements 8.2, 8.4, 8.6**

### Property 40: Historical Period Includes All Salary Components

*For any* past salary period query, the response should include fixedSalary, variablePay, and directPayout amounts for the relevant employee(s) in that period.

**Validates: Requirements 8.7**

### Property 41: Historical Period Shows Approval Status

*For any* past SalaryPeriod in the response, the period object should include status and approvedAt fields indicating whether and when the period was approved.

**Validates: Requirements 8.8**

### Property 42: Historical Period Shows Payment Status

*For any* past SalaryPeriod, the response should indicate whether the period has been marked as paid through the status field (status = 'PAID' or isPaid flag).

**Validates: Requirements 8.9**

### Property 43: Locked Period Indicator

*For any* SalaryPeriod where isLocked is true, the period response should include the locked status, indicating the period is finalized and no longer editable.

**Validates: Requirements 8.10**

### Property 44: Assignment Status Valid Values

*For any* JobAssignment in the system, the status field should contain one of the valid values: PENDING, APPROVED, or REJECTED.

**Validates: Requirements 9.1**

### Property 45: Period Status Valid Values

*For any* SalaryPeriod in the system, the status field should contain one of the valid values: DRAFT, IN_REVIEW, APPROVED, or PAID.

**Validates: Requirements 9.2**

### Property 46: Variable Pay Includes Only Approved Assignments

*For any* User's variablePay calculation, the sum should include a JobAssignment's dailyPay ONLY if that assignment's status is APPROVED, excluding PENDING and REJECTED assignments.

**Validates: Requirements 9.3, 9.4**

### Property 47: Non-Admin Authorization Enforcement

*For any* User with EMPLOYEE or TEAM_LEAD role attempting to access another User's personal information or payroll data via API (using different userId in request), the system should reject the request with 403 Forbidden error.

**Validates: Requirements 10.1, 10.3**

### Property 48: Admin Unrestricted Access

*For any* User with ADMIN role requesting personal information or payroll data for any employee ID, the system should validate the role from the JWT token and grant access to the requested data.

**Validates: Requirements 10.2, 10.4**

### Property 49: JWT Required on All Requests

*For any* API request to protected endpoints, the system should validate the JWT token, extract user identity and role from token claims, and reject requests with missing or invalid tokens with 401 Unauthorized error.

**Validates: Requirements 10.5, 10.6**

### Property 50: No Password Exposure

*For any* API response containing User information, the response should NOT include the password or password hash field, protecting sensitive security information.

**Validates: Requirements 10.7**

### Property 51: Audit Logging for Data Access

*For any* request accessing personal profile or payroll data, the system should create an audit log entry containing the requesting user's identity, role, action performed, accessed entity, and timestamp.

**Validates: Requirements 10.8**

### Property 52: Role from JWT Token Only

*For any* authorization decision, the system should use the role field from the JWT token claims, not from request parameters or body, ensuring role information comes from a trusted source.

**Validates: Requirements 10.10**



## Error Handling

### Authentication Errors

**401 Unauthorized**
- Missing JWT token in request headers
- Invalid or malformed JWT token
- Expired JWT token (> 24 hours old)
- Token signature verification failure

**Response Format**:
```json
{
  "statusCode": 401,
  "message": "Unauthorized: Token is missing or invalid",
  "error": "Unauthorized"
}
```

**Handling**:
- Frontend redirects to login page
- Clears stored token from localStorage
- Displays appropriate error message to user

### Authorization Errors

**403 Forbidden**
- EMPLOYEE/TEAM_LEAD attempting to access another user's data
- EMPLOYEE/TEAM_LEAD attempting to update another user's profile
- User attempting to perform admin-only operations without ADMIN role
- Attempting to modify locked salary periods

**Response Format**:
```json
{
  "statusCode": 403,
  "message": "Forbidden: You do not have permission to access this resource",
  "error": "Forbidden"
}
```

**Handling**:
- Display error message in UI
- Do not retry the request
- Log security event for audit

### Validation Errors

**400 Bad Request**
- Invalid phone number format (not 10-11 digits)
- Empty required fields (bank name, account number, holder name)
- Password too short (< 8 characters)
- Password confirmation mismatch
- Invalid date format in queries
- Invalid month/year parameters

**Response Format**:
```json
{
  "statusCode": 400,
  "message": "Validation failed",
  "errors": [
    {
      "field": "phone",
      "message": "Phone number must be 10 or 11 digits"
    }
  ]
}
```

**Handling**:
- Display validation errors next to corresponding form fields
- Highlight invalid inputs
- User can correct and resubmit

### Business Logic Errors

**409 Conflict**
- Email already exists when creating user
- Salary period for month/year already exists

**404 Not Found**
- Requested user ID does not exist
- Requested job ID does not exist
- Requested salary period not found

**Response Format**:
```json
{
  "statusCode": 404,
  "message": "User not found",
  "error": "Not Found"
}
```

### File Upload Errors

**413 Payload Too Large**
- Uploaded images exceed server size limit after compression
- Total request body size exceeds limit

**Response Format**:
```json
{
  "statusCode": 413,
  "message": "Payload too large: Image files exceed maximum size",
  "error": "Payload Too Large"
}
```

**Handling**:
- Display error message with guidance on image size
- Suggest using smaller or lower resolution images
- Client-side compression should prevent this in most cases

### Server Errors

**500 Internal Server Error**
- Database connection failures
- Unexpected exceptions during processing
- bcrypt hashing failures

**Response Format**:
```json
{
  "statusCode": 500,
  "message": "Internal server error",
  "error": "Internal Server Error"
}
```

**Handling**:
- Log full error details server-side
- Display generic error message to user
- Provide support contact information
- Do not expose sensitive error details to client

### Error Logging Strategy

**All errors should be logged with**:
- Timestamp
- User ID and role (if authenticated)
- Request method and endpoint
- Error type and message
- Stack trace (for 500 errors)
- Request payload (sanitized, no passwords)

**Audit logging for security events**:
- Failed authentication attempts (track potential attacks)
- Authorization failures (403 errors)
- Attempts to access other users' data
- Password changes
- Profile updates

## Testing Strategy

### Dual Testing Approach

The Employee Portal requires both **unit tests** and **property-based tests** for comprehensive coverage:

**Unit Tests** focus on:
- Specific example scenarios with known inputs/outputs
- Edge cases (empty strings, null values, boundary conditions)
- Integration between components (API → Service → Database)
- Error conditions with specific invalid inputs

**Property-Based Tests** focus on:
- Universal rules that must hold for ALL inputs
- Role-based authorization across randomly generated users
- Data filtering correctness for large datasets
- Arithmetic invariants (salary calculations)
- Round-trip properties (password hashing, JWT encoding/decoding)

Together, these approaches provide:
- Unit tests catch concrete bugs in specific scenarios
- Property tests verify general correctness across input space
- High confidence in authorization logic with randomized role/user combinations

### Property-Based Testing Configuration

**Library Selection**: 
- **Backend (TypeScript/NestJS)**: Use `fast-check` library
- **Frontend (React/TypeScript)**: Use `fast-check` for business logic

**Test Configuration**:
- Minimum 100 iterations per property test (due to randomization)
- Timeout: 10 seconds per property test
- Seed: Use fixed seed for reproducible failures
- Shrinking: Enable automatic shrinking to find minimal failing examples

**Tagging Convention**:
Each property test MUST include a comment tag referencing the design document property:

```typescript
// Feature: employee-portal, Property 6: Non-Admin Users Access Only Own Profile
it('enforces non-admin users access only own profile', async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.record({
        userId: fc.uuid(),
        role: fc.constantFrom('EMPLOYEE', 'TEAM_LEAD'),
        targetUserId: fc.uuid()
      }),
      async ({ userId, role, targetUserId }) => {
        fc.pre(userId !== targetUserId); // Different users
        
        const token = generateJWT({ userId, role });
        const response = await request(app.getHttpServer())
          .get(`/api/users/${targetUserId}`)
          .set('Authorization', `Bearer ${token}`);
        
        expect(response.status).toBe(403);
      }
    ),
    { numRuns: 100 }
  );
});
```

### Unit Test Examples

**Authentication Tests**:
```typescript
describe('AuthService', () => {
  it('should authenticate valid credentials', async () => {
    const user = await createTestUser({ email: 'test@uth.edu.vn', password: 'password123' });
    const result = await authService.validateUser('test@uth.edu.vn', 'password123');
    expect(result).toBeDefined();
    expect(result.email).toBe('test@uth.edu.vn');
  });
  
  it('should reject invalid password', async () => {
    await createTestUser({ email: 'test@uth.edu.vn', password: 'password123' });
    const result = await authService.validateUser('test@uth.edu.vn', 'wrongpassword');
    expect(result).toBeNull();
  });
  
  it('should reject non-existent user', async () => {
    const result = await authService.validateUser('nonexistent@uth.edu.vn', 'password123');
    expect(result).toBeNull();
  });
});
```

**Authorization Tests**:
```typescript
describe('Profile Access Control', () => {
  it('EMPLOYEE should access own profile', async () => {
    const employee = await createTestUser({ role: 'EMPLOYEE' });
    const token = generateJWT(employee);
    
    const response = await request(app)
      .get(`/api/users/${employee.id}`)
      .set('Authorization', `Bearer ${token}`);
    
    expect(response.status).toBe(200);
    expect(response.body.id).toBe(employee.id);
  });
  
  it('EMPLOYEE should not access other profile', async () => {
    const employee1 = await createTestUser({ role: 'EMPLOYEE' });
    const employee2 = await createTestUser({ role: 'EMPLOYEE' });
    const token = generateJWT(employee1);
    
    const response = await request(app)
      .get(`/api/users/${employee2.id}`)
      .set('Authorization', `Bearer ${token}`);
    
    expect(response.status).toBe(403);
  });
  
  it('ADMIN should access any profile', async () => {
    const admin = await createTestUser({ role: 'ADMIN' });
    const employee = await createTestUser({ role: 'EMPLOYEE' });
    const token = generateJWT(admin);
    
    const response = await request(app)
      .get(`/api/users/${employee.id}`)
      .set('Authorization', `Bearer ${token}`);
    
    expect(response.status).toBe(200);
    expect(response.body.id).toBe(employee.id);
  });
});
```

### Property-Based Test Examples

**Property 6: Non-Admin Users Access Only Own Profile**:
```typescript
// Feature: employee-portal, Property 6: Non-Admin Users Access Only Own Profile
describe('Property 6: Non-Admin Profile Access', () => {
  it('should enforce that EMPLOYEE/TEAM_LEAD can only access own profile', async () => {
    await fc.assert(
      fc.asyncProperty(
        arbNonAdminUser(), // Generates random EMPLOYEE or TEAM_LEAD
        arbUser(),         // Generates random other user
        async (requester, target) => {
          fc.pre(requester.id !== target.id); // Ensure different users
          
          const token = generateJWT(requester);
          const response = await request(app)
            .get(`/api/users/${target.id}`)
            .set('Authorization', `Bearer ${token}`);
          
          // Property: Non-admin accessing other user should always get 403
          expect(response.status).toBe(403);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Property 7: Admin Users Access Any Profile**:
```typescript
// Feature: employee-portal, Property 7: Admin Users Access Any Profile
describe('Property 7: Admin Universal Access', () => {
  it('should allow ADMIN to access any employee profile', async () => {
    await fc.assert(
      fc.asyncProperty(
        arbAdminUser(),  // Generates random ADMIN user
        arbUser(),       // Generates random target user
        async (admin, target) => {
          const token = generateJWT(admin);
          const response = await request(app)
            .get(`/api/users/${target.id}`)
            .set('Authorization', `Bearer ${token}`);
          
          // Property: Admin should always get 200 and correct user data
          expect(response.status).toBe(200);
          expect(response.body.id).toBe(target.id);
          expect(response.body.email).toBe(target.email);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Property 24: Non-Admin Users See Only Own Jobs**:
```typescript
// Feature: employee-portal, Property 24: Non-Admin Users See Only Own Jobs
describe('Property 24: Job List Filtering', () => {
  it('should return only jobs where EMPLOYEE/TEAM_LEAD is assigned', async () => {
    await fc.assert(
      fc.asyncProperty(
        arbNonAdminUser(),
        fc.array(arbJob(), { minLength: 5, maxLength: 20 }),
        async (user, jobs) => {
          // Assign user to some jobs randomly
          const assignedJobIds = jobs
            .filter(() => Math.random() > 0.5)
            .map(j => j.id);
          
          await assignUserToJobs(user.id, assignedJobIds);
          
          const token = generateJWT(user);
          const response = await request(app)
            .get('/api/jobs')
            .set('Authorization', `Bearer ${token}`);
          
          // Property: All returned jobs should have user's assignment
          const returnedJobIds = response.body.map(j => j.id);
          expect(returnedJobIds.every(id => assignedJobIds.includes(id))).toBe(true);
          
          // Property: No jobs without user's assignment should appear
          const unassignedJobIds = jobs
            .filter(j => !assignedJobIds.includes(j.id))
            .map(j => j.id);
          expect(returnedJobIds.some(id => unassignedJobIds.includes(id))).toBe(false);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Property 35: Total Salary Arithmetic**:
```typescript
// Feature: employee-portal, Property 35: Total Salary Arithmetic
describe('Property 35: Salary Calculation Correctness', () => {
  it('should calculate totalSalary as sum of fixed, variable, and direct', async () => {
    await fc.assert(
      fc.asyncProperty(
        arbUser(),
        arbSalaryPeriod(),
        fc.float({ min: 0, max: 50000000 }), // Fixed salary
        fc.array(arbJobAssignment(), { minLength: 0, maxLength: 30 }), // Assignments
        fc.array(arbDirectPayout(), { minLength: 0, maxLength: 5 }), // Direct payouts
        async (user, period, fixedSalary, assignments, payouts) => {
          await setupPeriodForUser(period, user, fixedSalary, assignments, payouts);
          
          const token = generateJWT(user);
          const response = await request(app)
            .get(`/api/payroll/matrix?month=${period.month}&year=${period.year}`)
            .set('Authorization', `Bearer ${token}`);
          
          const userRow = response.body.rows.find(r => r.userId === user.id);
          
          // Calculate expected values
          const expectedVariable = assignments
            .filter(a => a.status === 'APPROVED')
            .reduce((sum, a) => sum + a.dailyPay, 0);
          const expectedDirect = payouts.reduce((sum, p) => sum + p.amount, 0);
          const expectedTotal = fixedSalary + expectedVariable + expectedDirect;
          
          // Property: totalSalary = fixedSalary + variablePay + directPayout
          expect(userRow.fixedSalary).toBeCloseTo(fixedSalary, 2);
          expect(userRow.totalVariablePay).toBeCloseTo(expectedVariable, 2);
          expect(userRow.totalDirectPayout).toBeCloseTo(expectedDirect, 2);
          expect(userRow.totalSalary).toBeCloseTo(expectedTotal, 2);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

**Property 46: Variable Pay Includes Only Approved Assignments**:
```typescript
// Feature: employee-portal, Property 46: Variable Pay Includes Only Approved Assignments
describe('Property 46: Approved Assignments Only', () => {
  it('should include dailyPay only from APPROVED assignments', async () => {
    await fc.assert(
      fc.asyncProperty(
        arbUser(),
        arbSalaryPeriod(),
        fc.array(
          fc.record({
            jobId: fc.uuid(),
            role: fc.string(),
            dailyPay: fc.float({ min: 0, max: 2000000 }),
            status: fc.constantFrom('PENDING', 'APPROVED', 'REJECTED')
          }),
          { minLength: 5, maxLength: 20 }
        ),
        async (user, period, assignments) => {
          await setupJobAssignments(user, period, assignments);
          
          const token = generateJWT(user);
          const response = await request(app)
            .get(`/api/payroll/matrix?month=${period.month}&year=${period.year}`)
            .set('Authorization', `Bearer ${token}`);
          
          const userRow = response.body.rows.find(r => r.userId === user.id);
          
          // Calculate expected variable pay (only APPROVED)
          const expectedVariable = assignments
            .filter(a => a.status === 'APPROVED')
            .reduce((sum, a) => sum + a.dailyPay, 0);
          
          // Property: variablePay should equal sum of APPROVED assignments only
          expect(userRow.totalVariablePay).toBeCloseTo(expectedVariable, 2);
          
          // Property: PENDING and REJECTED should not contribute
          const excludedPay = assignments
            .filter(a => a.status !== 'APPROVED')
            .reduce((sum, a) => sum + a.dailyPay, 0);
          
          if (excludedPay > 0) {
            expect(userRow.totalVariablePay).not.toBeCloseTo(
              expectedVariable + excludedPay, 
              2
            );
          }
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Test Data Generators (Arbitraries)

```typescript
// fast-check arbitraries for property testing

const arbUser = () => fc.record({
  id: fc.uuid(),
  email: fc.emailAddress(),
  name: fc.fullName(),
  role: fc.constantFrom('ADMIN', 'TEAM_LEAD', 'EMPLOYEE'),
  department: fc.constantFrom('CONTENT', 'MC', 'TECHNICAL', 'LOGISTICS', 'DESIGN'),
  baseSalary: fc.float({ min: 0, max: 30000000 }),
  phone: fc.option(fc.stringMatching(/^[0-9]{10,11}$/), { nil: null }),
  bankNumber: fc.option(fc.stringMatching(/^[0-9]{10,16}$/), { nil: null }),
  bankName: fc.option(fc.constantFrom('Vietcombank', 'Techcombank', 'MB Bank', 'ACB'), { nil: null }),
});

const arbAdminUser = () => arbUser().map(u => ({ ...u, role: 'ADMIN' }));

const arbNonAdminUser = () => arbUser().map(u => ({ 
  ...u, 
  role: Math.random() > 0.5 ? 'EMPLOYEE' : 'TEAM_LEAD' 
}));

const arbSalaryPeriod = () => fc.record({
  id: fc.uuid(),
  month: fc.integer({ min: 1, max: 12 }),
  year: fc.integer({ min: 2024, max: 2026 }),
  status: fc.constantFrom('DRAFT', 'IN_REVIEW', 'APPROVED', 'PAID'),
  isLocked: fc.boolean(),
});

const arbJob = () => fc.record({
  id: fc.uuid(),
  date: fc.date({ min: new Date('2024-01-01'), max: new Date('2026-12-31') })
    .map(d => d.toISOString().split('T')[0]),
  title: fc.string({ minLength: 5, maxLength: 100 }),
  location: fc.string({ minLength: 5, maxLength: 50 }),
  shiftTime: fc.option(fc.constantFrom('08:00-12:00', '13:00-17:00', '18:00-22:00'), { nil: null }),
});

const arbJobAssignment = () => fc.record({
  id: fc.uuid(),
  jobId: fc.uuid(),
  userId: fc.uuid(),
  role: fc.constantFrom('MC', 'QUAY_PHIM', 'DUNG_PHIM', 'CONTENT'),
  roleTitle: fc.string({ minLength: 5, maxLength: 50 }),
  dailyPay: fc.float({ min: 0, max: 2000000 }),
  status: fc.constantFrom('PENDING', 'APPROVED', 'REJECTED'),
});

const arbDirectPayout = () => fc.record({
  id: fc.uuid(),
  userId: fc.uuid(),
  amount: fc.float({ min: 0, max: 5000000 }),
  reason: fc.string({ minLength: 10, maxLength: 100 }),
  date: fc.date().map(d => d.toISOString().split('T')[0]),
});
```

### Integration Testing

**API Integration Tests**:
- Test full request/response cycles through NestJS controllers
- Use test database with Prisma migrations
- Clean database between tests
- Test middleware stack (JWT validation, Guards, Interceptors)

**Frontend Integration Tests**:
- Test React components with mocked API responses
- Test conditional rendering based on user role
- Test form validation and error display
- Use React Testing Library for user-centric tests

### End-to-End Testing

**Critical User Flows**:
1. Login → View Personal Profile → Update Bank Info → Logout
2. Login as EMPLOYEE → View Own Jobs → View Own Salary → Check Device Assignments
3. Login as ADMIN → Select Employee → View Their Profile → View Their Salary
4. Login → Change Password → Re-login with New Password
5. Login as EMPLOYEE → Attempt to Access Other User's Data → Verify 403 Error

**E2E Test Tools**:
- Playwright or Cypress for browser automation
- Test in Chrome, Firefox, and Safari
- Test mobile responsive views
- Test with slow network conditions

### Test Coverage Goals

**Backend**:
- Line coverage: > 85%
- Branch coverage: > 80%
- Critical paths (authentication, authorization): 100%

**Frontend**:
- Component coverage: > 75%
- Business logic coverage: > 90%
- Role-based rendering: 100%

### Continuous Integration

**Pre-commit**:
- Run linting (ESLint, Prettier)
- Run type checking (TypeScript)
- Run fast unit tests (< 10 seconds)

**CI Pipeline**:
- Run all unit tests
- Run all property-based tests (100 iterations each)
- Run integration tests
- Generate coverage report
- Fail build if coverage drops below thresholds

**Nightly Tests**:
- Run property-based tests with 1000 iterations
- Run E2E tests
- Test with production-like data volumes
- Performance testing

