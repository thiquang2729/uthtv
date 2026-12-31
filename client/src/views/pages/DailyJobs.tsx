import { ProofUploadField } from "../components/proof/ProofUploadField";
import { ProofPreviewModal } from "../components/proof/ProofPreviewModal";
import { validateEventCheckInTime, validateDeviceCheckOutDate } from "@/utils/checkInValidation";
import { GoogleMapLocationField } from "../components/GoogleMapLocationField";
import React, { useState, useEffect, useRef, useMemo, useDeferredValue } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { NumberInput } from "@/components/ui/number-input";
import { SelectField } from "@/components/ui/select-field";
import { Form } from "@/components/ui/form";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { DataTable, type DataTableColumn } from "@/components/ui/data-table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { getInitials } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { DatePicker, MonthPicker, TimePicker } from "@/components/ui/date-picker";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { Badge, mapColorToBadgeVariant, type BadgeVariant } from "@/components/ui/badge";
import {
  Plus,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Search,
  X,
  User as UserIcon,
  Users,
  Video,
  PenLine,
  Wrench,
  Trash2,
  CheckCircle2,
  Clock,
  MapPin,
  AlertTriangle,
  Link2,
  CloudUpload,
  Flag,
  Globe,
  Lock,
  FolderOpen,
  Zap,
  Crosshair,
  Camera,
  Briefcase,
  RotateCcw,
  RefreshCw,
  Eye,
  Laptop,
  ArrowRight,
} from "lucide-react";
import dayjs from "dayjs";
import {
  Job,
  User,
  Device,
  Campaign,
  JobMediaDeliverable,
  JobAssignment,
  DeviceAssignment,
  JobLevelSetting,
} from "../../models/entities";
import {
  jobsApi,
  devicesApi,
  payrollApi,
  jobLevelsApi,
  JOB_LEVEL_DEPARTMENTS,
  JOB_LEVEL_DEPARTMENT_META,
  resolveJobLevelDepartment,
  evaluateAssignmentCompletionReadiness,
  checkUserUsesPersonalDevice,
  calculateJobPayWithDeviceAllowance,
  isLogisticsRole,
  hasJobCompletedCrew,
  isJobPastDate,
  isAssignmentCompleted,
  isUserLockedInJob,
  isOperatorDoneInJob,
} from "../../controllers";
import { useCatalogs } from "../../hooks";
import {
  parseUserDepartments,
  userHasDepartment,
  formatUserDepartmentsLabel,
  resolveDefaultJobsDeptFilter,
} from "../../controllers";
import { getGoogleMapsUrl, formatLocationDisplay } from "../../utils/locationHelper";
import "./DailyJobs.css";

interface DailyJobsProps {
  currentUser: User | null;
  users: User[];
  onDataChanged: () => void;
}

interface JobPrefixInputProps {
  id?: string;
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  placeholder?: string;
  prefixIcon: React.ReactNode;
  className?: string;
  inputClassName?: string;
  "aria-invalid"?: boolean;
}

const JobPrefixInput: React.FC<JobPrefixInputProps> = ({
  id,
  value = "",
  onChange,
  placeholder,
  prefixIcon,
  className,
  inputClassName,
  "aria-invalid": ariaInvalid,
}) => (
  <InputGroup className={className}>
    <InputGroupAddon align="inline-start">{prefixIcon}</InputGroupAddon>
    <InputGroupInput
      id={id}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      aria-invalid={ariaInvalid}
      className={inputClassName}
    />
  </InputGroup>
);

const SOFT_AVATAR_TINTS = [
  "bg-sky-100/80 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  "bg-violet-100/80 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
  "bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
  "bg-amber-100/80 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300",
  "bg-rose-100/80 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
] as const;

function getSoftAvatarTint(name?: string): string {
  if (!name) return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300";
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return SOFT_AVATAR_TINTS[hash % SOFT_AVATAR_TINTS.length];
}

function MemberAvatar({
  src,
  name,
  className = "size-8",
  fallbackClassName,
}: {
  src?: string;
  name?: string;
  className?: string;
  fallbackClassName?: string;
}) {
  const resolvedFallback =
    fallbackClassName || `${getSoftAvatarTint(name)} text-[11px] font-bold`;
  return (
    <Avatar className={className}>
      <AvatarImage
        src={src || undefined}
        alt={name || "Thành viên"}
        className="object-cover"
      />
      <AvatarFallback className={resolvedFallback}>
        {name ? getInitials(name) : <UserIcon className="size-3.5" />}
      </AvatarFallback>
    </Avatar>
  );
}

export const DailyJobs: React.FC<DailyJobsProps> = ({
  currentUser,
  users,
  onDataChanged,
}) => {
  const { specializations } = useCatalogs();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isMonthLocked, setIsMonthLocked] = useState<boolean>(false);
  const [loading, setLoading] = useState(false);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [isAssignModalVisible, setIsAssignModalVisible] = useState(false);
  const [isDeviceModalVisible, setIsDeviceModalVisible] = useState(false);
  const [isDeliverableModalVisible, setIsDeliverableModalVisible] =
    useState(false);
  const [isCampaignModalVisible, setIsCampaignModalVisible] = useState(false);
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [selectedDateFilter, setSelectedDateFilter] = useState<string>("");
  const [selectedCampaignFilter, setSelectedCampaignFilter] =
    useState<string>("ALL");
  const [selectedLevelFilter, setSelectedLevelFilter] = useState<string>("ALL");
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>(() =>
    resolveDefaultJobsDeptFilter(currentUser?.role, currentUser?.department),
  );
  const lastUserDeptKeyRef = useRef<string>(
    `${currentUser?.id ?? ""}|${currentUser?.role ?? ""}|${currentUser?.department ?? ""}`,
  );
  useEffect(() => {
    const nextKey = `${currentUser?.id ?? ""}|${currentUser?.role ?? ""}|${currentUser?.department ?? ""}`;
    if (lastUserDeptKeyRef.current !== nextKey) {
      lastUserDeptKeyRef.current = nextKey;
      setSelectedDeptFilter(
        resolveDefaultJobsDeptFilter(currentUser?.role, currentUser?.department),
      );
    }
  }, [currentUser?.id, currentUser?.role, currentUser?.department]);
  const [selectedParticipationFilter, setSelectedParticipationFilter] =
    useState<"ALL" | "OPEN" | "MINE">("ALL");
  const [selectedMonth, setSelectedMonth] = useState<number>(
    new Date().getMonth() + 1,
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear(),
  );
  const [mobileShowFilters, setMobileShowFilters] = useState<boolean>(false);
  const [mobileJobTabMap, setMobileJobTabMap] = useState<
    Record<string, "crew" | "devices" | "deliverables">
  >({});
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState<boolean>(false);
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<
    "ALL" | "ACTIVE" | "COMPLETED" | "PAST"
  >("ALL");
  const [desktopViewMode, setDesktopViewMode] = useState<"TABLE" | "CARDS">(
    "TABLE",
  );
  const [detailJobId, setDetailJobId] = useState<string | null>(null);
  const [detailJobTab, setDetailJobTab] = useState<
    "crew" | "devices" | "deliverables"
  >("crew");

  const usersMap = useMemo(() => {
    const map = new Map<string, User>();
    users.forEach((u) => {
      if (u?.id) map.set(u.id, u);
    });
    return map;
  }, [users]);

  const activeDetailJob = useMemo(
    () => (detailJobId ? jobs.find((j) => j.id === detailJobId) ?? null : null),
    [detailJobId, jobs],
  );

  const openJobDetail = (
    jobId: string,
    tab: "crew" | "devices" | "deliverables" = "crew",
  ) => {
    setDetailJobId(jobId);
    setDetailJobTab(tab);
  };

  const stepMonth = (delta: number) => {
    const next = dayjs(`${selectedYear}-${String(selectedMonth).padStart(2, "0")}-01`).add(
      delta,
      "month",
    );
    setSelectedMonth(next.month() + 1);
    setSelectedYear(next.year());
  };
  const [form] = Form.useForm();
  const [formAssign] = Form.useForm();
  const [formDevice] = Form.useForm();
  const [formDeliverable] = Form.useForm();
  const [formCampaign] = Form.useForm();
  const [formCheckInOut] = Form.useForm();
  const [conflictAlert, setConflictAlert] = useState<string | null>(null);
  const [jobLevels, setJobLevels] = useState<JobLevelSetting[]>(() =>
    jobLevelsApi.getJobLevelsSync(),
  );

  const [proofPreviewState, setProofPreviewState] = useState<{
    open: boolean;
    url?: string | null;
    title?: string;
    operatorName?: string;
    deviceName?: string;
    timestamp?: string | null;
    location?: string | null;
    type?: string;
    canManageProof?: boolean;
    onEditProof?: () => void;
    onDeleteProof?: () => void;
  }>({ open: false });

  const openProofPreviewModal = (params: {
    url?: string | null;
    title?: string;
    operatorName?: string;
    deviceName?: string;
    timestamp?: string | null;
    location?: string | null;
    type?: string;
    canManageProof?: boolean;
    onEditProof?: () => void;
    onDeleteProof?: () => void;
  }) => {
    setProofPreviewState({
      open: true,
      ...params,
    });
  };

  const [checkInOutModalState, setCheckInOutModalState] = useState<{
    open: boolean;
    mode:
      "EVENT_CHECKIN" | "EVENT_CHECKOUT" | "DEVICE_CHECKIN" | "DEVICE_CHECKOUT";
    job: Job | null;
    assignment?: JobAssignment;
    deviceAssignment?: DeviceAssignment;
  }>({
    open: false,
    mode: "EVENT_CHECKIN",
    job: null,
  });
  const [isSubmittingCheckInOut, setIsSubmittingCheckInOut] = useState(false);
  const [isFetchingGps, setIsFetchingGps] = useState(false);
  const [isFetchingJobLocationGps, setIsFetchingJobLocationGps] =
    useState(false);

  const fetchJobLocationGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.warning("Trình duyệt không hỗ trợ lấy vị trí GPS!");
      return;
    }
    setIsFetchingJobLocationGps(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const currentLoc = (form.getFieldValue("location") || "")
          .replace(/Vị trí GPS \([^)]+\)/gi, "")
          .replace(/\s*\(GPS:[^)]+\)/gi, "")
          .trim();

        let resolvedAddress = "";
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 2500);
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
            { signal: controller.signal, headers: { Accept: "application/json" } },
          );
          clearTimeout(timer);
          if (res.ok) {
            const data = await res.json();
            if (data?.address) {
              const a = data.address;
              const street = a.road || a.pedestrian || a.suburb || "";
              const quarter =
                a.neighbourhood ||
                a.quarter ||
                (a.suburb !== street ? a.suburb : "");
              const district = a.city_district || a.district || a.county || "";
              const city = a.city || a.state || "TP.HCM";
              const segments = [street, quarter, district, city].filter(Boolean);
              if (segments.length >= 2) {
                resolvedAddress = segments.join(", ");
              } else if (data.display_name) {
                resolvedAddress = data.display_name
                  .split(",")
                  .slice(0, 3)
                  .join(",")
                  .trim();
              }
            }
          }
        } catch {
          // Bỏ qua nếu timeout hoặc mạng bị giới hạn
        }

        // Kiểm tra nhận diện khoảng cách gần các cơ sở UTH chính
        if (!resolvedAddress) {
          const distCampus1 = Math.hypot(lat - 10.8033, lng - 106.7145);
          const distCampus2 = Math.hypot(lat - 10.855, lng - 106.6186);
          const distCampus3 = Math.hypot(lat - 10.8306, lng - 106.7725);

          if (distCampus1 < 0.005) {
            resolvedAddress = "Cơ sở 1 - Bình Thạnh (Số 2 Võ Oanh)";
          } else if (distCampus2 < 0.005) {
            resolvedAddress = "Cơ sở 2 - Quận 12 (70 Tô Ký)";
          } else if (distCampus3 < 0.005) {
            resolvedAddress = "Cơ sở 3 - Thủ Đức / Viện IEC";
          }
        }

        if (resolvedAddress) {
          form.setFieldsValue({
            location: currentLoc
              ? `${currentLoc} - ${resolvedAddress}`
              : resolvedAddress,
          });
          toast.success(`Đã định vị: ${resolvedAddress}`);
        } else {
          form.setFieldsValue({
            location: currentLoc
              ? `${currentLoc} (${lat}, ${lng})`
              : `${lat}, ${lng}`,
          });
          toast.success(`Đã lấy tọa độ: ${lat}, ${lng}`);
        }
        setIsFetchingJobLocationGps(false);
      },
      () => {
        toast.warning(
          "Không thể lấy vị trí GPS hiện tại. Bạn có thể chọn hoặc nhập địa điểm trực tiếp.",
        );
        setIsFetchingJobLocationGps(false);
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const jobLocationOptions = useMemo(() => {
    const presets = [
      "Hội trường A - Cơ sở chính UTH",
      "Hội trường B - Cơ sở UTH",
      "Sân trường UTH - Cơ sở chính (Số 2 Võ Oanh, Bình Thạnh)",
      "Cơ sở 1 - Bình Thạnh (Số 2 Võ Oanh)",
      "Cơ sở 2 - Quận 12 (70 Tô Ký)",
      "Cơ sở 3 - Thủ Đức / Viện IEC",
      "Phòng Studio / Media Hub UTH-TV",
      "Phòng Họp / Hội thảo UTH",
      "Online / Làm việc từ xa",
    ];
    const fromExisting = jobs
      .map((j) => (j.location || "").trim())
      .filter(Boolean);
    const unique = Array.from(new Set([...presets, ...fromExisting]));
    return unique.map((loc) => ({
      value: loc,
      label: `${loc}`,
    }));
  }, [jobs]);

  const isSubmittingJobRef = useRef(false);
  const [isSubmittingJob, setIsSubmittingJob] = useState(false);
  const isSubmittingDeliverableRef = useRef(false);
  const [isSubmittingDeliverable, setIsSubmittingDeliverable] = useState(false);
  const isSubmittingAssignRef = useRef(false);
  const [isSubmittingAssign, setIsSubmittingAssign] = useState(false);
  const isSubmittingDeviceRef = useRef(false);
  const [isSubmittingDevice, setIsSubmittingDevice] = useState(false);
  const [updatingJobLevelId, setUpdatingJobLevelId] = useState<string | null>(null);

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";
  const isLeadOrAdmin =
    currentUser?.role === "ADMIN" || currentUser?.role === "SUPER_ADMIN";
  const isEmployee = !isLeadOrAdmin;
  const canEditPayrollJobs = isLeadOrAdmin && !isMonthLocked;
  const todayStr = dayjs().format("YYYY-MM-DD");

  const visibleBaseJobs = useMemo(() => {
    if (!isEmployee) return jobs;
    return jobs.filter((j) => {
      const isAssigned =
        j.assignments?.some(
          (a) => a.userId === currentUser?.id && a.isActive !== false && a.status !== "REJECTED",
        ) ||
        j.deviceAssignments?.some((da) => da.operatorId === currentUser?.id && da.isActive !== false);
      return isAssigned || userHasDepartment(currentUser?.department, j.department || "TECHNICAL");
    });
  }, [jobs, isEmployee, currentUser?.id, currentUser?.department]);

  const myJobsCount = useMemo(() => {
    return visibleBaseJobs.filter(
      (j) =>
        j.assignments?.some(
          (a) => a.userId === currentUser?.id && a.isActive !== false && a.status !== "REJECTED",
        ) ||
        j.deviceAssignments?.some((da) => da.operatorId === currentUser?.id && da.isActive !== false),
    ).length;
  }, [visibleBaseJobs, currentUser?.id]);

  const openJobsCount = useMemo(() => {
    return visibleBaseJobs.filter((j) => {
      const activeCrewCount = (j.assignments || []).filter((a) => a.status !== "REJECTED").length;
      return (
        (j.endDate || j.date) >= todayStr &&
        j.status !== "COMPLETED" &&
        (!j.maxParticipants || activeCrewCount < j.maxParticipants)
      );
    }).length;
  }, [visibleBaseJobs, todayStr]);

  const deptCounts = useMemo(() => {
    const counts = {
      ALL: jobs.length,
      TECHNICAL: 0,
      CONTENT: 0,
      LOGISTICS: 0,
      SHARED: 0,
    };
    jobs.forEach((j) => {
      const d = j.department || "TECHNICAL";
      if (d === "LOGISTICS") counts.LOGISTICS++;
      else if (d === "CONTENT") counts.CONTENT++;
      else if (d === "ALL") counts.SHARED++;
      else counts.TECHNICAL++;
    });
    return counts;
  }, [jobs]);

  const isMobile = useIsMobile();
  const [searchText, setSearchText] = useState<string>("");
  const deferredSearchText = useDeferredValue(searchText);
  const [mobilePage, setMobilePage] = useState<number>(1);
  const MOBILE_JOBS_PAGE_SIZE = 15;

  const filteredJobs = useMemo(() => {
    let list = visibleBaseJobs;
    if (selectedParticipationFilter === "MINE") {
      list = list.filter(
        (j) =>
          j.assignments?.some(
            (a) => a.userId === currentUser?.id && a.isActive !== false && a.status !== "REJECTED",
          ) ||
          j.deviceAssignments?.some((da) => da.operatorId === currentUser?.id && da.isActive !== false),
      );
    } else if (selectedParticipationFilter === "OPEN") {
      list = list.filter((j) => {
        const activeCrewCount = (j.assignments || []).filter((a) => a.status !== "REJECTED").length;
        return (
          (j.endDate || j.date) >= todayStr &&
          j.status !== "COMPLETED" &&
          (!j.maxParticipants || activeCrewCount < j.maxParticipants)
        );
      });
    }
    if (selectedStatusFilter === "COMPLETED") {
      list = list.filter((j) => j.status === "COMPLETED");
    } else if (selectedStatusFilter === "ACTIVE") {
      list = list.filter(
        (j) => j.status !== "COMPLETED" && (j.endDate || j.date) >= todayStr,
      );
    } else if (selectedStatusFilter === "PAST") {
      list = list.filter(
        (j) => j.status !== "COMPLETED" && (j.endDate || j.date) < todayStr,
      );
    }
    if (selectedLevelFilter !== "ALL") {
      list = list.filter((j) => (j.level || "OTHER") === selectedLevelFilter);
    }
    if (!isEmployee && selectedDeptFilter !== "ALL") {
      list = list.filter((j) => {
        const d = j.department || "TECHNICAL";
        if (selectedDeptFilter === "SHARED") return d === "ALL";
        return d === selectedDeptFilter || d === "ALL";
      });
    }
    const q = deferredSearchText.trim().toLowerCase();
    if (q) {
      list = list.filter((j) => {
        if ((j.title || "").toLowerCase().includes(q)) return true;
        if ((j.location || "").toLowerCase().includes(q)) return true;
        if ((j.campaign?.name || "").toLowerCase().includes(q)) return true;
        if ((j.description || "").toLowerCase().includes(q)) return true;
        if (
          (j.assignments || []).some(
            (a) =>
              a.status !== "REJECTED" &&
              (a.user?.name || "").toLowerCase().includes(q),
          )
        ) {
          return true;
        }
        return false;
      });
    }
    return list;
  }, [
    visibleBaseJobs,
    selectedParticipationFilter,
    selectedStatusFilter,
    currentUser?.id,
    isEmployee,
    selectedLevelFilter,
    selectedDeptFilter,
    deferredSearchText,
    todayStr,
  ]);


  useEffect(() => {
    setMobilePage(1);
  }, [
    selectedMonth,
    selectedYear,
    selectedParticipationFilter,
    selectedStatusFilter,
    selectedCampaignFilter,
    selectedDateFilter,
    selectedDeptFilter,
    selectedLevelFilter,
    deferredSearchText,
  ]);

  const [duplicateJobWarning, setDuplicateJobWarning] = useState<Job | null>(
    null,
  );
  const checkDebounceRef = useRef<any>(null);

  const checkDuplicateJob = (inputTitle?: string, inputDate?: any) => {
    if (checkDebounceRef.current) {
      clearTimeout(checkDebounceRef.current);
    }
    checkDebounceRef.current = setTimeout(async () => {
      const title = (inputTitle ?? form.getFieldValue("title") ?? "").trim();
      const dateVal = inputDate ?? form.getFieldValue("date");
      if (!title || !dateVal) {
        setDuplicateJobWarning(null);
        return;
      }
      const normInput = title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();

      if (normInput.length < 2) {
        setDuplicateJobWarning(null);
        return;
      }

      const dateStr = dayjs(dateVal).format("YYYY-MM-DD");
      try {
        const jobsOnDate = await jobsApi.getJobs({ date: dateStr });
        const found = jobsOnDate.find((j) => {
          if (j.isActive === false) return false;
          const normExisting = (j.title || "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/\s+/g, " ")
            .trim();
          return normExisting === normInput;
        });
        setDuplicateJobWarning(found || null);
      } catch {
        // Silently ignore check failure
      }
    }, 250);
  };

  const loadRequestIdRef = useRef(0);
  const gpsRequestIdRef = useRef(0);

  const loadData = async () => {
    const reqId = ++loadRequestIdRef.current;
    setLoading(true);
    try {
      const [jobsData, devicesData, campaignsData, lockedFlag, levelsData] =
        await Promise.all([
          jobsApi.getJobs({
            month: selectedDateFilter ? undefined : selectedMonth,
            year: selectedDateFilter ? undefined : selectedYear,
            date: selectedDateFilter || undefined,
            campaignId:
              selectedCampaignFilter !== "ALL"
                ? selectedCampaignFilter
                : undefined,
          }),
          devicesApi.getAll(),
          jobsApi.getCampaigns(),
          payrollApi.isPeriodLocked(selectedMonth, selectedYear).catch(() => false),
          jobLevelsApi.getJobLevels().catch(() => []),
        ]);
      if (reqId !== loadRequestIdRef.current) return;
      setJobs(jobsData);
      setDevices(devicesData);
      setCampaigns(campaignsData);
      if (levelsData && levelsData.length > 0) {
        setJobLevels(levelsData);
      }
      setIsMonthLocked(Boolean(lockedFlag));
    } catch {
      if (reqId === loadRequestIdRef.current) {
        toast.error("Không thể tải danh sách công việc theo ngày!");
      }
    } finally {
      if (reqId === loadRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    loadData();
  }, [
    selectedDateFilter,
    selectedCampaignFilter,
    selectedMonth,
    selectedYear,
    currentUser?.id,
    currentUser?.role,
  ]);

  useEffect(() => {
    const handleNotifNavigate = (e: Event) => {
      const custom = e as CustomEvent;
      if (custom.detail?.tab === "jobs" && custom.detail?.item?.content) {
        const text = String(custom.detail.item.content);
        const dmyMatch = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(text);
        const ymdMatch = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
        if (dmyMatch) {
          setSelectedMonth(parseInt(dmyMatch[2], 10));
          setSelectedYear(parseInt(dmyMatch[3], 10));
        } else if (ymdMatch) {
          setSelectedMonth(parseInt(ymdMatch[2], 10));
          setSelectedYear(parseInt(ymdMatch[1], 10));
        }
      }
    };
    window.addEventListener("uth-notification-navigate", handleNotifNavigate);
    return () => {
      window.removeEventListener(
        "uth-notification-navigate",
        handleNotifNavigate,
      );
    };
  }, []);

  const formatVND = (num: number = 0) => {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
    }).format(num);
  };

  const handleCreateJob = async () => {
    if (isSubmittingJobRef.current) return;
    if (duplicateJobWarning) {
      toast.warning(
        "Job này đã tồn tại vào ngày này trên hệ thống! Vui lòng không tạo trùng lặp.",
      );
      return;
    }
    try {
      const values = await form.validateFields();
      isSubmittingJobRef.current = true;
      setIsSubmittingJob(true);

      const jobLevel = !isEmployee ? values.level || "LEVEL_1" : "OTHER";
      const maxParticipants = values.maxParticipants
        ? Number(values.maxParticipants)
        : null;

      if (!maxParticipants || maxParticipants < 1) {
        toast.warning("Vui lòng nhập số lượng người tham gia Job trước!");
        isSubmittingJobRef.current = false;
        setIsSubmittingJob(false);
        return;
      }

      const myPrimaryDept =
        parseUserDepartments(currentUser?.department)[0] ||
        specializations[0]?.code ||
        "TECHNICAL";
      const resolvedJobDepartment = isEmployee
        ? values.department &&
          userHasDepartment(currentUser?.department, values.department)
          ? values.department
          : myPrimaryDept
        : values.department || myPrimaryDept;

      // Thu thập danh sách nhân sự được thêm ban đầu
      const initialCrew: Array<{
        userId: string;
        role: string;
        roleTitle?: string;
      }> = [];
      const seenUserIds = new Set<string>();
      if (Array.isArray(values.initialAssignments)) {
        for (const item of values.initialAssignments) {
          if (item?.userId) {
            if (seenUserIds.has(item.userId)) {
              const matchedMember = users.find((u) => u.id === item.userId);
              toast.warning(
                `Nhân sự "${matchedMember?.name || "được chọn"}" bị trùng lặp! Mỗi nhân sự chỉ được đảm nhận 1 vị trí trong 1 Job.`,
              );
              isSubmittingJobRef.current = false;
              setIsSubmittingJob(false);
              return;
            }
            seenUserIds.add(item.userId);
            const matchedMember = users.find((u) => u.id === item.userId);
            const fallbackMemberDept =
              parseUserDepartments(matchedMember?.department)[0] ||
              (resolvedJobDepartment !== "ALL" ? resolvedJobDepartment : "TECHNICAL");
            initialCrew.push({
              userId: item.userId,
              role: item.role || fallbackMemberDept,
              roleTitle: item.roleTitle?.trim() || undefined,
            });
          }
        }
      }

      // Nếu là Nhân viên tạo Job, bắt buộc người tạo luôn phải có mặt trong Ekip của Job đó
      if (
        isEmployee &&
        currentUser &&
        !initialCrew.some((member) => member.userId === currentUser.id)
      ) {
        const defaultRole =
          resolvedJobDepartment !== "ALL" ? resolvedJobDepartment : myPrimaryDept;
        initialCrew.unshift({
          userId: currentUser.id,
          role: defaultRole,
          roleTitle: "Người lập Job (CTV)",
        });
      }

      if (initialCrew.length > maxParticipants) {
        toast.warning(
          `Số lượng nhân sự phân công ban đầu (${initialCrew.length}) vượt quá số lượng tối đa của Job (${maxParticipants} người)!`,
        );
        isSubmittingJobRef.current = false;
        setIsSubmittingJob(false);
        return;
      }

      const now = dayjs();
      const nowDateStr = now.format("YYYY-MM-DD");
      const startDateStr = values.date.format("YYYY-MM-DD");
      const endDateStr = (values.endDate || values.date).format("YYYY-MM-DD");

      if (startDateStr < nowDateStr) {
        toast.warning("Không thể chọn ngày bắt đầu thấp hơn ngày hiện tại!");
        isSubmittingJobRef.current = false;
        setIsSubmittingJob(false);
        return;
      }
      if (endDateStr < nowDateStr || endDateStr < startDateStr) {
        toast.warning(
          "Ngày kết thúc không được nhỏ hơn ngày hiện tại và ngày bắt đầu!",
        );
        isSubmittingJobRef.current = false;
        setIsSubmittingJob(false);
        return;
      }

      const startTimeStr = values.startTime
        ? values.startTime.format("HH:mm")
        : "";
      if (!startTimeStr) {
        toast.warning("Vui lòng chọn hoặc nhập giờ bắt đầu tác nghiệp!");
        isSubmittingJobRef.current = false;
        setIsSubmittingJob(false);
        return;
      }

      const curMinutes = now.hour() * 60 + now.minute();
      const startMinutes =
        dayjs(values.startTime).hour() * 60 + dayjs(values.startTime).minute();
      if (startDateStr === nowDateStr && startMinutes < curMinutes) {
        toast.warning(
          `Không thể chọn giờ bắt đầu thấp hơn giờ hiện tại (${now.format("HH:mm")})!`,
        );
        isSubmittingJobRef.current = false;
        setIsSubmittingJob(false);
        return;
      }

      const endTimeStr = values.endTime ? values.endTime.format("HH:mm") : "";
      if (values.endTime) {
        const endMinutes =
          dayjs(values.endTime).hour() * 60 + dayjs(values.endTime).minute();
        if (endDateStr === startDateStr && endMinutes < startMinutes) {
          toast.warning("Giờ kết thúc không được thấp hơn giờ bắt đầu!");
          isSubmittingJobRef.current = false;
          setIsSubmittingJob(false);
          return;
        }
        if (endDateStr === nowDateStr && endMinutes < curMinutes) {
          toast.warning(
            `Không thể chọn giờ kết thúc thấp hơn giờ hiện tại (${now.format("HH:mm")})!`,
          );
          isSubmittingJobRef.current = false;
          setIsSubmittingJob(false);
          return;
        }
      }
      const computedShiftTime = endTimeStr
        ? `${startTimeStr} - ${endTimeStr}`
        : `Từ ${startTimeStr}`;

      const cleanLocation = (values.location || "").trim();
      if (!cleanLocation) {
        toast.warning("Vui lòng chọn hoặc nhập địa điểm diễn ra!");
        isSubmittingJobRef.current = false;
        setIsSubmittingJob(false);
        return;
      }

      const newJob = await jobsApi.createJob({
        title: values.title.trim(),
        date: startDateStr,
        endDate: endDateStr,
        campaignId: values.campaignId || undefined,
        location: cleanLocation,
        shiftTime: computedShiftTime,
        description: values.description?.trim() || undefined,
        driveFolderUrl: values.driveUrl?.trim() || undefined,
        level: jobLevel,
        maxParticipants,
        department: resolvedJobDepartment,
        createdById: currentUser?.id,
      });

      // Thêm các thành viên (bao gồm nhân viên tạo Job) vào Ekip ngay khi tạo Job
      for (const member of initialCrew) {
        try {
          const targetUser = users.find((u) => u.id === member.userId);
          const targetPrimaryDept =
            parseUserDepartments(targetUser?.department)[0] || "TECHNICAL";
          const rawRole =
            member.role ||
            targetPrimaryDept ||
            resolvedJobDepartment ||
            "TECHNICAL";
          const memberRole =
            rawRole === "ALL" ? targetPrimaryDept : parseUserDepartments(rawRole)[0] || rawRole;
          const defaultRate = jobLevelsApi.getRateForLevelSync(
            jobLevel,
            resolvedJobDepartment,
            memberRole,
          );
          await jobsApi.assignUser(newJob.id, {
            userId: member.userId,
            role: memberRole,
            roleTitle: member.roleTitle || null,
            dailyPay: defaultRate > 0 ? defaultRate : 0,
            status: "PENDING",
          });
        } catch (assignErr) {
          console.warn("Không thể gán thành viên ban đầu:", assignErr);
        }
      }

      toast.success(
        isEmployee
          ? "Đã thêm Job mới thành công! Bạn đã được gán vào Ekip của Job này."
          : "Đã thêm Job theo ngày mới!",
      );
      setIsModalVisible(false);
      setDuplicateJobWarning(null);
      form.resetFields();
      const createdDay = dayjs(startDateStr);
      const createdMonth = createdDay.month() + 1;
      const createdYear = createdDay.year();
      const switchedPeriod =
        Boolean(selectedDateFilter && selectedDateFilter !== startDateStr) ||
        createdMonth !== selectedMonth ||
        createdYear !== selectedYear;
      if (selectedDateFilter && selectedDateFilter !== startDateStr) {
        setSelectedDateFilter("");
      }
      if (createdMonth !== selectedMonth) {
        setSelectedMonth(createdMonth);
      }
      if (createdYear !== selectedYear) {
        setSelectedYear(createdYear);
      }
      if (!switchedPeriod) {
        loadData();
      }
      onDataChanged();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err?.message || "Thêm Job thất bại!");
    } finally {
      isSubmittingJobRef.current = false;
      setIsSubmittingJob(false);
    }
  };

  const handleDeleteJob = async (id: string) => {
    try {
      const targetJob = jobs.find((j) => j.id === id);
      if (hasJobCompletedCrew(targetJob)) {
        toast.warning(
          "Không thể xóa Job vì đã có nhân sự hoàn thành công việc!",
        );
        return;
      }
      await jobsApi.deleteJob(id, targetJob);
      if (detailJobId === id) {
        setDetailJobId(null);
      }
      toast.success("Đã xóa Job!");
      loadData();
      onDataChanged();
    } catch (err: any) {
      toast.error(err?.message || "Xóa thất bại!");
    }
  };

  const handleToggleCompleteJob = async (job: Job, targetCompleted: boolean) => {
    try {
      if (targetCompleted) {
        const { completedCrewCount } = await jobsApi.completeJobWithCrew(job);
        toast.success(
          completedCrewCount > 0
            ? `Đã xác nhận Xong Job "${job.title}" và hoàn thành luôn cho ${completedCrewCount} nhân sự trong Ekip!`
            : `Đã xác nhận Xong Job "${job.title}"! Dự án này hiện đã đóng tham gia.`,
        );
      } else {
        await jobsApi.updateJob(job.id, { status: "PUBLISHED" });
        toast.success(`Đã mở lại Job "${job.title}"!`);
      }
      loadData();
      onDataChanged();
    } catch (err: any) {
      toast.error(err?.message || "Cập nhật trạng thái Job thất bại!");
    }
  };

  const handleChangeJobLevel = async (job: Job, nextLevel: string) => {
    if (!canEditPayrollJobs) return;
    const currentLevel = (job.level || "OTHER").toUpperCase();
    const normalizedNext = (nextLevel || "").trim().toUpperCase();
    if (!normalizedNext || normalizedNext === currentLevel) return;
    if (updatingJobLevelId === job.id) return;

    setUpdatingJobLevelId(job.id);
    try {
      const { updatedAssignmentsCount } = await jobsApi.updateJobLevel(
        job,
        normalizedNext,
      );
      const nextLevelInfo = getLevelInfo({ ...job, level: normalizedNext });
      toast.success(
        updatedAssignmentsCount > 0
          ? `Đã đổi cấp độ Job sang "${nextLevelInfo.label}" và cập nhật thù lao cho ${updatedAssignmentsCount} nhân sự!`
          : `Đã đổi cấp độ Job sang "${nextLevelInfo.label}"!`,
      );
      await loadData();
      onDataChanged();
    } catch (err: any) {
      toast.error(err?.message || "Cập nhật cấp độ Job thất bại!");
    } finally {
      setUpdatingJobLevelId((prev) => (prev === job.id ? null : prev));
    }
  };

  const openEmployeeJoinModal = (job: Job) => {
    if (!currentUser) return;
    if (job.status === "COMPLETED") {
      toast.warning(
        "Job này đã được xác nhận Xong Job (hoàn thành), không thể tham gia nữa!",
      );
      return;
    }
    if (isJobPastDate(job)) {
      toast.warning(
        "Job này đã qua ngày thực hiện, không thể đăng ký tham gia nữa!",
      );
      return;
    }
    if ((job.assignments || []).some((a) => a.userId === currentUser.id)) {
      toast.warning(
        "Bạn đã tham gia dự án này rồi! Mỗi nhân sự chỉ được đảm nhận 1 vị trí trong 1 Job.",
      );
      return;
    }
    const jobDept = job.department || "TECHNICAL";
    if (
      jobDept !== "ALL" &&
      !userHasDepartment(currentUser.department, jobDept)
    ) {
      const deptName =
        jobDept === "LOGISTICS"
          ? "Ban Hậu Cần"
          : jobDept === "CONTENT"
            ? "Ban Biên Tập"
            : "Ban Kỹ Thuật";
      toast.warning(
        `Dự án này chỉ dành cho nhân sự thuộc ${deptName}! Bạn đang thuộc ${formatUserDepartmentsLabel(currentUser.department)}.`,
      );
      return;
    }
    const userDept = currentUser.department || job.department || "TECHNICAL";
    const preferredRole = userDept === "ALL" ? "TECHNICAL" : userDept;

    setSelectedJob(job);
    formAssign.setFieldsValue({
      userId: currentUser.id,
      role: preferredRole,
      roleTitle: "",
      deviceIds: [],
      notes: "",
      maxParticipants:
        job.maxParticipants || Math.max(1, (job.assignments || []).length + 1),
    });
    setIsAssignModalVisible(true);
  };

  const handleAddAssignment = async () => {
    if (!selectedJob || isSubmittingAssignRef.current) return;
    if (selectedJob.status === "COMPLETED") {
      toast.warning(
        "Job này đã được xác nhận Xong Job (hoàn thành), không thể nhận thêm nhân sự tham gia!",
      );
      return;
    }
    if (isJobPastDate(selectedJob)) {
      toast.warning(
        "Job này đã qua ngày thực hiện, không thể nhận thêm nhân sự tham gia!",
      );
      return;
    }
    try {
      const values = await formAssign.validateFields();
      isSubmittingAssignRef.current = true;
      setIsSubmittingAssign(true);

      const targetUserId = isEmployee ? currentUser?.id : values.userId;
      if (!targetUserId) {
        toast.warning("Không xác định được thông tin nhân sự!");
        return;
      }

      const currentCrewCount = (selectedJob.assignments || []).filter(
        (a) => a.status !== "REJECTED",
      ).length;

      if (isEmployee) {
        if (
          selectedJob.maxParticipants &&
          currentCrewCount >= selectedJob.maxParticipants
        ) {
          toast.warning(
            `Dự án này đã đủ số lượng người tham gia (${currentCrewCount}/${selectedJob.maxParticipants} người)!`,
          );
          return;
        }
      } else {
        const targetMaxParticipants = Number(
          values.maxParticipants ?? selectedJob.maxParticipants ?? 0,
        );
        if (!targetMaxParticipants || targetMaxParticipants < 1) {
          toast.warning(
            "Phải có số lượng người tham gia Job trước khi phân công nhân sự!",
          );
          return;
        }

        if (currentCrewCount >= targetMaxParticipants) {
          toast.warning(
            `Job này đã đủ số lượng người tham gia (${currentCrewCount}/${targetMaxParticipants} người)! Vui lòng tăng giới hạn số lượng người nếu muốn phân công thêm.`,
          );
          return;
        }

        if (targetMaxParticipants !== selectedJob.maxParticipants) {
          await jobsApi.updateJob(selectedJob.id, {
            maxParticipants: targetMaxParticipants,
          });
        }
      }

      const targetMember = users.find((u) => u.id === targetUserId);
      const targetPrimaryDept =
        parseUserDepartments(targetMember?.department)[0] || "TECHNICAL";
      const rawRole =
        values.role ||
        (selectedJob.department &&
        selectedJob.department !== "ALL" &&
        userHasDepartment(targetMember?.department, selectedJob.department)
          ? selectedJob.department
          : targetPrimaryDept) ||
        selectedJob.department ||
        "TECHNICAL";
      const assignedRole =
        rawRole === "ALL" ? targetPrimaryDept : parseUserDepartments(rawRole)[0] || rawRole;

      const alreadyInJob = (selectedJob.assignments || []).some(
        (a) => a.userId === targetUserId && a.status !== "REJECTED",
      );
      if (alreadyInJob) {
        toast.warning(
          isEmployee
            ? "Bạn đã tham gia một vị trí trong dự án này rồi! Mỗi nhân sự chỉ được đảm nhận 1 vị trí trong 1 Job."
            : "Nhân sự này đã có tên trong Ekip của Job! Mỗi nhân sự chỉ được đảm nhận 1 vị trí trong 1 Job.",
        );
        return;
      }

      const isLogistics =
        assignedRole === "LOGISTICS" ||
        isLogisticsRole(assignedRole) ||
        isLogisticsRole(values.roleTitle);
      const rawDeviceIds = values.deviceIds
        ? Array.isArray(values.deviceIds)
          ? values.deviceIds.filter(Boolean)
          : [values.deviceIds].filter(Boolean)
        : [];
      const selectedDeviceIds: string[] = !isLogistics ? rawDeviceIds : [];

      if (selectedDeviceIds.length > 1) {
        toast.warning("Mỗi người chỉ được cầm 1 thiết bị!");
        return;
      }
      const hasPersonalDevice =
        !isLogistics &&
        devices.some(
          (d) => selectedDeviceIds.includes(d.id) && d.ownership === "PERSONAL",
        );
      const baseRate = jobLevelsApi.getRateForLevelSync(
        selectedJob.level,
        selectedJob.department,
        assignedRole,
      );
      const assignedRate = calculateJobPayWithDeviceAllowance(
        baseRate,
        hasPersonalDevice,
      );

      const joined = await jobsApi.joinJob(selectedJob.id, {
        userId: targetUserId,
        role: assignedRole,
        roleTitle: values.roleTitle?.trim() || null,
        dailyPay: assignedRate > 0 ? assignedRate : 0,
        deviceId: selectedDeviceIds[0],
      });

      const action = isEmployee
        ? `Bạn đã tham gia dự án "${selectedJob.title}"`
        : "Đã phân công nhân sự vào Ekip";
      toast.success(`${action}${joined.deviceId ? " và đăng ký 1 thiết bị" : ""}!`);
      setIsAssignModalVisible(false);
      formAssign.resetFields();
      loadData();
      onDataChanged();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(
        err?.message ||
          (isEmployee ? "Tham gia dự án thất bại!" : "Phân công thất bại!"),
      );
    } finally {
      isSubmittingAssignRef.current = false;
      setIsSubmittingAssign(false);
    }
  };

  const handleDeleteAssignment = async (
    assignmentId: string,
    isSelfLeave = false,
  ) => {
    try {
      await jobsApi.removeAssignment(assignmentId, { selfLeave: isSelfLeave });
      toast.success(
        isSelfLeave
          ? "Đã hủy tham gia vai trò trong dự án!"
          : "Đã xóa phân công!",
      );
      loadData();
      onDataChanged();
    } catch (err: any) {
      toast.error(
        err?.message ||
          (isSelfLeave ? "Hủy tham gia thất bại!" : "Xóa phân công thất bại!"),
      );
    }
  };

  const fetchCurrentGpsLocation = (fallbackLocation?: string) => {
    const reqId = ++gpsRequestIdRef.current;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      if (fallbackLocation)
        formCheckInOut.setFieldsValue({ location: fallbackLocation });
      return;
    }
    setIsFetchingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (reqId !== gpsRequestIdRef.current) return;
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        const locPrefix = fallbackLocation ? `${fallbackLocation} ` : "";
        formCheckInOut.setFieldsValue({
          location: `${locPrefix}(GPS: ${lat}, ${lng})`,
        });
        setIsFetchingGps(false);
      },
      () => {
        if (reqId !== gpsRequestIdRef.current) return;
        if (fallbackLocation && !formCheckInOut.getFieldValue("location")) {
          formCheckInOut.setFieldsValue({ location: fallbackLocation });
        }
        setIsFetchingGps(false);
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const openCheckInOutModal = (
    mode:
      "EVENT_CHECKIN" | "EVENT_CHECKOUT" | "DEVICE_CHECKIN" | "DEVICE_CHECKOUT",
    job: Job,
    target: { assignment?: JobAssignment; deviceAssignment?: DeviceAssignment },
  ) => {
    if (mode === "DEVICE_CHECKOUT") {
      const dateCheck = validateDeviceCheckOutDate(job.date);
      if (!dateCheck.arrived) {
        toast.warning(
          dateCheck.errorMessage || "Chưa đến ngày diễn ra sự kiện để trả máy!",
        );
        return;
      }
    }

    const existingLocation =
      mode === "EVENT_CHECKIN"
        ? target.assignment?.checkInLocation
        : mode === "EVENT_CHECKOUT"
        ? target.assignment?.checkOutLocation
        : undefined;

    formCheckInOut.resetFields();
    formCheckInOut.setFieldsValue({
      proofUrl:
        mode === "EVENT_CHECKIN"
          ? target.assignment?.checkInProofUrl || ""
          : mode === "EVENT_CHECKOUT"
            ? target.assignment?.checkOutProofUrl || ""
            : mode === "DEVICE_CHECKIN"
              ? target.deviceAssignment?.checkInProofUrl || ""
              : target.deviceAssignment?.checkOutProofUrl || "",
      checkInProofUrl: target.deviceAssignment?.checkInProofUrl || "",
      location:
        mode === "EVENT_CHECKIN"
          ? existingLocation || job.location || ""
          : mode === "EVENT_CHECKOUT"
            ? existingLocation || job.location || ""
            : "",
      deviceCondition: "AVAILABLE",
      returnNote: target.deviceAssignment?.returnNote || "",
    });

    setCheckInOutModalState({
      open: true,
      mode,
      job,
      assignment: target.assignment,
      deviceAssignment: target.deviceAssignment,
    });

    if (
      (mode === "EVENT_CHECKIN" || mode === "EVENT_CHECKOUT") &&
      !existingLocation
    ) {
      fetchCurrentGpsLocation(job.location);
    }
  };

  const handleSubmitCheckInOut = async () => {
    if (!checkInOutModalState.open || isSubmittingCheckInOut) return;
    try {
      const values = await formCheckInOut.validateFields();
      setIsSubmittingCheckInOut(true);
      const { mode, assignment, deviceAssignment } = checkInOutModalState;

      if (mode === "EVENT_CHECKIN" && assignment) {
        const isUpdate = Boolean(assignment.checkInProofUrl);
        await jobsApi.checkInAssignment(assignment.id, {
          proofUrl: values.proofUrl,
          location: values.location,
        });
        toast.success(
          isUpdate
            ? "Đã cập nhật ảnh Check-in sự kiện mới!"
            : "Đã Check-in có mặt tại sự kiện kèm minh chứng Timemark!",
        );
      } else if (mode === "EVENT_CHECKOUT" && assignment) {
        const isUpdate = Boolean(assignment.checkOutProofUrl);
        await jobsApi.checkOutAssignment(assignment.id, {
          proofUrl: values.proofUrl,
          location: values.location,
        });
        toast.success(
          isUpdate
            ? "Đã cập nhật ảnh Check-out sự kiện mới!"
            : "Đã Check-out kết thúc sự kiện kèm minh chứng Timemark!",
        );
      } else if (mode === "DEVICE_CHECKIN" && deviceAssignment) {
        const isUpdate = Boolean(deviceAssignment.checkInProofUrl);
        await devicesApi.checkInDevice(deviceAssignment.id, {
          proofUrl: values.proofUrl,
        });
        toast.success(
          isUpdate
            ? `Đã cập nhật ảnh nhận thiết bị "${deviceAssignment.device?.name}"!`
            : `Đã Check-in nhận thiết bị "${deviceAssignment.device?.name}" (Timemark)!`,
        );
      } else if (mode === "DEVICE_CHECKOUT" && deviceAssignment) {
        const dateCheck = validateDeviceCheckOutDate(checkInOutModalState.job?.date);
        if (!dateCheck.arrived) {
          toast.warning(
            dateCheck.errorMessage || "Chưa đến ngày diễn ra sự kiện để trả máy!",
          );
          setIsSubmittingCheckInOut(false);
          return;
        }
        const isUpdate = Boolean(deviceAssignment.checkOutProofUrl);
        await devicesApi.returnDevice(deviceAssignment.id, {
          jobDate: checkInOutModalState.job?.date,
          checkOutProofUrl: values.proofUrl,
          checkInProofUrl: values.checkInProofUrl || deviceAssignment.checkInProofUrl || undefined,
          deviceCondition: values.deviceCondition || "AVAILABLE",
          returnNote: values.returnNote,
          bypassLock: isLeadOrAdmin,
        });
        toast.success(
          isUpdate
            ? `Đã cập nhật ảnh trả thiết bị "${deviceAssignment.device?.name}"!`
            : `Đã Check-out & hoàn trả thiết bị "${deviceAssignment.device?.name}" (Timemark)!`,
        );
      }

      setCheckInOutModalState((prev) => ({ ...prev, open: false }));
      formCheckInOut.resetFields();
      loadData();
      onDataChanged();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(
        err?.message || "Lưu thông tin Check-in / Check-out thất bại!",
      );
    } finally {
      setIsSubmittingCheckInOut(false);
    }
  };

  const handleDeleteProof = async (
    type: string,
    target: { assignment?: JobAssignment; deviceAssignment?: DeviceAssignment },
  ) => {
    try {
      if (type === "EVENT_CHECKIN" && target.assignment) {
        await jobsApi.clearAssignmentProof(target.assignment.id, "CHECKIN");
        toast.success(
          "Đã xóa ảnh Check-in sự kiện! Bạn có thể nộp lại ảnh mới bất cứ lúc nào.",
        );
      } else if (type === "EVENT_CHECKOUT" && target.assignment) {
        await jobsApi.clearAssignmentProof(target.assignment.id, "CHECKOUT");
        toast.success(
          "Đã xóa ảnh Check-out sự kiện! Bạn có thể nộp lại ảnh mới.",
        );
      } else if (type === "DEVICE_CHECKIN" && target.deviceAssignment) {
        await devicesApi.clearDeviceAssignmentProof(
          target.deviceAssignment.id,
          "CHECKIN",
        );
        toast.success(
          `Đã xóa ảnh nhận máy "${target.deviceAssignment.device?.name || "thiết bị"}"! Bạn có thể chụp lại ảnh mới.`,
        );
      } else if (type === "DEVICE_CHECKOUT" && target.deviceAssignment) {
        await devicesApi.clearDeviceAssignmentProof(
          target.deviceAssignment.id,
          "CHECKOUT",
        );
        toast.success(
          `Đã hủy trả máy "${target.deviceAssignment.device?.name || "thiết bị"}". Máy đã quay lại trạng thái đang mượn.`,
        );
      }
      loadData();
      onDataChanged();
    } catch (err: any) {
      toast.error(err?.message || "Xóa ảnh minh chứng thất bại!");
    }
  };

  const handleUnassignDevice = async (
    job: Job,
    da: DeviceAssignment,
  ) => {
    try {
      await devicesApi.unassignDevice(da.id);
      const isPersonal =
        da.ownershipType === "PERSONAL" ||
        da.device?.ownership === "PERSONAL";

      if (isPersonal && da.operatorId && !isEmployee) {
        const remainingPersonalDevs = (job.deviceAssignments || []).filter(
          (d) =>
            d.id !== da.id &&
            d.operatorId === da.operatorId &&
            d.isActive !== false &&
            (d.ownershipType === "PERSONAL" || d.device?.ownership === "PERSONAL"),
        );
        if (remainingPersonalDevs.length === 0) {
          const targetAssignment = (job.assignments || []).find(
            (a) => a.userId === da.operatorId && a.status !== "REJECTED",
          );
          if (targetAssignment) {
            const baseLevelRate = jobLevelsApi.getRateForLevelSync(
              job.level,
              job.department,
              targetAssignment.role,
            );
            await jobsApi
              .updateAssignment(targetAssignment.id, {
                dailyPay: baseLevelRate,
              })
              .catch(() => {});
          }
        }
      }

      toast.success(
        isPersonal
          ? "Đã gỡ máy cá nhân và khôi phục thù lao chuẩn của Job!"
          : `Đã hoàn trả thiết bị "${da.device?.name || "thiết bị"}" về kho Media UTH!`,
      );
      loadData();
      onDataChanged();
    } catch (err: any) {
      toast.error(err?.message || "Không thể gỡ thiết bị!");
    }
  };

  const handleCompleteJobAssignment = async (
    job: Job,
    assignment: JobAssignment,
    isSuperAdminOverride = false,
  ) => {
    try {
      await jobsApi.completeAssignment(
        assignment,
        job.deviceAssignments || [],
        {
          isSuperAdminOverride,
          jobLevel: job.level,
          jobDepartment: job.department,
          skipDailyPayUpdate: isEmployee,
        },
      );
      const usesPersonal = checkUserUsesPersonalDevice(
        assignment.userId,
        job.deviceAssignments || [],
      );
      const levelRate = jobLevelsApi.getRateForLevelSync(
        job.level,
        job.department,
        assignment.role,
      );
      const finalRate = calculateJobPayWithDeviceAllowance(
        levelRate,
        usesPersonal,
      );
      const payNotice =
        !isEmployee && finalRate > 0
          ? ` Đã tự động áp dụng thù lao: ${finalRate.toLocaleString("vi-VN")} ₫${usesPersonal ? " (đã bao gồm +15% máy cá nhân)" : ""}.`
          : "";
      toast.success(
        isSuperAdminOverride
          ? `Đã duyệt đặc cách hoàn thành Job cho ${assignment.user?.name || "nhân sự"}!${payNotice}`
          : `Đã xác nhận hoàn thành Job cho ${assignment.user?.name || "bạn"}!${payNotice}`,
      );
      loadData();
      onDataChanged();
    } catch (err: any) {
      toast.error(
        err?.message ||
          "Chưa đủ điều kiện Check-in / Check-out để hoàn thành Job!",
      );
    }
  };

  const handleAssignDevice = async () => {
    if (!selectedJob || isSubmittingDeviceRef.current) return;
    try {
      const values = await formDevice.validateFields();
      isSubmittingDeviceRef.current = true;
      setIsSubmittingDevice(true);

      const targetOperatorId =
        isEmployee && currentUser ? currentUser.id : values.operatorId;

      if (selectedJob.status === "COMPLETED") {
        toast.warning(
          "Job này đã được xác nhận hoàn tất (Xong Job), không thể chọn hoặc gán thêm thiết bị!",
        );
        isSubmittingDeviceRef.current = false;
        setIsSubmittingDevice(false);
        return;
      }

      const isOperatorInJob = (selectedJob.assignments || []).some(
        (a) => a.userId === targetOperatorId && a.status !== "REJECTED",
      );
      if (!isOperatorInJob) {
        toast.warning(
          "Chỉ nhân sự đã tham gia trong Ekip của Job này mới được chọn / nhận thiết bị!",
        );
        isSubmittingDeviceRef.current = false;
        setIsSubmittingDevice(false);
        return;
      }

      const operatorAssignments = (selectedJob.assignments || []).filter(
        (a) => a.userId === targetOperatorId && a.status !== "REJECTED",
      );

      const isOperatorDone =
        operatorAssignments.length > 0 &&
        (operatorAssignments.some(
          (a) =>
            a.status === "APPROVED" ||
            Boolean(a.completedAt) ||
            isAssignmentCompleted(a),
        ) ||
          isOperatorDoneInJob(selectedJob.assignments, targetOperatorId) ||
          isUserLockedInJob(selectedJob.assignments, targetOperatorId));

      if (isOperatorDone) {
        toast.warning(
          targetOperatorId === currentUser?.id
            ? "Bạn đã hoàn thành công việc trong Job này nên không thể chọn / mượn thiết bị!"
            : "Nhân sự này đã hoàn thành công việc trong Job nên không thể gán thêm thiết bị!",
        );
        isSubmittingDeviceRef.current = false;
        setIsSubmittingDevice(false);
        return;
      }
      const isOnlyLogistics =
        operatorAssignments.length > 0 &&
        operatorAssignments.every(
          (a) => isLogisticsRole(a.role) || isLogisticsRole(a.roleTitle),
        );
      if (isOnlyLogistics) {
        toast.warning(
          isEmployee
            ? "Bạn đang tham gia vai trò Hậu cần nên không nhận mượn thiết bị máy móc!"
            : "Nhân sự này đảm nhận vai trò Hậu cần, không thuộc ban sử dụng thiết bị máy móc!",
        );
        return;
      }

      const alreadyHoldingDev = (selectedJob.deviceAssignments || []).find(
        (da) =>
          da.operatorId === targetOperatorId &&
          da.isActive !== false &&
          da.status === "BORROWED",
      );
      if (alreadyHoldingDev) {
        const isHoldingMedia =
          alreadyHoldingDev.ownershipType !== "PERSONAL" &&
          alreadyHoldingDev.device?.ownership !== "PERSONAL";
        const msg = isHoldingMedia
          ? isEmployee
            ? `Bạn đã chọn máy Media UTH ("${alreadyHoldingDev.device?.name || "máy"}") cho Job này rồi, không thể chọn thêm máy cá nhân!`
            : `Nhân sự này đã nhận máy Media UTH ("${alreadyHoldingDev.device?.name || "máy"}") trong Job này, không thể chọn thêm máy cá nhân!`
          : isEmployee
            ? `Bạn đã đăng ký máy cá nhân ("${alreadyHoldingDev.device?.name || "máy"}") cho Job này rồi, không thể chọn thêm máy Media UTH!`
            : `Nhân sự này đã đăng ký máy cá nhân ("${alreadyHoldingDev.device?.name || "máy"}") trong Job này, không thể chọn thêm máy Media UTH!`;

        toast.warning(msg);
        isSubmittingDeviceRef.current = false;
        setIsSubmittingDevice(false);
        return;
      }

      const isPersonal = values.ownershipType === "PERSONAL";
      let deviceIds: string[] = Array.isArray(values.deviceId)
        ? values.deviceId.filter(Boolean)
        : values.deviceId
          ? [values.deviceId]
          : [];

      // Kiểm tra 1 người chỉ được cầm 1 thiết bị
      if (
        isPersonal &&
        values.customPersonalDevice?.trim() &&
        deviceIds.length > 0
      ) {
        toast.warning(
          "Mỗi người chỉ được cầm 1 thiết bị! Vui lòng chỉ nhập tên máy mới HOẶC chọn máy có sẵn trong danh sách.",
        );
        isSubmittingDeviceRef.current = false;
        setIsSubmittingDevice(false);
        return;
      }

      // Nếu là thiết bị cá nhân và có tự nhập tên máy cá nhân
      if (isPersonal && values.customPersonalDevice?.trim()) {
        const customName = values.customPersonalDevice.trim();
        const personalCategory = values.personalDeviceCategory || "CAMERA";
        const personalAccessories = values.personalDeviceAccessories?.trim() || "";
        let existingPersonalDev = devices.find(
          (d) =>
            d.ownership === "PERSONAL" &&
            d.name.toLowerCase() === customName.toLowerCase() &&
            (!d.ownerId || d.ownerId === targetOperatorId),
        );
        if (!existingPersonalDev) {
          const opUser = users.find((u) => u.id === targetOperatorId);
          existingPersonalDev = await devicesApi.create({
            name: customName,
            category: personalCategory,
            specs: personalAccessories || undefined,
            ownership: "PERSONAL",
            ownerId: targetOperatorId,
            ownerName: opUser?.name || "Cá nhân",
            status: "IN_USE",
            notes: `Thiết bị cá nhân do thành viên tự mang tác nghiệp${personalAccessories ? ` (Phụ kiện: ${personalAccessories})` : ""}`,
          });
        }
        if (existingPersonalDev && !deviceIds.includes(existingPersonalDev.id)) {
          deviceIds.push(existingPersonalDev.id);
        }
      }

      if (deviceIds.length > 1) {
        toast.warning("Mỗi người chỉ được cầm 1 thiết bị!");
        isSubmittingDeviceRef.current = false;
        setIsSubmittingDevice(false);
        return;
      }

      if (deviceIds.length === 0) {
        toast.warning(
          isPersonal
            ? "Vui lòng nhập tên thiết bị cá nhân mang theo hoặc chọn thiết bị cá nhân có sẵn!"
            : "Vui lòng chọn ít nhất 1 thiết bị từ kho Media UTH!",
        );
        isSubmittingDeviceRef.current = false;
        setIsSubmittingDevice(false);
        return;
      }

      let hasAnyConflict = false;

      const categoryLabels: Record<string, string> = {
        CAMERA: "Máy ảnh / Camera",
        LENS: "Ống kính / Lens",
        GIMBAL: "Gimbal / Chống rung",
        AUDIO: "Micro / Thu âm",
        LIGHT: "Đèn quay phim",
        DRONE: "Flycam / Drone",
        ACCESSORY: "Phụ kiện",
        OTHER_TECH: "Thiết bị công nghệ khác",
      };
      const catLabel =
        categoryLabels[values.personalDeviceCategory] || "Thiết bị cá nhân";
      const personalDetailNote =
        isPersonal && values.customPersonalDevice
          ? `Thiết bị cá nhân: ${values.customPersonalDevice.trim()} [${catLabel}]${values.personalDeviceAccessories?.trim() ? ` · Phụ kiện: ${values.personalDeviceAccessories.trim()}` : ""}`
          : undefined;

      for (const devId of deviceIds) {
        const devItem = devices.find((d) => d.id === devId);
        const itemOwnership =
          isPersonal || devItem?.ownership === "PERSONAL"
            ? "PERSONAL"
            : "UTH_MEDIA";

        const res = await devicesApi.assignDevice({
          jobId: selectedJob.id,
          deviceId: devId,
          operatorId: targetOperatorId,
          borrowDate: selectedJob.date,
          shiftTime: values.shiftTime || selectedJob.shiftTime,
          handoverNote: values.handoverNote || personalDetailNote,
          ownershipType: itemOwnership,
        });
        if (res?.hasConflict) {
          hasAnyConflict = true;
          toast.warning("Phát hiện trùng lịch thiết bị!");
          setConflictAlert(res.conflictWarning);
        }
      }

      // Tự động tăng 15% thù lao nếu nhân sự sử dụng thiết bị cá nhân (chỉ Admin cập nhật trực tiếp; với EMPLOYEE trigger DB tự đồng bộ)
      if (!isEmployee) {
        const targetAssignment = (selectedJob.assignments || []).find(
          (a) => a.userId === targetOperatorId && a.status !== "REJECTED",
        );
        const baseLevelRate = jobLevelsApi.getRateForLevelSync(
          selectedJob.level,
          selectedJob.department,
          targetAssignment?.role,
        );
        if (targetAssignment && baseLevelRate > 0) {
          if (isPersonal) {
            const boostedPay = calculateJobPayWithDeviceAllowance(baseLevelRate, true);
            await jobsApi
              .updateAssignment(targetAssignment.id, {
                dailyPay: boostedPay,
              })
              .catch(() => {});
          } else {
            const jobDevs = selectedJob.deviceAssignments || [];
            const hasOtherPers = jobDevs.some(
              (da) =>
                da.operatorId === targetOperatorId &&
                da.isActive !== false &&
                da.ownershipType === "PERSONAL" &&
                !deviceIds.includes(da.deviceId),
            );
            if (!hasOtherPers && targetAssignment.dailyPay === calculateJobPayWithDeviceAllowance(baseLevelRate, true)) {
              await jobsApi
                .updateAssignment(targetAssignment.id, {
                  dailyPay: baseLevelRate,
                })
                .catch(() => {});
            }
          }
        }
      }

      if (!hasAnyConflict) {
        const opUser = users.find((u) => u.id === targetOperatorId);
        const opName = isEmployee ? "bạn" : opUser?.name || "nhân sự";
        toast.success(
          isPersonal
            ? isEmployee
              ? "Đã xác nhận sử dụng thiết bị cá nhân cho Job thành công!"
              : `Đã bàn giao thiết bị cá nhân cho ${opName} thành công!`
            : isEmployee
              ? "Đã chọn mượn thiết bị từ kho Media UTH thành công! Hãy nhớ Check-in Timemark khi nhận máy."
              : "Đã bàn giao thiết bị từ kho Media UTH cho nhân sự trong Ekip phụ trách!",
        );
        setIsDeviceModalVisible(false);
        formDevice.resetFields();
      }
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(
        err.message ||
          err.response?.data?.message ||
          "Chọn / gán thiết bị thất bại!",
      );
    } finally {
      isSubmittingDeviceRef.current = false;
      setIsSubmittingDevice(false);
    }
  };

  const handleAddDeliverable = async () => {
    if (!selectedJob || isSubmittingDeliverableRef.current) return;
    try {
      const values = await formDeliverable.validateFields();
      const finalDriveUrl = (
        values.driveUrl ||
        selectedJob.driveFolderUrl ||
        ""
      ).trim();
      if (!finalDriveUrl) {
        toast.error(
          "Vui lòng gắn link thư mục / file Google Drive cho sản phẩm!",
        );
        return;
      }

      isSubmittingDeliverableRef.current = true;
      setIsSubmittingDeliverable(true);

      await jobsApi.addDeliverable(selectedJob.id, {
        title: values.title.trim(),
        driveUrl: finalDriveUrl,
        editorId: values.editorId || currentUser?.id,
        status: values.status || "RAW",
        publishedUrl: values.publishedUrl?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
      });
      toast.success("Đã nộp sản phẩm Media bàn giao thành công!");
      setIsDeliverableModalVisible(false);
      formDeliverable.resetFields();
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error(err.message || "Nộp sản phẩm Media thất bại!");
    } finally {
      isSubmittingDeliverableRef.current = false;
      setIsSubmittingDeliverable(false);
    }
  };

  const handleUpdateDeliverableStatus = async (
    deliverableId: string,
    status: "RAW" | "EDITING" | "APPROVED" | "PUBLISHED",
  ) => {
    try {
      await jobsApi.updateDeliverable(deliverableId, { status });
      toast.success("Đã cập nhật trạng thái sản phẩm Media!");
      loadData();
    } catch {
      toast.error("Cập nhật trạng thái thất bại!");
    }
  };

  const handleDeleteDeliverable = async (deliverableId: string) => {
    try {
      await jobsApi.deleteDeliverable(deliverableId);
      toast.success("Đã xóa sản phẩm bàn giao!");
      loadData();
    } catch {
      toast.error("Xóa sản phẩm thất bại!");
    }
  };

  const handleCreateCampaign = async () => {
    try {
      const values = await formCampaign.validateFields();
      await jobsApi.createCampaign({
        name: values.name,
        description: values.description || undefined,
        startDate: values.startDate
          ? values.startDate.format("YYYY-MM-DD")
          : undefined,
        endDate: values.endDate
          ? values.endDate.format("YYYY-MM-DD")
          : undefined,
      });
      toast.success("Đã tạo chiến dịch truyền thông mới!");
      formCampaign.resetFields();
      loadData();
    } catch (err: any) {
      if (err?.errorFields) return;
      toast.error("Tạo chiến dịch thất bại!");
    }
  };

  const handleDeleteCampaign = async (id: string) => {
    try {
      await jobsApi.deleteCampaign(id);
      toast.success("Đã xóa chiến dịch!");
      if (selectedCampaignFilter === id) setSelectedCampaignFilter("ALL");
      loadData();
    } catch {
      toast.error("Không thể xóa chiến dịch đang có Job gắn kèm!");
    }
  };

  const getDeliverableStatusMeta = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return { label: "Đã đăng bài", color: "green" };
      case "APPROVED":
        return { label: "Đã duyệt", color: "cyan" };
      case "EDITING":
        return { label: "Đang dựng", color: "processing" };
      default:
        return { label: "File thô (RAW)", color: "default" };
    }
  };

  const getDeviceOptionForJobDate = (d: Device, rawDate?: string) => {
    const isUnderMaintenance =
      d.status === "MAINTENANCE" || d.status === "RETIRED";
    const targetDate = rawDate ? String(rawDate).slice(0, 10) : "";
    const borrowedOnSameDay =
      !isUnderMaintenance &&
      Boolean(
        targetDate &&
        ((d.assignments || []).some((a) => {
          if (a.status !== "BORROWED" || a.isActive === false) return false;
          const aDate = (a.job?.date || a.borrowDate || "").slice(0, 10);
          return aDate === targetDate;
        }) ||
          jobs.some(
            (j) =>
              String(j.date).slice(0, 10) === targetDate &&
              (j.deviceAssignments || []).some(
                (da) =>
                  da.deviceId === d.id &&
                  da.status === "BORROWED" &&
                  da.isActive !== false,
              ),
          )),
      );
    const borrowedOnOtherDay =
      !isUnderMaintenance &&
      !borrowedOnSameDay &&
      ((d.assignments || []).some(
        (a) => a.status === "BORROWED" && a.isActive !== false,
      ) ||
        d.status === "IN_USE");

    const statusLabel = isUnderMaintenance
      ? "Đang bảo trì"
      : borrowedOnSameDay
        ? `Đã có người mượn ngày ${dayjs(targetDate).format("DD/MM")}`
        : borrowedOnOtherDay
          ? "Sẵn sàng cho ngày này (Đang mượn ngày khác)"
          : "Sẵn sàng";

    return {
      value: d.id,
      disabled: isUnderMaintenance || borrowedOnSameDay,
      label: `[${d.code}] ${d.name} (${
        d.ownership === "PERSONAL" ? "Cá nhân" : "Media UTH"
      }) — [${statusLabel}]`,
    };
  };

  const getDeptMeta = (dept?: string) => {
    const code = (dept || "TECHNICAL").toUpperCase();
    if (code === "LOGISTICS") {
      return {
        label: "Hậu Cần",
        fullLabel: "Ban Hậu Cần",
        badgeVariant: "teal" as BadgeVariant,
        solidPillClass: "dj-dept-pill-logistics",
        softChipClass:
          "bg-[#F0FDFA] text-[#0F766E] border-[#5EEAD4] dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/60",
        icon: <Wrench className="size-3" />,
        dotClass: "bg-[#0D9488]",
        textClass: "text-[#0F766E]",
        pillClass: "bg-white text-[#0F766E] border-[#0D9488]",
        cardClass: "dj-accent-logistics",
        borderLeftClass: "border-l-[#0D9488]",
      };
    }
    if (code === "CONTENT") {
      return {
        label: "Biên Tập",
        fullLabel: "Ban Biên Tập",
        badgeVariant: "warning" as BadgeVariant,
        solidPillClass: "dj-dept-pill-content",
        softChipClass:
          "bg-[#FFF4EB] text-[#9A460E] border-[#F2BC8E] dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/60",
        icon: <PenLine className="size-3" />,
        dotClass: "bg-[#C86419]",
        textClass: "text-[#9A460E]",
        pillClass: "bg-white text-[#9A460E] border-[#C86419]",
        cardClass: "dj-accent-content",
        borderLeftClass: "border-l-[#C86419]",
      };
    }
    if (code === "ALL") {
      return {
        label: "Toàn Đội",
        fullLabel: "Toàn Đội",
        badgeVariant: "neutral" as BadgeVariant,
        solidPillClass: "dj-dept-pill-all",
        softChipClass:
          "bg-slate-100 text-slate-700 border-slate-300/80 dark:bg-slate-800/70 dark:text-slate-200 dark:border-slate-700",
        icon: <Users className="size-3" />,
        dotClass: "bg-slate-600",
        textClass: "text-slate-700",
        pillClass: "bg-white text-slate-700 border-slate-500",
        cardClass: "dj-accent-all",
        borderLeftClass: "border-l-slate-600",
      };
    }
    return {
      label: "Kỹ Thuật",
      fullLabel: "Ban Kỹ Thuật",
      badgeVariant: "info" as BadgeVariant,
      solidPillClass: "dj-dept-pill-technical",
      softChipClass:
        "bg-[#EFF6FF] text-[#14467D] border-[#93C5FD] dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60",
      icon: <Video className="size-3" />,
      dotClass: "bg-[#1D5FA7]",
      textClass: "text-[#14467D]",
      pillClass: "bg-white text-[#14467D] border-[#1D5FA7]",
      cardClass: "dj-accent-technical",
      borderLeftClass: "border-l-[#1D5FA7]",
    };
  };

  const getLevelInfo = (record: Job) => {
    const isAllDeptJob = String(record.department || "").toUpperCase() === "ALL";
    const targetDept = resolveJobLevelDepartment(record.department);
    const matchedLevel =
      jobLevels.find(
        (lvl) =>
          lvl.code === record.level &&
          (lvl.department || "TECHNICAL") === targetDept,
      ) || jobLevels.find((lvl) => lvl.code === record.level);

    if (matchedLevel) {
      const cleanLevelName = matchedLevel.name
        .replace(/^[⭐🔷⚪🏆💎🚀🎬📸✨⚡\s]+/, "")
        .split("(")[0]
        .split("/")[0]
        .trim();
      const tooltipText = isAllDeptJob
        ? `Mức thù lao theo Ban: ${JOB_LEVEL_DEPARTMENTS.map(
            (d) =>
              `${JOB_LEVEL_DEPARTMENT_META[d].shortLabel} ${jobLevelsApi
                .getRateForLevelSync(record.level, d)
                .toLocaleString("vi-VN")} ₫`,
          ).join(" · ")}`
        : `Mức thù lao (${JOB_LEVEL_DEPARTMENT_META[targetDept].shortLabel}): ${matchedLevel.defaultPay.toLocaleString("vi-VN")} ₫ / người`;
      return { label: cleanLevelName, tooltip: tooltipText };
    }
    if (record.level === "LEVEL_1") return { label: "Level 1", tooltip: "" };
    if (record.level === "LEVEL_2") return { label: "Level 2", tooltip: "" };
    return { label: "Khác", tooltip: "" };
  };

  const getJobLevelSelectOptions = (
    department?: string | null,
    currentLevel?: string | null,
  ) => {
    const deptUpper = String(department || "TECHNICAL").toUpperCase();
    const isAllDept = deptUpper === "ALL";
    const resolvedDept = resolveJobLevelDepartment(deptUpper);
    const cleanName = (raw: string) =>
      raw
        .replace(/^[⭐🔷⚪🏆💎🚀🎬📸✨⚡\s]+/, "")
        .split("(")[0]
        .split("/")[0]
        .trim();

    const opts = isAllDept
      ? Array.from(
          new Map(
            jobLevels
              .filter((lvl) => lvl.isActive !== false)
              .map((lvl) => [
                lvl.code,
                {
                  value: lvl.code,
                  label: `${cleanName(lvl.name)} (${JOB_LEVEL_DEPARTMENTS.map(
                    (d) =>
                      `${JOB_LEVEL_DEPARTMENT_META[d].shortLabel} ${Math.round(
                        jobLevelsApi.getRateForLevelSync(lvl.code, d) / 1000,
                      )}k`,
                  ).join(" · ")})`,
                },
              ]),
          ).values(),
        )
      : jobLevels
          .filter(
            (lvl) =>
              lvl.isActive !== false &&
              (lvl.department || "TECHNICAL") === resolvedDept,
          )
          .map((lvl) => ({
            value: lvl.code,
            label: `${cleanName(lvl.name)} (${lvl.defaultPay.toLocaleString("vi-VN")} ₫)`,
          }));

    const resolvedCurrent = currentLevel || "OTHER";
    if (!opts.some((o) => o.value === resolvedCurrent)) {
      const fallbackLabel = getLevelInfo({
        department: department || "TECHNICAL",
        level: resolvedCurrent,
      } as Job).label;
      opts.push({ value: resolvedCurrent, label: fallbackLabel });
    }
    return opts;
  };

  const renderJobLevelControl = (
    record: Job,
    variant: "modal" | "table" | "card" | "mobile",
  ) => {
    if (isEmployee) return null;
    const levelInfo = getLevelInfo(record);

    if (!canEditPayrollJobs) {
      if (variant === "modal" || variant === "table") {
        const textClass =
          variant === "modal"
            ? "font-medium text-slate-600 dark:text-muted-foreground"
            : "text-[12.5px] font-medium text-slate-500 dark:text-muted-foreground";
        return levelInfo.tooltip ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <span
                  onClick={(e) => e.stopPropagation()}
                  className={`${textClass} cursor-help`}
                />
              }
            >
              {levelInfo.label}
            </TooltipTrigger>
            <TooltipContent>{levelInfo.tooltip}</TooltipContent>
          </Tooltip>
        ) : (
          <span className={textClass}>{levelInfo.label}</span>
        );
      }
      return (
        <span
          className={
            variant === "mobile"
              ? "font-medium text-slate-600"
              : "text-[12.5px] font-medium text-slate-500"
          }
        >
          {levelInfo.label}
        </span>
      );
    }

    const triggerClassMap: Record<typeof variant, string> = {
      modal:
        "h-7 w-auto min-w-[152px] max-w-[240px] rounded-lg border-slate-200 dark:border-border bg-white dark:bg-card text-xs font-semibold text-slate-700 dark:text-foreground hover:border-[#007a73]/60",
      table:
        "h-7 w-auto min-w-[126px] max-w-[175px] rounded-lg border-slate-200/90 dark:border-border bg-white dark:bg-card text-[12px] font-medium text-slate-700 dark:text-foreground hover:border-[#007a73]/60",
      card:
        "h-7 w-auto min-w-[136px] max-w-[200px] rounded-lg border-slate-200/90 dark:border-border bg-white dark:bg-card text-[12px] font-medium text-slate-700 dark:text-foreground hover:border-[#007a73]/60",
      mobile:
        "h-6 w-auto min-w-[120px] max-w-[180px] rounded-md border-slate-200 dark:border-border bg-white dark:bg-card text-[11.5px] font-medium text-slate-700 dark:text-foreground",
    };

    return (
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        className="inline-flex items-center"
        title="Chọn hoặc đổi cấp độ Job (tự động cập nhật thù lao Ekip)"
      >
        <SelectField
          size="sm"
          value={record.level || "OTHER"}
          disabled={updatingJobLevelId === record.id}
          options={getJobLevelSelectOptions(record.department, record.level)}
          onChange={(val) => {
            if (val) void handleChangeJobLevel(record, String(val));
          }}
          className={triggerClassMap[variant]}
        />
      </div>
    );
  };

  const openAssignModalForJob = (record: Job) => {
    if (record.status === "COMPLETED") {
      toast.warning(
        "Job này đã được xác nhận Xong Job (hoàn thành), không thể phân công thêm nhân sự!",
      );
      return;
    }
    if (isJobPastDate(record)) {
      toast.warning(
        "Job này đã qua ngày thực hiện, không thể phân công thêm nhân sự!",
      );
      return;
    }
    setSelectedJob(record);
    formAssign.setFieldsValue({
      role: "TECHNICAL",
      maxParticipants:
        record.maxParticipants ||
        Math.max(1, (record.assignments || []).length + 1),
    });
    setIsAssignModalVisible(true);
  };

  const openDeviceModalForJob = (record: Job) => {
    const activeCrew = (record.assignments || []).filter(
      (a) => a.status !== "REJECTED",
    );
    if (activeCrew.length === 0) {
      toast.warning(
        "Vui lòng tham gia vào Ekip của Job này trước khi chọn thiết bị!",
      );
      return;
    }
    const isMyJoinedJob = activeCrew.some((a) => a.userId === currentUser?.id);
    const myAssignments = activeCrew.filter((a) => a.userId === currentUser?.id);
    const isMyCrewDone =
      myAssignments.length > 0 &&
      (myAssignments.some(
        (a) =>
          a.status === "APPROVED" ||
          Boolean(a.completedAt) ||
          isAssignmentCompleted(a),
      ) ||
        isOperatorDoneInJob(record.assignments, currentUser?.id) ||
        isUserLockedInJob(record.assignments, currentUser?.id));

    setSelectedJob(record);
    setConflictAlert(null);
    formDevice.resetFields();
    if (isMyJoinedJob && currentUser && !isMyCrewDone) {
      formDevice.setFieldsValue({
        operatorId: currentUser.id,
        ownershipType: "UTH_MEDIA",
      });
    } else {
      const firstEligible = activeCrew.find(
        (a) =>
          a.status !== "APPROVED" &&
          !a.completedAt &&
          !isAssignmentCompleted(a) &&
          !isLogisticsRole(a.role) &&
          !isLogisticsRole(a.roleTitle),
      );
      if (firstEligible) {
        formDevice.setFieldsValue({
          operatorId: firstEligible.userId,
          ownershipType: "UTH_MEDIA",
        });
      } else {
        formDevice.setFieldsValue({ ownershipType: "UTH_MEDIA" });
      }
    }
    setIsDeviceModalVisible(true);
  };

  const openDeliverableModalForJob = (record: Job) => {
    setSelectedJob(record);
    formDeliverable.resetFields();
    const jobDriveUrl =
      record.driveFolderUrl ||
      record.deliverables?.find((d) => d.driveUrl)?.driveUrl ||
      "";
    formDeliverable.setFieldsValue({
      editorId: currentUser?.id,
      status: "RAW",
      driveUrl: jobDriveUrl,
    });
    setIsDeliverableModalVisible(true);
  };

  const renderJobStatusBadge = (record: Job) => {
    const isCompleted = record.status === "COMPLETED";
    const isPastDate = (record.endDate || record.date) < todayStr;
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0 whitespace-nowrap border border-solid ${
          isCompleted
            ? "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60"
            : isPastDate
              ? "bg-slate-100 text-slate-500 border-slate-200/80 dark:bg-muted dark:text-muted-foreground dark:border-border"
              : "bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60"
        }`}
      >
        {isCompleted ? (
          <CheckCircle2 className="size-3.5" />
        ) : (
          <span
            className={`size-1.5 rounded-full ${
              isPastDate ? "bg-slate-400" : "bg-sky-500 dark:bg-sky-400"
            }`}
          />
        )}
        <span>
          {isCompleted
            ? "Đã xong"
            : isPastDate
              ? "Đã qua ngày"
              : "Đang triển khai"}
        </span>
      </span>
    );
  };

  const renderJobStatusToggle = (record: Job, compact = false) => {
    if (!isLeadOrAdmin || isMonthLocked) return null;
    const isCompleted = record.status === "COMPLETED";
    if (!isCompleted) {
      const pendingCrewCount = (record.assignments || []).filter(
        (a) =>
          a.isActive !== false &&
          a.status !== "REJECTED" &&
          !isAssignmentCompleted(a),
      ).length;
      const confirmDescription =
        pendingCrewCount > 0
          ? `Bạn có chắc chắn muốn xác nhận Xong Job "${record.title}"? Hệ thống sẽ đóng tham gia và tự động hoàn thành luôn cho ${pendingCrewCount} nhân sự chưa hoàn thành trong Ekip.`
          : `Bạn có chắc chắn muốn xác nhận Xong Job "${record.title}"? Sau khi ấn xong, Job sẽ hoàn tất và không ai có thể tham gia vào Job này nữa.`;
      return (
        <ConfirmDialog
          title="Xác nhận Xong Job?"
          description={confirmDescription}
          onConfirm={() => handleToggleCompleteJob(record, true)}
          okText="Xong Job"
          cancelText="Hủy"
        >
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            title="Đánh dấu Xong Job và hoàn thành toàn bộ nhân sự trong Ekip"
            className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl text-[13px] font-semibold bg-[#007a73] hover:bg-[#005e58] text-white transition-colors cursor-pointer border-0"
          >
            <CheckCircle2 className="size-3.5" />
            <span>{compact ? "Xong Job" : "Xác nhận Xong Job"}</span>
          </button>
        </ConfirmDialog>
      );
    }
    return (
      <ConfirmDialog
        title="Mở lại Job?"
        description={`Job "${record.title}" hiện đang ở trạng thái Xong Job. Bạn có muốn mở lại trạng thái Đang triển khai?`}
        onConfirm={() => handleToggleCompleteJob(record, false)}
        okText="Mở lại Job"
        cancelText="Đóng"
      >
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          title="Mở lại trạng thái Đang triển khai"
          className="inline-flex items-center justify-center gap-2 h-9 px-4 rounded-xl text-[13px] font-semibold bg-white dark:bg-card text-[#13161c] dark:text-foreground border border-solid border-[#d9d4c8] dark:border-border hover:bg-[#f3f0e9] dark:hover:bg-muted transition-colors cursor-pointer"
        >
          <RotateCcw className="size-3.5" />
          <span>{compact ? "Mở lại" : "Mở lại Job"}</span>
        </button>
      </ConfirmDialog>
    );
  };

  const renderDeleteJobButton = (record: Job) => {
    if (!canEditPayrollJobs) return null;
    const isJobCompleted = hasJobCompletedCrew(record);
    if (isJobCompleted) {
      return (
        <Tooltip>
          <TooltipTrigger render={<span className="inline-flex" />}>
            <button
              type="button"
              disabled
              onClick={(e) => e.stopPropagation()}
              aria-label="Không thể xóa Job"
              className="inline-flex items-center justify-center size-9 rounded-xl border border-solid border-[#e5e0d5] dark:border-border bg-[#f6f4ef] dark:bg-muted text-slate-300 cursor-not-allowed"
            >
              <Trash2 className="size-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent>
            Không thể xóa Job vì đã có nhân sự hoàn thành công việc
          </TooltipContent>
        </Tooltip>
      );
    }
    return (
      <ConfirmDialog
        title="Xác nhận xóa Job này?"
        description="Các phân công trong Job này sẽ bị gỡ bỏ."
        danger
        onConfirm={() => handleDeleteJob(record.id)}
        okText="Xóa"
        cancelText="Hủy"
      >
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          title="Xóa Job"
          aria-label="Xóa Job"
          className="inline-flex items-center justify-center size-9 rounded-xl border border-solid border-[#e0dbd0] dark:border-border bg-white dark:bg-card text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
        >
          <Trash2 className="size-4" />
        </button>
      </ConfirmDialog>
    );
  };

  const renderCrewSection = (record: Job) => {
    const totalCrew = record.assignments.length;
    const maxCrew = record.maxParticipants;
    const isFull = Boolean(maxCrew && totalCrew >= maxCrew);
    const completedCount = record.assignments.filter(
      (a) => a.status === "APPROVED",
    ).length;
    const myAssignments = record.assignments.filter(
      (a) => a.userId === currentUser?.id && a.status !== "REJECTED",
    );
    const isMyJoined = myAssignments.length > 0;
    const isJobCompleted = record.status === "COMPLETED";
    const isPastJob = (record.endDate || record.date) < todayStr;

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13.5px] text-slate-600 dark:text-muted-foreground">
            <span className="font-bold text-slate-900 dark:text-foreground tabular-nums">
              {totalCrew}
              {maxCrew ? `/${maxCrew}` : ""} nhân sự
            </span>
            <span className="text-slate-300">·</span>
            <span className="tabular-nums font-medium text-slate-700 dark:text-foreground">
              {completedCount}/{totalCrew} hoàn thành
            </span>
            {maxCrew && !isPastJob && !isJobCompleted && (
              <>
                <span className="text-slate-300">·</span>
                <span className="font-medium text-slate-600 dark:text-muted-foreground">
                  {isFull ? "Đủ người" : `Còn ${maxCrew - totalCrew} chỗ`}
                </span>
              </>
            )}
          </div>

          {canEditPayrollJobs &&
            (isJobCompleted ? (
              <span className="text-xs font-semibold text-slate-600 bg-slate-100 border border-solid border-slate-200 px-3 py-1 rounded-lg">
                Đã xong Job · Đóng phân công
              </span>
            ) : isPastJob ? (
              <span className="text-xs font-semibold text-slate-500 bg-slate-100 border border-solid border-slate-200 px-3 py-1 rounded-lg">
                Đã qua ngày · Đóng phân công
              </span>
            ) : (
              <Button
                size="sm"
                variant="default"
                icon={<Plus />}
                onClick={() => openAssignModalForJob(record)}
                className="h-9 px-4 rounded-full text-[13px] font-semibold"
              >
                {!maxCrew
                  ? "Phân công Ekip"
                  : isFull
                    ? "Điều chỉnh Ekip"
                    : "Phân công Ekip"}
              </Button>
            ))}

          {isEmployee &&
            !isMonthLocked &&
            (isJobCompleted ? (
              <span className="text-xs font-semibold text-slate-500 bg-slate-100 border border-solid border-slate-200 px-3 py-1 rounded-lg">
                Đã xong Job
              </span>
            ) : isPastJob ? (
              <span className="text-xs font-semibold text-slate-500 bg-slate-100 border border-solid border-slate-200 px-3 py-1 rounded-lg">
                {isMyJoined ? "Bạn đã tham gia · Đã qua ngày" : "Đã qua ngày"}
              </span>
            ) : isFull ? (
              <span className="text-xs font-semibold text-slate-600 bg-slate-100 border border-solid border-slate-200 px-3 py-1 rounded-lg">
                {isMyJoined
                  ? `Bạn đã tham gia · Đủ (${totalCrew}/${maxCrew})`
                  : `Đã đủ người (${totalCrew}/${maxCrew})`}
              </span>
            ) : isMyJoined ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-slate-100 border border-solid border-slate-200 px-3 py-1 rounded-lg">
                <CheckCircle2 className="size-3.5 text-[#007a73]" /> Bạn đã tham gia
              </span>
            ) : (
              <Button
                size="sm"
                variant="default"
                icon={<Plus />}
                onClick={() => openEmployeeJoinModal(record)}
                className="h-9 px-4 rounded-full text-[13px] font-semibold"
              >
                Tham gia dự án
              </Button>
            ))}
        </div>

        {totalCrew > 0 ? (
          <div className="dj-crew-grid">
            {record.assignments.map((a) => {
              const isMe = a.userId === currentUser?.id;
              const memberObj = a.user || usersMap.get(a.userId);
              const memberName = memberObj?.name || "Thành viên";
              const memberAvatar =
                a.user?.avatarUrl || usersMap.get(a.userId)?.avatarUrl;
              const readiness = evaluateAssignmentCompletionReadiness(
                a,
                record.deviceAssignments || [],
              );
              const canActOnCheckInOut =
                !isMonthLocked && (isMe || isLeadOrAdmin);
              const canClickComplete =
                !isMonthLocked && (isMe || canEditPayrollJobs);

              return (
                <div
                  key={a.id}
                  className={`dj-section-card space-y-2 ${isMe ? "is-me" : ""}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <MemberAvatar
                        src={memberAvatar}
                        name={memberName}
                        className="size-10 border border-solid border-slate-200 shrink-0"
                        fallbackClassName="dj-teal-avatar-fallback text-xs font-bold"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 dark:text-foreground text-[14.5px] truncate">
                            {memberName}
                          </span>
                          {isMe && (
                            <span className="px-2 py-0.5 rounded-md dj-teal-pill text-[11px] font-bold">
                              Bạn
                            </span>
                          )}
                          {checkUserUsesPersonalDevice(
                            a.userId,
                            record.deviceAssignments || [],
                          ) && (
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-solid border-slate-200 text-[11.5px] font-semibold cursor-help">
                                    <Laptop className="size-3" />
                                    <span>Cá nhân (+15%)</span>
                                  </span>
                                }
                              />
                              <TooltipContent>
                                Nhân sự sử dụng thiết bị cá nhân: Được cộng thêm
                                +15% thù lao theo chính sách!
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                        <div className="text-[13px] font-medium text-slate-500 mt-0.5 truncate">
                          {a.roleTitle || a.role}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {a.status === "APPROVED" ? (
                        <>
                          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md dj-teal-pill">
                            {a.isSuperAdminOverride ? "Đặc cách" : "Đã xong"}
                          </span>
                          {!isEmployee &&
                            (a.dailyPay > 0 ? (
                              <span className="font-bold text-slate-900 dark:text-foreground text-[13.5px] tabular-nums">
                                +{formatVND(a.dailyPay)}
                              </span>
                            ) : (
                              <span className="text-xs font-medium text-slate-600 bg-slate-100 border border-solid border-slate-200 px-2 py-0.5 rounded-md">
                                Chờ nhập lương
                              </span>
                            ))}
                        </>
                      ) : a.status === "REJECTED" ? (
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-solid border-rose-200">
                          Từ chối
                        </span>
                      ) : (
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-solid border-slate-200">
                          Đang làm
                        </span>
                      )}

                      {canEditPayrollJobs && (
                        <ConfirmDialog
                          title="Xóa phân công này?"
                          danger
                          onConfirm={() => handleDeleteAssignment(a.id)}
                          okText="Xóa"
                          cancelText="Hủy"
                        >
                          <button
                            type="button"
                            aria-label="Xóa phân công"
                            className="text-slate-400 hover:text-rose-600 cursor-pointer p-1 rounded hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </ConfirmDialog>
                      )}

                      {isEmployee &&
                        !isMonthLocked &&
                        !isPastJob &&
                        isMe &&
                        a.status !== "APPROVED" && (
                          <ConfirmDialog
                            title="Hủy tham gia vai trò này trong dự án?"
                            danger
                            onConfirm={() => handleDeleteAssignment(a.id, true)}
                            okText="Rời dự án"
                            cancelText="Giữ lại"
                          >
                            <button
                              type="button"
                              title="Rời khỏi vai trò này"
                              aria-label="Rời khỏi vai trò này"
                              className="text-slate-400 hover:text-rose-600 cursor-pointer p-1 rounded hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </ConfirmDialog>
                        )}
                    </div>
                  </div>

                  {/* Timemark Check-in / Check-out & Hoàn thành */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 border-t border-slate-100">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {readiness.hasEventCheckIn ? (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <button
                                type="button"
                                onClick={() =>
                                  openProofPreviewModal({
                                    url: a.checkInProofUrl,
                                    title: `Minh chứng Check-in: ${a.user?.name || "Nhân sự"}`,
                                    operatorName: a.user?.name,
                                    location: a.checkInLocation,
                                    timestamp: a.checkInAt,
                                    type: "EVENT_CHECKIN",
                                    canManageProof:
                                      canActOnCheckInOut &&
                                      a.status !== "APPROVED",
                                    onEditProof: () =>
                                      openCheckInOutModal(
                                        "EVENT_CHECKIN",
                                        record,
                                        { assignment: a },
                                      ),
                                    onDeleteProof: () =>
                                      handleDeleteProof("EVENT_CHECKIN", {
                                        assignment: a,
                                      }),
                                  })
                                }
                                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-2.5 py-1 rounded-md dj-teal-pill cursor-pointer"
                              />
                            }
                          >
                            <MapPin className="size-3" /> Đã Check-in
                          </TooltipTrigger>
                          <TooltipContent className="flex-col items-start gap-0.5">
                            <div>
                              <strong>Check-in:</strong>{" "}
                              {a.checkInAt
                                ? dayjs(a.checkInAt).format("HH:mm DD/MM/YYYY")
                                : "Đã ghi nhận"}
                            </div>
                            {a.checkInLocation && (
                              <div>
                                <strong>Vị trí:</strong> {a.checkInLocation}
                              </div>
                            )}
                            <div className="text-emerald-300 font-semibold">
                              Bấm để xem ảnh hoặc đổi sang ảnh mới nếu gửi sai
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      ) : canActOnCheckInOut && a.status === "PENDING" ? (
                        (() => {
                          const timeCheck = validateEventCheckInTime(
                            record.date,
                            record.shiftTime,
                          );
                          return (
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const liveCheck = validateEventCheckInTime(
                                        record.date,
                                        record.shiftTime,
                                      );
                                      if (!liveCheck.arrived) {
                                        toast.warning(
                                          liveCheck.errorMessage ||
                                            "Chưa đến thời gian diễn ra sự kiện!",
                                        );
                                        return;
                                      }
                                      openCheckInOutModal(
                                        "EVENT_CHECKIN",
                                        record,
                                        { assignment: a },
                                      );
                                    }}
                                    className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-2.5 py-1 rounded-md border border-solid cursor-pointer transition-colors ${
                                      timeCheck.arrived
                                        ? "bg-white text-slate-800 border-slate-300 hover:bg-slate-50"
                                        : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100"
                                    }`}
                                  />
                                }
                              >
                                <Crosshair className="size-3" />
                                <span>
                                  {timeCheck.arrived
                                    ? "Check-in"
                                    : "Chưa tới giờ"}
                                </span>
                              </TooltipTrigger>
                              <TooltipContent>
                                {timeCheck.arrived
                                  ? "Bấm để Check-in có mặt tại sự kiện (Timemark)"
                                  : `Sự kiện bắt đầu lúc ${timeCheck.formattedStart}. Chỉ được Check-in khi tới ngày và giờ sự kiện.`}
                              </TooltipContent>
                            </Tooltip>
                          );
                        })()
                      ) : (
                        <span className="text-[12.5px] text-slate-400">
                          Chưa Check-in
                        </span>
                      )}

                      <span className="text-slate-300 text-[10px]">·</span>

                      {readiness.hasEventCheckOut ? (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <button
                                type="button"
                                onClick={() =>
                                  openProofPreviewModal({
                                    url: a.checkOutProofUrl,
                                    title: `Minh chứng Check-out: ${a.user?.name || "Nhân sự"}`,
                                    operatorName: a.user?.name,
                                    location: a.checkOutLocation,
                                    timestamp: a.checkOutAt,
                                    type: "EVENT_CHECKOUT",
                                    canManageProof:
                                      canActOnCheckInOut &&
                                      a.status !== "APPROVED",
                                    onEditProof: () =>
                                      openCheckInOutModal(
                                        "EVENT_CHECKOUT",
                                        record,
                                        { assignment: a },
                                      ),
                                    onDeleteProof: () =>
                                      handleDeleteProof("EVENT_CHECKOUT", {
                                        assignment: a,
                                      }),
                                  })
                                }
                                className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-2.5 py-1 rounded-md dj-teal-pill cursor-pointer"
                              />
                            }
                          >
                            <CheckCircle2 className="size-3" /> Đã Check-out
                          </TooltipTrigger>
                          <TooltipContent className="flex-col items-start gap-0.5">
                            <div>
                              <strong>Check-out:</strong>{" "}
                              {a.checkOutAt
                                ? dayjs(a.checkOutAt).format("HH:mm DD/MM/YYYY")
                                : "Đã ghi nhận"}
                            </div>
                            {a.checkOutLocation && (
                              <div>
                                <strong>Vị trí:</strong> {a.checkOutLocation}
                              </div>
                            )}
                            <div className="text-emerald-300 font-semibold">
                              Bấm để xem ảnh hoặc đổi sang ảnh mới nếu gửi sai
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      ) : canActOnCheckInOut &&
                        readiness.hasEventCheckIn &&
                        a.status === "PENDING" ? (
                        <button
                          type="button"
                          onClick={() =>
                            openCheckInOutModal("EVENT_CHECKOUT", record, {
                              assignment: a,
                            })
                          }
                          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-2.5 py-1 rounded-md bg-white text-slate-800 border border-solid border-slate-300 hover:bg-slate-50 cursor-pointer"
                        >
                          <Flag className="size-3" /> Check-out
                        </button>
                      ) : (
                        <span className="text-[12.5px] text-slate-400">
                          Chưa Check-out
                        </span>
                      )}

                      {readiness.userDevices.length > 0 && (
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <span
                                className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md border cursor-help ${
                                  readiness.allDevicesReady
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-rose-50 text-rose-700 border-rose-200"
                                }`}
                              />
                            }
                          >
                            TB:{" "}
                            {readiness.allDevicesReady
                              ? "Đủ Timemark"
                              : "Thiếu Timemark"}
                          </TooltipTrigger>
                          <TooltipContent>
                            {readiness.allDevicesReady
                              ? `Đã Check-in & Check-out đủ ${readiness.userDevices.length} thiết bị bằng Timemark`
                              : `Cần Check-in nhận máy & Check-out trả máy bằng Timemark ở mục Thiết bị (${readiness.userDevices.length} máy)`}
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>

                    {a.status === "PENDING" && canClickComplete && (
                      <div className="flex items-center gap-1.5">
                        {readiness.canComplete ? (
                          <Button
                            size="sm"
                            variant="default"
                            icon={<CheckCircle2 />}
                            className="!text-[12.5px] !h-8 !px-3 !bg-[#007a73] hover:!bg-[#005f5a] !border-[#007a73] font-semibold"
                            onClick={() =>
                              handleCompleteJobAssignment(record, a, false)
                            }
                          >
                            Hoàn thành
                          </Button>
                        ) : (
                          <Tooltip>
                            <TooltipTrigger
                              render={<span className="inline-flex" />}
                            >
                              <Button
                                variant="outline"
                                size="sm"
                                disabled
                                icon={<Lock />}
                                className="!text-[12.5px] !h-8 !px-2.5"
                              >
                                Hoàn thành
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent className="flex-col items-start gap-1">
                              <div className="font-bold text-amber-300">
                                Cần hoàn tất trước khi ấn Hoàn thành Job:
                              </div>
                              {readiness.missingReasons.map((reason, idx) => (
                                <div key={idx}>• {reason}</div>
                              ))}
                            </TooltipContent>
                          </Tooltip>
                        )}

                        {isSuperAdmin && !readiness.canComplete && (
                          <ConfirmDialog
                            title="Duyệt đặc cách hoàn thành Job?"
                            description="Nhân sự này chưa đủ Check-in/Check-out Timemark. Thống Trị xác nhận mở khóa để điền mức lương?"
                            onConfirm={() =>
                              handleCompleteJobAssignment(record, a, true)
                            }
                            okText="Duyệt đặc cách"
                            cancelText="Hủy"
                          >
                            <Button
                              variant="outline"
                              size="sm"
                              icon={<Zap />}
                              title="Quyền Thống Trị: Duyệt đặc cách nếu quên chụp Timemark"
                              className="!text-[12.5px] !h-8 !px-2.5 !bg-white !text-slate-700 !border-slate-300 hover:!bg-slate-50 font-semibold"
                            >
                              Đặc cách
                            </Button>
                          </ConfirmDialog>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="dj-empty-state">
            <UserIcon className="size-5 text-slate-300" />
            <span>
              {isEmployee
                ? "Chưa có thành viên tham gia · Bạn có thể đăng ký ngay"
                : "Chưa có nhân sự nào được phân công cho Job này"}
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderDevicesSection = (record: Job, compact = false) => {
    const devList = record.deviceAssignments || [];
    const isMyJoinedJob = (record.assignments || []).some(
      (a) => a.userId === currentUser?.id && a.status !== "REJECTED",
    );
    const myAssignments = (record.assignments || []).filter(
      (a) => a.userId === currentUser?.id && a.status !== "REJECTED",
    );
    const isMyOnlyLogistics =
      isEmployee &&
      myAssignments.length > 0 &&
      myAssignments.every(
        (a) => isLogisticsRole(a.role) || isLogisticsRole(a.roleTitle),
      );
    const isPastJob = (record.endDate || record.date) < todayStr;
    const isJobCompleted = record.status === "COMPLETED";
    const isMyCrewDone =
      myAssignments.length > 0 &&
      (myAssignments.some(
        (a) =>
          a.status === "APPROVED" ||
          Boolean(a.completedAt) ||
          isAssignmentCompleted(a),
      ) ||
        isOperatorDoneInJob(record.assignments, currentUser?.id) ||
        isUserLockedInJob(record.assignments, currentUser?.id));

    const hasEligibleCrewForDevice = (record.assignments || []).some(
      (a) =>
        a.status !== "REJECTED" &&
        a.status !== "APPROVED" &&
        !a.completedAt &&
        !isAssignmentCompleted(a) &&
        !isLogisticsRole(a.role) &&
        !isLogisticsRole(a.roleTitle),
    );

    const canSelectOrAssignDevice =
      !isMonthLocked &&
      !isPastJob &&
      !isJobCompleted &&
      (isLeadOrAdmin
        ? hasEligibleCrewForDevice
        : isMyJoinedJob && !isMyOnlyLogistics && !isMyCrewDone);

    const employeeBorrowedDevice = isEmployee
      ? devList.find(
          (da) =>
            da.operatorId === currentUser?.id &&
            da.isActive !== false &&
            da.status !== "RETURNED",
        )
      : undefined;

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[13.5px] text-slate-600 dark:text-muted-foreground">
            <span className="font-bold text-slate-900 dark:text-foreground tabular-nums">
              {devList.length} thiết bị
            </span>{" "}
            được bàn giao
          </div>

          {employeeBorrowedDevice ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 rounded-lg bg-slate-100 text-slate-700 border border-solid border-slate-200">
              <Video className="size-3.5" />
              {employeeBorrowedDevice.ownershipType === "PERSONAL"
                ? "Đã chọn máy cá nhân"
                : "Đã chọn máy Media UTH"}
            </span>
          ) : (
            canSelectOrAssignDevice && (
              <Button
                size="sm"
                variant="default"
                icon={<Video />}
                onClick={() => openDeviceModalForJob(record)}
                className="h-9 px-4 rounded-full text-[13px] font-semibold"
              >
                {isEmployee ? "Chọn / Mượn thiết bị" : "Chọn / Gán thiết bị"}
              </Button>
            )
          )}
        </div>

        {devList.length > 0 ? (
          <div className="space-y-2">
            {devList.map((da) => {
              const isMyDevice = da.operatorId === currentUser?.id;
              const isOperatorAssignmentDone = (record.assignments || []).some(
                (a) =>
                  a.userId === da.operatorId &&
                  a.isActive !== false &&
                  (a.status === "APPROVED" || Boolean(a.completedAt)),
              );
              const isDeviceLockedForOperator =
                !isLeadOrAdmin && isOperatorAssignmentDone;
              const canActDevice =
                !isMonthLocked && (isMyDevice || isLeadOrAdmin);
              const hasDeviceCheckIn = Boolean(
                da.checkInAt && da.checkInProofUrl?.trim(),
              );
              const hasDeviceCheckOut =
                (da.status === "RETURNED" || da.status === "ISSUE") &&
                Boolean(da.checkOutProofUrl?.trim());

              const operatorObj = da.operator || usersMap.get(da.operatorId);
              const operatorName = operatorObj?.name || "Nhân sự";
              const operatorAvatar =
                da.operator?.avatarUrl || usersMap.get(da.operatorId)?.avatarUrl;

              return (
                <div key={da.id} className="dj-section-card space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="size-10 rounded-xl dj-teal-tile flex items-center justify-center shrink-0">
                        <Video className="size-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-foreground text-[14.5px] truncate">
                          {da.device?.name}
                        </div>
                        <div className="text-[13px] text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <MemberAvatar
                            src={operatorAvatar}
                            name={operatorName}
                            className="size-5 border border-solid border-slate-200 shrink-0"
                            fallbackClassName="bg-slate-100 text-slate-700 text-[9px] font-bold"
                          />
                          <span className="font-medium text-slate-700 dark:text-foreground/80">
                            {operatorName}
                          </span>
                          <span className="text-slate-300">·</span>
                          {da.ownershipType === "PERSONAL" ||
                          da.device?.ownership === "PERSONAL" ? (
                            <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-solid border-slate-200 text-xs font-semibold">
                              Cá nhân (+15%)
                            </span>
                          ) : (
                            <span className="text-[12.5px] text-slate-500">
                              Kho Media UTH
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-md ${
                          da.status === "RETURNED"
                            ? "dj-teal-pill"
                            : da.status === "ISSUE"
                              ? "bg-rose-50 text-rose-700 border border-solid border-rose-200"
                              : "bg-slate-100 text-slate-700 border border-solid border-slate-200"
                        }`}
                      >
                        {da.status === "RETURNED"
                          ? "Đã trả"
                          : da.status === "ISSUE"
                            ? "Báo hỏng"
                            : "Đang mượn"}
                      </span>

                      {canActDevice &&
                        da.status === "BORROWED" &&
                        !isDeviceLockedForOperator &&
                        (!hasDeviceCheckIn ? (
                          <ConfirmDialog
                            title="Gỡ thiết bị này khỏi Job?"
                            description="Thiết bị sẽ được đưa lại về kho Media UTH (hoặc hủy máy cá nhân) để bạn có thể chọn lại thiết bị khác. Bạn có chắc chắn muốn gỡ không?"
                            danger
                            onConfirm={() => handleUnassignDevice(record, da)}
                            okText="Gỡ thiết bị"
                            cancelText="Hủy"
                          >
                            <button
                              type="button"
                              title="Gỡ / Hủy thiết bị đã chọn (chưa nhận máy)"
                              aria-label="Gỡ thiết bị"
                              className="text-slate-400 hover:text-rose-600 cursor-pointer p-1 rounded hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </ConfirmDialog>
                        ) : isLeadOrAdmin ? (
                          <ConfirmDialog
                            title="Duyệt gỡ nóng thiết bị đã Check-in?"
                            description="⚠️ Thiết bị này ĐÃ CHECK-IN NHẬN MÁY! Thao tác này chỉ dành cho Quản lý / Lead khi đã xác nhận máy thực tế đã đặt lại trong tủ. Máy sẽ được trả về kho và ảnh check-in sẽ được hủy. Bạn có chắc muốn duyệt gỡ không?"
                            danger
                            onConfirm={() => handleUnassignDevice(record, da)}
                            okText="Duyệt gỡ máy"
                            cancelText="Hủy"
                          >
                            <button
                              type="button"
                              title="Quản lý duyệt gỡ máy cầm nhầm đã check-in"
                              aria-label="Quản lý duyệt gỡ máy"
                              className="text-amber-500 hover:text-rose-600 cursor-pointer p-1 rounded hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </ConfirmDialog>
                        ) : null)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
                    {hasDeviceCheckIn ? (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              type="button"
                              onClick={() =>
                                openProofPreviewModal({
                                  url: da.checkInProofUrl,
                                  title: `Nhận thiết bị: ${da.device?.name || "Thiết bị"}`,
                                  deviceName: da.device?.name,
                                  operatorName: da.operator?.name,
                                  timestamp: da.checkInAt,
                                  type: "DEVICE_CHECKIN",
                                  canManageProof:
                                    canActDevice &&
                                    !isMonthLocked &&
                                    !isDeviceLockedForOperator,
                                  onEditProof: () =>
                                    openCheckInOutModal(
                                      "DEVICE_CHECKIN",
                                      record,
                                      { deviceAssignment: da },
                                    ),
                                  onDeleteProof: isLeadOrAdmin
                                    ? () =>
                                        handleDeleteProof("DEVICE_CHECKIN", {
                                          deviceAssignment: da,
                                        })
                                    : undefined,
                                })
                              }
                              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-2.5 py-1 rounded-md dj-teal-pill cursor-pointer"
                            />
                          }
                        >
                          <Camera className="size-3" /> In: Timemark
                        </TooltipTrigger>
                        <TooltipContent>
                          Đã Check-in nhận máy lúc{" "}
                          {da.checkInAt
                            ? dayjs(da.checkInAt).format("HH:mm DD/MM")
                            : ""}{" "}
                          · Bấm xem ảnh hoặc đổi sang ảnh mới nếu gửi sai
                        </TooltipContent>
                      </Tooltip>
                    ) : canActDevice && !isDeviceLockedForOperator ? (
                      <button
                        type="button"
                        onClick={() =>
                          openCheckInOutModal("DEVICE_CHECKIN", record, {
                            deviceAssignment: da,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-2.5 py-1 rounded-md bg-white text-slate-800 border border-solid border-slate-300 hover:bg-slate-50 cursor-pointer"
                      >
                        <Camera className="size-3" /> Check-in nhận máy
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Chưa Check-in máy
                      </span>
                    )}

                    <span className="text-slate-300 text-[10px]">·</span>

                    {hasDeviceCheckOut ? (
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              type="button"
                              onClick={() =>
                                openProofPreviewModal({
                                  url: da.checkOutProofUrl,
                                  title: `Trả thiết bị: ${da.device?.name || "Thiết bị"}`,
                                  deviceName: da.device?.name,
                                  operatorName: da.operator?.name,
                                  timestamp: da.checkOutAt || da.returnDate,
                                  type: "DEVICE_CHECKOUT",
                                  canManageProof:
                                    canActDevice &&
                                    !isMonthLocked &&
                                    !isDeviceLockedForOperator,
                                  onEditProof: () =>
                                    openCheckInOutModal(
                                      "DEVICE_CHECKOUT",
                                      record,
                                      { deviceAssignment: da },
                                    ),
                                  onDeleteProof: () =>
                                    handleDeleteProof("DEVICE_CHECKOUT", {
                                      deviceAssignment: da,
                                    }),
                                })
                              }
                              className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-2.5 py-1 rounded-md dj-teal-pill cursor-pointer"
                            />
                          }
                        >
                          <CheckCircle2 className="size-3" /> Out: Timemark
                        </TooltipTrigger>
                        <TooltipContent>
                          Đã Check-out trả máy lúc{" "}
                          {da.checkOutAt || da.returnDate
                            ? dayjs(da.checkOutAt || da.returnDate).format(
                                "HH:mm DD/MM",
                              )
                            : ""}{" "}
                          · Bấm xem ảnh hoặc đổi sang ảnh mới nếu gửi sai
                        </TooltipContent>
                      </Tooltip>
                    ) : canActDevice && !isDeviceLockedForOperator ? (
                      (() => {
                        const dateCheck = validateDeviceCheckOutDate(
                          record.date,
                        );
                        return (
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!dateCheck.arrived) {
                                      toast.warning(
                                        dateCheck.errorMessage ||
                                          "Chưa đến ngày diễn ra sự kiện để trả máy!",
                                      );
                                      return;
                                    }
                                    openCheckInOutModal(
                                      "DEVICE_CHECKOUT",
                                      record,
                                      { deviceAssignment: da },
                                    );
                                  }}
                                  className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold px-2.5 py-1 rounded-md border border-solid cursor-pointer transition-colors ${
                                    dateCheck.arrived
                                      ? "bg-white text-slate-800 border-slate-300 hover:bg-slate-50"
                                      : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100"
                                  }`}
                                />
                              }
                            >
                              <CheckCircle2 className="size-3" />
                              <span>
                                {dateCheck.arrived
                                  ? "Check-out trả máy"
                                  : "Chưa tới ngày trả"}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {dateCheck.arrived
                                ? "Bấm để Check-out & hoàn trả thiết bị (Timemark)"
                                : `Sự kiện diễn ra vào ngày ${dateCheck.formattedDate}. Chỉ được Check-out trả máy từ ngày sự kiện!`}
                            </TooltipContent>
                          </Tooltip>
                        );
                      })()
                    ) : (
                      <span className="text-[11px] text-slate-400">
                        Chưa trả máy
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : compact ? (
          <div className="dj-inline-empty">
            {isEmployee && !isMyJoinedJob
              ? "Tham gia Ekip để chọn thiết bị"
              : "Chưa gắn thiết bị cho Job này"}
          </div>
        ) : (
          <div className="dj-empty-state">
            <Video className="size-5 text-slate-300" />
            <span>
              {isEmployee && !isMyJoinedJob
                ? "Tham gia vào Ekip của Job này để tự chọn thiết bị"
                : "Chưa có máy móc / thiết bị nào được gắn cho Job này"}
            </span>
          </div>
        )}
      </div>
    );
  };

  const renderDeliverablesSection = (record: Job, compact = false) => {
    const list: JobMediaDeliverable[] = record.deliverables || [];
    const isMyAssignedJob = record.assignments.some(
      (a) => a.userId === currentUser?.id,
    );
    const isMyCrewDoneForSubmit =
      isEmployee &&
      record.assignments
        .filter((a) => a.userId === currentUser?.id && a.status !== "REJECTED")
        .every((a) => a.status === "APPROVED" || Boolean(a.completedAt));
    const canSubmit =
      isLeadOrAdmin || (isMyAssignedJob && !isMyCrewDoneForSubmit);

    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[13.5px] text-slate-600 dark:text-muted-foreground">
            <span className="font-bold text-slate-900 dark:text-foreground tabular-nums">
              {list.length} sản phẩm
            </span>{" "}
            đã bàn giao
          </div>

          {canSubmit && (
            <Button
              size="sm"
              variant="default"
              icon={<CloudUpload />}
              onClick={() => openDeliverableModalForJob(record)}
              className="h-9 px-4 rounded-full text-[13px] font-semibold"
            >
              Nộp sản phẩm Media
            </Button>
          )}
        </div>

        {list.length > 0 ? (
          <div className="space-y-2">
            {list.map((d) => {
              const meta = getDeliverableStatusMeta(d.status);
              return (
                <div key={d.id} className="dj-section-card space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-foreground text-[14.5px] leading-snug">
                      {d.title}
                    </span>
                    {isLeadOrAdmin ? (
                      <SelectField
                        size="sm"
                        value={d.status}
                        onChange={(val) =>
                          handleUpdateDeliverableStatus(d.id, val)
                        }
                        className="h-7 w-[124px] px-2 text-[11px] font-semibold shrink-0"
                        options={[
                          { value: "RAW", label: "File thô (RAW)" },
                          { value: "EDITING", label: "Đang dựng" },
                          { value: "APPROVED", label: "Đã duyệt" },
                          { value: "PUBLISHED", label: "Đã đăng bài" },
                        ]}
                      />
                    ) : (
                      <Badge
                        variant={mapColorToBadgeVariant(meta.color)}
                        className="text-[10.5px] py-0 px-2 shrink-0"
                      >
                        {meta.label}
                      </Badge>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-3">
                      <a
                        href={d.driveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#007a73] hover:underline"
                      >
                        <Link2 className="size-3.5" /> Link Drive
                      </a>
                      {d.publishedUrl && (
                        <a
                          href={d.publishedUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                        >
                          <Globe className="size-3.5" /> Bài đăng
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-[11.5px] text-slate-500">
                      {(d.editor?.name || (d.editorId && usersMap.get(d.editorId)?.name)) && (
                        <span className="inline-flex items-center gap-1.5">
                          <MemberAvatar
                            src={
                              d.editor?.avatarUrl ||
                              (d.editorId
                                ? usersMap.get(d.editorId)?.avatarUrl
                                : undefined)
                            }
                            name={
                              d.editor?.name ||
                              (d.editorId
                                ? usersMap.get(d.editorId)?.name
                                : undefined)
                            }
                            className="size-5 border border-solid border-slate-200 shrink-0"
                            fallbackClassName="bg-slate-100 text-slate-600 text-[9px] font-bold"
                          />
                          <span>
                            {d.editor?.name ||
                              (d.editorId
                                ? usersMap.get(d.editorId)?.name
                                : "")}
                          </span>
                        </span>
                      )}
                      {(isLeadOrAdmin || d.editorId === currentUser?.id) && (
                        <ConfirmDialog
                          title="Xóa sản phẩm bàn giao này?"
                          danger
                          onConfirm={() => handleDeleteDeliverable(d.id)}
                          okText="Xóa"
                          cancelText="Hủy"
                        >
                          <button
                            type="button"
                            aria-label="Xóa sản phẩm"
                            className="text-slate-400 hover:text-rose-600 cursor-pointer p-1 rounded hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </ConfirmDialog>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : compact ? (
          <div className="dj-inline-empty">Chưa nộp sản phẩm Media</div>
        ) : (
          <div className="dj-empty-state">
            <CloudUpload className="size-5 text-slate-300" />
            <span>Chưa có sản phẩm / link source nào được nộp</span>
          </div>
        )}
      </div>
    );
  };

  const renderMobileJobHeader = (record: Job) => {
    const deptMeta = getDeptMeta(record.department);
    const hasDateRange = Boolean(
      record.endDate && record.endDate !== record.date,
    );

    return (
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="dj-job-title">{record.title}</div>
          {renderJobStatusBadge(record)}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-slate-500">
          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
            <span className={`size-1.5 rounded-full ${deptMeta.dotClass}`} />
            {deptMeta.label}
          </span>
          {!isEmployee && (
            <>
              <span className="text-slate-300">·</span>
              {renderJobLevelControl(record, "mobile")}
            </>
          )}
          {hasDateRange && (
            <>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="size-3 text-slate-400" />
                {dayjs(record.date).format("DD/MM")} →{" "}
                {dayjs(record.endDate).format("DD/MM")}
              </span>
            </>
          )}
          {record.shiftTime && (
            <>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="size-3 text-slate-400" />
                {record.shiftTime}
              </span>
            </>
          )}
          {record.location && (
            <>
              <span className="text-slate-300">·</span>
              <a
                href={getGoogleMapsUrl(record.location)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-slate-600 hover:text-[#007a73] hover:underline"
              >
                <MapPin className="size-3 text-slate-400 shrink-0" />
                <span className="truncate max-w-[200px]">
                  {formatLocationDisplay(record.location)}
                </span>
              </a>
            </>
          )}
          {record.campaign && (
            <>
              <span className="text-slate-300">·</span>
              <span className="font-medium text-amber-700">
                {record.campaign.name}
              </span>
            </>
          )}
          {record.driveFolderUrl && (
            <>
              <span className="text-slate-300">·</span>
              <a
                href={record.driveFolderUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#007a73] hover:underline"
              >
                <FolderOpen className="size-3" /> Drive
              </a>
            </>
          )}
        </div>

        {record.description && (
          <p className="text-xs text-slate-500 m-0 leading-relaxed line-clamp-2">
            {record.description}
          </p>
        )}

        {isLeadOrAdmin && !isMonthLocked && (
          <div className="pt-1">{renderJobStatusToggle(record, false)}</div>
        )}
      </div>
    );
  };

  const totalMonthCrew = filteredJobs.reduce(
    (sum, j) => sum + (j.assignments?.length || 0),
    0,
  );
  const totalCompletedCrew = filteredJobs.reduce(
    (sum, j) =>
      sum + (j.assignments || []).filter((a) => a.status === "APPROVED").length,
    0,
  );
  const totalMonthDeliverables = filteredJobs.reduce(
    (sum, j) => sum + (j.deliverables?.length || 0),
    0,
  );

  const secondaryFilterCount =
    (selectedStatusFilter !== "ALL" ? 1 : 0) +
    (selectedCampaignFilter !== "ALL" ? 1 : 0) +
    (selectedDateFilter ? 1 : 0) +
    (!isEmployee && selectedLevelFilter !== "ALL" ? 1 : 0);

  const mobileAdvancedFilterCount = secondaryFilterCount;

  const totalMobilePages = Math.max(
    1,
    Math.ceil(filteredJobs.length / MOBILE_JOBS_PAGE_SIZE),
  );
  const safeMobilePage = Math.min(mobilePage, totalMobilePages);

  const groupedJobsByDate = useMemo(() => {
    const start = (safeMobilePage - 1) * MOBILE_JOBS_PAGE_SIZE;
    const pageJobs = filteredJobs.slice(start, start + MOBILE_JOBS_PAGE_SIZE);
    const map = new Map<string, Job[]>();
    pageJobs.forEach((job) => {
      const key = job.date || "";
      const bucket = map.get(key);
      if (bucket) {
        bucket.push(job);
      } else {
        map.set(key, [job]);
      }
    });
    return Array.from(map.entries());
  }, [filteredJobs, safeMobilePage]);

  const openCreateJobModal = (presetDate?: dayjs.Dayjs) => {
    setDuplicateJobWarning(null);
    const targetDay = presetDate || dayjs();
    form.setFieldsValue({
      date: targetDay,
      endDate: targetDay,
      startTime: undefined,
      endTime: undefined,
      campaignId: undefined,
      title: "",
      location: "",
      driveUrl: "",
      description: "",
      department:
        parseUserDepartments(currentUser?.department)[0] || "TECHNICAL",
      maxParticipants: undefined,
      initialAssignments:
        isEmployee && currentUser
          ? [
              {
                userId: currentUser.id,
                role:
                  parseUserDepartments(currentUser.department)[0] ||
                  specializations[0]?.code ||
                  "TECHNICAL",
                roleTitle: "Người lập Job (CTV)",
              },
            ]
          : [],
    });
    setIsModalVisible(true);
  };

  const completionPct =
    totalMonthCrew > 0
      ? Math.round((totalCompletedCrew / totalMonthCrew) * 100)
      : 0;

  const activeLevelOptions = useMemo(
    () =>
      Array.from(
        new Map(
          jobLevels
            .filter((lvl) => lvl.isActive !== false)
            .map((lvl) => [
              lvl.code,
              {
                value: lvl.code,
                label: lvl.name.replace(/^[\s]+/, "").split("(")[0].trim(),
              },
            ]),
        ).values(),
      ),
    [jobLevels],
  );

  const desktopJobColumns = useMemo<DataTableColumn<Job>[]>(() => {
    return [
      {
        title: "Ngày & Giờ",
        key: "date",
        width: "16%",
        align: "left",
        sorter: (a, b) => (a.date || "").localeCompare(b.date || ""),
        render: (_val, record) => {
          const d = dayjs(record.date);
          const isToday = record.date === todayStr;
          const shortWeekday = d.day() === 0 ? "CN" : `T${d.day() + 1}`;
          const hasDateRange = Boolean(
            record.endDate && record.endDate !== record.date,
          );
          return (
            <div className="flex items-center gap-3 whitespace-nowrap">
              <div
                className={`w-11 h-11 rounded-2xl flex flex-col items-center justify-center shrink-0 ${
                  isToday ? "dj-teal-tile-solid" : "dj-teal-tile"
                }`}
              >
                <span
                  className={`text-[10.5px] font-bold uppercase leading-none ${
                    isToday ? "text-teal-100" : "opacity-75"
                  }`}
                >
                  {shortWeekday}
                </span>
                <span className="text-[15px] font-extrabold leading-tight tabular-nums mt-0.5">
                  {d.format("DD")}
                </span>
              </div>
              <div className="min-w-0">
                <div className="font-bold text-slate-900 dark:text-foreground text-sm tabular-nums">
                  {d.format("DD/MM")}
                  {hasDateRange && (
                    <span className="text-slate-400 font-medium">
                      {" "}→ {dayjs(record.endDate).format("DD/MM")}
                    </span>
                  )}
                </div>
                <div className="text-[13px] text-slate-600 dark:text-muted-foreground tabular-nums mt-0.5">
                  {record.shiftTime || "Cả ngày"}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        title: "Sự kiện / Nội dung Job",
        key: "title",
        width: "28%",
        align: "left",
        render: (_val, record) => {
          const isMyJoined = (record.assignments || []).some(
            (a) => a.userId === currentUser?.id && a.status !== "REJECTED",
          );
          return (
            <div className="min-w-0 py-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="font-bold text-slate-900 dark:text-foreground text-[15px] leading-snug hover:text-[#007a73] transition-colors line-clamp-2"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  {record.title}
                </span>
                {isEmployee && isMyJoined && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-[#007a73] border border-solid border-slate-200 text-xs font-semibold">
                    Đã tham gia
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-[13px] text-slate-600 dark:text-muted-foreground">
                {record.location && (
                  <a
                    href={getGoogleMapsUrl(record.location)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1.5 hover:text-slate-900 hover:underline max-w-[260px]"
                  >
                    <MapPin className="size-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">
                      {formatLocationDisplay(record.location)}
                    </span>
                  </a>
                )}
                {record.driveFolderUrl && (
                  <a
                    href={record.driveFolderUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center gap-1 font-semibold text-[#007a73] hover:underline shrink-0"
                  >
                    <FolderOpen className="size-3.5" />
                    <span>Drive</span>
                  </a>
                )}
                {record.campaign && (
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600 dark:text-muted-foreground truncate max-w-[170px]">
                    <Flag className="size-3 text-slate-400 shrink-0" />
                    <span className="truncate">{record.campaign.name}</span>
                  </span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        title: "Chuyên môn",
        key: "department",
        width: "14%",
        align: "center",
        render: (_val, record) => {
          const deptMeta = getDeptMeta(record.department);
          return (
            <div className="flex flex-col items-center gap-1">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-solid text-[13px] font-semibold whitespace-nowrap ${deptMeta.softChipClass}`}
              >
                {deptMeta.icon}
                <span>{deptMeta.label}</span>
              </span>
              {renderJobLevelControl(record, "table")}
            </div>
          );
        },
      },
      {
        title: "Ekip thực hiện",
        key: "crew",
        width: "16%",
        align: "left",
        render: (_val, record) => {
          const activeCrew = (record.assignments || []).filter(
            (a) => a.status !== "REJECTED",
          );
          const totalCrew = activeCrew.length;
          const maxCrew = record.maxParticipants;
          const isFull = Boolean(maxCrew && totalCrew >= maxCrew);
          const isClosed =
            record.status === "COMPLETED" ||
            (record.endDate || record.date) < todayStr;
          const previewMembers = activeCrew.slice(0, 4);
          const extraCount = Math.max(0, totalCrew - previewMembers.length);

          if (totalCrew === 0) {
            return (
              <div className="flex flex-col gap-0.5">
                <span className="text-[13px] font-medium text-slate-400">
                  Chưa có nhân sự
                </span>
                {maxCrew && !isClosed && (
                  <span className="text-[12.5px] font-semibold text-slate-600 dark:text-muted-foreground tabular-nums">
                    Còn {maxCrew} chỗ
                  </span>
                )}
              </div>
            );
          }

          return (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center -space-x-2">
                {previewMembers.map((a) => {
                  const memberObj = a.user || usersMap.get(a.userId);
                  const memberName = memberObj?.name || "Thành viên";
                  const memberAvatar =
                    a.user?.avatarUrl || usersMap.get(a.userId)?.avatarUrl;
                  return (
                    <Tooltip key={a.id}>
                      <TooltipTrigger
                        render={
                          <span
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex rounded-full ring-2 ring-white dark:ring-card"
                          >
                            <MemberAvatar
                              src={memberAvatar}
                              name={memberName}
                              className="size-8 border border-solid border-white dark:border-card"
                            />
                          </span>
                        }
                      />
                      <TooltipContent>
                        {memberName} · {a.roleTitle || a.role} (
                        {a.status === "APPROVED" ? "Đã xong" : "Đang làm"})
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
                {extraCount > 0 && (
                  <span className="inline-flex size-8 items-center justify-center rounded-full bg-slate-100 dark:bg-muted text-slate-700 dark:text-foreground text-[11px] font-bold ring-2 ring-white dark:ring-card border border-solid border-slate-200 tabular-nums">
                    +{extraCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-[13px] tabular-nums">
                <span className="font-bold text-slate-900 dark:text-foreground">
                  {totalCrew}
                  {maxCrew ? `/${maxCrew}` : ""} người
                </span>
                {maxCrew && !isClosed && (
                  <>
                    <span className="text-slate-300">·</span>
                    <span className="font-medium text-slate-600 dark:text-muted-foreground">
                      {isFull ? "Đủ" : `Còn ${maxCrew - totalCrew}`}
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        },
      },
      {
        title: "Tiến độ",
        key: "progress",
        width: "13%",
        align: "center",
        render: (_val, record) => {
          const totalCrew = (record.assignments || []).filter(
            (a) => a.status !== "REJECTED",
          ).length;
          const completedCount = (record.assignments || []).filter(
            (a) => a.status === "APPROVED",
          ).length;
          const pct =
            totalCrew > 0 ? Math.round((completedCount / totalCrew) * 100) : 0;
          const devCount = record.deviceAssignments?.length || 0;
          const delivCount = record.deliverables?.length || 0;

          return (
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-28 mx-auto flex items-center gap-2">
                <Progress
                  value={pct}
                  indicatorClassName={
                    totalCrew === 0 ? "bg-slate-300" : "bg-emerald-500"
                  }
                  className="flex-1"
                />
                <span className="text-[13px] font-bold text-slate-800 dark:text-foreground tabular-nums w-9 text-right">
                  {pct}%
                </span>
              </div>
              <div
                className="flex items-center justify-center gap-1.5 text-[12.5px] text-slate-600 dark:text-muted-foreground tabular-nums"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => openJobDetail(record.id, "devices")}
                  className="hover:text-slate-900 hover:underline"
                >
                  {devCount} máy
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => openJobDetail(record.id, "deliverables")}
                  className="hover:text-slate-900 hover:underline"
                >
                  {delivCount} bài
                </button>
              </div>
            </div>
          );
        },
      },
      {
        title: "Trạng thái",
        key: "actions",
        width: "13%",
        align: "right",
        render: (_val, record) => {
          const totalCrew = (record.assignments || []).filter(
            (a) => a.status !== "REJECTED",
          ).length;
          const maxCrew = record.maxParticipants;
          const isFull = Boolean(maxCrew && totalCrew >= maxCrew);
          const isJobCompleted = record.status === "COMPLETED";
          const isPastJob = (record.endDate || record.date) < todayStr;
          const isMyJoined = (record.assignments || []).some(
            (a) => a.userId === currentUser?.id && a.status !== "REJECTED",
          );
          const canQuickJoin =
            isEmployee &&
            !isMonthLocked &&
            !isJobCompleted &&
            !isPastJob &&
            !isFull &&
            !isMyJoined;

          return (
            <div
              className="flex flex-col items-end gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              {renderJobStatusBadge(record)}
              <div className="flex items-center gap-1.5">
                {canQuickJoin && (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() => openEmployeeJoinModal(record)}
                    className="h-8 px-3 text-[12.5px] font-semibold"
                  >
                    Tham gia
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openJobDetail(record.id, "crew")}
                  className="h-8 px-3 rounded-full text-[13px] font-semibold text-[#007a73] dark:text-teal-400 hover:bg-[var(--uth-teal-soft)]"
                >
                  <Eye className="size-3.5" />
                  <span>Chi tiết</span>
                </Button>
              </div>
            </div>
          );
        },
      },
    ];
  }, [
    todayStr,
    isEmployee,
    isMonthLocked,
    canEditPayrollJobs,
    updatingJobLevelId,
    currentUser?.id,
    usersMap,
    jobLevels,
  ]);

  return (
    <div className="daily-jobs-page w-full flex flex-col gap-3 sm:gap-3.5">
      {/* Thanh tiêu đề & hành động gọn riêng cho Mobile */}
      {isMobile && (
        <div className="flex items-center justify-between gap-2 bg-card px-3 py-2.5 rounded-xl border border-solid border-slate-200 dark:border-border shadow-xs">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-muted-foreground font-medium">
            <span>
              <strong className="text-slate-900 dark:text-foreground tabular-nums">
                {filteredJobs.length}
              </strong>{" "}
              Job
            </span>
            <span className="text-slate-300">•</span>
            <span>
              <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">
                {totalCompletedCrew}/{totalMonthCrew}
              </strong>{" "}
              xong
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {isLeadOrAdmin && (
              <Button
                variant="outline"
                size="xs"
                onClick={() => setIsCampaignModalVisible(true)}
                className="h-8 px-2.5 text-xs font-semibold border border-solid border-slate-200"
              >
                <Flag className="size-3.5" />
                <span>({campaigns.length})</span>
              </Button>
            )}
            {!isMonthLocked ? (
              <Button
                variant="default"
                size="xs"
                onClick={() => openCreateJobModal()}
                className="h-8 px-2.5 text-xs font-semibold"
              >
                <Plus className="size-3.5" />
                <span>{isEmployee ? "Đề xuất" : "Tạo Job"}</span>
              </Button>
            ) : (
              <Badge variant="warning" className="text-[11px] font-semibold">
                <Lock className="size-3" /> Khóa T{selectedMonth}/{selectedYear}
              </Badge>
            )}
          </div>
        </div>
      )}

      {/* ==================== GIAO DIỆN LỊCH AGENDA CHO MOBILE (< md) ==================== */}
      {isMobile && (
        <div className="space-y-3">
          <div className="daily-jobs-card p-3 space-y-2.5">
            <InputGroup className="w-full h-9 border border-solid border-slate-200 bg-slate-50/70 focus-within:bg-white rounded-xl">
              <InputGroupAddon align="inline-start">
                <Search className="size-3.5 text-slate-400" />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Tìm tên Job, địa điểm, ekip..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="text-xs"
              />
              {searchText && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    aria-label="Xóa tìm kiếm"
                    size="icon-xs"
                    onClick={() => setSearchText("")}
                  >
                    <X />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>

            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center rounded-xl border border-solid border-slate-200 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => stepMonth(-1)}
                  aria-label="Tháng trước"
                  className="inline-flex size-8 items-center justify-center rounded-lg bg-transparent text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer border-0"
                >
                  <ChevronLeft className="size-4" />
                </button>
                <MonthPicker
                  month={selectedMonth}
                  year={selectedYear}
                  onChange={(month, year) => {
                    setSelectedMonth(month);
                    setSelectedYear(year);
                  }}
                  variant="ghost"
                  size="sm"
                  className="w-[132px] h-8 font-bold text-slate-900"
                />
                <button
                  type="button"
                  onClick={() => stepMonth(1)}
                  aria-label="Tháng sau"
                  className="inline-flex size-8 items-center justify-center rounded-lg bg-transparent text-slate-600 hover:bg-white hover:text-slate-900 transition-colors cursor-pointer border-0"
                >
                  <ChevronRight className="size-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMobileShowFilters((v) => !v)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border border-solid transition-colors cursor-pointer ${
                  mobileShowFilters || mobileAdvancedFilterCount > 0
                    ? "bg-teal-50 text-[#007a73] border-teal-200"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                <SlidersHorizontal className="size-3.5" />
                <span>Bộ lọc</span>
                {mobileAdvancedFilterCount > 0 && (
                  <span className="inline-flex size-4 items-center justify-center rounded-full bg-[#007a73] text-[10px] font-bold text-white">
                    {mobileAdvancedFilterCount}
                  </span>
                )}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
              {(
                [
                  { key: "ALL", label: `Tất cả (${jobs.length})` },
                  { key: "OPEN", label: `Còn chỗ (${openJobsCount})` },
                  { key: "MINE", label: `Của tôi (${myJobsCount})` },
                ] as const
              ).map((tab) => {
                const active = selectedParticipationFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setSelectedParticipationFilter(tab.key)}
                    className={`h-7 rounded-lg text-[11px] font-bold transition-all cursor-pointer border-0 truncate px-1.5 ${
                      active
                        ? "bg-white text-[#007a73] shadow-xs"
                        : "bg-transparent text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {!isEmployee && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5 pb-0.5">
                {[
                  { key: "ALL", label: "Tất cả", count: deptCounts.ALL, dot: "" },
                  {
                    key: "TECHNICAL",
                    label: "Kỹ Thuật",
                    count: deptCounts.TECHNICAL,
                    dot: "bg-[#007a73]",
                  },
                  {
                    key: "CONTENT",
                    label: "Biên Tập",
                    count: deptCounts.CONTENT,
                    dot: "bg-violet-500",
                  },
                  {
                    key: "LOGISTICS",
                    label: "Hậu Cần",
                    count: deptCounts.LOGISTICS,
                    dot: "bg-amber-500",
                  },
                  ...(deptCounts.SHARED > 0
                    ? [
                        {
                          key: "SHARED",
                          label: "Toàn Đội",
                          count: deptCounts.SHARED,
                          dot: "bg-sky-500",
                        },
                      ]
                    : []),
                ].map((item) => {
                  const active = selectedDeptFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSelectedDeptFilter(item.key)}
                      className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer border ${
                        active
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {item.dot && (
                        <span
                          className={`size-1.5 rounded-full ${active ? "bg-white" : item.dot}`}
                        />
                      )}
                      <span>
                        {item.label} ({item.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {(mobileShowFilters || mobileAdvancedFilterCount > 0) && (
              <div className="pt-2 border-0 border-t border-solid border-slate-200 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <SelectField
                    value={selectedCampaignFilter}
                    onChange={setSelectedCampaignFilter}
                    className="w-full"
                    options={[
                      { value: "ALL", label: "Tất cả chiến dịch" },
                      ...campaigns.map((c) => ({
                        value: c.id,
                        label: `${c.name}`,
                      })),
                    ]}
                  />

                  <DatePicker
                    value={
                      selectedDateFilter ? dayjs(selectedDateFilter) : null
                    }
                    placeholder="Chọn ngày quay"
                    onChange={(date) =>
                      setSelectedDateFilter(
                        date ? date.format("YYYY-MM-DD") : "",
                      )
                    }
                    allowClear
                    className="w-full"
                  />

                  {!isEmployee && (
                    <SelectField
                      value={selectedLevelFilter}
                      onChange={setSelectedLevelFilter}
                      className="w-full col-span-2"
                      options={[
                        { value: "ALL", label: "Tất cả level" },
                        ...activeLevelOptions,
                      ]}
                    />
                  )}
                </div>

                {mobileAdvancedFilterCount > 0 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCampaignFilter("ALL");
                        setSelectedDateFilter("");
                        setSelectedLevelFilter("ALL");
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-transparent border-0 cursor-pointer"
                    >
                      <X className="size-3" /> Xóa bộ lọc nâng cao
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {loading ? (
            <div className="daily-jobs-card py-12 px-4 flex flex-col items-center justify-center gap-2.5 text-center">
              <Spinner className="size-6 text-[#007a73]" />
              <span className="text-xs font-semibold text-slate-500">
                Đang tải lịch quay tháng{" "}
                {String(selectedMonth).padStart(2, "0")}/{selectedYear}...
              </span>
            </div>
          ) : groupedJobsByDate.length === 0 ? (
            <div className="daily-jobs-card py-10 px-4 flex flex-col items-center justify-center text-center gap-2">
              <div className="size-12 rounded-2xl bg-teal-50 border border-solid border-teal-200/80 text-[#007a73] flex items-center justify-center">
                <Calendar className="size-6" />
              </div>
              <div className="text-sm font-bold text-slate-800 mt-1">
                Chưa có lịch quay trong Tháng{" "}
                {String(selectedMonth).padStart(2, "0")}/{selectedYear}
              </div>
              <p className="text-xs text-slate-500 m-0 max-w-[260px] leading-relaxed">
                {selectedParticipationFilter !== "ALL" ||
                mobileAdvancedFilterCount > 0 ||
                selectedDeptFilter !== "ALL"
                  ? "Không có sự kiện nào khớp với bộ lọc hiện tại."
                  : "Khi có dự án hoặc ca quay mới trong tháng, lịch trình chi tiết từng ngày sẽ xuất hiện tại đây."}
              </p>
              {(selectedParticipationFilter !== "ALL" ||
                mobileAdvancedFilterCount > 0 ||
                selectedDeptFilter !== "ALL") && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedParticipationFilter("ALL");
                    setSelectedCampaignFilter("ALL");
                    setSelectedDateFilter("");
                    setSelectedDeptFilter("ALL");
                    setSelectedLevelFilter("ALL");
                  }}
                  className="mt-1 h-8 text-xs font-semibold border border-solid border-slate-200"
                >
                  Xem toàn bộ tháng
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {groupedJobsByDate.map(([dateKey, dayJobs]) => {
                const d = dayjs(dateKey);
                const isToday = dateKey === todayStr;
                const shortWeekday = d.day() === 0 ? "CN" : `T${d.day() + 1}`;
                const fullWeekday =
                  d.day() === 0 ? "Chủ Nhật" : `Thứ ${d.day() + 1}`;

                return (
                  <div key={dateKey} className="space-y-3.5">
                    <div className="flex items-center justify-between px-1">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-10 h-10 rounded-xl flex flex-col items-center justify-center shrink-0 border border-solid shadow-xs ${
                            isToday
                              ? "bg-[#007a73] text-white border-[#005f5a]"
                              : "bg-white text-slate-800 border-slate-200"
                          }`}
                        >
                          <span
                            className={`text-[9px] font-bold uppercase leading-none ${
                              isToday ? "text-teal-100" : "text-slate-400"
                            }`}
                          >
                            {shortWeekday}
                          </span>
                          <span className="text-sm font-extrabold leading-tight tabular-nums">
                            {d.format("DD")}
                          </span>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-extrabold text-slate-900">
                              {fullWeekday}, {d.format("DD/MM/YYYY")}
                            </span>
                            {isToday && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-[#007a73] border border-solid border-teal-200">
                                Hôm nay
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {dayJobs.length} sự kiện trong ngày
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {dayJobs.map((record) => {
                        const deptMeta = getDeptMeta(record.department);
                        const activeSubTab =
                          mobileJobTabMap[record.id] || "crew";
                        const crewCount = record.assignments?.length || 0;
                        const maxCrew = record.maxParticipants;
                        const devCount = record.deviceAssignments?.length || 0;
                        const delivCount = record.deliverables?.length || 0;

                        return (
                          <div
                            key={record.id}
                            className={`rounded-xl bg-white border border-solid border-slate-200 border-l-4 ${deptMeta.borderLeftClass} shadow-xs overflow-hidden p-3 space-y-2.5`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex-1">
                                {renderMobileJobHeader(record)}
                              </div>
                              {canEditPayrollJobs && (
                                <div className="shrink-0">
                                  {renderDeleteJobButton(record)}
                                </div>
                              )}
                            </div>

                            <div className="pt-2 border-0 border-t border-solid border-slate-100 space-y-2.5">
                              <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                                {(
                                  [
                                    {
                                      key: "crew",
                                      label: `Ekip (${crewCount}${maxCrew ? `/${maxCrew}` : ""})`,
                                    },
                                    {
                                      key: "devices",
                                      label: `Thiết bị (${devCount})`,
                                    },
                                    {
                                      key: "deliverables",
                                      label: `Sản phẩm (${delivCount})`,
                                    },
                                  ] as const
                                ).map((sub) => {
                                  const isActive = activeSubTab === sub.key;
                                  return (
                                    <button
                                      key={sub.key}
                                      type="button"
                                      onClick={() =>
                                        setMobileJobTabMap((prev) => ({
                                          ...prev,
                                          [record.id]: sub.key,
                                        }))
                                      }
                                      className={`h-7 rounded-md text-[11px] font-bold transition-all cursor-pointer border-0 truncate px-1 ${
                                        isActive
                                          ? "bg-white text-slate-900 shadow-xs"
                                          : "bg-transparent text-slate-500 hover:text-slate-800"
                                      }`}
                                    >
                                      {sub.label}
                                    </button>
                                  );
                                })}
                              </div>

                              <div>
                                {activeSubTab === "crew" &&
                                  renderCrewSection(record)}
                                {activeSubTab === "devices" &&
                                  renderDevicesSection(record)}
                                {activeSubTab === "deliverables" &&
                                  renderDeliverablesSection(record)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {totalMobilePages > 1 && (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Trang {safeMobilePage}/{totalMobilePages} (
                    {filteredJobs.length} Job)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={safeMobilePage <= 1}
                      onClick={() => setMobilePage((p) => Math.max(1, p - 1))}
                    >
                      Trước
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={safeMobilePage >= totalMobilePages}
                      onClick={() =>
                        setMobilePage((p) => Math.min(totalMobilePages, p + 1))
                      }
                    >
                      Sau
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== GIAO DIỆN DESKTOP — TRUNG TÍNH, CHỮ RÕ DỄ ĐỌC ==================== */}
      {!isMobile && (
        <div className="flex flex-col gap-3.5">
          {/* Tầng 1: Thanh chuyển Ban nhanh + Tổng quan + Hành động */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 bg-card px-4 py-3 rounded-2xl border border-solid border-slate-200/80 dark:border-border shadow-xs">
            {!isEmployee ? (
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-slate-100/90 dark:bg-muted/70">
                {[
                  { key: "ALL", label: "Tất cả", count: deptCounts.ALL },
                  {
                    key: "TECHNICAL",
                    label: "Ban Kỹ Thuật",
                    count: deptCounts.TECHNICAL,
                  },
                  {
                    key: "CONTENT",
                    label: "Ban Biên Tập",
                    count: deptCounts.CONTENT,
                  },
                  {
                    key: "LOGISTICS",
                    label: "Ban Hậu Cần",
                    count: deptCounts.LOGISTICS,
                  },
                  ...(deptCounts.SHARED > 0
                    ? [
                        {
                          key: "SHARED",
                          label: "Toàn Đội",
                          count: deptCounts.SHARED,
                        },
                      ]
                    : []),
                ].map((tab) => {
                  const active = selectedDeptFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setSelectedDeptFilter(tab.key)}
                      className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-[13.5px] font-semibold transition-colors ${
                        active
                          ? "bg-[#007a73] text-white shadow-xs"
                          : "text-slate-600 dark:text-muted-foreground hover:bg-white/80 dark:hover:bg-card hover:text-slate-900 dark:hover:text-foreground"
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span
                        className={
                          active
                            ? "text-white/85 tabular-nums font-bold"
                            : "text-slate-400 tabular-nums font-semibold"
                        }
                      >
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-slate-100/90 dark:bg-muted/70">
                {(
                  [
                    { key: "ALL", label: `Tất cả (${visibleBaseJobs.length})` },
                    { key: "OPEN", label: `Còn chỗ (${openJobsCount})` },
                    { key: "MINE", label: `Của tôi (${myJobsCount})` },
                  ] as const
                ).map((seg) => {
                  const active = selectedParticipationFilter === seg.key;
                  return (
                    <button
                      key={seg.key}
                      type="button"
                      onClick={() => setSelectedParticipationFilter(seg.key)}
                      className={`inline-flex items-center h-8 px-3.5 rounded-full text-[13.5px] font-semibold transition-colors ${
                        active
                          ? "bg-[#007a73] text-white shadow-xs"
                          : "text-slate-600 dark:text-muted-foreground hover:bg-white/80 dark:hover:bg-card hover:text-slate-900 dark:hover:text-foreground"
                      }`}
                    >
                      {seg.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="hidden xl:flex items-center gap-2.5 h-9 text-[13px] bg-slate-50 dark:bg-muted/60 px-4 rounded-full border border-solid border-slate-200/80 dark:border-border text-slate-600 dark:text-muted-foreground font-medium">
                <span>
                  Tổng Job:{" "}
                  <strong className="text-slate-900 dark:text-foreground tabular-nums">
                    {filteredJobs.length}
                  </strong>
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  Ekip xong:{" "}
                  <strong className="text-[#007a73] dark:text-teal-400 tabular-nums">
                    {totalCompletedCrew}/{totalMonthCrew} ({completionPct}%)
                  </strong>
                </span>
                <span className="text-slate-300">•</span>
                <span>
                  Ấn phẩm:{" "}
                  <strong className="text-slate-900 dark:text-foreground tabular-nums">
                    {totalMonthDeliverables}
                  </strong>
                </span>
              </div>

              {isLeadOrAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsCampaignModalVisible(true)}
                  className="h-9 px-3.5 rounded-full text-[13.5px] font-semibold border border-solid border-slate-200"
                >
                  <Flag className="size-4" />
                  <span>Chiến dịch ({campaigns.length})</span>
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadData()}
                className="h-9 px-3 rounded-full text-[13.5px] font-semibold border border-solid border-slate-200"
                title="Làm mới dữ liệu"
              >
                <RefreshCw
                  className={`size-4 ${loading ? "animate-spin" : ""}`}
                />
                <span className="hidden 2xl:inline">Làm mới</span>
              </Button>

              {!isMonthLocked ? (
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => openCreateJobModal()}
                  className="h-9 px-4 rounded-full text-[13.5px] font-semibold"
                >
                  <Plus className="size-4" />
                  <span>{isEmployee ? "Đề xuất Job mới" : "Tạo Job mới"}</span>
                </Button>
              ) : (
                <span className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-slate-100 text-slate-700 border border-solid border-slate-200 text-[13px] font-semibold">
                  <Lock className="size-3.5" />
                  <span>
                    Khóa T{selectedMonth}/{selectedYear}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Tầng 2: Thanh lọc chữ rõ ràng + Chuyển chế độ Bảng / Thẻ theo ngày */}
          <Card className="rounded-2xl border border-solid border-slate-200/80 dark:border-border shadow-xs py-2.5 px-4 gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center h-9 rounded-full border border-solid border-slate-200 dark:border-border bg-background px-1">
                  <button
                    type="button"
                    onClick={() => stepMonth(-1)}
                    aria-label="Tháng trước"
                    className="inline-flex size-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-muted transition-colors"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <MonthPicker
                    month={selectedMonth}
                    year={selectedYear}
                    onChange={(month, year) => {
                      setSelectedMonth(month);
                      setSelectedYear(year);
                    }}
                    variant="ghost"
                    size="sm"
                    className="h-8 w-[162px] rounded-full font-semibold text-[13.5px] text-slate-900 dark:text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => stepMonth(1)}
                    aria-label="Tháng sau"
                    className="inline-flex size-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-muted transition-colors"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>

                {!isEmployee && (
                  <Tabs
                    value={selectedParticipationFilter}
                    onValueChange={(val) =>
                      setSelectedParticipationFilter(
                        val as "ALL" | "OPEN" | "MINE",
                      )
                    }
                  >
                    <TabsList className="h-9 p-1 rounded-full">
                      <TabsTrigger
                        value="ALL"
                        className="h-7 px-3.5 rounded-full text-[13px] font-medium"
                      >
                        Tất cả
                      </TabsTrigger>
                      <TabsTrigger
                        value="OPEN"
                        className="h-7 px-3.5 rounded-full text-[13px] font-medium"
                      >
                        Còn chỗ ({openJobsCount})
                      </TabsTrigger>
                      <TabsTrigger
                        value="MINE"
                        className="h-7 px-3.5 rounded-full text-[13px] font-medium"
                      >
                        Của tôi ({myJobsCount})
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                )}

                <SelectField
                  size="sm"
                  value={selectedStatusFilter}
                  onChange={(v) => setSelectedStatusFilter(v as any)}
                  className="h-9 w-[166px] rounded-full px-3.5 text-[13.5px]"
                  options={[
                    { value: "ALL", label: "Tất cả trạng thái" },
                    { value: "ACTIVE", label: "Đang triển khai" },
                    { value: "COMPLETED", label: "Đã xong" },
                    { value: "PAST", label: "Đã qua ngày" },
                  ]}
                />

                <Popover
                  open={desktopFiltersOpen}
                  onOpenChange={setDesktopFiltersOpen}
                >
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        variant={
                          secondaryFilterCount > 0 || desktopFiltersOpen
                            ? "default"
                            : "outline"
                        }
                        size="sm"
                        className="h-9 px-3.5 rounded-full text-[13.5px] font-semibold border border-solid border-slate-200"
                      />
                    }
                  >
                    <SlidersHorizontal className="size-3.5" />
                    <span>Bộ lọc</span>
                    {secondaryFilterCount > 0 && (
                      <span className="tabular-nums">
                        ({secondaryFilterCount})
                      </span>
                    )}
                  </PopoverTrigger>
                  <PopoverContent align="start" className="w-80 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900 dark:text-foreground">
                        Bộ lọc nâng cao
                      </span>
                      {secondaryFilterCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedStatusFilter("ALL");
                            setSelectedCampaignFilter("ALL");
                            setSelectedLevelFilter("ALL");
                            setSelectedDateFilter("");
                          }}
                          className="text-xs font-semibold text-rose-600 hover:underline"
                        >
                          Đặt lại
                        </button>
                      )}
                    </div>

                    <div className="space-y-1">
                      <label className="text-[13px] text-slate-600 block">
                        Chiến dịch
                      </label>
                      <SelectField
                        value={selectedCampaignFilter}
                        onChange={setSelectedCampaignFilter}
                        className="w-full text-[13.5px]"
                        options={[
                          { value: "ALL", label: "Tất cả chiến dịch" },
                          ...campaigns.map((c) => ({
                            value: c.id,
                            label: `${c.name}`,
                          })),
                        ]}
                      />
                    </div>

                    {!isEmployee && (
                      <div className="space-y-1">
                        <label className="text-[13px] text-slate-600 block">
                          Cấp độ (Level)
                        </label>
                        <SelectField
                          value={selectedLevelFilter}
                          onChange={setSelectedLevelFilter}
                          className="w-full text-[13.5px]"
                          options={[
                            { value: "ALL", label: "Tất cả level" },
                            ...activeLevelOptions,
                          ]}
                        />
                      </div>
                    )}

                    <div className="space-y-1">
                      <label className="text-[13px] text-slate-600 block">
                        Ngày cụ thể
                      </label>
                      <DatePicker
                        value={
                          selectedDateFilter ? dayjs(selectedDateFilter) : null
                        }
                        placeholder="Chọn ngày quay"
                        onChange={(date) =>
                          setSelectedDateFilter(
                            date ? date.format("YYYY-MM-DD") : "",
                          )
                        }
                        allowClear
                        className="w-full"
                      />
                    </div>
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <InputGroup className="h-9 w-[220px] xl:w-[250px] rounded-full bg-background">
                  <InputGroupAddon align="inline-start">
                    <Search className="size-4 text-muted-foreground" />
                  </InputGroupAddon>
                  <InputGroupInput
                    placeholder="Tìm Job, địa điểm, ekip..."
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    className="text-[13.5px]"
                  />
                  {searchText && (
                    <InputGroupAddon align="inline-end">
                      <InputGroupButton
                        size="icon-xs"
                        onClick={() => setSearchText("")}
                        aria-label="Xóa tìm kiếm"
                        className="rounded-full"
                      >
                        <X />
                      </InputGroupButton>
                    </InputGroupAddon>
                  )}
                </InputGroup>

                <Tabs
                  value={desktopViewMode}
                  onValueChange={(val) =>
                    setDesktopViewMode(val as "TABLE" | "CARDS")
                  }
                >
                  <TabsList className="h-9 p-1 rounded-full">
                    <TabsTrigger
                      value="TABLE"
                      className="h-7 px-3.5 rounded-full text-[13px] font-semibold"
                    >
                      Bảng
                    </TabsTrigger>
                    <TabsTrigger
                      value="CARDS"
                      className="h-7 px-3.5 rounded-full text-[13px] font-semibold"
                    >
                      Thẻ theo ngày
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
            </div>

            {(selectedCampaignFilter !== "ALL" ||
              (!isEmployee && selectedLevelFilter !== "ALL") ||
              Boolean(selectedDateFilter)) && (
              <div className="flex flex-wrap items-center gap-2 pt-2 border-0 border-t border-solid border-slate-100 dark:border-border text-[13px] text-slate-600">
                {selectedCampaignFilter !== "ALL" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-solid border-slate-200 text-slate-700 font-medium">
                    Chiến dịch:{" "}
                    {campaigns.find((c) => c.id === selectedCampaignFilter)
                      ?.name || selectedCampaignFilter}
                    <button
                      type="button"
                      onClick={() => setSelectedCampaignFilter("ALL")}
                      className="inline-flex hover:text-slate-950"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                )}
                {!isEmployee && selectedLevelFilter !== "ALL" && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-solid border-slate-200 text-slate-700 font-medium">
                    Level:{" "}
                    {activeLevelOptions.find(
                      (o) => o.value === selectedLevelFilter,
                    )?.label || selectedLevelFilter}
                    <button
                      type="button"
                      onClick={() => setSelectedLevelFilter("ALL")}
                      className="inline-flex hover:text-slate-950"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                )}
                {selectedDateFilter && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-solid border-slate-200 text-slate-700 font-medium">
                    Ngày: {dayjs(selectedDateFilter).format("DD/MM/YYYY")}
                    <button
                      type="button"
                      onClick={() => setSelectedDateFilter("")}
                      className="inline-flex hover:text-slate-950"
                    >
                      <X className="size-3.5" />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCampaignFilter("ALL");
                    setSelectedLevelFilter("ALL");
                    setSelectedDateFilter("");
                  }}
                  className="text-[13px] font-semibold text-rose-600 hover:underline ml-1"
                >
                  Xóa lọc
                </button>
              </div>
            )}
          </Card>

          {/* Tầng 3A: Chế độ Bảng (Trung tính, chữ lớn thoáng, không màu mè) */}
          {desktopViewMode === "TABLE" && (
            <Card className="rounded-2xl border border-solid border-slate-200/80 dark:border-border shadow-xs overflow-hidden p-0 gap-0">
              <div className="bg-slate-50/80 dark:bg-muted/40 border-0 border-b border-solid border-slate-200 dark:border-border px-4 py-2.5 flex items-center justify-between text-[13px] text-slate-600 dark:text-muted-foreground gap-2 flex-wrap">
                <span className="inline-flex items-center gap-2">
                  <CalendarDays className="size-4 text-[#007a73] dark:text-teal-400 shrink-0" />
                  <span>
                    Hiển thị{" "}
                    <strong className="text-slate-900 dark:text-foreground tabular-nums">
                      {filteredJobs.length}
                    </strong>{" "}
                    sự kiện trong Tháng {String(selectedMonth).padStart(2, "0")}/
                    {selectedYear}
                  </span>
                </span>
                <span className="text-slate-500">
                  Bấm vào bất kỳ công việc nào để mở điều phối chi tiết
                </span>
              </div>

              <DataTable
                dataSource={filteredJobs}
                columns={desktopJobColumns}
                rowKey="id"
                loading={loading}
                scroll={{ x: 1120 }}
                onRow={(record) => ({
                  onClick: () => openJobDetail(record.id, "crew"),
                  className: "cursor-pointer",
                })}
                className="dj-spaced-table [&>div:first-child]:rounded-none [&>div:first-child]:border-0 [&>div:first-child]:shadow-none [&>div:last-child]:px-4 [&>div:last-child]:py-3"
                pagination={{
                  pageSize: 10,
                  showSizeChanger: true,
                  pageSizeOptions: ["10", "15", "25", "50"],
                  size: "small",
                  showTotal: (total) => `Tổng ${total} sự kiện`,
                }}
                size="large"
                locale={{
                  emptyText: (
                    <Empty className="border-0 py-10">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <CalendarDays />
                        </EmptyMedia>
                        <EmptyTitle className="text-base">
                          Không tìm thấy công việc nào phù hợp
                        </EmptyTitle>
                        <EmptyDescription className="text-[13.5px]">
                          {selectedParticipationFilter !== "ALL" ||
                          secondaryFilterCount > 0 ||
                          selectedDeptFilter !== "ALL" ||
                          searchText.trim()
                            ? "Thử xóa bớt bộ lọc hoặc chọn tháng khác để xem toàn bộ lịch sản xuất."
                            : `Chưa có lịch sản xuất trong Tháng ${String(selectedMonth).padStart(2, "0")}/${selectedYear}.`}
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  ),
                }}
              />
            </Card>
          )}

          {/* Tầng 3B: Chế độ Thẻ Theo Ngày (Trung tính, chữ to rõ, không màu mè) */}
          {desktopViewMode === "CARDS" && (
            <div className="flex flex-col gap-7">
              {loading ? (
                <Card className="rounded-2xl border border-solid border-slate-200/80 dark:border-border py-14 flex flex-col items-center justify-center gap-2.5">
                  <Spinner className="size-6 text-[#007a73]" />
                  <span className="text-sm font-medium text-slate-500">
                    Đang tải lịch sản xuất...
                  </span>
                </Card>
              ) : groupedJobsByDate.length === 0 ? (
                <Card className="rounded-2xl border border-solid border-slate-200/80 dark:border-border p-8">
                  <Empty className="border-0 py-4">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <CalendarDays />
                      </EmptyMedia>
                      <EmptyTitle className="text-base">
                        Không tìm thấy công việc nào phù hợp
                      </EmptyTitle>
                      <EmptyDescription className="text-[13.5px]">
                        Thử thay đổi bộ lọc hoặc chọn tháng khác để xem lịch sản
                        xuất.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                </Card>
              ) : (
                <>
                  {groupedJobsByDate.map(([dateKey, dayJobs]) => {
                    const d = dayjs(dateKey);
                    const isToday = dateKey === todayStr;
                    const shortWeekday =
                      d.day() === 0 ? "CN" : `T${d.day() + 1}`;
                    const fullWeekday =
                      d.day() === 0 ? "Chủ Nhật" : `Thứ ${d.day() + 1}`;

                    return (
                      <section key={dateKey} className="space-y-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-11 h-11 rounded-2xl flex flex-col items-center justify-center shrink-0 ${
                              isToday ? "dj-teal-tile-solid" : "dj-teal-tile"
                            }`}
                          >
                            <span
                              className={`text-[10.5px] font-bold uppercase leading-none ${
                                isToday ? "text-teal-100" : "opacity-75"
                              }`}
                            >
                              {shortWeekday}
                            </span>
                            <span className="text-[15px] font-extrabold leading-tight tabular-nums mt-0.5">
                              {d.format("DD")}
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <h3
                              className="text-base font-extrabold text-slate-900 dark:text-foreground m-0"
                              style={{ fontFamily: "var(--font-display)" }}
                            >
                              {fullWeekday}, {d.format("DD/MM/YYYY")}
                            </h3>
                            {isToday && (
                              <span className="px-2.5 py-0.5 rounded-full bg-[#007a73] text-white text-xs font-semibold">
                                Hôm nay
                              </span>
                            )}
                            <span className="text-[13px] font-medium text-slate-500">
                              {dayJobs.length} ca quay
                            </span>
                          </div>
                          <div className="flex-1 h-px bg-slate-200/80 dark:bg-border" />
                        </div>

                        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                          {dayJobs.map((record) => {
                            const deptMeta = getDeptMeta(record.department);
                            const activeCrew = (
                              record.assignments || []
                            ).filter((a) => a.status !== "REJECTED");
                            const totalCrew = activeCrew.length;
                            const maxCrew = record.maxParticipants;
                            const completedCount = activeCrew.filter(
                              (a) => a.status === "APPROVED",
                            ).length;
                            const pct =
                              totalCrew > 0
                                ? Math.round((completedCount / totalCrew) * 100)
                                : 0;
                            const devCount =
                              record.deviceAssignments?.length || 0;
                            const delivCount =
                              record.deliverables?.length || 0;
                            const previewMembers = activeCrew.slice(0, 4);
                            const extraCount = Math.max(
                              0,
                              totalCrew - previewMembers.length,
                            );

                            return (
                              <div
                                key={record.id}
                                onClick={() => openJobDetail(record.id, "crew")}
                                className="group dj-job-card p-5 cursor-pointer flex flex-col justify-between gap-3.5"
                              >
                                <div className="space-y-2.5">
                                  <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span
                                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-solid text-[12.5px] font-semibold ${deptMeta.softChipClass}`}
                                      >
                                        {deptMeta.icon}
                                        <span>{deptMeta.fullLabel}</span>
                                      </span>
                                      {renderJobLevelControl(record, "card")}
                                    </div>
                                    {renderJobStatusBadge(record)}
                                  </div>

                                  <h4
                                    className="text-base font-bold text-slate-900 dark:text-foreground group-hover:text-[#007a73] transition-colors leading-snug line-clamp-2"
                                    style={{
                                      fontFamily: "var(--font-display)",
                                    }}
                                  >
                                    {record.title}
                                  </h4>

                                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[13.5px] text-slate-600 dark:text-muted-foreground">
                                    <span className="inline-flex items-center gap-1.5 tabular-nums font-medium text-slate-800 dark:text-foreground/90">
                                      <Clock className="size-3.5 text-slate-400" />
                                      {record.shiftTime || "Cả ngày"}
                                    </span>
                                    {record.location && (
                                      <a
                                        href={getGoogleMapsUrl(record.location)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex items-center gap-1.5 hover:text-slate-900 hover:underline truncate max-w-[260px]"
                                      >
                                        <MapPin className="size-3.5 text-slate-400 shrink-0" />
                                        <span className="truncate">
                                          {formatLocationDisplay(
                                            record.location,
                                          )}
                                        </span>
                                      </a>
                                    )}
                                    {record.driveFolderUrl && (
                                      <a
                                        href={record.driveFolderUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex items-center gap-1 font-semibold text-[#007a73] hover:underline"
                                      >
                                        <FolderOpen className="size-3.5" />
                                        <span>Drive</span>
                                      </a>
                                    )}
                                  </div>
                                </div>

                                <div className="pt-3 border-0 border-t border-solid border-slate-100 dark:border-border/70 flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-3 min-w-0">
                                    {totalCrew > 0 ? (
                                      <div className="flex items-center -space-x-2 shrink-0">
                                        {previewMembers.map((a) => {
                                          const memberObj =
                                            a.user || usersMap.get(a.userId);
                                          const memberName =
                                            memberObj?.name || "Thành viên";
                                          const memberAvatar =
                                            a.user?.avatarUrl ||
                                            usersMap.get(a.userId)?.avatarUrl;
                                          return (
                                            <span
                                              key={a.id}
                                              className="inline-flex rounded-full ring-2 ring-white dark:ring-card"
                                            >
                                              <MemberAvatar
                                                src={memberAvatar}
                                                name={memberName}
                                                className="size-8 border border-solid border-white dark:border-card"
                                              />
                                            </span>
                                          );
                                        })}
                                        {extraCount > 0 && (
                                          <span className="inline-flex size-8 items-center justify-center rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold ring-2 ring-white border border-solid border-slate-200 tabular-nums">
                                            +{extraCount}
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-[13px] text-slate-400">
                                        Chưa có ekip
                                      </span>
                                    )}
                                    <div className="min-w-0">
                                      <div className="text-[13px] font-bold text-slate-900 dark:text-foreground tabular-nums">
                                        {totalCrew}
                                        {maxCrew ? `/${maxCrew}` : ""} Ekip
                                      </div>
                                      <div className="flex items-center gap-2 mt-0.5">
                                        <Progress
                                          value={pct}
                                          indicatorClassName={
                                            totalCrew === 0
                                              ? "bg-slate-300"
                                              : "bg-emerald-500"
                                          }
                                          className="w-16"
                                        />
                                        <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                          {pct}%
                                        </span>
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    <span className="text-[12.5px] font-medium text-slate-500 tabular-nums">
                                      {devCount} máy · {delivCount} bài
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#007a73] dark:text-teal-400">
                                      <span>Chi tiết</span>
                                      <ArrowRight className="size-3.5" />
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}

                  {totalMobilePages > 1 && (
                    <Card className="rounded-2xl border border-solid border-slate-200/80 dark:border-border shadow-xs px-4 py-3 flex-row items-center justify-between gap-2 text-[13px] text-slate-600">
                      <span className="tabular-nums">
                        Hiển thị{" "}
                        <strong className="text-slate-900 dark:text-foreground">
                          {(safeMobilePage - 1) * MOBILE_JOBS_PAGE_SIZE + 1}–
                          {Math.min(
                            safeMobilePage * MOBILE_JOBS_PAGE_SIZE,
                            filteredJobs.length,
                          )}
                        </strong>{" "}
                        / {filteredJobs.length} sự kiện
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={safeMobilePage <= 1}
                          onClick={() => {
                            setMobilePage((p) => Math.max(1, p - 1));
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="h-9 px-4 rounded-full text-[13px] font-semibold"
                        >
                          Trước
                        </Button>
                        <span className="tabular-nums text-[13px] font-semibold text-slate-700 dark:text-foreground">
                          Trang {safeMobilePage} / {totalMobilePages}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={safeMobilePage >= totalMobilePages}
                          onClick={() => {
                            setMobilePage((p) =>
                              Math.min(totalMobilePages, p + 1),
                            );
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="h-9 px-4 rounded-full text-[13px] font-semibold"
                        >
                          Sau
                        </Button>
                      </div>
                    </Card>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Dialog Chi Tiết Job — Bố cục sáng gọn, dễ nhìn & dễ thao tác */}
      <Dialog
        open={Boolean(activeDetailJob)}
        onOpenChange={(open) => {
          if (!open) setDetailJobId(null);
        }}
      >
        <DialogContent
          data-dj-dialog="true"
          className="sm:max-w-[960px] rounded-[20px] p-0 gap-0 overflow-hidden block border-slate-200/90 dark:border-border shadow-xl"
        >
          {activeDetailJob && (() => {
            const deptMeta = getDeptMeta(activeDetailJob.department);
            const allAssignments = activeDetailJob.assignments || [];
            const activeCrew = allAssignments.filter(
              (a) => a.status !== "REJECTED",
            );
            const totalCrew = activeCrew.length;
            const maxCrew = activeDetailJob.maxParticipants;
            const isFull = Boolean(maxCrew && totalCrew >= maxCrew);
            const completedCount = activeCrew.filter(
              (a) => a.status === "APPROVED",
            ).length;
            const crewPct =
              totalCrew > 0
                ? Math.round((completedCount / totalCrew) * 100)
                : 0;
            const devList = activeDetailJob.deviceAssignments || [];
            const delivList = activeDetailJob.deliverables || [];
            const isJobCompleted = activeDetailJob.status === "COMPLETED";
            const isPastJob =
              (activeDetailJob.endDate || activeDetailJob.date) < todayStr;
            const myAssignments = activeCrew.filter(
              (a) => a.userId === currentUser?.id,
            );
            const isMyJoined = myAssignments.length > 0;
            const isMyOnlyLogistics =
              isEmployee &&
              myAssignments.length > 0 &&
              myAssignments.every(
                (a) =>
                  isLogisticsRole(a.role) || isLogisticsRole(a.roleTitle),
              );
            const isMyCrewDone =
              myAssignments.length > 0 &&
              (myAssignments.some(
                (a) =>
                  a.status === "APPROVED" ||
                  Boolean(a.completedAt) ||
                  isAssignmentCompleted(a),
              ) ||
                isOperatorDoneInJob(
                  activeDetailJob.assignments,
                  currentUser?.id,
                ) ||
                isUserLockedInJob(
                  activeDetailJob.assignments,
                  currentUser?.id,
                ));
            const hasEligibleCrewForDevice = activeCrew.some(
              (a) =>
                a.status !== "APPROVED" &&
                !a.completedAt &&
                !isAssignmentCompleted(a) &&
                !isLogisticsRole(a.role) &&
                !isLogisticsRole(a.roleTitle),
            );
            const employeeBorrowedDevice = isEmployee
              ? devList.find(
                  (da) =>
                    da.operatorId === currentUser?.id &&
                    da.isActive !== false &&
                    da.status !== "RETURNED",
                )
              : undefined;
            const canSelectOrAssignDevice =
              !isMonthLocked &&
              !isPastJob &&
              !isJobCompleted &&
              !employeeBorrowedDevice &&
              (isLeadOrAdmin
                ? hasEligibleCrewForDevice
                : isMyJoined && !isMyOnlyLogistics && !isMyCrewDone);
            const isMyCrewDoneForSubmit =
              isEmployee &&
              myAssignments.length > 0 &&
              myAssignments.every(
                (a) => a.status === "APPROVED" || Boolean(a.completedAt),
              );
            const canSubmitDeliv =
              isLeadOrAdmin || (isMyJoined && !isMyCrewDoneForSubmit);

            const d = dayjs(activeDetailJob.date);
            const fullWeekday =
              d.day() === 0 ? "Chủ Nhật" : `Thứ ${d.day() + 1}`;
            const hasDateRange = Boolean(
              activeDetailJob.endDate &&
                activeDetailJob.endDate !== activeDetailJob.date,
            );
            const statusText = isJobCompleted
              ? "Đã xong"
              : isPastJob
                ? "Đã qua ngày"
                : "Đang triển khai";
            const statusDotClass = isJobCompleted
              ? "bg-emerald-500"
              : isPastJob
                ? "bg-slate-400"
                : "bg-[#007a73]";

            return (
              <div className="dj-slate-shell">
                {/* ==================== ZONE 1: HEADER TRẮNG SÁNG GỌN GÀNG ==================== */}
                <header className="dj-slate-header">
                  <div className="dj-slate-top">
                    <div className="flex items-center gap-2 flex-wrap pr-10 text-[13px] text-slate-500 dark:text-muted-foreground">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-foreground">
                        {deptMeta.icon}
                        <span>{deptMeta.fullLabel}</span>
                      </span>
                      {!isEmployee && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600">
                            ·
                          </span>
                          {renderJobLevelControl(activeDetailJob, "modal")}
                        </>
                      )}
                      <span className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-foreground">
                        <span
                          className={`size-2 rounded-full ${statusDotClass}`}
                        />
                        <span>{statusText}</span>
                      </span>
                      {activeDetailJob.campaign && (
                        <>
                          <span className="text-slate-300 dark:text-slate-600">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1 font-medium text-[#007a73] dark:text-teal-400">
                            <Flag className="size-3.5" />
                            <span>{activeDetailJob.campaign.name}</span>
                          </span>
                        </>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <DialogHeader className="gap-1 min-w-0 flex-1">
                        <DialogTitle
                          className="text-[20px] sm:text-[22px] font-bold text-slate-900 dark:text-foreground leading-snug tracking-tight"
                          style={{ fontFamily: "var(--font-display)" }}
                        >
                          {activeDetailJob.title}
                        </DialogTitle>
                        {activeDetailJob.description && (
                          <p className="text-[13.5px] text-slate-500 dark:text-muted-foreground leading-relaxed max-w-2xl">
                            {activeDetailJob.description}
                          </p>
                        )}
                      </DialogHeader>

                      <div className="dj-slate-schedule">
                        <div className="text-[14.5px] font-bold text-slate-900 dark:text-foreground tabular-nums leading-snug">
                          {fullWeekday}, {d.format("DD/MM/YYYY")}
                          {hasDateRange
                            ? ` → ${dayjs(activeDetailJob.endDate).format("DD/MM")}`
                            : ""}
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-slate-500 dark:text-muted-foreground mt-0.5 tabular-nums">
                          <Clock className="size-3.5 text-slate-400" />
                          <span>{activeDetailJob.shiftTime || "Cả ngày"}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Hàng thông tin ngắn: Địa điểm · Drive · Tiến độ */}
                  <div className="dj-slate-strip">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 min-w-0">
                      {activeDetailJob.location && (
                        <a
                          href={getGoogleMapsUrl(activeDetailJob.location)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-slate-600 dark:text-muted-foreground hover:text-slate-900 dark:hover:text-foreground hover:underline focus:outline-none focus-visible:underline transition-colors min-w-0"
                        >
                          <MapPin className="size-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[360px] font-medium">
                            {formatLocationDisplay(activeDetailJob.location)}
                          </span>
                        </a>
                      )}

                      {activeDetailJob.driveFolderUrl && (
                        <a
                          href={activeDetailJob.driveFolderUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 font-semibold text-[#007a73] dark:text-teal-400 hover:underline focus:outline-none focus-visible:underline transition-colors shrink-0"
                        >
                          <FolderOpen className="size-3.5 shrink-0" />
                          <span>Thư mục Google Drive</span>
                          <ArrowRight className="size-3.5" />
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5 text-[13px] tabular-nums shrink-0">
                      <span className="text-slate-500 dark:text-muted-foreground">
                        Tiến độ
                      </span>
                      <Progress
                        value={crewPct}
                        indicatorClassName={
                          totalCrew === 0 ? "bg-slate-300" : "bg-[#007a73]"
                        }
                        className="w-20"
                      />
                      <span className="font-bold text-slate-800 dark:text-foreground">
                        {completedCount}/{totalCrew} ({crewPct}%)
                      </span>
                    </div>
                  </div>
                </header>

                {/* ==================== ZONE 2: THANH TAB ĐIỀU PHỐI ==================== */}
                <div className="dj-cs-nav">
                  <div className="flex items-center overflow-x-auto no-scrollbar">
                    {(
                      [
                        {
                          key: "crew",
                          label: "Ekip nhân sự",
                          count: `${totalCrew}${maxCrew ? `/${maxCrew}` : ""}`,
                        },
                        {
                          key: "devices",
                          label: "Thiết bị",
                          count: String(devList.length),
                        },
                        {
                          key: "deliverables",
                          label: "Sản phẩm",
                          count: String(delivList.length),
                        },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        data-active={detailJobTab === t.key}
                        onClick={() => setDetailJobTab(t.key)}
                        className="dj-cs-tab"
                      >
                        <span>{t.label}</span>
                        <span className="dj-cs-tab-count">{t.count}</span>
                      </button>
                    ))}
                  </div>

                  <div className="py-2 flex items-center gap-2 shrink-0">
                    {detailJobTab === "crew" &&
                      (isJobCompleted ? (
                        <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-100 dark:bg-muted text-slate-600 dark:text-muted-foreground text-xs font-semibold">
                          <Lock className="size-3.5" />
                          <span>Đã xong Job · Đóng tham gia</span>
                        </span>
                      ) : isPastJob ? (
                        <span className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-100 dark:bg-muted text-slate-600 dark:text-muted-foreground text-xs font-semibold">
                          <Lock className="size-3.5" />
                          <span>Đã qua ngày · Không thể tham gia</span>
                        </span>
                      ) : canEditPayrollJobs ? (
                        <Button
                          size="sm"
                          variant="default"
                          icon={<Plus />}
                          onClick={() => openAssignModalForJob(activeDetailJob)}
                          className="h-9 px-4 rounded-xl text-[13px] font-semibold bg-[#007a73] hover:bg-[#005e58] text-white"
                        >
                          {maxCrew && isFull
                            ? "Điều chỉnh Ekip"
                            : "Phân công Ekip"}
                        </Button>
                      ) : isEmployee &&
                        !isMonthLocked &&
                        !isMyJoined &&
                        !isFull ? (
                        <Button
                          size="sm"
                          variant="default"
                          icon={<Plus />}
                          onClick={() => openEmployeeJoinModal(activeDetailJob)}
                          className="h-9 px-4 rounded-xl text-[13px] font-semibold bg-[#007a73] hover:bg-[#005e58] text-white"
                        >
                          Tham gia dự án
                        </Button>
                      ) : null)}

                    {detailJobTab === "devices" && canSelectOrAssignDevice && (
                      <Button
                        size="sm"
                        variant="default"
                        icon={<Video />}
                        onClick={() => openDeviceModalForJob(activeDetailJob)}
                        className="h-9 px-4 rounded-xl text-[13px] font-semibold bg-[#007a73] hover:bg-[#005e58] text-white"
                      >
                        {isEmployee ? "Mượn thiết bị" : "Gán thiết bị"}
                      </Button>
                    )}

                    {detailJobTab === "deliverables" && canSubmitDeliv && (
                      <Button
                        size="sm"
                        variant="default"
                        icon={<CloudUpload />}
                        onClick={() =>
                          openDeliverableModalForJob(activeDetailJob)
                        }
                        className="h-9 px-4 rounded-xl text-[13px] font-semibold bg-[#007a73] hover:bg-[#005e58] text-white"
                      >
                        Nộp sản phẩm
                      </Button>
                    )}
                  </div>
                </div>

                {/* ==================== ZONE 3: BẢNG CALL SHEET NỀN GIẤY ẤM ==================== */}
                <div className="dj-cs-stage no-scrollbar">
                  {/* TAB 01: DANH SÁCH EKIP DẠNG CALL SHEET ROSTER + ĐỒNG HỒ VÀO ─── RA */}
                  {detailJobTab === "crew" &&
                    (allAssignments.length > 0 ? (
                      <div className="flex flex-col gap-3">
                        {allAssignments.map((a) => {
                          const isMe = a.userId === currentUser?.id;
                          const memberObj = a.user || usersMap.get(a.userId);
                          const memberName = memberObj?.name || "Thành viên";
                          const memberAvatar =
                            a.user?.avatarUrl ||
                            usersMap.get(a.userId)?.avatarUrl;
                          const readiness =
                            evaluateAssignmentCompletionReadiness(a, devList);
                          const canActOnCheckInOut =
                            !isMonthLocked && (isMe || isLeadOrAdmin);
                          const canClickComplete =
                            !isMonthLocked && (isMe || canEditPayrollJobs);
                          const usesPersonal = checkUserUsesPersonalDevice(
                            a.userId,
                            devList,
                          );
                          const rowState =
                            a.status === "REJECTED"
                              ? "rejected"
                              : a.status === "APPROVED" || readiness.canComplete
                                ? "done"
                                : readiness.hasEventCheckIn
                                  ? "active"
                                  : "idle";
                          const checkInTimeStr = a.checkInAt
                            ? dayjs(a.checkInAt).format("HH:mm")
                            : "";
                          const checkOutTimeStr = a.checkOutAt
                            ? dayjs(a.checkOutAt).format("HH:mm")
                            : "";

                          return (
                            <div
                              key={a.id}
                              data-state={rowState}
                              className={`dj-cs-row ${isMe ? "is-me" : ""}`}
                            >
                              {/* Cột A: Chân dung + Tên & Vai trò */}
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <MemberAvatar
                                  src={memberAvatar}
                                  name={memberName}
                                  className="size-10 rounded-full shrink-0"
                                  fallbackClassName="dj-cs-avatar text-xs font-bold"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-slate-900 dark:text-foreground text-[14.5px] leading-tight truncate">
                                      {memberName}
                                    </span>
                                    {isMe && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#007a73] text-white text-[10.5px] font-semibold">
                                        Bạn
                                      </span>
                                    )}
                                    {usesPersonal && (
                                      <span className="text-[11.5px] font-semibold text-[#007a73] dark:text-teal-400">
                                        +15% máy cá nhân
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 flex-wrap text-[12.5px] text-slate-500 dark:text-muted-foreground mt-0.5">
                                    <span className="truncate">
                                      {a.roleTitle || a.role}
                                    </span>
                                    {readiness.userDevices.length > 0 && (
                                      <>
                                        <span className="text-[#cfc9bc]">·</span>
                                        <Tooltip>
                                          <TooltipTrigger
                                            render={
                                              <span
                                                className={`font-semibold cursor-help ${
                                                  readiness.allDevicesReady
                                                    ? "text-[#007a73] dark:text-teal-400"
                                                    : "text-rose-600"
                                                }`}
                                              />
                                            }
                                          >
                                            Thiết bị:{" "}
                                            {readiness.allDevicesReady
                                              ? "Đủ Timemark"
                                              : "Thiếu Timemark"}
                                          </TooltipTrigger>
                                          <TooltipContent>
                                            {readiness.allDevicesReady
                                              ? `Đã Check-in & Check-out đủ ${readiness.userDevices.length} thiết bị`
                                              : `Cần Check-in/Check-out ở mục 02 Thiết bị (${readiness.userDevices.length} máy)`}
                                          </TooltipContent>
                                        </Tooltip>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* Cột B: Đồng hồ tác nghiệp nối dây (VÀO ─── RA) có giờ thực tế */}
                              <div className="dj-clock-track">
                                {readiness.hasEventCheckIn ? (
                                  <Tooltip>
                                    <TooltipTrigger
                                      render={
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openProofPreviewModal({
                                              url: a.checkInProofUrl,
                                              title: `Minh chứng Check-in: ${memberName}`,
                                              operatorName: memberName,
                                              location: a.checkInLocation,
                                              timestamp: a.checkInAt,
                                              type: "EVENT_CHECKIN",
                                              canManageProof:
                                                canActOnCheckInOut &&
                                                a.status !== "APPROVED",
                                              onEditProof: () =>
                                                openCheckInOutModal(
                                                  "EVENT_CHECKIN",
                                                  activeDetailJob,
                                                  { assignment: a },
                                                ),
                                              onDeleteProof: () =>
                                                handleDeleteProof(
                                                  "EVENT_CHECKIN",
                                                  { assignment: a },
                                                ),
                                            })
                                          }
                                          className="dj-clock-node is-done"
                                        />
                                      }
                                    >
                                      <MapPin className="size-3.5 shrink-0" />
                                      <span>Đã vào</span>
                                      {checkInTimeStr && (
                                        <span className="font-mono text-[11.5px] opacity-80 tabular-nums">
                                          {checkInTimeStr}
                                        </span>
                                      )}
                                    </TooltipTrigger>
                                    <TooltipContent className="flex-col items-start gap-0.5">
                                      <div>
                                        <strong>Check-in:</strong>{" "}
                                        {a.checkInAt
                                          ? dayjs(a.checkInAt).format(
                                              "HH:mm DD/MM/YYYY",
                                            )
                                          : "Đã ghi nhận"}
                                      </div>
                                      {a.checkInLocation && (
                                        <div>
                                          <strong>Vị trí:</strong>{" "}
                                          {a.checkInLocation}
                                        </div>
                                      )}
                                      <div className="text-teal-300 font-semibold">
                                        Bấm xem hoặc đổi ảnh
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                ) : canActOnCheckInOut &&
                                  a.status === "PENDING" ? (
                                  (() => {
                                    const timeCheck = validateEventCheckInTime(
                                      activeDetailJob.date,
                                      activeDetailJob.shiftTime,
                                    );
                                    return (
                                      <Tooltip>
                                        <TooltipTrigger
                                          render={
                                            <button
                                              type="button"
                                              onClick={() => {
                                                const liveCheck =
                                                  validateEventCheckInTime(
                                                    activeDetailJob.date,
                                                    activeDetailJob.shiftTime,
                                                  );
                                                if (!liveCheck.arrived) {
                                                  toast.warning(
                                                    liveCheck.errorMessage ||
                                                      "Chưa đến thời gian diễn ra sự kiện!",
                                                  );
                                                  return;
                                                }
                                                openCheckInOutModal(
                                                  "EVENT_CHECKIN",
                                                  activeDetailJob,
                                                  { assignment: a },
                                                );
                                              }}
                                              className={`dj-clock-node ${
                                                timeCheck.arrived
                                                  ? "is-action"
                                                  : "is-muted"
                                              }`}
                                            />
                                          }
                                        >
                                          <Crosshair className="size-3.5 shrink-0" />
                                          <span>
                                            {timeCheck.arrived
                                              ? "Check-in"
                                              : "Chưa tới giờ"}
                                          </span>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                          {timeCheck.arrived
                                            ? "Check-in có mặt tại sự kiện (Timemark)"
                                            : `Bắt đầu lúc ${timeCheck.formattedStart}. Chỉ Check-in khi tới giờ.`}
                                        </TooltipContent>
                                      </Tooltip>
                                    );
                                  })()
                                ) : (
                                  <span className="dj-clock-node is-muted">
                                    Chưa vào
                                  </span>
                                )}

                                <span
                                  className={`dj-clock-wire ${
                                    readiness.hasEventCheckIn ? "is-lit" : ""
                                  }`}
                                />

                                {readiness.hasEventCheckOut ? (
                                  <Tooltip>
                                    <TooltipTrigger
                                      render={
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openProofPreviewModal({
                                              url: a.checkOutProofUrl,
                                              title: `Minh chứng Check-out: ${memberName}`,
                                              operatorName: memberName,
                                              location: a.checkOutLocation,
                                              timestamp: a.checkOutAt,
                                              type: "EVENT_CHECKOUT",
                                              canManageProof:
                                                canActOnCheckInOut &&
                                                a.status !== "APPROVED",
                                              onEditProof: () =>
                                                openCheckInOutModal(
                                                  "EVENT_CHECKOUT",
                                                  activeDetailJob,
                                                  { assignment: a },
                                                ),
                                              onDeleteProof: () =>
                                                handleDeleteProof(
                                                  "EVENT_CHECKOUT",
                                                  { assignment: a },
                                                ),
                                            })
                                          }
                                          className="dj-clock-node is-done"
                                        />
                                      }
                                    >
                                      <CheckCircle2 className="size-3.5 shrink-0" />
                                      <span>Đã ra</span>
                                      {checkOutTimeStr && (
                                        <span className="font-mono text-[11.5px] opacity-80 tabular-nums">
                                          {checkOutTimeStr}
                                        </span>
                                      )}
                                    </TooltipTrigger>
                                    <TooltipContent className="flex-col items-start gap-0.5">
                                      <div>
                                        <strong>Check-out:</strong>{" "}
                                        {a.checkOutAt
                                          ? dayjs(a.checkOutAt).format(
                                              "HH:mm DD/MM/YYYY",
                                            )
                                          : "Đã ghi nhận"}
                                      </div>
                                      {a.checkOutLocation && (
                                        <div>
                                          <strong>Vị trí:</strong>{" "}
                                          {a.checkOutLocation}
                                        </div>
                                      )}
                                      <div className="text-teal-300 font-semibold">
                                        Bấm xem hoặc đổi ảnh
                                      </div>
                                    </TooltipContent>
                                  </Tooltip>
                                ) : canActOnCheckInOut &&
                                  readiness.hasEventCheckIn &&
                                  a.status === "PENDING" ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCheckInOutModal(
                                        "EVENT_CHECKOUT",
                                        activeDetailJob,
                                        { assignment: a },
                                      )
                                    }
                                    className="dj-clock-node is-action"
                                  >
                                    <Flag className="size-3.5 shrink-0" />
                                    <span>Check-out</span>
                                  </button>
                                ) : (
                                  <span className="dj-clock-node is-muted">
                                    Chưa ra
                                  </span>
                                )}
                              </div>

                              {/* Cột C: Trạng thái duyệt / Thù lao / Đặc cách + Xóa */}
                              <div className="flex items-center justify-between md:justify-end gap-2.5 shrink-0 md:min-w-[196px]">
                                <div className="flex items-center gap-2">
                                  {a.status === "APPROVED" ? (
                                    <div className="text-right">
                                      <div className="text-xs font-bold text-[#007a73] dark:text-teal-400">
                                        {a.isSuperAdminOverride
                                          ? "Đã duyệt đặc cách"
                                          : "Đã hoàn thành"}
                                      </div>
                                      {!isEmployee &&
                                        (a.dailyPay > 0 ? (
                                          <div className="font-bold text-slate-900 dark:text-foreground text-[13.5px] tabular-nums">
                                            +{formatVND(a.dailyPay)}
                                          </div>
                                        ) : (
                                          <div className="text-[11.5px] text-slate-400">
                                            Chờ nhập lương
                                          </div>
                                        ))}
                                    </div>
                                  ) : a.status === "REJECTED" ? (
                                    <span className="text-xs font-semibold text-rose-600">
                                      Đã từ chối
                                    </span>
                                  ) : canClickComplete &&
                                    readiness.canComplete ? (
                                    <Button
                                      size="sm"
                                      variant="default"
                                      icon={<CheckCircle2 />}
                                      className="h-[34px] px-3.5 rounded-xl text-[12.5px] font-semibold bg-[#007a73] hover:bg-[#005e58] text-white"
                                      onClick={() =>
                                        handleCompleteJobAssignment(
                                          activeDetailJob,
                                          a,
                                          false,
                                        )
                                      }
                                    >
                                      Hoàn thành
                                    </Button>
                                  ) : canClickComplete && isSuperAdmin ? (
                                    <div className="flex items-center gap-2">
                                      <Tooltip>
                                        <TooltipTrigger
                                          render={
                                            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#8a8478] cursor-help">
                                              <Lock className="size-3" />
                                              <span>Đang làm</span>
                                            </span>
                                          }
                                        />
                                        {readiness.missingReasons.length > 0 && (
                                          <TooltipContent className="flex-col items-start gap-1">
                                            <div className="font-bold text-teal-300">
                                              Cần hoàn tất để duyệt:
                                            </div>
                                            {readiness.missingReasons.map(
                                              (reason, idx) => (
                                                <div key={idx}>• {reason}</div>
                                              ),
                                            )}
                                          </TooltipContent>
                                        )}
                                      </Tooltip>
                                      <ConfirmDialog
                                        title="Duyệt đặc cách hoàn thành Job?"
                                        description="Nhân sự này chưa đủ Check-in/Check-out Timemark. Thống Trị xác nhận mở khóa để điền mức lương?"
                                        onConfirm={() =>
                                          handleCompleteJobAssignment(
                                            activeDetailJob,
                                            a,
                                            true,
                                          )
                                        }
                                        okText="Duyệt đặc cách"
                                        cancelText="Hủy"
                                      >
                                        <button
                                          type="button"
                                          title="Quyền Thống Trị: Duyệt đặc cách nếu quên chụp Timemark"
                                          className="inline-flex items-center gap-1 h-[34px] px-3 rounded-xl bg-[#fdfaf3] dark:bg-amber-950/40 text-[#9a5b13] dark:text-amber-300 border border-solid border-[#e2c799] dark:border-amber-800/60 hover:bg-[#f9efd8] text-xs font-semibold transition-colors"
                                        >
                                          <Zap className="size-3.5" />
                                          <span>Đặc cách</span>
                                        </button>
                                      </ConfirmDialog>
                                    </div>
                                  ) : (
                                    <Tooltip>
                                      <TooltipTrigger
                                        render={
                                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[#8a8478] cursor-help">
                                            <Lock className="size-3" />
                                            <span>Đang làm</span>
                                          </span>
                                        }
                                      />
                                      {readiness.missingReasons.length > 0 && (
                                        <TooltipContent className="flex-col items-start gap-1">
                                          <div className="font-bold text-teal-300">
                                            Cần hoàn tất để duyệt:
                                          </div>
                                          {readiness.missingReasons.map(
                                            (reason, idx) => (
                                              <div key={idx}>• {reason}</div>
                                            ),
                                          )}
                                        </TooltipContent>
                                      )}
                                    </Tooltip>
                                  )}
                                </div>

                                {canEditPayrollJobs && !isMonthLocked && (
                                  <ConfirmDialog
                                    title="Xóa phân công nhân sự này?"
                                    danger
                                    onConfirm={() =>
                                      handleDeleteAssignment(a.id)
                                    }
                                    okText="Xóa"
                                    cancelText="Hủy"
                                  >
                                    <button
                                      type="button"
                                      aria-label="Xóa phân công"
                                      className="inline-flex items-center justify-center size-8 rounded-xl text-[#a9a295] hover:text-rose-600 hover:bg-rose-50 shrink-0 transition-colors"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  </ConfirmDialog>
                                )}

                                {isEmployee &&
                                  !isMonthLocked &&
                                  !isPastJob &&
                                  isMe &&
                                  a.status !== "APPROVED" && (
                                    <ConfirmDialog
                                      title="Hủy tham gia vai trò này trong dự án?"
                                      danger
                                      onConfirm={() =>
                                        handleDeleteAssignment(a.id, true)
                                      }
                                      okText="Rời dự án"
                                      cancelText="Giữ lại"
                                    >
                                      <button
                                        type="button"
                                        title="Rời khỏi vai trò này"
                                        aria-label="Rời khỏi vai trò này"
                                        className="inline-flex items-center justify-center size-8 rounded-xl text-[#a9a295] hover:text-rose-600 hover:bg-rose-50 shrink-0 transition-colors"
                                      >
                                        <Trash2 className="size-3.5" />
                                      </button>
                                    </ConfirmDialog>
                                  )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-12 flex items-center justify-center">
                        <Empty className="rounded-2xl border-dashed border-[#d9d4c8] bg-white dark:bg-card py-10 max-w-md">
                          <EmptyHeader>
                            <EmptyMedia variant="icon">
                              <Users />
                            </EmptyMedia>
                            <EmptyTitle>Chưa có nhân sự tham gia</EmptyTitle>
                            <EmptyDescription>
                              {isEmployee
                                ? "Job này hiện chưa có thành viên. Bạn có thể đăng ký tham gia ngay."
                                : "Bấm nút Phân công Ekip ở thanh phía trên để thêm thành viên thực hiện Job."}
                            </EmptyDescription>
                          </EmptyHeader>
                        </Empty>
                      </div>
                    ))}

                  {/* TAB 02: THIẾT BỊ DẠNG PHIẾU XUẤT KHO + ĐỒNG HỒ NHẬN ─── TRẢ */}
                  {detailJobTab === "devices" &&
                    (devList.length > 0 ? (
                      <div className="flex flex-col gap-3">
                        {devList.map((da) => {
                          const isMyDevice = da.operatorId === currentUser?.id;
                          const isOperatorAssignmentDone = activeCrew.some(
                            (a) =>
                              a.userId === da.operatorId &&
                              a.isActive !== false &&
                              (a.status === "APPROVED" ||
                                Boolean(a.completedAt)),
                          );
                          const isDeviceLockedForOperator =
                            !isLeadOrAdmin && isOperatorAssignmentDone;
                          const canActDevice =
                            !isMonthLocked && (isMyDevice || isLeadOrAdmin);
                          const hasDeviceCheckIn = Boolean(
                            da.checkInAt && da.checkInProofUrl?.trim(),
                          );
                          const hasDeviceCheckOut =
                            (da.status === "RETURNED" ||
                              da.status === "ISSUE") &&
                            Boolean(da.checkOutProofUrl?.trim());
                          const operatorObj =
                            da.operator || usersMap.get(da.operatorId);
                          const operatorName = operatorObj?.name || "Nhân sự";
                          const operatorAvatar =
                            da.operator?.avatarUrl ||
                            usersMap.get(da.operatorId)?.avatarUrl;
                          const isPersonal =
                            da.ownershipType === "PERSONAL" ||
                            da.device?.ownership === "PERSONAL";
                          const devState =
                            da.status === "ISSUE"
                              ? "rejected"
                              : da.status === "RETURNED"
                                ? "done"
                                : hasDeviceCheckIn
                                  ? "active"
                                  : "idle";
                          const devInTime = da.checkInAt
                            ? dayjs(da.checkInAt).format("HH:mm")
                            : "";
                          const devOutTime =
                            da.checkOutAt || da.returnDate
                              ? dayjs(da.checkOutAt || da.returnDate).format(
                                  "HH:mm",
                                )
                              : "";

                          return (
                            <div
                              key={da.id}
                              data-state={devState}
                              className="dj-cs-row"
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="size-10 rounded-xl dj-cs-avatar flex items-center justify-center shrink-0">
                                  <Video className="size-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 dark:text-foreground text-[14.5px] leading-tight truncate">
                                    {da.device?.name}
                                  </div>
                                  <div className="flex items-center gap-1.5 text-[12.5px] text-slate-500 dark:text-muted-foreground mt-0.5 truncate">
                                    <MemberAvatar
                                      src={operatorAvatar}
                                      name={operatorName}
                                      className="size-5 rounded-full shrink-0"
                                      fallbackClassName="dj-cs-avatar text-[9px] font-bold"
                                    />
                                    <span className="truncate font-medium text-slate-700 dark:text-foreground/85">
                                      {operatorName}
                                    </span>
                                    <span className="text-slate-300">·</span>
                                    <span className="text-xs shrink-0">
                                      {isPersonal ? "Cá nhân +15%" : "Kho UTH"}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="dj-clock-track">
                                {hasDeviceCheckIn ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openProofPreviewModal({
                                        url: da.checkInProofUrl,
                                        title: `Nhận thiết bị: ${da.device?.name || "Thiết bị"}`,
                                        deviceName: da.device?.name,
                                        operatorName,
                                        timestamp: da.checkInAt,
                                        type: "DEVICE_CHECKIN",
                                        canManageProof:
                                          canActDevice &&
                                          !isMonthLocked &&
                                          !isDeviceLockedForOperator,
                                        onEditProof: () =>
                                          openCheckInOutModal(
                                            "DEVICE_CHECKIN",
                                            activeDetailJob,
                                            { deviceAssignment: da },
                                          ),
                                        onDeleteProof: isLeadOrAdmin
                                          ? () =>
                                              handleDeleteProof(
                                                "DEVICE_CHECKIN",
                                                { deviceAssignment: da },
                                              )
                                          : undefined,
                                      })
                                    }
                                    className="dj-clock-node is-done"
                                  >
                                    <Camera className="size-3.5 shrink-0" />
                                    <span>Đã nhận</span>
                                    {devInTime && (
                                      <span className="font-mono text-[11.5px] opacity-80 tabular-nums">
                                        {devInTime}
                                      </span>
                                    )}
                                  </button>
                                ) : canActDevice &&
                                  !isDeviceLockedForOperator ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openCheckInOutModal(
                                        "DEVICE_CHECKIN",
                                        activeDetailJob,
                                        { deviceAssignment: da },
                                      )
                                    }
                                    className="dj-clock-node is-action"
                                  >
                                    <Camera className="size-3.5 shrink-0" />
                                    <span>Nhận máy</span>
                                  </button>
                                ) : (
                                  <span className="dj-clock-node is-muted">
                                    Chưa nhận
                                  </span>
                                )}

                                <span
                                  className={`dj-clock-wire ${
                                    hasDeviceCheckIn ? "is-lit" : ""
                                  }`}
                                />

                                {hasDeviceCheckOut ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openProofPreviewModal({
                                        url: da.checkOutProofUrl,
                                        title: `Trả thiết bị: ${da.device?.name || "Thiết bị"}`,
                                        deviceName: da.device?.name,
                                        operatorName,
                                        timestamp:
                                          da.checkOutAt || da.returnDate,
                                        type: "DEVICE_CHECKOUT",
                                        canManageProof:
                                          canActDevice &&
                                          !isMonthLocked &&
                                          !isDeviceLockedForOperator,
                                        onEditProof: () =>
                                          openCheckInOutModal(
                                            "DEVICE_CHECKOUT",
                                            activeDetailJob,
                                            { deviceAssignment: da },
                                          ),
                                        onDeleteProof: () =>
                                          handleDeleteProof("DEVICE_CHECKOUT", {
                                            deviceAssignment: da,
                                          }),
                                      })
                                    }
                                    className="dj-clock-node is-done"
                                  >
                                    <CheckCircle2 className="size-3.5 shrink-0" />
                                    <span>Đã trả</span>
                                    {devOutTime && (
                                      <span className="font-mono text-[11.5px] opacity-80 tabular-nums">
                                        {devOutTime}
                                      </span>
                                    )}
                                  </button>
                                ) : canActDevice &&
                                  !isDeviceLockedForOperator ? (
                                  (() => {
                                    const dateCheck =
                                      validateDeviceCheckOutDate(
                                        activeDetailJob.date,
                                      );
                                    return (
                                      <Tooltip>
                                        <TooltipTrigger
                                          render={
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (!dateCheck.arrived) {
                                                  toast.warning(
                                                    dateCheck.errorMessage ||
                                                      "Chưa đến ngày diễn ra sự kiện để trả máy!",
                                                  );
                                                  return;
                                                }
                                                openCheckInOutModal(
                                                  "DEVICE_CHECKOUT",
                                                  activeDetailJob,
                                                  { deviceAssignment: da },
                                                );
                                              }}
                                              className={`dj-clock-node ${
                                                dateCheck.arrived
                                                  ? "is-action"
                                                  : "is-muted"
                                              }`}
                                            />
                                          }
                                        >
                                          <CheckCircle2 className="size-3.5 shrink-0" />
                                          <span>
                                            {dateCheck.arrived
                                              ? "Trả máy"
                                              : "Chưa tới ngày"}
                                          </span>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                          {dateCheck.arrived
                                            ? "Check-out hoàn trả thiết bị (Timemark)"
                                            : `Chỉ được trả máy từ ngày ${dateCheck.formattedDate}`}
                                        </TooltipContent>
                                      </Tooltip>
                                    );
                                  })()
                                ) : (
                                  <span className="dj-clock-node is-muted">
                                    Chưa trả
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between md:justify-end gap-2.5 shrink-0 md:min-w-[150px]">
                                <span
                                  className={`text-xs font-semibold ${
                                    da.status === "RETURNED"
                                      ? "text-[#007a73] dark:text-teal-400"
                                      : da.status === "ISSUE"
                                        ? "text-rose-600"
                                        : "text-slate-600 dark:text-muted-foreground"
                                  }`}
                                >
                                  {da.status === "RETURNED"
                                    ? "Đã hoàn trả"
                                    : da.status === "ISSUE"
                                      ? "Báo hỏng"
                                      : "Đang mượn"}
                                </span>

                                {canActDevice &&
                                  da.status === "BORROWED" &&
                                  !isDeviceLockedForOperator &&
                                  (!hasDeviceCheckIn ? (
                                    <ConfirmDialog
                                      title="Gỡ thiết bị này khỏi Job?"
                                      description="Thiết bị sẽ được đưa lại về kho Media UTH (hoặc hủy máy cá nhân)."
                                      danger
                                      onConfirm={() =>
                                        handleUnassignDevice(
                                          activeDetailJob,
                                          da,
                                        )
                                      }
                                      okText="Gỡ thiết bị"
                                      cancelText="Hủy"
                                    >
                                      <button
                                        type="button"
                                        aria-label="Gỡ thiết bị"
                                        className="inline-flex items-center justify-center size-8 rounded-xl text-[#a9a295] hover:text-rose-600 hover:bg-rose-50 shrink-0"
                                      >
                                        <Trash2 className="size-3.5" />
                                      </button>
                                    </ConfirmDialog>
                                  ) : isLeadOrAdmin ? (
                                    <ConfirmDialog
                                      title="Duyệt gỡ nóng thiết bị đã Check-in?"
                                      description="Thiết bị này đã Check-in nhận máy. Xác nhận máy đã đặt lại tủ để trả về kho?"
                                      danger
                                      onConfirm={() =>
                                        handleUnassignDevice(
                                          activeDetailJob,
                                          da,
                                        )
                                      }
                                      okText="Duyệt gỡ máy"
                                      cancelText="Hủy"
                                    >
                                      <button
                                        type="button"
                                        aria-label="Duyệt gỡ máy"
                                        className="inline-flex items-center justify-center size-8 rounded-xl text-amber-700 hover:text-rose-600 hover:bg-rose-50 shrink-0"
                                      >
                                        <Trash2 className="size-3.5" />
                                      </button>
                                    </ConfirmDialog>
                                  ) : null)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-12 flex items-center justify-center">
                        <Empty className="rounded-2xl border-dashed border-[#d9d4c8] bg-white dark:bg-card py-10 max-w-md">
                          <EmptyHeader>
                            <EmptyMedia variant="icon">
                              <Video />
                            </EmptyMedia>
                            <EmptyTitle>Chưa gắn thiết bị</EmptyTitle>
                            <EmptyDescription>
                              {isEmployee && !isMyJoined
                                ? "Tham gia vào Ekip của Job này để tự chọn thiết bị."
                                : "Chưa có máy móc / thiết bị nào được bàn giao cho Job này."}
                            </EmptyDescription>
                          </EmptyHeader>
                        </Empty>
                      </div>
                    ))}

                  {/* TAB 03: SẢN PHẨM BÀN GIAO */}
                  {detailJobTab === "deliverables" &&
                    (delivList.length > 0 ? (
                      <div className="flex flex-col gap-3">
                        {delivList.map((deliv) => {
                          const meta = getDeliverableStatusMeta(deliv.status);
                          const editorName =
                            deliv.editor?.name ||
                            (deliv.editorId
                              ? usersMap.get(deliv.editorId)?.name
                              : "");
                          const editorAvatar =
                            deliv.editor?.avatarUrl ||
                            (deliv.editorId
                              ? usersMap.get(deliv.editorId)?.avatarUrl
                              : undefined);
                          const delivState =
                            deliv.status === "APPROVED" ||
                            deliv.status === "PUBLISHED"
                              ? "done"
                              : deliv.status === "EDITING"
                                ? "active"
                                : "idle";

                          return (
                            <div
                              key={deliv.id}
                              data-state={delivState}
                              className="dj-cs-row"
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <div className="min-w-0">
                                  <div className="font-bold text-slate-900 dark:text-foreground text-[14.5px] leading-snug">
                                    {deliv.title}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[12.5px] text-slate-500 dark:text-muted-foreground">
                                    {editorName && (
                                      <span className="inline-flex items-center gap-1.5">
                                        <MemberAvatar
                                          src={editorAvatar}
                                          name={editorName}
                                          className="size-5 rounded-full shrink-0"
                                          fallbackClassName="dj-cs-avatar text-[9px] font-bold"
                                        />
                                        <span>{editorName}</span>
                                      </span>
                                    )}
                                    <a
                                      href={deliv.driveUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 font-semibold text-[#007a73] dark:text-teal-400 hover:underline"
                                    >
                                      <Link2 className="size-3.5" />
                                      <span>Google Drive</span>
                                    </a>
                                    {deliv.publishedUrl && (
                                      <a
                                        href={deliv.publishedUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 font-semibold text-[#13161c] dark:text-foreground hover:text-[#007a73] hover:underline"
                                      >
                                        <Globe className="size-3.5" />
                                        <span>Xem bài đăng</span>
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                {isLeadOrAdmin ? (
                                  <SelectField
                                    size="sm"
                                    value={deliv.status}
                                    onChange={(val) =>
                                      handleUpdateDeliverableStatus(
                                        deliv.id,
                                        val,
                                      )
                                    }
                                    className="h-[34px] w-[144px] rounded-xl px-3 text-xs font-semibold"
                                    options={[
                                      {
                                        value: "RAW",
                                        label: "File thô (RAW)",
                                      },
                                      {
                                        value: "EDITING",
                                        label: "Đang dựng",
                                      },
                                      {
                                        value: "APPROVED",
                                        label: "Đã duyệt",
                                      },
                                      {
                                        value: "PUBLISHED",
                                        label: "Đã đăng bài",
                                      },
                                    ]}
                                  />
                                ) : (
                                  <span className="text-xs font-semibold text-[#007a73] dark:text-teal-400">
                                    {meta.label}
                                  </span>
                                )}

                                {(isLeadOrAdmin ||
                                  deliv.editorId === currentUser?.id) && (
                                  <ConfirmDialog
                                    title="Xóa sản phẩm bàn giao này?"
                                    danger
                                    onConfirm={() =>
                                      handleDeleteDeliverable(deliv.id)
                                    }
                                    okText="Xóa"
                                    cancelText="Hủy"
                                  >
                                    <button
                                      type="button"
                                      aria-label="Xóa sản phẩm"
                                      className="inline-flex items-center justify-center size-8 rounded-xl text-[#a9a295] hover:text-rose-600 hover:bg-rose-50"
                                    >
                                      <Trash2 className="size-4" />
                                    </button>
                                  </ConfirmDialog>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-12 flex items-center justify-center">
                        <Empty className="rounded-2xl border-dashed border-[#d9d4c8] bg-white dark:bg-card py-10 max-w-md">
                          <EmptyHeader>
                            <EmptyMedia variant="icon">
                              <CloudUpload />
                            </EmptyMedia>
                            <EmptyTitle>Chưa có sản phẩm bàn giao</EmptyTitle>
                            <EmptyDescription>
                              Chưa có sản phẩm hoặc link source Media nào được
                              nộp cho Job này.
                            </EmptyDescription>
                          </EmptyHeader>
                        </Empty>
                      </div>
                    ))}
                </div>

                {/* ==================== ZONE 4: CHÂN TRANG ĐIỀU PHỐI ==================== */}
                <footer className="dj-cs-footer">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-slate-500 dark:text-muted-foreground tabular-nums">
                    <span>
                      <strong className="text-slate-800 dark:text-foreground">
                        {totalCrew}
                        {maxCrew ? `/${maxCrew}` : ""}
                      </strong>{" "}
                      nhân sự
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span>
                      <strong className="text-slate-800 dark:text-foreground">
                        {devList.length}
                      </strong>{" "}
                      thiết bị
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <span>
                      <strong className="text-slate-800 dark:text-foreground">
                        {delivList.length}
                      </strong>{" "}
                      ấn phẩm
                    </span>
                  </div>

                  {(isLeadOrAdmin || canEditPayrollJobs) && (
                    <div className="flex items-center gap-2 shrink-0">
                      {renderDeleteJobButton(activeDetailJob)}
                      {renderJobStatusToggle(activeDetailJob, false)}
                    </div>
                  )}
                </footer>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Dialog Tạo Job Mới */}
      <Dialog
        open={isModalVisible}
        onOpenChange={(open) => {
          if (!open && !isSubmittingJob) {
            setIsModalVisible(false);
            setDuplicateJobWarning(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[820px] max-h-[90vh] overflow-y-auto no-scrollbar p-6">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-foreground">
              {isEmployee
                ? "Thêm / Đề Xuất Job Mới"
                : "Tạo Job / Sự Kiện Mới Theo Ngày"}
            </DialogTitle>
          </DialogHeader>

          <Form
            form={form}
            layout="vertical"
            onValuesChange={(changed, all) => {
              if ("title" in changed || "date" in changed) {
                checkDuplicateJob(all.title, all.date);
              }
              if ("date" in changed && changed.date) {
                const currentEnd = all.endDate;
                if (
                  !currentEnd ||
                  dayjs(currentEnd)
                    .startOf("day")
                    .isBefore(dayjs(changed.date).startOf("day"))
                ) {
                  form.setFieldValue("endDate", changed.date);
                }
                form
                  .validateFields(["endDate", "startTime", "endTime"])
                  .catch(() => {});
              }
              if ("endDate" in changed || "startTime" in changed) {
                form.validateFields(["endTime"]).catch(() => {});
              }
              if ("maxParticipants" in changed) {
                const maxVal = Number(changed.maxParticipants) || 0;
                const currentInitial = Array.isArray(all.initialAssignments)
                  ? all.initialAssignments
                  : [];
                if (isEmployee && currentUser) {
                  const defaultCreatorRow = {
                    userId: currentUser.id,
                    role:
                      currentUser.department ||
                      specializations[0]?.code ||
                      "TECHNICAL",
                    roleTitle: "Người lập Job (CTV)",
                  };
                  const ensuredList =
                    currentInitial.length > 0 &&
                    currentInitial[0]?.userId === currentUser.id
                      ? currentInitial
                      : [
                          defaultCreatorRow,
                          ...currentInitial.filter(
                            (item: any) => item?.userId !== currentUser.id,
                          ),
                        ];
                  if (maxVal <= 0) {
                    form.setFieldValue("initialAssignments", [ensuredList[0]]);
                  } else if (ensuredList.length > maxVal) {
                    form.setFieldValue(
                      "initialAssignments",
                      ensuredList.slice(0, maxVal),
                    );
                    toast.info(
                      `Đã điều chỉnh danh sách phân công theo giới hạn ${maxVal} người tham gia.`,
                    );
                  } else if (currentInitial.length === 0) {
                    form.setFieldValue("initialAssignments", [
                      defaultCreatorRow,
                    ]);
                  }
                } else {
                  if (maxVal <= 0 && currentInitial.length > 0) {
                    form.setFieldValue("initialAssignments", []);
                  } else if (maxVal > 0 && currentInitial.length > maxVal) {
                    form.setFieldValue(
                      "initialAssignments",
                      currentInitial.slice(0, maxVal),
                    );
                    toast.info(
                      `Đã điều chỉnh danh sách phân công theo giới hạn ${maxVal} người tham gia.`,
                    );
                  }
                }
              }
            }}
          >
            <FieldGroup className="gap-4">
              {isEmployee && (
                <div className="p-3 rounded-lg bg-[#f0fdfa] border border-[#99f6e4] text-xs text-[#005f5a]">
                  <strong>Lưu ý:</strong> Khi bạn tạo Job mới, bạn sẽ được tự
                  động thêm vào Ekip của Job này. Thù lao sẽ được Ban Quản Lý
                  nghiệm thu và nhập tại Bảng Lương sau khi Job hoàn thành.
                </div>
              )}

              {duplicateJobWarning && (
                <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl">
                  <div className="text-xs text-amber-900 flex flex-col gap-1">
                    <div className="font-bold text-amber-950">
                      Job này đã tồn tại trong ngày{" "}
                      {dayjs(duplicateJobWarning.date).format("DD/MM/YYYY")}!
                    </div>
                    <div>
                      <strong>Tên Job:</strong> {duplicateJobWarning.title}
                    </div>
                    {duplicateJobWarning.location && (
                      <div>
                        <strong>Địa điểm:</strong>{" "}
                        {duplicateJobWarning.location}
                      </div>
                    )}
                    {duplicateJobWarning.shiftTime && (
                      <div>
                        <strong>Khung giờ:</strong>{" "}
                        {duplicateJobWarning.shiftTime}
                      </div>
                    )}
                    <div>
                      <strong>Ekip hiện tại:</strong>{" "}
                      {(duplicateJobWarning.assignments || []).length}
                      {duplicateJobWarning.maxParticipants
                        ? `/${duplicateJobWarning.maxParticipants}`
                        : ""}{" "}
                      người
                    </div>
                    <div className="pt-1.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-rose-700 font-semibold">
                        {duplicateJobWarning.status === "COMPLETED"
                          ? "Hệ thống khóa nút tạo để tránh trùng lặp. Dự án hiện có đã hoàn thành (Xong Job)."
                          : isJobPastDate(duplicateJobWarning)
                            ? "Hệ thống khóa nút tạo để tránh trùng lặp. Dự án hiện có đã qua ngày thực hiện, không thể tham gia thêm."
                            : "Hệ thống khóa nút tạo để tránh trùng lặp. Vui lòng tham gia dự án hiện có!"}
                      </span>
                      {duplicateJobWarning.status !== "COMPLETED" &&
                        !isJobPastDate(duplicateJobWarning) &&
                        (!duplicateJobWarning.maxParticipants ||
                          (duplicateJobWarning.assignments || []).length <
                            duplicateJobWarning.maxParticipants) && (
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => {
                              const targetJob = duplicateJobWarning;
                              setIsModalVisible(false);
                              setDuplicateJobWarning(null);
                              if (isEmployee) {
                                openEmployeeJoinModal(targetJob);
                              } else {
                                openAssignModalForJob(targetJob);
                              }
                            }}
                          >
                            Tham gia ngay dự án này
                          </Button>
                        )}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Form.Item
                  name="title"
                  label="Tên Job / Sự kiện trong ngày"
                  rules={[
                    { required: true, message: "Vui lòng nhập tên Job!" },
                  ]}
                >
                  <Input
                    id="job-title"
                    className="h-8 text-xs"
                    placeholder="VD: Không khí đầu buổi Honda, Họp nghiệm thu cấp bộ..."
                    onChange={(e) =>
                      checkDuplicateJob(
                        e.target.value,
                        form.getFieldValue("date"),
                      )
                    }
                  />
                </Form.Item>

                <Form.Item
                  name="campaignId"
                  label="Thuộc Chiến dịch / Sự kiện lớn"
                >
                  <SelectField
                    size="sm"
                    placeholder="Chọn chiến dịch (nếu có)"
                    allowClear
                    options={campaigns.map((cp) => ({
                      value: cp.id,
                      label: cp.name,
                    }))}
                  />
                </Form.Item>

                <div className="grid grid-cols-2 gap-3">
                  <Form.Item
                    name="date"
                    label="Ngày bắt đầu"
                    rules={[
                      { required: true, message: "Chọn ngày bắt đầu!" },
                      {
                        validator(_, value) {
                          if (!value) return Promise.resolve();
                          if (
                            dayjs(value)
                              .startOf("day")
                              .isBefore(dayjs().startOf("day"))
                          ) {
                            return Promise.reject(
                              new Error("Không nhỏ hơn ngày hiện tại!"),
                            );
                          }
                          return Promise.resolve();
                        },
                      },
                    ]}
                  >
                    <DatePicker
                      id="job-start-date"
                      className="w-full"
                      format="DD/MM/YYYY"
                      placeholder="Ngày bắt đầu"
                      disabledDate={(current) =>
                        Boolean(
                          current &&
                          current
                            .startOf("day")
                            .isBefore(dayjs().startOf("day")),
                        )
                      }
                      onChange={(d) =>
                        checkDuplicateJob(form.getFieldValue("title"), d)
                      }
                    />
                  </Form.Item>

                  <Form.Item
                    noStyle
                    shouldUpdate={(prev, curr) => prev.date !== curr.date}
                  >
                    {({ getFieldValue }) => {
                      const startVal = getFieldValue("date");
                      const startKey = startVal
                        ? dayjs(startVal).format("YYYY-MM-DD")
                        : "none";
                      return (
                        <Form.Item
                          name="endDate"
                          label="Ngày kết thúc"
                          dependencies={["date"]}
                          rules={[
                            { required: true, message: "Chọn ngày kết thúc!" },
                            ({ getFieldValue: gfv }) => ({
                              validator(_, value) {
                                if (!value) return Promise.resolve();
                                const todayStart = dayjs().startOf("day");
                                if (
                                  dayjs(value)
                                    .startOf("day")
                                    .isBefore(todayStart)
                                ) {
                                  return Promise.reject(
                                    new Error("Không nhỏ hơn ngày hiện tại!"),
                                  );
                                }
                                const sVal = gfv("date");
                                if (
                                  sVal &&
                                  dayjs(value)
                                    .startOf("day")
                                    .isBefore(dayjs(sVal).startOf("day"))
                                ) {
                                  return Promise.reject(
                                    new Error("Không nhỏ hơn ngày bắt đầu!"),
                                  );
                                }
                                return Promise.resolve();
                              },
                            }),
                          ]}
                        >
                          <DatePicker
                            id="job-end-date"
                            key={`end-date-${startKey}`}
                            className="w-full"
                            format="DD/MM/YYYY"
                            placeholder="Ngày kết thúc"
                            disabledDate={(current) => {
                              if (!current) return false;
                              const todayStart = dayjs().startOf("day");
                              const minDay =
                                startVal &&
                                dayjs(startVal)
                                  .startOf("day")
                                  .isAfter(todayStart)
                                  ? dayjs(startVal).startOf("day")
                                  : todayStart;
                              return current.startOf("day").isBefore(minDay);
                            }}
                          />
                        </Form.Item>
                      );
                    }}
                  </Form.Item>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <Form.Item
                    name="startTime"
                    label="Giờ tác nghiệp (Bắt đầu)"
                    dependencies={["date"]}
                    rules={[
                      { required: true, message: "Nhập giờ bắt đầu!" },
                      ({ getFieldValue: gfv }) => ({
                        validator(_, value) {
                          if (!value) return Promise.resolve();
                          const sVal = gfv("date");
                          const sKey = sVal
                            ? dayjs(sVal).format("YYYY-MM-DD")
                            : dayjs().format("YYYY-MM-DD");
                          if (sKey <= dayjs().format("YYYY-MM-DD")) {
                            const now = dayjs();
                            const pickedMin =
                              dayjs(value).hour() * 60 + dayjs(value).minute();
                            const curMin = now.hour() * 60 + now.minute();
                            if (pickedMin < curMin) {
                              return Promise.reject(
                                new Error(
                                  `Ngày hôm nay không được thấp hơn ${now.format("HH:mm")}!`,
                                ),
                              );
                            }
                          }
                          return Promise.resolve();
                        },
                      }),
                    ]}
                  >
                    <TimePicker id="job-start-time" placeholder="VD: 08:00" />
                  </Form.Item>

                  <Form.Item
                    name="endTime"
                    label="Giờ kết thúc (Tùy chọn)"
                    dependencies={["date", "endDate", "startTime"]}
                    rules={[
                      ({ getFieldValue: gfv }) => ({
                        validator(_, value) {
                          if (!value) return Promise.resolve();
                          const sVal = gfv("date");
                          const eVal = gfv("endDate") || sVal;
                          const stVal = gfv("startTime");
                          const sKey = sVal
                            ? dayjs(sVal).format("YYYY-MM-DD")
                            : dayjs().format("YYYY-MM-DD");
                          const eKey = eVal
                            ? dayjs(eVal).format("YYYY-MM-DD")
                            : sKey;
                          const pickedMin =
                            dayjs(value).hour() * 60 + dayjs(value).minute();

                          if (eKey <= dayjs().format("YYYY-MM-DD")) {
                            const now = dayjs();
                            const curMin = now.hour() * 60 + now.minute();
                            if (pickedMin < curMin) {
                              return Promise.reject(
                                new Error(
                                  `Không thấp hơn giờ hiện tại (${now.format("HH:mm")})!`,
                                ),
                              );
                            }
                          }
                          if (stVal && sKey === eKey) {
                            const startMin =
                              dayjs(stVal).hour() * 60 + dayjs(stVal).minute();
                            if (pickedMin < startMin) {
                              return Promise.reject(
                                new Error("Không thấp hơn giờ bắt đầu!"),
                              );
                            }
                          }
                          return Promise.resolve();
                        },
                      }),
                    ]}
                  >
                    <TimePicker id="job-end-time" placeholder="VD: 11:30" />
                  </Form.Item>
                </div>

                {isEmployee ? (
                  (() => {
                    const empDepts = parseUserDepartments(
                      currentUser?.department,
                    );
                    if (empDepts.length > 1) {
                      return (
                        <Form.Item
                          name="department"
                          label="Ban phụ trách Job"
                          initialValue={empDepts[0]}
                          rules={[
                            {
                              required: true,
                              message: "Vui lòng chọn ban phụ trách!",
                            },
                          ]}
                        >
                          <SelectField
                            size="sm"
                            options={empDepts.map((d) => ({
                              value: d,
                              label:
                                d === "LOGISTICS"
                                  ? "Ban Hậu Cần"
                                  : d === "CONTENT"
                                    ? "Ban Biên Tập"
                                    : "Ban Kỹ Thuật",
                            }))}
                          />
                        </Form.Item>
                      );
                    }
                    const singleDept = empDepts[0] || "TECHNICAL";
                    return (
                      <Field className="gap-1.5">
                        <FieldLabel>Ban phụ trách Job</FieldLabel>
                        <Form.Item
                          name="department"
                          hidden
                          initialValue={singleDept}
                        >
                          <Input />
                        </Form.Item>
                        <div className="h-8 px-3 rounded-lg bg-teal-50 border border-teal-200 flex items-center justify-between gap-2">
                          <strong className="text-xs text-slate-900 font-semibold">
                            {singleDept === "LOGISTICS"
                              ? "Ban Hậu Cần"
                              : singleDept === "CONTENT"
                                ? "Ban Biên Tập"
                                : "Ban Kỹ Thuật"}
                          </strong>
                          <Badge
                            variant="teal"
                            className="text-[10px] py-0 px-2"
                          >
                            Tự động theo ban của bạn
                          </Badge>
                        </div>
                      </Field>
                    );
                  })()
                ) : (
                  <Form.Item
                    name="department"
                    label="Ban / Bên phụ trách Job"
                    initialValue={
                      parseUserDepartments(currentUser?.department)[0] || "TECHNICAL"
                    }
                    rules={[
                      {
                        required: true,
                        message: "Vui lòng chọn ban / bên phụ trách!",
                      },
                    ]}
                  >
                    <SelectField
                      size="sm"
                      options={[
                        {
                          value: "TECHNICAL",
                          label: "Ban Kỹ Thuật (Quay, Dựng, Kỹ thuật số)",
                        },
                        {
                          value: "CONTENT",
                          label: "Ban Biên Tập (Content, Kịch bản, MC)",
                        },
                        {
                          value: "LOGISTICS",
                          label: "Ban Hậu Cần (Sản xuất, Hậu cần sự kiện)",
                        },
                        { value: "ALL", label: "Toàn Đội (Tất cả các ban)" },
                      ]}
                    />
                  </Form.Item>
                )}

                {!isEmployee && (
                  <Form.Item
                    noStyle
                    shouldUpdate={(prev, cur) => prev.department !== cur.department}
                  >
                    {({ getFieldValue: gfv }) => {
                      const formDept = String(
                        gfv("department") ||
                          parseUserDepartments(currentUser?.department)[0] ||
                          "TECHNICAL",
                      ).toUpperCase();
                      const isAllDept = formDept === "ALL";
                      const resolvedDept = resolveJobLevelDepartment(formDept);
                      const deptOptions = isAllDept
                        ? Array.from(
                            new Map(
                              jobLevels
                                .filter((lvl) => lvl.isActive !== false)
                                .map((lvl) => [
                                  lvl.code,
                                  {
                                    value: lvl.code,
                                    label: `${lvl.name.replace(/^[\s]+/, "").split("(")[0].trim()} — ${JOB_LEVEL_DEPARTMENTS.map(
                                      (d) =>
                                        `${JOB_LEVEL_DEPARTMENT_META[d].shortLabel}: ${jobLevelsApi
                                          .getRateForLevelSync(lvl.code, d)
                                          .toLocaleString("vi-VN")}₫`,
                                    ).join(" · ")}`,
                                  },
                                ]),
                            ).values(),
                          )
                        : jobLevels
                            .filter(
                              (lvl) =>
                                lvl.isActive !== false &&
                                (lvl.department || "TECHNICAL") === resolvedDept,
                            )
                            .map((lvl) => ({
                              value: lvl.code,
                              label: `${lvl.name.replace(/^[\s]+/, "")} — ${lvl.defaultPay.toLocaleString("vi-VN")} ₫/người`,
                            }));

                      return (
                        <Form.Item
                          name="level"
                          label={
                            isAllDept
                              ? "Phân cấp độ Job (Đơn giá theo từng Ban)"
                              : `Phân cấp độ Job (${JOB_LEVEL_DEPARTMENT_META[resolvedDept].shortLabel})`
                          }
                          initialValue="LEVEL_1"
                          rules={[
                            { required: true, message: "Vui lòng chọn cấp độ!" },
                          ]}
                        >
                          <SelectField size="sm" options={deptOptions} />
                        </Form.Item>
                      );
                    }}
                  </Form.Item>
                )}

                <Form.Item
                  name="maxParticipants"
                  label="Số lượng người tham gia (Tối đa)"
                  rules={[
                    {
                      required: true,
                      message: "Vui lòng nhập số lượng người tham gia Job!",
                    },
                    {
                      type: "number",
                      min: 1,
                      message:
                        "Số lượng người tham gia phải từ 1 người trở lên!",
                    },
                  ]}
                >
                  <NumberInput
                    id="job-max-participants"
                    min={1}
                    className="h-8 text-xs"
                    placeholder="Nhập số lượng người tối đa (VD: 2, 3, 5...)"
                  />
                </Form.Item>

                <Form.Item
                  name="location"
                  label="Địa điểm diễn ra"
                  className="sm:col-span-2"
                  rules={[
                    {
                      required: true,
                      message: "Vui lòng chọn hoặc nhập địa điểm diễn ra!",
                    },
                    {
                      whitespace: true,
                      message: "Địa điểm không được chỉ chứa khoảng trắng!",
                    },
                  ]}
                >
                  <GoogleMapLocationField
                    options={jobLocationOptions}
                    isFetchingGps={isFetchingJobLocationGps}
                    onFetchGps={fetchJobLocationGps}
                  />
                </Form.Item>

                <Form.Item
                  name="driveUrl"
                  label="Link nộp dự án (Google Drive)"
                  className="sm:col-span-2"
                  extra="Dán link thư mục Google Drive để khi nộp sản phẩm sẽ tự động lưu vào đây."
                  rules={[
                    {
                      validator: (_, value) => {
                        if (!value || /^https?:\/\//i.test(value.trim())) {
                          return Promise.resolve();
                        }
                        return Promise.reject(
                          new Error(
                            "Link Google Drive phải bắt đầu bằng https://",
                          ),
                        );
                      },
                    },
                  ]}
                >
                  <JobPrefixInput
                    id="job-drive-url"
                    className="h-8"
                    inputClassName="text-xs"
                    prefixIcon={<Link2 className="size-3.5 text-[#007a73]" />}
                    placeholder="VD: https://drive.google.com/drive/folders/..."
                  />
                </Form.Item>
              </div>

              <Form.Item name="description" label="Mô tả yêu cầu sản xuất">
                <Textarea
                  id="job-description"
                  rows={2}
                  placeholder="Nội dung kịch bản, quy cách bàn giao sản phẩm..."
                />
              </Form.Item>

              <Form.Item
                noStyle
                shouldUpdate={(prev, curr) =>
                  prev.department !== curr.department ||
                  prev.maxParticipants !== curr.maxParticipants ||
                  prev.initialAssignments !== curr.initialAssignments
                }
              >
                {({ getFieldValue }) => {
                  const currentJobDept =
                    getFieldValue("department") || "TECHNICAL";
                  const maxParticipantsVal =
                    Number(getFieldValue("maxParticipants")) || 0;
                  const hasValidMax = maxParticipantsVal >= 1;
                  const currentInitialCount = (
                    getFieldValue("initialAssignments") || []
                  ).length;

                  return (
                    <div className="p-3.5 rounded-xl bg-muted/30 border border-border flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          {isEmployee
                            ? "Vai trò của bạn trong dự án (Các chỗ trống còn lại nhân viên khác sẽ tự tham gia)"
                            : "Phân công trước (Tùy chọn — Nhân viên có thể tự đăng ký tham gia sau khi tạo)"}
                        </span>
                        {hasValidMax ? (
                          <Badge variant="teal" className="text-[11px]">
                            Đã chọn: {currentInitialCount} /{" "}
                            {maxParticipantsVal} người
                          </Badge>
                        ) : (
                          <Badge variant="warning" className="text-[11px]">
                            Chưa nhập số lượng người
                          </Badge>
                        )}
                      </div>

                      <Form.List name="initialAssignments">
                        {(fields, { add, remove }) => {
                          const isMaxReached =
                            hasValidMax && fields.length >= maxParticipantsVal;
                          return (
                            <div className="flex flex-col gap-2">
                              {fields.map(
                                ({ key, name, ...restField }, index) => {
                                  const isLockedCreator =
                                    isEmployee && index === 0;
                                  if (!hasValidMax && !isLockedCreator) {
                                    return null;
                                  }
                                  return (
                                    <div
                                      key={key}
                                      className={`p-2.5 rounded-lg border flex flex-col sm:flex-row items-center gap-2 ${
                                        isLockedCreator
                                          ? "bg-[#f0fdfa] border-[#99f6e4]"
                                          : "bg-background border-border"
                                      }`}
                                    >
                                      {isLockedCreator ? (
                                        <>
                                          <Form.Item
                                            {...restField}
                                            name={[name, "userId"]}
                                            hidden
                                          >
                                            <Input />
                                          </Form.Item>
                                          <div className="flex-1 w-full sm:w-auto px-3 py-1.5 rounded-md bg-background border border-teal-200 text-xs font-semibold text-foreground flex items-center justify-between gap-2">
                                            <span>
                                              {currentUser?.name} (Thông tin của
                                              bạn)
                                            </span>
                                            <Badge
                                              variant="teal"
                                              className="text-[10px] py-0 px-2"
                                            >
                                              Không nhập hộ
                                            </Badge>
                                          </div>
                                        </>
                                      ) : (
                                        <Form.Item
                                          {...restField}
                                          name={[name, "userId"]}
                                          className="mb-0 flex-1 w-full sm:w-auto"
                                          rules={[
                                            {
                                              required: true,
                                              message: "Chọn nhân sự",
                                            },
                                          ]}
                                        >
                                          <SelectField
                                            size="sm"
                                            showSearch
                                            placeholder="Chọn nhân sự tham gia"
                                            options={users
                                              .filter((u) => {
                                                if (
                                                  u.isActive === false ||
                                                  u.role === "SUPER_ADMIN"
                                                )
                                                  return false;
                                                if (
                                                  currentJobDept &&
                                                  currentJobDept !== "ALL"
                                                ) {
                                                  return userHasDepartment(
                                                    u.department,
                                                    currentJobDept,
                                                  );
                                                }
                                                return true;
                                              })
                                              .map((u) => {
                                                const allInitials =
                                                  form.getFieldValue(
                                                    "initialAssignments",
                                                  ) || [];
                                                const otherSelectedUserIds =
                                                  allInitials
                                                    .filter(
                                                      (_: any, idx: number) =>
                                                        idx !== name,
                                                    )
                                                    .map(
                                                      (row: any) => row?.userId,
                                                    )
                                                    .filter(Boolean);
                                                const isAlreadyChosen =
                                                  otherSelectedUserIds.includes(
                                                    u.id,
                                                  );
                                                return {
                                                  value: u.id,
                                                  disabled: isAlreadyChosen,
                                                  label: `${u.name} (${!isEmployee && u.role === "ADMIN" ? "Admin" : "Thành viên"}${
                                                    u.department
                                                      ? ` - ${formatUserDepartmentsLabel(u.department)}`
                                                      : ""
                                                  })${isAlreadyChosen ? " — [Đã chọn]" : ""}`,
                                                };
                                              })}
                                          />
                                        </Form.Item>
                                      )}

                                      <Form.Item
                                        {...restField}
                                        name={[name, "role"]}
                                        hidden
                                      >
                                        <Input />
                                      </Form.Item>

                                      <Form.Item
                                        {...restField}
                                        name={[name, "roleTitle"]}
                                        className="mb-0 flex-1 w-full sm:w-auto"
                                      >
                                        <Input
                                          className="h-8 text-xs"
                                          placeholder="Vị trí / Nhiệm vụ cụ thể (VD: Quay phim, Thiết kế, MC...)"
                                        />
                                      </Form.Item>

                                      {isLockedCreator ? (
                                        <Badge
                                          variant="teal"
                                          className="text-[10px] flex-shrink-0"
                                        >
                                          Mặc định
                                        </Badge>
                                      ) : (
                                        <Button
                                          variant="ghost"
                                          size="icon-sm"
                                          danger
                                          onClick={() => remove(name)}
                                          className="flex-shrink-0"
                                          aria-label="Xóa dòng"
                                        >
                                          <Trash2 className="size-3.5" />
                                        </Button>
                                      )}
                                    </div>
                                  );
                                },
                              )}

                              {!isEmployee && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={!hasValidMax || isMaxReached}
                                  onClick={() => {
                                    if (!hasValidMax) {
                                      toast.warning(
                                        "Vui lòng nhập số lượng người tham gia Job trước!",
                                      );
                                      return;
                                    }
                                    if (fields.length >= maxParticipantsVal) {
                                      toast.warning(
                                        `Đã đạt tối đa ${maxParticipantsVal} người tham gia!`,
                                      );
                                      return;
                                    }
                                    add();
                                  }}
                                  block
                                  className="text-xs text-[#007a73] border-[#99f6e4] hover:border-[#007a73]"
                                >
                                  {!hasValidMax
                                    ? "Nhập số lượng người tham gia ở trên nếu muốn phân công trước"
                                    : isMaxReached
                                      ? `Đã đủ số lượng người tham gia (${fields.length}/${maxParticipantsVal} người)`
                                      : `+ Phân công trước thành viên (${fields.length}/${maxParticipantsVal}) · Hoặc để trống cho nhân viên tự tham gia`}
                                </Button>
                              )}
                            </div>
                          );
                        }}
                      </Form.List>
                    </div>
                  );
                }}
              </Form.Item>
            </FieldGroup>
          </Form>

          <DialogFooter className="gap-2 pt-4 border-t border-border">
            <Button
              variant="outline"
              disabled={isSubmittingJob}
              onClick={() => {
                setIsModalVisible(false);
                setDuplicateJobWarning(null);
              }}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isSubmittingJob}
              disabled={isSubmittingJob || Boolean(duplicateJobWarning)}
              onClick={handleCreateJob}
            >
              {isSubmittingJob
                ? "Đang tạo..."
                : isEmployee
                  ? "Tạo & Tham Gia Job"
                  : "Tạo Job"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Phân Công / Tham Gia Ekip */}
      <Dialog
        open={isAssignModalVisible}
        onOpenChange={(open) => {
          if (!open && !isSubmittingAssign) {
            setIsAssignModalVisible(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isEmployee
                ? `Tham Gia Dự Án / Job: ${selectedJob?.title || ""}`
                : `Phân Công Ekip Thực Hiện: ${selectedJob?.title || ""}`}
            </DialogTitle>
          </DialogHeader>

          <div className="p-2.5 rounded-lg bg-[#f0fdfa] border border-[#99f6e4] text-xs text-[#005f5a]">
            {isEmployee ? (
              <>
                <strong>Đăng ký tự tham gia dự án:</strong> Chọn ban chuyên môn
                và ghi rõ nhiệm vụ bạn đảm nhận trong dự án này. Sau khi hoàn
                thành công việc, Ban Quản Lý sẽ nghiệm thu và nhập thù lao tại
                Bảng Lương.
              </>
            ) : (
              <>
                <strong>Quy trình chấm công:</strong> Phải có số lượng người
                tham gia Job mới được phân công nhân sự vào Ekip. Một nhân sự có
                thể đảm nhận nhiều vai trò khác nhau trong cùng 1 Job (mỗi vai
                trò được tính là 1 người).
              </>
            )}
          </div>

          <Form form={formAssign} layout="vertical">
            {!isEmployee && (
              <Form.Item
                name="maxParticipants"
                label="Số lượng người tham gia Job"
                rules={[
                  {
                    required: true,
                    message:
                      "Phải nhập số lượng người tham gia Job trước khi phân công!",
                  },
                  {
                    type: "number",
                    min: Math.max(1, (selectedJob?.assignments || []).length),
                    message: `Số lượng không được nhỏ hơn số người đã có (${(selectedJob?.assignments || []).length} người)!`,
                  },
                ]}
              >
                <NumberInput
                  className="w-full"
                  min={Math.max(1, (selectedJob?.assignments || []).length)}
                  placeholder="Nhập số lượng người tham gia Job (VD: 2, 3, 5...)"
                />
              </Form.Item>
            )}

            <Form.Item
              noStyle
              shouldUpdate={(prev, curr) =>
                prev.maxParticipants !== curr.maxParticipants
              }
            >
              {({ getFieldValue }) => {
                const currentCrewCount = (selectedJob?.assignments || [])
                  .length;
                const jobMax = selectedJob?.maxParticipants;
                const maxVal = isEmployee
                  ? Number(jobMax || 0)
                  : Number(getFieldValue("maxParticipants")) || 0;
                const hasMax = maxVal >= 1;
                const isCrewFull = hasMax && currentCrewCount >= maxVal;
                const canSelectMember = !isCrewFull;

                return (
                  <div className="flex flex-col gap-3">
                    {selectedJob?.department &&
                      selectedJob.department !== "ALL" && (
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-center justify-between">
                          <span>
                            <strong>Ban phụ trách:</strong>{" "}
                            {selectedJob.department === "LOGISTICS"
                              ? "Hậu Cần"
                              : selectedJob.department === "CONTENT"
                                ? "Biên Tập"
                                : "Kỹ Thuật"}
                          </span>
                          <span className="text-[11px] text-slate-500 font-medium">
                            (Chỉ hiển thị nhân sự thuộc ban này)
                          </span>
                        </div>
                      )}
                    {!hasMax ? (
                      <div className="p-2.5 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-800 flex items-center gap-2">
                        <AlertTriangle className="size-4 text-teal-600 flex-shrink-0" />
                        <span>
                          Nhập <strong>Số lượng người tham gia Job</strong> ở
                          trên để giới hạn sĩ số Ekip.
                        </span>
                      </div>
                    ) : isCrewFull ? (
                      <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between">
                        <span>
                          <strong>Đã đủ người:</strong> Ekip hiện tại đã đạt{" "}
                          {currentCrewCount}/{maxVal} người.
                        </span>
                        {!isEmployee && (
                          <span className="font-semibold">
                            Tăng số lượng ở trên nếu muốn thêm người
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center justify-between">
                        <span>
                          <strong>Tiến độ Ekip:</strong> Đang có{" "}
                          {currentCrewCount}
                          {maxVal > 0 ? `/${maxVal}` : ""} người tham gia
                        </span>
                        <span className="font-bold">
                          {maxVal > 0
                            ? `Còn ${maxVal - currentCrewCount} chỗ trống`
                            : "Đang mở đăng ký"}
                        </span>
                      </div>
                    )}

                    {isEmployee ? (
                      <>
                        <Form.Item name="userId" hidden>
                          <Input />
                        </Form.Item>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                          <div className="text-xs text-slate-700">
                            <span>Nhân sự đăng ký: </span>
                            <strong className="text-slate-900 font-bold">
                              {currentUser?.name}
                            </strong>
                            {currentUser?.email ? (
                              <span className="text-slate-500">
                                {" "}
                                ({currentUser.email})
                              </span>
                            ) : null}
                          </div>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200 flex-shrink-0">
                            Tự đăng ký (Không nhập hộ)
                          </span>
                        </div>
                      </>
                    ) : (
                      <Form.Item
                        name="userId"
                        label="Thành viên / Cộng tác viên"
                        rules={[
                          { required: true, message: "Vui lòng chọn nhân sự!" },
                        ]}
                      >
                        <SelectField
                          disabled={!canSelectMember}
                          placeholder={
                            isCrewFull
                              ? "Job đã đủ số lượng người tham gia"
                              : "Chọn nhân sự tham gia"
                          }
                          showSearch
                          onChange={(uId) => {
                            const targetU = users.find((u) => u.id === uId);
                            const userDept =
                              targetU?.department ||
                              selectedJob?.department ||
                              "TECHNICAL";
                            const resolvedRole =
                              userDept === "ALL" ? "TECHNICAL" : userDept;
                            formAssign.setFieldsValue({
                              role: resolvedRole,
                              ...(resolvedRole === "LOGISTICS"
                                ? { deviceIds: [] }
                                : {}),
                            });
                          }}
                          options={users
                            .filter((u) => {
                              if (
                                u.isActive === false ||
                                u.role === "SUPER_ADMIN"
                              )
                                return false;
                              const jobDept =
                                selectedJob?.department || "TECHNICAL";
                              if (jobDept !== "ALL") {
                                return userHasDepartment(u.department, jobDept);
                              }
                              return true;
                            })
                            .map((u) => {
                              const existingAssignments = (
                                selectedJob?.assignments || []
                              ).filter((a) => a.userId === u.id);
                              const isAlreadyInJob =
                                existingAssignments.length > 0;
                              const currentRolesText = isAlreadyInJob
                                ? ` — [Đã có trong Ekip: ${existingAssignments.map((a) => a.roleTitle || a.role).join(", ")}]`
                                : "";
                              return {
                                value: u.id,
                                disabled: isAlreadyInJob,
                                label: `${u.name} (${u.role === "ADMIN" ? "Admin" : "Thành viên"}${
                                  u.department
                                    ? ` - ${formatUserDepartmentsLabel(u.department)}`
                                    : ""
                                })${currentRolesText}`,
                              };
                            })}
                        />
                      </Form.Item>
                    )}

                    <Form.Item name="role" hidden>
                      <Input />
                    </Form.Item>

                    <Form.Item
                      name="roleTitle"
                      label="Chi tiết nhiệm vụ đảm nhận (Vị trí cụ thể)"
                    >
                      <Input
                        disabled={!canSelectMember}
                        placeholder="VD: Quay phim, Dựng clip, Thiết kế ấn phẩm, MC dẫn talkshow... (Tùy chọn)"
                      />
                    </Form.Item>

                    <Form.Item
                      noStyle
                      shouldUpdate={(prev, cur) =>
                        prev.role !== cur.role ||
                        prev.deviceIds !== cur.deviceIds
                      }
                    >
                      {({ getFieldValue: gfv }) => {
                        const curRole = gfv("role");
                        if (isLogisticsRole(curRole)) {
                          return (
                            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2 shadow-xs">
                              <span>
                                <strong>Ban Hậu cần / Sản xuất:</strong> Không
                                cần chọn thiết bị máy móc.
                              </span>
                            </div>
                          );
                        }

                        const selIds: string[] = gfv("deviceIds") || [];
                        const hasPers = devices.some(
                          (d) =>
                            selIds.includes(d.id) && d.ownership === "PERSONAL",
                        );
                        const baseRate = selectedJob
                          ? jobLevelsApi.getRateForLevelSync(
                              selectedJob.level,
                              selectedJob.department,
                              curRole,
                            )
                          : 0;
                        const finalRate = calculateJobPayWithDeviceAllowance(
                          baseRate,
                          true,
                        );

                        return (
                          <>
                            <Form.Item
                              name="deviceIds"
                              label="Chọn thiết bị Media cần sử dụng trong Job (Tùy chọn — tối đa 1 máy)"
                            >
                              <SelectField
                                allowClear
                                showSearch
                                disabled={!canSelectMember}
                                placeholder="Chọn 1 máy ảnh, ống kính, mic hoặc gimbal sẵn sàng trong kho (nếu cần)..."
                                options={devices.map((d) =>
                                  getDeviceOptionForJobDate(
                                    d,
                                    selectedJob?.date,
                                  ),
                                )}
                              />
                            </Form.Item>

                            {hasPers && selectedJob && (
                              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center justify-between shadow-xs">
                                <span className="flex items-center gap-1.5 font-medium">
                                  <strong>Có thiết bị cá nhân:</strong>{" "}
                                  {!isEmployee
                                    ? "Tăng 15% thù lao Job!"
                                    : "Đã ghi nhận sử dụng thiết bị cá nhân"}
                                </span>
                                {!isEmployee && finalRate > 0 && (
                                  <span className="font-black text-emerald-700 font-mono text-sm">
                                    +{finalRate.toLocaleString("vi-VN")} ₫
                                  </span>
                                )}
                              </div>
                            )}
                          </>
                        );
                      }}
                    </Form.Item>

                    <Form.Item name="notes" label="Ghi chú thêm">
                      <Input
                        disabled={!canSelectMember}
                        placeholder="Yêu cầu riêng..."
                      />
                    </Form.Item>
                  </div>
                );
              }}
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isSubmittingAssign}
              onClick={() => setIsAssignModalVisible(false)}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isSubmittingAssign}
              disabled={isSubmittingAssign}
              onClick={handleAddAssignment}
            >
              {isSubmittingAssign
                ? "Đang lưu..."
                : isEmployee
                  ? "Xác Nhận Tham Gia"
                  : "Xác Nhận Phân Công"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Chọn / Bàn Giao Thiết Bị */}
      <Dialog
        open={isDeviceModalVisible}
        onOpenChange={(open) => {
          if (!open && !isSubmittingDevice) {
            setIsDeviceModalVisible(false);
            setConflictAlert(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {isEmployee
                ? `Chọn / Mượn Thiết Bị Tác Nghiệp: ${selectedJob?.title || ""}`
                : `Chọn / Bàn Giao Thiết Bị: ${selectedJob?.title || ""} (Ngày ${selectedJob?.date || ""})`}
            </DialogTitle>
          </DialogHeader>

          {conflictAlert && (
            <Alert variant="warning">
              <AlertTriangle />
              <AlertTitle>Xung Đột Lịch Thiết Bị</AlertTitle>
              <AlertDescription>{conflictAlert}</AlertDescription>
            </Alert>
          )}

          <Form form={formDevice} layout="vertical">
            <Form.Item
              noStyle
              shouldUpdate={(prev, cur) =>
                prev.operatorId !== cur.operatorId ||
                prev.ownershipType !== cur.ownershipType
              }
            >
              {({ getFieldValue }) => {
                const targetOpId =
                  isEmployee && currentUser
                    ? currentUser.id
                    : getFieldValue("operatorId");
                const existingDev = (
                  selectedJob?.deviceAssignments || []
                ).find(
                  (da) =>
                    da.operatorId === targetOpId &&
                    da.isActive !== false &&
                    da.status !== "RETURNED",
                );
                const hasMedia =
                  existingDev &&
                  existingDev.ownershipType !== "PERSONAL" &&
                  existingDev.device?.ownership !== "PERSONAL";
                const hasPers =
                  existingDev &&
                  (existingDev.ownershipType === "PERSONAL" ||
                    existingDev.device?.ownership === "PERSONAL");

                return (
                  <>
                    {hasMedia && (
                      <div className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center gap-2">
                        <span>
                          ⚠️ <strong>Đã nhận máy Media UTH:</strong>{" "}
                          {isEmployee ? "Bạn" : "Nhân sự này"} đã nhận máy Media
                          ({existingDev.device?.name || "1 máy"}). Nếu đã chọn
                          máy Media thì không thể chọn thêm máy cá nhân!
                        </span>
                      </div>
                    )}
                    {hasPers && (
                      <div className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-900 flex items-center gap-2">
                        <span>
                          ⚠️ <strong>Đã đăng ký máy cá nhân:</strong>{" "}
                          {isEmployee ? "Bạn" : "Nhân sự này"} đã có máy cá
                          nhân ({existingDev.device?.name || "1 máy"}). Không
                          thể chọn thêm máy Media UTH!
                        </span>
                      </div>
                    )}

                    <Form.Item
                      name="ownershipType"
                      label="Chọn nguồn thiết bị sử dụng cho Job"
                      initialValue="UTH_MEDIA"
                      rules={[
                        {
                          required: true,
                          message: "Vui lòng chọn nguồn thiết bị!",
                        },
                      ]}
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          disabled={Boolean(hasPers)}
                          onClick={() => {
                            if (hasPers) return;
                            formDevice.setFieldValue(
                              "ownershipType",
                              "UTH_MEDIA",
                            );
                            formDevice.setFieldsValue({
                              customPersonalDevice: undefined,
                              personalDeviceCategory: "CAMERA",
                              personalDeviceAccessories: undefined,
                              deviceId: undefined,
                            });
                          }}
                          className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                            hasPers
                              ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200"
                              : formDevice.getFieldValue("ownershipType") !==
                                  "PERSONAL"
                                ? "bg-teal-50/80 border-[#007a73] ring-2 ring-[#007a73]/20 shadow-xs cursor-pointer"
                                : "bg-white border-slate-200 hover:border-slate-300 cursor-pointer"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                              🏢 Của Media UTH
                            </span>
                            {formDevice.getFieldValue("ownershipType") !==
                              "PERSONAL" && (
                              <span className="size-2 rounded-full bg-[#007a73]" />
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                            Mượn máy từ kho thiết bị chung của UTH-TV
                          </div>
                        </button>

                        <button
                          type="button"
                          disabled={Boolean(hasMedia)}
                          onClick={() => {
                            if (hasMedia) return;
                            formDevice.setFieldValue(
                              "ownershipType",
                              "PERSONAL",
                            );
                            formDevice.setFieldValue("deviceId", undefined);
                          }}
                          className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                            hasMedia
                              ? "opacity-40 cursor-not-allowed bg-slate-100 border-slate-200"
                              : formDevice.getFieldValue("ownershipType") ===
                                  "PERSONAL"
                                ? "bg-amber-50/90 border-amber-500 ring-2 ring-amber-500/20 shadow-xs cursor-pointer"
                                : "bg-white border-slate-200 hover:border-slate-300 cursor-pointer"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-amber-950 text-sm flex items-center gap-1.5">
                              💼 Máy Cá Nhân
                            </span>
                            {formDevice.getFieldValue("ownershipType") ===
                              "PERSONAL" && (
                              <span className="size-2 rounded-full bg-amber-600" />
                            )}
                          </div>
                          <div className="text-[11px] text-amber-900/80 mt-1 leading-relaxed">
                            {hasMedia
                              ? "Đã nhận máy Media (không thể chọn thêm)"
                              : "Nhân sự tự mang máy tác nghiệp"}
                          </div>
                        </button>
                      </div>
                    </Form.Item>
                  </>
                );
              }}
            </Form.Item>

            <Form.Item
              noStyle
              shouldUpdate={(prev, cur) =>
                prev.ownershipType !== cur.ownershipType
              }
            >
              {({ getFieldValue }) => {
                const isPers = getFieldValue("ownershipType") === "PERSONAL";
                if (isPers) {
                  return (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Form.Item
                          name="personalDeviceCategory"
                          label="Phân loại / Loại máy cá nhân"
                          initialValue="CAMERA"
                          rules={[
                            {
                              required: true,
                              message: "Vui lòng chọn loại máy cá nhân!",
                            },
                          ]}
                        >
                          <SelectField
                            options={[
                              { value: "CAMERA", label: "Máy ảnh / Camera" },
                              { value: "LENS", label: "Ống kính / Lens" },
                              { value: "GIMBAL", label: "Gimbal / Chống rung" },
                              { value: "AUDIO", label: "Micro / Thiết bị thu âm" },
                              { value: "LIGHT", label: "Đèn quay phim / Flash" },
                              { value: "DRONE", label: "Flycam / Drone" },
                              { value: "ACCESSORY", label: "Phụ kiện khác" },
                              { value: "OTHER_TECH", label: "Thiết bị công nghệ khác" },
                            ]}
                          />
                        </Form.Item>

                        <Form.Item
                          name="customPersonalDevice"
                          label="Tên model máy cá nhân (bỏ trống nếu chọn máy có sẵn bên dưới)"
                        >
                          <Input
                            placeholder="VD: Sony FX3, Sony A7 IV, Canon R6..."
                            onChange={(e) => {
                              if (e.target.value.trim()) {
                                formDevice.setFieldsValue({ deviceId: undefined });
                              }
                            }}
                          />
                        </Form.Item>
                      </div>

                      <Form.Item
                        name="personalDeviceAccessories"
                        label="Phân loại phụ kiện / Phụ kiện mang kèm"
                        extra="Liệt kê phụ kiện mang theo hỗ trợ tác nghiệp (VD: Lens 24-70 f/2.8, 2 Pin, Thẻ 128GB, Chân máy Tripod...)"
                      >
                        <Input placeholder="VD: Lens 24-70 GM, 2 Pin dự phòng, Thẻ nhớ 128GB, Chân máy..." />
                      </Form.Item>

                      {devices.some((d) => d.ownership === "PERSONAL") && (
                        <Form.Item
                          name="deviceId"
                          label="Hoặc chọn thiết bị cá nhân đã đăng ký trên hệ thống (Tùy chọn)"
                        >
                          <SelectField
                            allowClear
                            showSearch
                            placeholder="Chọn 1 thiết bị cá nhân có sẵn..."
                            onChange={(val) => {
                              if (val) {
                                formDevice.setFieldsValue({ customPersonalDevice: "" });
                              }
                            }}
                            options={devices
                              .filter((d) => d.ownership === "PERSONAL")
                              .map((d) =>
                                getDeviceOptionForJobDate(d, selectedJob?.date),
                              )}
                          />
                        </Form.Item>
                      )}
                    </div>
                  );
                }

                return (
                  <Form.Item
                    name="deviceId"
                    label="Thiết bị mượn từ kho Media UTH (1 người chỉ cầm 1 thiết bị)"
                    rules={[
                      {
                        required: true,
                        message: "Vui lòng chọn 1 thiết bị từ kho Media!",
                      },
                    ]}
                  >
                    <SelectField
                      allowClear
                      showSearch
                      placeholder="Chọn 1 máy ảnh, ống kính, mic, gimbal sẵn sàng trong kho..."
                      options={devices
                        .filter((d) => d.ownership !== "PERSONAL")
                        .map((d) =>
                          getDeviceOptionForJobDate(d, selectedJob?.date),
                        )}
                    />
                  </Form.Item>
                );
              }}
            </Form.Item>

            {isEmployee ? (
              <>
                <Form.Item name="operatorId" hidden>
                  <Input />
                </Form.Item>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <div className="text-xs text-slate-700">
                    <span>Người nhận & bảo quản máy: </span>
                    <strong className="text-slate-900 font-bold">
                      {currentUser?.name}
                    </strong>
                  </div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-[#007a73] border border-teal-200 flex-shrink-0">
                    Tự chọn máy (Không mượn hộ)
                  </span>
                </div>
              </>
            ) : (
              <Form.Item
                name="operatorId"
                label="Nhân sự trong Ekip phụ trách bảo quản / vận hành"
                rules={[
                  {
                    required: true,
                    message: "Vui lòng chỉ định nhân sự trong Ekip phụ trách!",
                  },
                ]}
              >
                <SelectField
                  placeholder="Chọn thành viên trong Ekip của Job này"
                  options={Array.from(
                    new Map(
                      (selectedJob?.assignments || [])
                        .filter((a) => a.status !== "REJECTED")
                        .map((a) => {
                          const matchedUser =
                            a.user || users.find((u) => u.id === a.userId);
                          const userRoles = (selectedJob?.assignments || [])
                            .filter(
                              (oa) =>
                                oa.userId === a.userId &&
                                oa.status !== "REJECTED",
                            )
                            .map((oa) => oa.roleTitle || oa.role)
                            .join(", ");
                          const memberAssignments = (
                            selectedJob?.assignments || []
                          ).filter(
                            (oa) =>
                              oa.userId === a.userId &&
                              oa.status !== "REJECTED",
                          );
                          const isAllLogistics =
                            memberAssignments.length > 0 &&
                            memberAssignments.every(
                              (oa) =>
                                isLogisticsRole(oa.role) ||
                                isLogisticsRole(oa.roleTitle),
                            );
                          const existingOpDev = (
                            selectedJob?.deviceAssignments || []
                          ).find(
                            (da) =>
                              da.operatorId === a.userId &&
                              da.isActive !== false &&
                              da.status !== "RETURNED",
                          );
                          const isOperatorDone =
                            memberAssignments.length > 0 &&
                            (memberAssignments.some(
                              (oa) =>
                                oa.status === "APPROVED" ||
                                Boolean(oa.completedAt) ||
                                isAssignmentCompleted(oa),
                            ) ||
                              isOperatorDoneInJob(selectedJob?.assignments, a.userId) ||
                              isUserLockedInJob(selectedJob?.assignments, a.userId));

                          const isDisabled =
                            isAllLogistics || Boolean(existingOpDev) || isOperatorDone;
                          const opDevText = existingOpDev
                            ? ` — [Đã nhận ${existingOpDev.ownershipType === "PERSONAL" ? "máy cá nhân" : "máy Media"}: ${existingOpDev.device?.name || "1 máy"}]`
                            : isOperatorDone
                              ? " — [Đã hoàn thành Job: Không thể gán thiết bị]"
                              : "";
                          return [
                            a.userId,
                            {
                              value: a.userId,
                              disabled: isDisabled,
                              label: isAllLogistics
                                ? `${matchedUser?.name || "Thành viên"} (${userRoles}) — [Hậu cần: Không phụ trách thiết bị]`
                                : `${matchedUser?.name || "Thành viên"} (${userRoles}${
                                    matchedUser?.phone
                                      ? ` · ${matchedUser.phone}`
                                      : ""
                                  })${opDevText}`,
                            },
                          ];
                        }),
                    ).values(),
                  )}
                />
              </Form.Item>
            )}
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isSubmittingDevice}
              onClick={() => {
                setIsDeviceModalVisible(false);
                setConflictAlert(null);
              }}
            >
              Đóng
            </Button>
            <Button
              variant="default"
              loading={isSubmittingDevice}
              disabled={isSubmittingDevice}
              onClick={handleAssignDevice}
            >
              {isSubmittingDevice
                ? "Đang lưu..."
                : isEmployee
                  ? "Xác Nhận Mượn Thiết Bị"
                  : "Xác Nhận Chọn / Gán Thiết Bị"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Nộp Sản Phẩm Bàn Giao Media */}
      <Dialog
        open={isDeliverableModalVisible}
        onOpenChange={(open) => {
          if (!open && !isSubmittingDeliverable) {
            setIsDeliverableModalVisible(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Nộp Sản Phẩm Bàn Giao Media: {selectedJob?.title || ""}
            </DialogTitle>
          </DialogHeader>

          <Form form={formDeliverable} layout="vertical">
            <Form.Item
              name="title"
              label="Tên sản phẩm / Ấn phẩm bàn giao"
              rules={[
                { required: true, message: "Vui lòng nhập tên sản phẩm!" },
              ]}
            >
              <Input placeholder="VD: Video Highlight TikTok, Source Raw Sony FX3, Bộ ảnh sự kiện..." />
            </Form.Item>

            <Form.Item
              name="driveUrl"
              label="Đường dẫn lưu trữ (Google Drive / Frame.io / NAS)"
              rules={[
                { required: true, message: "Vui lòng đính kèm link lưu trữ!" },
                {
                  validator: (_, value) => {
                    if (!value || /^https?:\/\//i.test(value.trim())) {
                      return Promise.resolve();
                    }
                    return Promise.reject(
                      new Error(
                        "Link lưu trữ phải bắt đầu bằng http:// hoặc https://",
                      ),
                    );
                  },
                },
              ]}
              extra={
                selectedJob?.driveFolderUrl ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#007a73] mt-1 bg-[#f0fdf4] border border-[#bbf7d0] px-2.5 py-1.5 rounded-lg">
                    <span className="flex items-center gap-1 font-semibold text-emerald-800">
                      <FolderOpen className="size-3.5 text-emerald-600" />
                      Mặc định theo thư mục Drive của Job (có thể dán link
                      file/thư mục con cụ thể)
                    </span>
                    <a
                      href={selectedJob.driveFolderUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold underline text-[#007a73] hover:text-emerald-800"
                    >
                      Mở thư mục Drive để tải file lên ↗
                    </a>
                  </div>
                ) : null
              }
            >
              <JobPrefixInput
                prefixIcon={<Link2 className="size-4 text-slate-400" />}
                placeholder="https://drive.google.com/..."
              />
            </Form.Item>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Form.Item name="editorId" label="Nhân sự dựng / bàn giao">
                <SelectField
                  placeholder="Chọn người thực hiện"
                  allowClear
                  showSearch
                  options={users
                    .filter((u) => u.isActive !== false)
                    .map((u) => ({
                      value: u.id,
                      label: `${u.name} (${u.department})`,
                    }))}
                />
              </Form.Item>

              <Form.Item
                name="status"
                label="Trạng thái sản phẩm"
                initialValue="RAW"
              >
                <SelectField
                  options={[
                    { value: "RAW", label: "File thô (RAW)" },
                    { value: "EDITING", label: "Đang hậu kỳ / dựng" },
                    { value: "APPROVED", label: "Đã duyệt nghiệm thu" },
                    { value: "PUBLISHED", label: "Đã đăng tải (Published)" },
                  ]}
                />
              </Form.Item>
            </div>

            <Form.Item
              name="publishedUrl"
              label="Link bài đăng thực tế (Facebook / TikTok / YouTube - nếu có)"
            >
              <JobPrefixInput
                prefixIcon={<Globe className="size-4 text-slate-400" />}
                placeholder="https://www.tiktok.com/@uthtv/..."
              />
            </Form.Item>

            <Form.Item name="notes" label="Ghi chú bàn giao">
              <Textarea
                rows={2}
                placeholder="Thông số codec, lưu ý bản quyền nhạc, feedback chỉnh sửa..."
              />
            </Form.Item>
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isSubmittingDeliverable}
              onClick={() => setIsDeliverableModalVisible(false)}
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isSubmittingDeliverable}
              disabled={isSubmittingDeliverable}
              onClick={handleAddDeliverable}
            >
              {isSubmittingDeliverable ? "Đang lưu..." : "Lưu Sản Phẩm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Quản Lý Chiến Dịch */}
      <Dialog
        open={isCampaignModalVisible}
        onOpenChange={(open) => {
          if (!open) setIsCampaignModalVisible(false);
        }}
      >
        <DialogContent className="sm:max-w-[680px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Quản Lý Chiến Dịch & Dự Án Truyền Thông (Campaigns)
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <Form
              form={formCampaign}
              layout="vertical"
              className="bg-slate-50 p-3.5 rounded-xl border border-slate-200"
            >
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                + Thêm Chiến Dịch / Sự Kiện Lớn Mới
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Form.Item
                  name="name"
                  label="Tên chiến dịch"
                  rules={[{ required: true, message: "Nhập tên chiến dịch!" }]}
                >
                  <Input placeholder="VD: Tuyển sinh UTH 2026, Honda Uni Tour..." />
                </Form.Item>
                <Form.Item name="description" label="Mô tả mục tiêu">
                  <Input placeholder="Chuỗi clip truyền thông, sự kiện trường..." />
                </Form.Item>
                <Form.Item name="startDate" label="Ngày bắt đầu">
                  <DatePicker className="w-full" format="DD/MM/YYYY" />
                </Form.Item>
                <Form.Item name="endDate" label="Ngày kết thúc">
                  <DatePicker className="w-full" format="DD/MM/YYYY" />
                </Form.Item>
              </div>
              <div className="flex justify-end">
                <Button
                  variant="default"
                  icon={<Plus />}
                  onClick={handleCreateCampaign}
                >
                  Tạo Chiến Dịch
                </Button>
              </div>
            </Form>

            <div className="space-y-2 max-h-72 overflow-y-auto">
              {campaigns.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-white border border-slate-200"
                >
                  <div>
                    <div className="font-bold text-slate-800 text-sm">
                      {c.name}
                    </div>
                    {c.description && (
                      <div className="text-xs text-slate-500 mt-0.5">
                        {c.description}
                      </div>
                    )}
                    {(c.startDate || c.endDate) && (
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Thời gian:{" "}
                        {c.startDate
                          ? dayjs(c.startDate).format("DD/MM/YYYY")
                          : "—"}{" "}
                        →{" "}
                        {c.endDate
                          ? dayjs(c.endDate).format("DD/MM/YYYY")
                          : "—"}
                      </div>
                    )}
                  </div>
                  <ConfirmDialog
                    title="Xóa chiến dịch này?"
                    danger
                    onConfirm={() => handleDeleteCampaign(c.id)}
                    okText="Xóa"
                    cancelText="Hủy"
                  >
                    <Button
                      variant="ghost"
                      danger
                      icon={<Trash2 />}
                      size="sm"
                    />
                  </ConfirmDialog>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter showCloseButton />
        </DialogContent>
      </Dialog>

      {/* Dialog Check-in / Check-out Sự Kiện & Thiết Bị bằng Timemark Google Drive */}
      <Dialog
        open={checkInOutModalState.open}
        onOpenChange={(open) => {
          if (!open && !isSubmittingCheckInOut) {
            setCheckInOutModalState((prev) => ({ ...prev, open: false }));
          }
        }}
      >
        <DialogContent className="sm:max-w-[560px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {Boolean(
                (checkInOutModalState.mode === "EVENT_CHECKIN" &&
                  checkInOutModalState.assignment?.checkInProofUrl) ||
                  (checkInOutModalState.mode === "EVENT_CHECKOUT" &&
                    checkInOutModalState.assignment?.checkOutProofUrl) ||
                  (checkInOutModalState.mode === "DEVICE_CHECKIN" &&
                    checkInOutModalState.deviceAssignment?.checkInProofUrl) ||
                  (checkInOutModalState.mode === "DEVICE_CHECKOUT" &&
                    checkInOutModalState.deviceAssignment?.checkOutProofUrl),
              )
                ? "Đổi / Gửi Lại Ảnh Minh Chứng: "
                : ""}
              {checkInOutModalState.mode === "EVENT_CHECKIN"
                ? `Check-in Có Mặt Tại Sự Kiện: ${checkInOutModalState.job?.title || ""}`
                : checkInOutModalState.mode === "EVENT_CHECKOUT"
                  ? `Check-out Kết Thúc Sự Kiện: ${checkInOutModalState.job?.title || ""}`
                  : checkInOutModalState.mode === "DEVICE_CHECKIN"
                    ? `Check-in Nhận Thiết Bị: ${checkInOutModalState.deviceAssignment?.device?.name || ""}`
                    : `Check-out & Trả Thiết Bị: ${checkInOutModalState.deviceAssignment?.device?.name || ""}`}
            </DialogTitle>
          </DialogHeader>

          <div className="p-3 rounded-lg bg-teal-50 border border-teal-200 text-xs text-teal-900 space-y-1">
            <div>
              <strong>Nhân sự thực hiện:</strong>{" "}
              {checkInOutModalState.assignment?.user?.name ||
                checkInOutModalState.deviceAssignment?.operator?.name ||
                currentUser?.name}
            </div>
            <div>
              <strong>Thời gian hệ thống ghi nhận:</strong>{" "}
              {dayjs().format("HH:mm:ss - DD/MM/YYYY")}
            </div>
            <div className="text-slate-600">
              Hãy chụp ảnh bằng ứng dụng <strong>Timemark</strong> (hiển thị rõ
              giờ & địa điểm/thiết bị), tải lên Google Drive của dự án và dán
              link minh chứng vào bên dưới.
            </div>
            {checkInOutModalState.job?.driveFolderUrl && (
              <div className="pt-1">
                <a
                  href={checkInOutModalState.job.driveFolderUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-[#007a73] hover:underline"
                >
                  <FolderOpen className="size-3.5" /> Mở nhanh thư mục Google
                  Drive của Job để tải ảnh Timemark lên
                </a>
              </div>
            )}
          </div>

          <Form form={formCheckInOut} layout="vertical">
            {checkInOutModalState.mode === "DEVICE_CHECKOUT" &&
              !checkInOutModalState.deviceAssignment?.checkInProofUrl && (
                <Form.Item
                  name="checkInProofUrl"
                  label="Ảnh minh chứng Timemark lúc NHẬN thiết bị (bổ sung)"
                  rules={[
                    {
                      required: true,
                      message: "Vui lòng chụp hoặc tải ảnh minh chứng lúc nhận máy!",
                    },
                  ]}
                >
                  <ProofUploadField
                    userId={currentUser?.id}
                    subfolder="device_checkin"
                    driveFolderUrl={checkInOutModalState.job?.driveFolderUrl}
                  />
                </Form.Item>
              )}

            <Form.Item
              name="proofUrl"
              label={
                checkInOutModalState.mode === "EVENT_CHECKIN"
                  ? "Ảnh minh chứng Timemark Check-in có mặt tại sự kiện"
                  : checkInOutModalState.mode === "EVENT_CHECKOUT"
                    ? "Ảnh minh chứng Timemark Check-out kết thúc sự kiện"
                    : checkInOutModalState.mode === "DEVICE_CHECKIN"
                      ? "Ảnh minh chứng Timemark Check-in nhận thiết bị"
                      : "Ảnh minh chứng Timemark Check-out bàn giao trả thiết bị"
              }
              rules={[
                {
                  required: true,
                  message: "Vui lòng chụp ảnh hoặc tải ảnh minh chứng Timemark!",
                },
              ]}
            >
              <ProofUploadField
                userId={currentUser?.id}
                subfolder="checkins"
                driveFolderUrl={checkInOutModalState.job?.driveFolderUrl}
              />
            </Form.Item>

            {(checkInOutModalState.mode === "EVENT_CHECKIN" ||
              checkInOutModalState.mode === "EVENT_CHECKOUT") && (
              <Form.Item
                name="location"
                label={
                  <div className="flex items-center justify-between w-full gap-2">
                    <span>Vị trí có mặt tại sự kiện / Tọa độ GPS</span>
                    <Button
                      variant="link"
                      size="sm"
                      loading={isFetchingGps}
                      icon={<Crosshair />}
                      onClick={() =>
                        fetchCurrentGpsLocation(
                          checkInOutModalState.job?.location,
                        )
                      }
                      className="!p-0 !h-auto text-xs"
                    >
                      Lấy lại tọa độ GPS
                    </Button>
                  </div>
                }
                rules={[
                  {
                    required: true,
                    message: "Vui lòng xác nhận vị trí có mặt tại sự kiện!",
                  },
                ]}
              >
                <JobPrefixInput
                  prefixIcon={<MapPin className="size-4 text-teal-600" />}
                  placeholder="VD: Hội trường A UTH (GPS: 10.8012, 106.7145)..."
                />
              </Form.Item>
            )}

            {checkInOutModalState.mode === "DEVICE_CHECKOUT" && (
              <>
                <Form.Item
                  name="deviceCondition"
                  label="Tình trạng thiết bị khi bàn giao trả kho"
                  initialValue="AVAILABLE"
                >
                  <SelectField
                    options={[
                      {
                        value: "AVAILABLE",
                        label: "Hoạt động tốt (Sẵn sàng cho ca tiếp theo)",
                      },
                      {
                        value: "MAINTENANCE",
                        label: "Phát sinh lỗi / Cần bảo trì (Báo hỏng)",
                      },
                    ]}
                  />
                </Form.Item>

                <Form.Item
                  name="returnNote"
                  label="Ghi chú tình trạng máy / pin / thẻ nhớ"
                >
                  <Textarea
                    rows={2}
                    placeholder="VD: Đủ 2 pin, 1 thẻ nhớ 64GB, đã cất vào tủ chống ẩm..."
                  />
                </Form.Item>
              </>
            )}
          </Form>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={isSubmittingCheckInOut}
              onClick={() =>
                setCheckInOutModalState((prev) => ({ ...prev, open: false }))
              }
            >
              Hủy
            </Button>
            <Button
              variant="default"
              loading={isSubmittingCheckInOut}
              disabled={isSubmittingCheckInOut}
              onClick={handleSubmitCheckInOut}
            >
              {Boolean(
                (checkInOutModalState.mode === "EVENT_CHECKIN" &&
                  checkInOutModalState.assignment?.checkInProofUrl) ||
                  (checkInOutModalState.mode === "EVENT_CHECKOUT" &&
                    checkInOutModalState.assignment?.checkOutProofUrl) ||
                  (checkInOutModalState.mode === "DEVICE_CHECKIN" &&
                    checkInOutModalState.deviceAssignment?.checkInProofUrl) ||
                  (checkInOutModalState.mode === "DEVICE_CHECKOUT" &&
                    checkInOutModalState.deviceAssignment?.checkOutProofUrl),
              )
                ? "Lưu Ảnh Minh Chứng Mới"
                : checkInOutModalState.mode === "EVENT_CHECKIN"
                  ? "Xác Nhận Check-in Sự Kiện"
                  : checkInOutModalState.mode === "EVENT_CHECKOUT"
                    ? "Xác Nhận Check-out Sự Kiện"
                    : checkInOutModalState.mode === "DEVICE_CHECKIN"
                      ? "Xác Nhận Check-in Nhận Máy"
                      : "Xác Nhận Check-out & Trả Máy"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ProofPreviewModal
        {...proofPreviewState}
        onOpenChange={(open) =>
          setProofPreviewState((prev) => ({ ...prev, open }))
        }
      />
    </div>
  );
};
