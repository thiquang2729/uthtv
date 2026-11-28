import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import Autoplay from "embla-carousel-autoplay";
import { Bar, BarChart, XAxis, YAxis } from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Trophy,
  Crown,
  Flame,
  Star,
  Video,
  PenLine,
  Wrench,
  User as UserIcon,
  Search,
  RefreshCw,
  Eye,
  CheckCircle2,
  ChevronRight,
  SlidersHorizontal,
  Laptop,
  X,
} from "lucide-react";
import dayjs from "dayjs";
import { useIsMobile } from "@/hooks/use-mobile";

import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { SelectField } from "@/components/ui/select-field";
import { DataTable } from "@/components/ui/data-table";
import { Badge, mapColorToBadgeVariant } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";

import { User, Job } from "../../models/entities";
import {
  jobsApi,
  authApi,
  checkUserUsesPersonalDevice,
  parseUserDepartments,
  userHasDepartment,
} from "../../controllers";
import { useCatalogs } from "../../hooks";
import { supabase, isSupabaseConfigured } from "../../core/supabaseClient";
import {
  LEADERBOARD_REALTIME_CHANNEL,
  LEADERBOARD_UPDATED_EVENT,
  LEADERBOARD_WINDOW_EVENT,
} from "../../models/repositories/jobRepository";

interface SpecializationLeaderboardViewProps {
  currentUser: User | null;
  users?: User[];
}

export interface SpecLeaderboardRow {
  userId: string;
  user?: User;
  name: string;
  email: string;
  avatarUrl?: string;
  department: string;
  specCode: string;
  specName: string;
  completedJobs: number;
  totalJobs: number;
  pendingJobs: number;
  rejectedJobs: number;
  completionRate: number;
  totalEarnings: number;
  personalDeviceCount: number;
  honorTitle: string;
  honorBadgeColor: string;
  jobsList: Array<{
    jobId: string;
    jobTitle: string;
    jobDate: string;
    shiftTime?: string;
    location?: string;
    level?: string;
    role: string;
    roleTitle?: string;
    status: string;
    dailyPay: number;
    hasPersonalDevice: boolean;
  }>;
}

const SPEC_CONFIG: Record<
  string,
  {
    name: string;
    icon: React.ReactNode;
    color: string;
    gradient: string;
    titleMvp: string;
  }
> = {
  TECHNICAL: {
    name: "Khối Kỹ Thuật (Quay Dựng & Thiết Kế)",
    icon: <Video className="size-3.5" />,
    color: "#0284c7",
    gradient: "from-sky-500 to-blue-600",
    titleMvp: "Thủ Lĩnh Kỹ Thuật & Đồ Họa",
  },
  CONTENT: {
    name: "Khối Biên Tập (Content & MC)",
    icon: <PenLine className="size-3.5" />,
    color: "#8b5cf6",
    gradient: "from-purple-500 to-indigo-600",
    titleMvp: "Bậc Thầy Biên Tập & MC",
  },
  LOGISTICS: {
    name: "Khối Hậu Cần (Sản Xuất & Đạo Cụ)",
    icon: <Wrench className="size-3.5" />,
    color: "#10b981",
    gradient: "from-emerald-500 to-teal-600",
    titleMvp: "Trụ Cột Hậu Cần Vững Vàng",
  },
  OTHER: {
    name: "Khối Khác",
    icon: <Star className="size-3.5" />,
    color: "#64748b",
    gradient: "from-slate-500 to-slate-700",
    titleMvp: "Chiến Thần Đa Nhiệm",
  },
};

export const normalizeSpecCode = (role?: string): string => {
  if (!role) return "OTHER";
  const upper = role.trim().toUpperCase();

  if (
    upper === "CONTENT" ||
    upper === "MC" ||
    upper.includes("BIÊN TẬP") ||
    upper.includes("BIEN TAP") ||
    upper.includes("NỘI DUNG") ||
    upper.includes("NOI DUNG") ||
    upper.includes("KỊCH BẢN") ||
    upper.includes("KICH BAN") ||
    upper.includes("DẪN") ||
    upper.includes("DAN") ||
    upper.includes("HOST") ||
    upper.includes("MC")
  ) {
    return "CONTENT";
  }

  if (
    upper === "TECHNICAL" ||
    upper === "DESIGN" ||
    upper.includes("QUAY") ||
    upper.includes("DỰNG") ||
    upper.includes("QUAY DUNG") ||
    upper.includes("DUNG CLIP") ||
    upper.includes("DUNG VIDEO") ||
    upper.includes("DUNG PHIM") ||
    upper.includes("KỸ THUẬT") ||
    upper.includes("KY THUAT") ||
    upper.includes("CAMERA") ||
    upper.includes("THIẾT KẾ") ||
    upper.includes("THIET KE") ||
    upper.includes("ĐỒ HỌA") ||
    upper.includes("DO HOA") ||
    upper.includes("POSTER") ||
    upper.includes("BANNER")
  ) {
    return "TECHNICAL";
  }

  if (
    upper === "LOGISTICS" ||
    upper.includes("HẬU CẦN") ||
    upper.includes("HAU CAN") ||
    upper.includes("SẢN XUẤT") ||
    upper.includes("SAN XUAT") ||
    upper.includes("ĐẠO CỤ") ||
    upper.includes("DAO CU")
  ) {
    return "LOGISTICS";
  }

  return "OTHER";
};

export const getHonorTitle = (
  rank: number,
  specCode: string,
  completedJobs: number,
  completionRate: number,
): { title: string; color: string } => {
  const spec = SPEC_CONFIG[specCode] || SPEC_CONFIG.OTHER;
  if (rank === 1 && completedJobs > 0) {
    return { title: spec.titleMvp, color: "gold" };
  }
  if (rank === 2 && completedJobs > 0) {
    return { title: "Á Quân Năng Nổ", color: "cyan" };
  }
  if (rank === 3 && completedJobs > 0) {
    return { title: "Top 3 Bền Bỉ", color: "blue" };
  }
  if (completedJobs >= 10) {
    return { title: "Chiến Thần Tác Nghiệp", color: "volcano" };
  }
  if (completionRate === 100 && completedJobs >= 3) {
    return { title: "Hiệu Suất Tuyệt Đối 100%", color: "green" };
  }
  if (completedJobs >= 5) {
    return { title: "Thành Viên Tích Cực", color: "purple" };
  }
  if (completedJobs > 0) {
    return { title: "Cộng Tác Nhiệt Huyết", color: "default" };
  }
  return { title: "Thành Viên Dự Bị", color: "default" };
};

function UserAvatar({
  src,
  name,
  className,
}: {
  src?: string;
  name?: string;
  className?: string;
}) {
  return (
    <Avatar className={className}>
      <AvatarImage src={src || undefined} alt={name || "Avatar"} />
      <AvatarFallback className="bg-slate-100 text-slate-600 font-semibold">
        <UserIcon className="size-4" />
      </AvatarFallback>
    </Avatar>
  );
}

interface LeaderboardChartDatum {
  userId: string;
  name: string;
  shortName: string;
  avatarUrl?: string;
  initials: string;
  rank: number;
  currentMonth: number;
  prevMonth: number;
}

function getInitials(name?: string): string {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return parts
    .slice(-2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

function getCompactMemberName(name?: string): string {
  if (!name) return "Thành viên";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(" ");
  return parts.slice(-2).join(" ");
}

function getPreviousPeriod(
  month: number,
  year: number,
): { month: number; year: number } {
  if (month <= 1) {
    return { month: 12, year: year - 1 };
  }
  return { month: month - 1, year };
}

interface LeaderboardBarShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  value?: number | [number, number];
  payload?: LeaderboardChartDatum;
  barType: "current" | "previous";
  barGap: number;
  accentHex: string;
  compactMobile?: boolean;
}

const LeaderboardBarShape: React.FC<LeaderboardBarShapeProps> = ({
  x = 0,
  y = 0,
  width = 0,
  height = 0,
  fill,
  value,
  payload,
  barType,
  barGap,
  accentHex,
  compactMobile = false,
}) => {
  const numericValue = Array.isArray(value)
    ? Number(value[1] ?? 0)
    : Number(value ?? 0);
  const safeHeight = Math.max(0, height);
  const baselineY = y + safeHeight;
  const barTopY = safeHeight > 0 ? y : baselineY - 3;
  const barCenterX = x + width / 2;

  const curVal = Number(payload?.currentMonth ?? 0);
  const prevVal = Number(payload?.prevMonth ?? 0);
  const isLeader = payload?.rank === 1 && (curVal > 0 || prevVal > 0);

  // Chỉ vẽ 1 cụm Avatar tròn + Tên nằm chính giữa phía trên cột cao nhất của cặp 2 cột
  const shouldRenderMemberTop =
    barType === "current" ? curVal >= prevVal : prevVal > curVal;

  const pairCenterX =
    barType === "current" ? x + width + barGap / 2 : x - barGap / 2;

  const r = Math.min(6, width / 2, safeHeight / 2);
  const barPath =
    safeHeight > 0
      ? `M ${x},${baselineY} L ${x},${y + r} Q ${x},${y} ${x + r},${y} L ${
          x + width - r
        },${y} Q ${x + width},${y} ${x + width},${y + r} L ${
          x + width
        },${baselineY} Z`
      : "";

  const foWidth = compactMobile ? 64 : 100;
  const foHeight = compactMobile ? 46 : 54;
  const foOffsetY = compactMobile ? 48 : 58;

  return (
    <g>
      {safeHeight > 0 ? (
        <path d={barPath} fill={fill} />
      ) : (
        <rect
          x={x}
          y={baselineY - 3}
          width={width}
          height={3}
          rx={1.5}
          ry={1.5}
          fill={fill}
          opacity={0.35}
        />
      )}

      {/* Số lượng Job nằm ngay dưới chân mỗi cột */}
      <text
        x={barCenterX}
        y={baselineY + (compactMobile ? 15 : 18)}
        textAnchor="middle"
        fill={barType === "current" ? accentHex : "#64748b"}
        fontSize={compactMobile ? 10.5 : 12}
        fontWeight={barType === "current" ? 800 : 600}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {numericValue}
      </text>

      {/* Cụm Avatar tròn + Tên nhân sự ở đỉnh cột cao nhất của cặp 2 cột */}
      {shouldRenderMemberTop && payload && (
        <foreignObject
          x={pairCenterX - foWidth / 2}
          y={barTopY - foOffsetY}
          width={foWidth}
          height={foHeight}
          style={{ overflow: "visible", pointerEvents: "none" }}
        >
          <div className="flex flex-col items-center justify-end h-full w-full gap-0.5 select-none">
            <div className="relative flex-shrink-0">
              {payload.avatarUrl ? (
                <img
                  src={payload.avatarUrl}
                  alt={payload.name}
                  className={`${compactMobile ? "size-6" : "size-8"} rounded-full object-cover bg-slate-100 shadow-xs ${
                    isLeader
                      ? "border-2 border-amber-400 ring-2 ring-amber-200/80"
                      : "border-2 border-white ring-1 ring-slate-300"
                  }`}
                />
              ) : (
                <div
                  className={`${compactMobile ? "size-6 text-[9px]" : "size-8 text-[11px]"} rounded-full flex items-center justify-center font-extrabold shadow-xs ${
                    isLeader
                      ? "bg-amber-50 text-amber-800 border-2 border-amber-400 ring-2 ring-amber-200/80"
                      : "bg-slate-100 text-slate-700 border-2 border-white ring-1 ring-slate-300"
                  }`}
                >
                  {payload.initials}
                </div>
              )}

              {isLeader && (
                <span
                  className={`absolute -top-1 -right-1 ${compactMobile ? "size-3.5" : "size-4"} rounded-full bg-amber-400 text-white flex items-center justify-center shadow-xs border border-white`}
                  title="Top 1 dẫn đầu khối"
                >
                  <Crown className={compactMobile ? "size-2" : "size-2.5"} />
                </span>
              )}
            </div>

            <span
              title={payload.name}
              className={`${compactMobile ? "max-w-[62px] text-[9.5px]" : "max-w-[96px] text-[11px]"} truncate leading-tight text-center px-0.5 rounded ${
                isLeader
                  ? "font-extrabold text-slate-950"
                  : "font-semibold text-slate-800"
              }`}
              style={{ fontFamily: "var(--font-display)" }}
            >
              {payload.shortName}
            </span>
          </div>
        </foreignObject>
      )}
    </g>
  );
};

function makeSampleAvatarSvg(initials: string, bg: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="${bg}"/><text x="32" y="37" text-anchor="middle" font-family="Inter, sans-serif" font-size="22" font-weight="700" fill="#ffffff">${initials}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const SAMPLE_TECHNICAL_MEMBERS: Array<{
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  bg: string;
  currentMonth: number;
  prevMonth: number;
}> = [
  {
    id: "mock-tech-1",
    name: "Lê Quang Thi",
    email: "quangthi@uth.edu.vn",
    roleTitle: "Quay phim chính",
    bg: "#007a73",
    currentMonth: 14,
    prevMonth: 10,
  },
  {
    id: "mock-tech-2",
    name: "Nguyễn Minh Khôi",
    email: "minhkhoi@uth.edu.vn",
    roleTitle: "Dựng video Highlight",
    bg: "#0284c7",
    currentMonth: 12,
    prevMonth: 15,
  },
  {
    id: "mock-tech-3",
    name: "Trần Quốc Bảo",
    email: "quocbao@uth.edu.vn",
    roleTitle: "Đạo diễn hình ảnh",
    bg: "#2563eb",
    currentMonth: 11,
    prevMonth: 8,
  },
  {
    id: "mock-tech-4",
    name: "Phạm Hoàng Nam",
    email: "hoangnam@uth.edu.vn",
    roleTitle: "Kỹ thuật Livestream",
    bg: "#0d9488",
    currentMonth: 9,
    prevMonth: 9,
  },
  {
    id: "mock-tech-5",
    name: "Võ Gia Huy",
    email: "giahuy@uth.edu.vn",
    roleTitle: "Thiết kế đồ họa",
    bg: "#4f46e5",
    currentMonth: 8,
    prevMonth: 5,
  },
  {
    id: "mock-tech-6",
    name: "Đặng Tuấn Kiệt",
    email: "tuankiet@uth.edu.vn",
    roleTitle: "Quay Flycam / Gimbal",
    bg: "#0891b2",
    currentMonth: 7,
    prevMonth: 10,
  },
  {
    id: "mock-tech-7",
    name: "Bùi Thanh Tùng",
    email: "thanhtung@uth.edu.vn",
    roleTitle: "Dựng clip TikTok",
    bg: "#059669",
    currentMonth: 6,
    prevMonth: 4,
  },
  {
    id: "mock-tech-8",
    name: "Hoàng Đức Anh",
    email: "ducanh@uth.edu.vn",
    roleTitle: "Nhiếp ảnh sự kiện",
    bg: "#7c3aed",
    currentMonth: 5,
    prevMonth: 7,
  },
  {
    id: "mock-tech-9",
    name: "Ngô Nhật Minh",
    email: "nhatminh@uth.edu.vn",
    roleTitle: "Kỹ thuật âm thanh",
    bg: "#ea580c",
    currentMonth: 4,
    prevMonth: 2,
  },
  {
    id: "mock-tech-10",
    name: "Đỗ Hải Đăng",
    email: "haidang@uth.edu.vn",
    roleTitle: "Thiết kế Poster",
    bg: "#db2777",
    currentMonth: 3,
    prevMonth: 5,
  },
];

const CAROUSEL_BLOCKS: Array<{
  specCode: "TECHNICAL" | "CONTENT" | "LOGISTICS";
  shortLabel: string;
  title: string;
  subtitle: string;
  accentHex: string;
  currentVar: string;
  prevVar: string;
  icon: React.ReactNode;
}> = [
  {
    specCode: "TECHNICAL",
    shortLabel: "Khối Kỹ Thuật",
    title: "Bảng Leo Rank Khối Kỹ Thuật",
    subtitle: "Quay phim, Dựng clip, Kỹ thuật livestream & Thiết kế đồ họa",
    accentHex: "#007a73",
    currentVar: "var(--chart-1)",
    prevVar: "var(--chart-2)",
    icon: <Video className="size-4 text-[#007a73]" />,
  },
  {
    specCode: "CONTENT",
    shortLabel: "Khối Biên Tập",
    title: "Bảng Leo Rank Khối Biên Tập",
    subtitle:
      "Biên tập nội dung, Kịch bản truyền thông & Dẫn chương trình (MC)",
    accentHex: "#7c3aed",
    currentVar: "var(--chart-3)",
    prevVar: "var(--chart-4)",
    icon: <PenLine className="size-4 text-[#7c3aed]" />,
  },
  {
    specCode: "LOGISTICS",
    shortLabel: "Khối Hậu Cần",
    title: "Bảng Leo Rank Khối Hậu Cần",
    subtitle: "Sản xuất hiện trường, Điều phối sự kiện & Quản lý đạo cụ",
    accentHex: "#d97706",
    currentVar: "var(--chart-5)",
    prevVar: "var(--chart-6)",
    icon: <Wrench className="size-4 text-[#d97706]" />,
  },
];

export const SpecializationLeaderboardView: React.FC<
  SpecializationLeaderboardViewProps
> = ({ currentUser, users: propUsers }) => {
  const isEmployee = currentUser?.role === "EMPLOYEE";
  const isMobile = useIsMobile();
  useCatalogs();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [usersList, setUsersList] = useState<User[]>(propUsers || []);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState<boolean>(false);

  const [selectedSpec, setSelectedSpec] = useState<string>("ALL");
  const [timeRangeType, setTimeRangeType] = useState<"MONTH" | "YEAR" | "ALL">(
    "MONTH",
  );
  const [selectedMonth, setSelectedMonth] = useState<number>(
    () => new Date().getMonth() + 1,
  );
  const [selectedYear, setSelectedYear] = useState<number>(() =>
    new Date().getFullYear(),
  );
  const [sortMetric, setSortMetric] = useState<
    "COMPLETED_JOBS" | "TOTAL_JOBS" | "COMPLETION_RATE" | "EARNINGS"
  >("COMPLETED_JOBS");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [viewMode, setViewMode] = useState<"TABLE" | "PODIUM">("TABLE");

  const [detailModalOpen, setDetailModalOpen] = useState<boolean>(false);
  const [selectedDetail, setSelectedDetail] =
    useState<SpecLeaderboardRow | null>(null);

  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);
  const autoplayPlugin = useRef(
    Autoplay({
      delay: 10000,
      stopOnInteraction: false,
      stopOnMouseEnter: true,
    }),
  );

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef<boolean>(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (isEmployee && sortMetric === "EARNINGS") {
      setSortMetric("COMPLETED_JOBS");
    }
  }, [isEmployee, sortMetric]);

  const loadData = useCallback(
    async (silent = false) => {
      if (silent) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const [fetchedJobs, fetchedUsers] = await Promise.all([
          jobsApi.getJobs({}),
          propUsers && propUsers.length > 0
            ? Promise.resolve(propUsers)
            : authApi.getUsers().catch(() => []),
        ]);
        if (!isMountedRef.current) return;
        setJobs(fetchedJobs || []);
        if (fetchedUsers && fetchedUsers.length > 0) {
          setUsersList(fetchedUsers);
        }
      } catch (err) {
        console.error("Lỗi khi tải dữ liệu bảng xếp hạng:", err);
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [propUsers],
  );

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  useEffect(() => {
    if (propUsers && propUsers.length > 0) {
      setUsersList(propUsers);
    }
  }, [propUsers]);

  // Đồng bộ trạng thái slide hiện tại của Carousel
  useEffect(() => {
    if (!carouselApi) return;

    const handleSelect = () => {
      setActiveSlideIndex(carouselApi.selectedScrollSnap());
    };

    handleSelect();
    carouselApi.on("select", handleSelect);
    carouselApi.on("reInit", handleSelect);

    return () => {
      carouselApi.off("select", handleSelect);
      carouselApi.off("reInit", handleSelect);
    };
  }, [carouselApi]);

  // Lắng nghe Realtime (Supabase postgres_changes + broadcast + local custom event)
  useEffect(() => {
    const scheduleSilentRefresh = () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        void loadData(true);
      }, 220);
    };

    window.addEventListener(LEADERBOARD_WINDOW_EVENT, scheduleSilentRefresh);

    if (isSupabaseConfigured) {
      const channelName = `${LEADERBOARD_REALTIME_CHANNEL}_listener`;
      const existing = supabase
        .getChannels()
        .find(
          (ch) =>
            ch.topic === `realtime:${channelName}` || ch.topic === channelName,
        );
      if (existing) {
        void supabase.removeChannel(existing);
      }

      const channel = supabase
        .channel(channelName)
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "job_assignments" },
          scheduleSilentRefresh,
        )
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "jobs" },
          scheduleSilentRefresh,
        );

      const broadcastChannelName = LEADERBOARD_REALTIME_CHANNEL;
      const existingBroadcast = supabase
        .getChannels()
        .find(
          (ch) =>
            ch.topic === `realtime:${broadcastChannelName}` ||
            ch.topic === broadcastChannelName,
        );
      if (existingBroadcast) {
        void supabase.removeChannel(existingBroadcast);
      }

      const broadcastChannel = supabase
        .channel(broadcastChannelName)
        .on(
          "broadcast",
          { event: LEADERBOARD_UPDATED_EVENT },
          scheduleSilentRefresh,
        );

      channel.subscribe();
      broadcastChannel.subscribe();

      return () => {
        window.removeEventListener(
          LEADERBOARD_WINDOW_EVENT,
          scheduleSilentRefresh,
        );
        if (debounceTimerRef.current) {
          clearTimeout(debounceTimerRef.current);
        }
        void supabase.removeChannel(channel);
        void supabase.removeChannel(broadcastChannel);
      };
    }

    return () => {
      window.removeEventListener(
        LEADERBOARD_WINDOW_EVENT,
        scheduleSilentRefresh,
      );
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [loadData]);

  const usersMap = useMemo(() => {
    const map = new Map<string, User>();
    usersList.forEach((u) => {
      map.set(u.id, u);
    });
    return map;
  }, [usersList]);

  // --- Dữ liệu cho Carousel 2 Multiple Bar Chart (So sánh Tháng đang chọn với Tháng trước) ---
  const prevPeriod = useMemo(
    () => getPreviousPeriod(selectedMonth, selectedYear),
    [selectedMonth, selectedYear],
  );

  // Dữ liệu mẫu Khối Kỹ Thuật (chỉ tạo trên bộ nhớ giao diện để xem thử, không ghi vào DB)
  const effectiveJobs = useMemo(() => {
    const mockMembers = SAMPLE_TECHNICAL_MEMBERS.map((sample) => {
      const avatarUrl = makeSampleAvatarSvg(
        getInitials(sample.name),
        sample.bg,
      );
      const userObj: User = {
        id: sample.id,
        name: sample.name,
        email: sample.email,
        role: "EMPLOYEE",
        department: "TECHNICAL",
        baseSalary: 0,
        avatarUrl,
        active: true,
        isActive: true,
      };
      return {
        ...sample,
        userObj,
      };
    });

    const curPrefix = `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`;
    const prvPrefix = `${prevPeriod.year}-${String(prevPeriod.month).padStart(2, "0")}`;
    const generatedJobs: Job[] = [];

    const maxCur = Math.max(...mockMembers.map((m) => m.currentMonth));
    for (let i = 0; i < maxCur; i++) {
      const dayStr = String((i % 25) + 1).padStart(2, "0");
      const jobId = `sample-tech-cur-${i + 1}`;
      generatedJobs.push({
        id: jobId,
        date: `${curPrefix}-${dayStr}`,
        title: `Sự kiện Media Kỹ Thuật #${i + 1} (Mẫu)`,
        location: "Hội trường A - Cơ sở chính UTH",
        shiftTime: "08:00 - 11:30",
        level: i % 2 === 0 ? "LEVEL_1" : "LEVEL_2",
        department: "TECHNICAL",
        status: "COMPLETED",
        isActive: true,
        assignments: mockMembers
          .filter((m) => m.currentMonth > i)
          .map((m) => ({
            id: `${jobId}-${m.userObj.id}`,
            jobId,
            userId: m.userObj.id,
            user: m.userObj,
            role: "TECHNICAL",
            roleTitle: m.roleTitle,
            dailyPay: 300000,
            status: "APPROVED",
            isActive: true,
          })),
        deviceAssignments: [],
      });
    }

    const maxPrv = Math.max(...mockMembers.map((m) => m.prevMonth));
    for (let i = 0; i < maxPrv; i++) {
      const dayStr = String((i % 25) + 1).padStart(2, "0");
      const jobId = `sample-tech-prv-${i + 1}`;
      generatedJobs.push({
        id: jobId,
        date: `${prvPrefix}-${dayStr}`,
        title: `Sự kiện Media Tháng Trước #${i + 1} (Mẫu)`,
        location: "Cơ sở 1 - UTH",
        shiftTime: "13:30 - 17:00",
        level: "LEVEL_1",
        department: "TECHNICAL",
        status: "COMPLETED",
        isActive: true,
        assignments: mockMembers
          .filter((m) => m.prevMonth > i)
          .map((m) => ({
            id: `${jobId}-${m.userObj.id}`,
            jobId,
            userId: m.userObj.id,
            user: m.userObj,
            role: "TECHNICAL",
            roleTitle: m.roleTitle,
            dailyPay: 300000,
            status: "APPROVED",
            isActive: true,
          })),
        deviceAssignments: [],
      });
    }

    return [...jobs, ...generatedJobs];
  }, [jobs, usersList, selectedMonth, selectedYear, prevPeriod]);

  const currentPeriodLabel = `Tháng ${String(selectedMonth).padStart(2, "0")}/${selectedYear}`;
  const prevPeriodLabel = `Tháng ${String(prevPeriod.month).padStart(2, "0")}/${prevPeriod.year}`;

  const slidesData = useMemo(() => {
    const curJobs = effectiveJobs.filter((j) => {
      if (!j.date) return false;
      const d = dayjs(j.date);
      return (
        d.isValid() &&
        d.month() + 1 === selectedMonth &&
        d.year() === selectedYear
      );
    });

    const prvJobs = effectiveJobs.filter((j) => {
      if (!j.date) return false;
      const d = dayjs(j.date);
      return (
        d.isValid() &&
        d.month() + 1 === prevPeriod.month &&
        d.year() === prevPeriod.year
      );
    });

    const resolveAssignmentSpec = (role?: string, roleTitle?: string) => {
      const primary = normalizeSpecCode(role);
      if (primary !== "OTHER") return primary;
      return normalizeSpecCode(roleTitle);
    };

    return CAROUSEL_BLOCKS.map((block) => {
      const statsMap = new Map<
        string,
        {
          userId: string;
          name: string;
          avatarUrl?: string;
          currentMonth: number;
          prevMonth: number;
        }
      >();

      const ensureMemberEntry = (userId: string, fallbackUser?: User) => {
        let entry = statsMap.get(userId);
        if (!entry) {
          const u = fallbackUser || usersMap.get(userId);
          entry = {
            userId,
            name: u?.name || "Thành viên",
            avatarUrl: u?.avatarUrl,
            currentMonth: 0,
            prevMonth: 0,
          };
          statsMap.set(userId, entry);
        }
        return entry;
      };

      curJobs.forEach((job) => {
        (job.assignments || []).forEach((a) => {
          if (!a || !a.userId || a.isActive === false) return;
          if (a.status !== "APPROVED") return;
          const spec = resolveAssignmentSpec(a.role, a.roleTitle);
          if (spec !== block.specCode) return;
          const entry = ensureMemberEntry(a.userId, a.user);
          entry.currentMonth += 1;
        });
      });

      prvJobs.forEach((job) => {
        (job.assignments || []).forEach((a) => {
          if (!a || !a.userId || a.isActive === false) return;
          if (a.status !== "APPROVED") return;
          const spec = resolveAssignmentSpec(a.role, a.roleTitle);
          if (spec !== block.specCode) return;
          const entry = ensureMemberEntry(a.userId, a.user);
          entry.prevMonth += 1;
        });
      });

      usersList.forEach((u) => {
        if (u.isActive === false || u.role === "SUPER_ADMIN") return;
        const belongsToBlock =
          userHasDepartment(u.department, block.specCode) ||
          parseUserDepartments(u.department).some(
            (dept) => normalizeSpecCode(dept) === block.specCode,
          );
        if (belongsToBlock && !statsMap.has(u.id)) {
          statsMap.set(u.id, {
            userId: u.id,
            name: u.name,
            avatarUrl: u.avatarUrl,
            currentMonth: 0,
            prevMonth: 0,
          });
        }
      });

      const sortedTop10: LeaderboardChartDatum[] = Array.from(statsMap.values())
        .sort((a, b) => {
          if (b.currentMonth !== a.currentMonth) {
            return b.currentMonth - a.currentMonth;
          }
          if (b.prevMonth !== a.prevMonth) {
            return b.prevMonth - a.prevMonth;
          }
          return a.name.localeCompare(b.name, "vi");
        })
        .slice(0, 10)
        .map((item, idx) => ({
          userId: item.userId,
          name: item.name,
          shortName: getCompactMemberName(item.name),
          avatarUrl: item.avatarUrl,
          initials: getInitials(item.name),
          rank: idx + 1,
          currentMonth: item.currentMonth,
          prevMonth: item.prevMonth,
        }));

      const totalCurrent = Array.from(statsMap.values()).reduce(
        (sum, r) => sum + r.currentMonth,
        0,
      );
      const totalPrev = Array.from(statsMap.values()).reduce(
        (sum, r) => sum + r.prevMonth,
        0,
      );

      let trendDiffPercent: number | null = null;
      if (totalPrev > 0) {
        trendDiffPercent =
          Math.round(((totalCurrent - totalPrev) / totalPrev) * 1000) / 10;
      }

      const chartConfig = {
        currentMonth: {
          label: `${currentPeriodLabel} (Tháng chọn)`,
          color: block.currentVar,
        },
        prevMonth: {
          label: `${prevPeriodLabel} (Tháng trước)`,
          color: block.prevVar,
        },
      } satisfies ChartConfig;

      return {
        ...block,
        data: sortedTop10,
        totalCurrent,
        totalPrev,
        trendDiffPercent,
        chartConfig,
      };
    });
  }, [
    effectiveJobs,
    selectedMonth,
    selectedYear,
    prevPeriod,
    usersList,
    usersMap,
    currentPeriodLabel,
    prevPeriodLabel,
  ]);

  // --- Dữ liệu cho Bảng danh sách chi tiết & Bục Vinh Danh phía dưới ---
  const filteredJobs = useMemo(() => {
    return effectiveJobs.filter((job) => {
      if (!job.date) return false;
      const jobDate = dayjs(job.date);
      if (!jobDate.isValid()) return false;

      if (timeRangeType === "MONTH") {
        return (
          jobDate.month() + 1 === selectedMonth &&
          jobDate.year() === selectedYear
        );
      }
      if (timeRangeType === "YEAR") {
        return jobDate.year() === selectedYear;
      }
      return true;
    });
  }, [effectiveJobs, timeRangeType, selectedMonth, selectedYear]);

  const aggregatedStats = useMemo(() => {
    const map = new Map<string, SpecLeaderboardRow>();

    filteredJobs.forEach((job) => {
      const jobDevices = job.deviceAssignments || [];

      (job.assignments || []).forEach((assignment) => {
        if (!assignment || !assignment.userId || assignment.isActive === false)
          return;

        const specCode = normalizeSpecCode(assignment.role);
        const key = `${assignment.userId}__${specCode}`;

        const existing = map.get(key);
        const userObj = assignment.user || usersMap.get(assignment.userId);
        const name = userObj?.name || "Thành viên";
        const email = userObj?.email || "";
        const department = userObj?.department || "";
        const avatarUrl = userObj?.avatarUrl;

        const isApproved = assignment.status === "APPROVED";
        const isPending = assignment.status === "PENDING";
        const isRejected = assignment.status === "REJECTED";

        const hasPersonalDevice = checkUserUsesPersonalDevice(
          assignment.userId,
          jobDevices,
        );
        const pay = isApproved ? Number(assignment.dailyPay) || 0 : 0;

        const jobEntry = {
          jobId: job.id,
          jobTitle: job.title,
          jobDate: job.date,
          shiftTime: job.shiftTime,
          location: job.location,
          level: job.level,
          role: assignment.role,
          roleTitle: assignment.roleTitle,
          status: assignment.status,
          dailyPay: Number(assignment.dailyPay) || 0,
          hasPersonalDevice,
        };

        if (!existing) {
          map.set(key, {
            userId: assignment.userId,
            user: userObj,
            name,
            email,
            avatarUrl,
            department,
            specCode,
            specName: SPEC_CONFIG[specCode]?.name || specCode,
            completedJobs: isApproved ? 1 : 0,
            pendingJobs: isPending ? 1 : 0,
            rejectedJobs: isRejected ? 1 : 0,
            totalJobs: isRejected ? 0 : 1,
            completionRate: isApproved ? 100 : 0,
            totalEarnings: pay,
            personalDeviceCount: isApproved && hasPersonalDevice ? 1 : 0,
            honorTitle: "",
            honorBadgeColor: "default",
            jobsList: [jobEntry],
          });
        } else {
          if (isApproved) {
            existing.completedJobs += 1;
            existing.totalEarnings += pay;
            if (hasPersonalDevice) {
              existing.personalDeviceCount += 1;
            }
          } else if (isPending) {
            existing.pendingJobs += 1;
          } else if (isRejected) {
            existing.rejectedJobs += 1;
          }

          if (!isRejected) {
            existing.totalJobs += 1;
          }
          existing.completionRate =
            existing.totalJobs > 0
              ? Math.round((existing.completedJobs / existing.totalJobs) * 100)
              : 0;
          existing.jobsList.push(jobEntry);
        }
      });
    });

    return Array.from(map.values());
  }, [filteredJobs, usersMap]);

  const displayedRows = useMemo(() => {
    let rows = aggregatedStats;

    if (selectedSpec !== "ALL") {
      rows = rows.filter((r) => r.specCode === selectedSpec);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.email.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q),
      );
    }

    rows = [...rows].sort((a, b) => {
      if (sortMetric === "COMPLETED_JOBS") {
        if (b.completedJobs !== a.completedJobs) {
          return b.completedJobs - a.completedJobs;
        }
        return b.completionRate - a.completionRate;
      }
      if (sortMetric === "TOTAL_JOBS") {
        if (b.totalJobs !== a.totalJobs) {
          return b.totalJobs - a.totalJobs;
        }
        return b.completedJobs - a.completedJobs;
      }
      if (sortMetric === "COMPLETION_RATE") {
        if (b.completionRate !== a.completionRate) {
          return b.completionRate - a.completionRate;
        }
        return b.completedJobs - a.completedJobs;
      }
      if (sortMetric === "EARNINGS") {
        return b.totalEarnings - a.totalEarnings;
      }
      return 0;
    });

    return rows.map((row, index) => {
      const rank = index + 1;
      const honor = getHonorTitle(
        rank,
        row.specCode,
        row.completedJobs,
        row.completionRate,
      );
      return {
        ...row,
        honorTitle: honor.title,
        honorBadgeColor: honor.color,
      };
    });
  }, [aggregatedStats, selectedSpec, searchQuery, sortMetric]);

  const departmentMvps = useMemo(() => {
    const specs = ["TECHNICAL", "CONTENT", "LOGISTICS"];
    const result: Record<string, SpecLeaderboardRow | null> = {};

    specs.forEach((specKey) => {
      const rowsForSpec = aggregatedStats
        .filter((r) => r.specCode === specKey && r.completedJobs > 0)
        .sort(
          (a, b) =>
            b.completedJobs - a.completedJobs ||
            b.completionRate - a.completionRate,
        );

      if (rowsForSpec.length > 0) {
        const top = rowsForSpec[0];
        result[specKey] = {
          ...top,
          honorTitle: SPEC_CONFIG[specKey]?.titleMvp || "Quán Quân Tác Nghiệp",
          honorBadgeColor: "gold",
        };
      } else {
        result[specKey] = null;
      }
    });

    return result;
  }, [aggregatedStats]);

  const podiumTop3 = useMemo(() => {
    return displayedRows.slice(0, 3);
  }, [displayedRows]);

  const columns = useMemo(() => {
    const baseCols: any[] = [
      {
        title: "Hạng",
        key: "rank",
        width: 75,
        align: "center" as const,
        render: (_: any, __: any, index: number) => {
          const rank = index + 1;
          if (rank === 1) {
            return (
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center justify-center size-8 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-500 text-white font-black text-sm shadow-md border-2 border-amber-200">
                  1
                </span>
              </div>
            );
          }
          if (rank === 2) {
            return (
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center justify-center size-8 rounded-full bg-gradient-to-br from-slate-200 via-slate-300 to-gray-400 text-slate-800 font-black text-sm shadow border border-slate-300">
                  2
                </span>
              </div>
            );
          }
          if (rank === 3) {
            return (
              <div className="flex items-center justify-center">
                <span className="inline-flex items-center justify-center size-8 rounded-full bg-gradient-to-br from-amber-700 via-amber-600 to-amber-800 text-white font-black text-sm shadow border border-amber-500">
                  3
                </span>
              </div>
            );
          }
          return (
            <span className="inline-flex items-center justify-center size-7 rounded-full bg-slate-100 text-slate-600 font-bold text-xs">
              #{rank}
            </span>
          );
        },
      },
      {
        title: "Thành viên / Nhân sự",
        key: "user",
        render: (_: any, record: SpecLeaderboardRow) => (
          <div className="flex items-center gap-3">
            <UserAvatar
              src={record.avatarUrl}
              name={record.name}
              className="size-10 border border-slate-200 shadow-sm shrink-0"
            />
            <div>
              <div className="font-bold text-slate-900 hover:text-emerald-700 transition-colors flex items-center gap-2">
                <span>{record.name}</span>
                {record.user?.role === "SUPER_ADMIN" && (
                  <Badge variant="teal" className="text-[10px] py-0 px-2">
                    Thống Trị
                  </Badge>
                )}
                {record.user?.role === "ADMIN" && (
                  <Badge variant="error" className="text-[10px] py-0 px-2">
                    Admin
                  </Badge>
                )}
              </div>
              <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                <span>{record.email || "Chưa cập nhật email"}</span>
                {record.department && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-600 font-medium">
                      {record.department}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        ),
      },
      {
        title: "Chuyên môn",
        dataIndex: "specName",
        key: "specName",
        width: 170,
        render: (_: any, record: SpecLeaderboardRow) => {
          const spec = SPEC_CONFIG[record.specCode] || SPEC_CONFIG.OTHER;
          const specVariant =
            record.specCode === "TECHNICAL"
              ? "info"
              : record.specCode === "CONTENT"
                ? "purple"
                : record.specCode === "LOGISTICS"
                  ? "success"
                  : "neutral";
          return (
            <Badge variant={specVariant} className="py-0.5 px-2.5">
              {spec.icon}
              <span>{spec.name}</span>
            </Badge>
          );
        },
      },
      {
        title: "Số Job hoàn thành",
        dataIndex: "completedJobs",
        key: "completedJobs",
        width: 160,
        align: "center" as const,
        sorter: (a: SpecLeaderboardRow, b: SpecLeaderboardRow) =>
          a.completedJobs - b.completedJobs,
        render: (val: number, record: SpecLeaderboardRow) => (
          <div className="flex flex-col items-center">
            <span className="inline-flex items-center gap-1 text-base font-black text-emerald-600">
              <CheckCircle2 className="size-3.5 text-emerald-500" />
              {val}{" "}
              <span className="text-xs font-normal text-slate-500">
                / {record.totalJobs} Job
              </span>
            </span>
            <span className="text-[11px] text-slate-500">
              {record.pendingJobs > 0 && `(Đang làm: ${record.pendingJobs})`}
            </span>
          </div>
        ),
      },
      {
        title: "Tỷ lệ hoàn thành",
        dataIndex: "completionRate",
        key: "completionRate",
        width: 150,
        align: "center" as const,
        sorter: (a: SpecLeaderboardRow, b: SpecLeaderboardRow) =>
          a.completionRate - b.completionRate,
        render: (rate: number) => {
          let indicatorColor = "bg-emerald-500";
          if (rate < 60) indicatorColor = "bg-amber-500";
          if (rate < 40) indicatorColor = "bg-rose-500";

          return (
            <div className="w-28 mx-auto flex items-center gap-2">
              <Progress
                value={rate}
                indicatorClassName={indicatorColor}
                className="flex-1"
              />
              <span className="text-xs font-bold text-slate-700 tabular-nums">
                {rate}%
              </span>
            </div>
          );
        },
      },
      {
        title: "Thiết bị cá nhân (+15%)",
        dataIndex: "personalDeviceCount",
        key: "personalDeviceCount",
        width: 155,
        align: "center" as const,
        render: (count: number) => {
          if (!count || count <= 0) {
            return <span className="text-xs text-slate-400">-</span>;
          }
          return (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span className="inline-flex">
                    <Badge variant="cyan" className="font-semibold">
                      <Laptop className="size-3" />
                      <span>{count} Job (+15%)</span>
                    </Badge>
                  </span>
                }
              />
              <TooltipContent>
                Đã sử dụng thiết bị cá nhân trong {count} Job
              </TooltipContent>
            </Tooltip>
          );
        },
      },
    ];

    if (!isEmployee) {
      baseCols.push({
        title: "Tổng thù lao chuyên môn",
        dataIndex: "totalEarnings",
        key: "totalEarnings",
        width: 175,
        align: "right" as const,
        sorter: (a: SpecLeaderboardRow, b: SpecLeaderboardRow) =>
          a.totalEarnings - b.totalEarnings,
        render: (val: number) => (
          <div className="text-right">
            <span className="font-bold text-slate-900 text-sm">
              {Number(val || 0).toLocaleString("vi-VN")}
            </span>
            <span className="text-xs text-slate-500 ml-1">₫</span>
          </div>
        ),
      });
    }

    baseCols.push(
      {
        title: "Danh hiệu vinh danh",
        key: "honorTitle",
        width: 180,
        render: (_: any, record: SpecLeaderboardRow) => (
          <Badge
            variant={mapColorToBadgeVariant(record.honorBadgeColor)}
            className="font-semibold"
          >
            {record.honorTitle.includes("Vàng") ||
            record.honorTitle.includes("Quán Quân") ? (
              <Crown className="size-3" />
            ) : (
              <Flame className="size-3" />
            )}
            <span>{record.honorTitle}</span>
          </Badge>
        ),
      },
      {
        title: "Thao tác",
        key: "action",
        width: 100,
        align: "center" as const,
        render: (_: any, record: SpecLeaderboardRow) => (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSelectedDetail(record);
              setDetailModalOpen(true);
            }}
            className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 font-medium"
          >
            <Eye data-icon="inline-start" />
            Chi tiết
          </Button>
        ),
      },
    );

    return baseCols;
  }, [isEmployee]);

  const renderMobileOlympicPodium = () => {
    if (podiumTop3.length === 0) return null;
    const first = podiumTop3[0];
    const second = podiumTop3[1];
    const third = podiumTop3[2];

    return (
      <div className="rounded-2xl border border-solid border-amber-200/80 bg-gradient-to-b from-amber-50/60 via-white to-white p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-800 bg-amber-100/80 border border-solid border-amber-200 px-2.5 py-0.5 rounded-full">
            <Crown className="size-3 text-amber-600" />
            <span>BỤC VINH QUANG TOP 3</span>
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            Bấm thẻ xem chi tiết
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 items-end pt-2">
          {/* Hạng 2 - Bên trái */}
          <div>
            {second ? (
              <div
                onClick={() => {
                  setSelectedDetail(second);
                  setDetailModalOpen(true);
                }}
                className="cursor-pointer rounded-xl border border-solid border-slate-300 bg-gradient-to-t from-slate-100/90 via-white to-white p-2 text-center shadow-2xs active:scale-98 transition-transform"
              >
                <div className="relative inline-block">
                  <UserAvatar
                    src={second.avatarUrl}
                    name={second.name}
                    className="size-11 mx-auto border-2 border-solid border-slate-300 shadow-xs"
                  />
                  <span className="absolute -bottom-1 -right-1 inline-flex size-5 items-center justify-center rounded-full bg-slate-300 text-slate-800 text-[10px] font-black border border-solid border-white">
                    2
                  </span>
                </div>
                <div className="font-bold text-slate-900 text-[11px] leading-tight truncate mt-2">
                  {getCompactMemberName(second.name)}
                </div>
                <div className="text-xs font-extrabold text-slate-700 mt-1 tabular-nums">
                  {second.completedJobs}{" "}
                  <span className="text-[10px] font-normal text-slate-500">
                    Job
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 tabular-nums">
                  {second.completionRate}%
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 p-2 text-center text-[10px] text-slate-300 py-6">
                #2
              </div>
            )}
          </div>

          {/* Hạng 1 - Chính giữa cao hơn */}
          <div className="-mt-3">
            {first && (
              <div
                onClick={() => {
                  setSelectedDetail(first);
                  setDetailModalOpen(true);
                }}
                className="cursor-pointer rounded-xl border-2 border-solid border-amber-400 bg-gradient-to-t from-amber-100/90 via-amber-50/40 to-white p-2.5 pb-3.5 text-center shadow-sm active:scale-98 transition-transform relative"
              >
                <div className="relative inline-block mt-0.5">
                  <UserAvatar
                    src={first.avatarUrl}
                    name={first.name}
                    className="size-13 mx-auto border-2 border-solid border-amber-400 ring-2 ring-amber-200/80 shadow-xs"
                  />
                  <span className="absolute -top-2 -right-1.5 inline-flex size-5 items-center justify-center rounded-full bg-amber-400 text-white border border-solid border-white shadow-xs">
                    <Crown className="size-3" />
                  </span>
                  <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 inline-flex h-4 px-1.5 items-center justify-center rounded-full bg-amber-500 text-white text-[9px] font-black border border-solid border-white">
                    #1
                  </span>
                </div>
                <div className="font-extrabold text-slate-950 text-xs leading-tight truncate mt-2.5">
                  {getCompactMemberName(first.name)}
                </div>
                <div className="text-sm font-black text-emerald-700 mt-1 tabular-nums">
                  {first.completedJobs}{" "}
                  <span className="text-[10px] font-semibold text-slate-500">
                    Job
                  </span>
                </div>
                <div className="text-[10px] font-semibold text-amber-800 tabular-nums">
                  {first.completionRate}% hoàn thành
                </div>
              </div>
            )}
          </div>

          {/* Hạng 3 - Bên phải */}
          <div>
            {third ? (
              <div
                onClick={() => {
                  setSelectedDetail(third);
                  setDetailModalOpen(true);
                }}
                className="cursor-pointer rounded-xl border border-solid border-amber-600/40 bg-gradient-to-t from-orange-100/60 via-white to-white p-2 text-center shadow-2xs active:scale-98 transition-transform"
              >
                <div className="relative inline-block">
                  <UserAvatar
                    src={third.avatarUrl}
                    name={third.name}
                    className="size-11 mx-auto border-2 border-solid border-amber-600/50 shadow-xs"
                  />
                  <span className="absolute -bottom-1 -right-1 inline-flex size-5 items-center justify-center rounded-full bg-amber-700 text-white text-[10px] font-black border border-solid border-white">
                    3
                  </span>
                </div>
                <div className="font-bold text-slate-900 text-[11px] leading-tight truncate mt-2">
                  {getCompactMemberName(third.name)}
                </div>
                <div className="text-xs font-extrabold text-slate-700 mt-1 tabular-nums">
                  {third.completedJobs}{" "}
                  <span className="text-[10px] font-normal text-slate-500">
                    Job
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 tabular-nums">
                  {third.completionRate}%
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 p-2 text-center text-[10px] text-slate-300 py-6">
                #3
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full flex flex-col gap-3 sm:gap-3.5">
      {/* Thanh chuyển khối nhanh */}
      <div className="flex items-center justify-between gap-2 bg-white px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border border-solid border-slate-200 shadow-xs">
        {/* Segmented pills gọn trên Mobile */}
        <div className="grid grid-cols-3 sm:hidden flex-1 gap-1 bg-slate-100 p-1 rounded-lg">
          {CAROUSEL_BLOCKS.map((b, idx) => {
            const active = activeSlideIndex === idx;
            return (
              <button
                key={b.specCode}
                type="button"
                onClick={() => {
                  carouselApi?.scrollTo(idx);
                  autoplayPlugin.current.reset();
                }}
                className={`h-7 rounded-md text-[11px] font-bold transition-all cursor-pointer border-0 truncate px-1 ${
                  active
                    ? "bg-[#007a73] text-white shadow-xs"
                    : "bg-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                {b.shortLabel.replace("Khối ", "")}
              </button>
            );
          })}
        </div>

        {/* ButtonGroup trên Desktop */}
        <div className="hidden sm:flex flex-wrap items-center gap-2.5">
          <ButtonGroup>
            {CAROUSEL_BLOCKS.map((b, idx) => (
              <Button
                key={b.specCode}
                size="sm"
                variant={activeSlideIndex === idx ? "default" : "outline"}
                onClick={() => {
                  carouselApi?.scrollTo(idx);
                  autoplayPlugin.current.reset();
                }}
                className="h-8 text-xs font-semibold"
              >
                {b.shortLabel}
              </Button>
            ))}
          </ButtonGroup>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-2 text-xs bg-slate-50 px-3 py-1.5 rounded-lg border border-solid border-slate-200 text-slate-600 font-medium">
            <span>
              Tổng Job:{" "}
              <strong className="text-slate-900 tabular-nums">
                {filteredJobs.length}
              </strong>
            </span>
            <span className="text-slate-300">•</span>
            <span>
              Nhân sự tác nghiệp:{" "}
              <strong className="text-emerald-700 tabular-nums">
                {displayedRows.length}
              </strong>
            </span>
          </div>

          <Button
            variant="outline"
            onClick={() => void loadData(true)}
            size="sm"
            className="text-xs font-semibold h-8 px-2.5 sm:px-3 border border-solid border-slate-200"
            title="Làm mới dữ liệu"
          >
            <RefreshCw
              data-icon="inline-start"
              className={loading || refreshing ? "animate-spin" : undefined}
            />
            <span className="hidden sm:inline">Làm mới</span>
          </Button>
        </div>
      </div>

      {/* PHẦN 1: Carousel lồng 3 Multiple Bar Chart (Mobile tự thu gọn Top 5, Desktop Top 10) */}
      <div className="w-full">
        <Carousel
          setApi={setCarouselApi}
          plugins={[autoplayPlugin.current]}
          opts={{
            align: "start",
            loop: true,
          }}
          className="w-full"
        >
          <CarouselContent>
            {slidesData.map((slide) => {
              const chartRows = isMobile ? slide.data.slice(0, 5) : slide.data;
              const leader =
                slide.data[0] &&
                (slide.data[0].currentMonth > 0 || slide.data[0].prevMonth > 0)
                  ? slide.data[0]
                  : null;

              return (
                <CarouselItem key={slide.specCode}>
                  <Card className="border border-solid border-slate-200 shadow-xs">
                    <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-3.5 sm:px-5 pt-3.5 sm:pt-5 pb-1.5 sm:pb-2">
                      <div className="flex flex-col gap-0.5 sm:gap-1 min-w-0">
                        <CardTitle className="flex items-center gap-2 text-sm sm:text-lg">
                          {slide.icon}
                          <span className="truncate">{slide.title}</span>
                        </CardTitle>
                        <CardDescription className="text-[11px] sm:text-xs truncate">
                          {currentPeriodLabel} so với {prevPeriodLabel}
                          <span className="hidden sm:inline">
                            {" "}
                            · {slide.subtitle}
                          </span>
                        </CardDescription>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                        {leader && (
                          <Badge
                            variant="gold"
                            className="gap-1 py-0.5 sm:py-1 px-2 sm:px-2.5 text-[11px] sm:text-xs font-semibold"
                          >
                            <Crown className="size-3 text-amber-600" />
                            <span className="truncate max-w-[180px] sm:max-w-none">
                              Top 1: {leader.name} ({leader.currentMonth} Job)
                            </span>
                          </Badge>
                        )}
                        <Badge
                          variant="secondary"
                          className="py-0.5 sm:py-1 px-2 sm:px-2.5 text-[11px] sm:text-xs font-semibold"
                        >
                          Top {chartRows.length}
                        </Badge>
                      </div>
                    </CardHeader>

                    <CardContent className="px-2 sm:px-5 pb-3 sm:pb-4 pt-1 sm:pt-2">
                      {loading ? (
                        <div className="h-[260px] sm:h-[380px] flex flex-col items-center justify-center gap-2 text-muted-foreground">
                          <Spinner className="size-6 text-[#007a73]" />
                          <span className="text-xs font-medium">
                            Đang tải dữ liệu biểu đồ xếp hạng...
                          </span>
                        </div>
                      ) : chartRows.length === 0 ? (
                        <Empty className="h-[240px] sm:h-[340px]">
                          <EmptyHeader>
                            <EmptyMedia variant="icon">
                              <Trophy />
                            </EmptyMedia>
                            <EmptyTitle>
                              Chưa có dữ liệu nhân sự trong khối này
                            </EmptyTitle>
                            <EmptyDescription>
                              Khi có thành viên thuộc{" "}
                              {slide.title.toLowerCase()} hoàn thành Job, cột
                              xếp hạng sẽ tự động hiển thị tại đây.
                            </EmptyDescription>
                          </EmptyHeader>
                        </Empty>
                      ) : (
                        <ChartContainer
                          config={slide.chartConfig}
                          className="h-[270px] sm:h-[390px] w-full aspect-auto"
                        >
                          <BarChart
                            accessibilityLayer
                            data={chartRows}
                            margin={{
                              top: isMobile ? 54 : 68,
                              right: isMobile ? 6 : 16,
                              left: isMobile ? 6 : 16,
                              bottom: isMobile ? 20 : 28,
                            }}
                            barGap={isMobile ? 4 : 6}
                            barCategoryGap={isMobile ? "18%" : "22%"}
                          >
                            <XAxis
                              dataKey="name"
                              tickLine={false}
                              axisLine={false}
                              tick={false}
                              height={20}
                            />
                            <YAxis
                              hide
                              allowDecimals={false}
                              domain={[
                                0,
                                (dataMax: number) => Math.max(dataMax + 1, 4),
                              ]}
                            />
                            <ChartTooltip
                              cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
                              content={
                                <ChartTooltipContent
                                  indicator="dashed"
                                  labelFormatter={(_label, payload) => {
                                    const row = payload?.[0]?.payload as
                                      LeaderboardChartDatum | undefined;
                                    if (!row) return _label;
                                    return `#${row.rank} · ${row.name}`;
                                  }}
                                />
                              }
                            />
                            <ChartLegend content={<ChartLegendContent />} />
                            <Bar
                              dataKey="currentMonth"
                              fill="var(--color-currentMonth)"
                              radius={4}
                              maxBarSize={isMobile ? 22 : 36}
                              shape={(props: any) => (
                                <LeaderboardBarShape
                                  {...props}
                                  barType="current"
                                  barGap={isMobile ? 4 : 6}
                                  accentHex={slide.accentHex}
                                  compactMobile={isMobile}
                                />
                              )}
                            />
                            <Bar
                              dataKey="prevMonth"
                              fill="var(--color-prevMonth)"
                              radius={4}
                              maxBarSize={isMobile ? 22 : 36}
                              shape={(props: any) => (
                                <LeaderboardBarShape
                                  {...props}
                                  barType="previous"
                                  barGap={isMobile ? 4 : 6}
                                  accentHex={slide.accentHex}
                                  compactMobile={isMobile}
                                />
                              )}
                            />
                          </BarChart>
                        </ChartContainer>
                      )}
                    </CardContent>

                    <CardFooter className="flex-col items-start gap-1 text-xs sm:text-sm border-0 border-t border-solid border-slate-100 px-3.5 sm:px-5 py-2.5 sm:py-3.5 bg-slate-50/40">
                      <div className="flex flex-wrap items-center gap-1.5 leading-snug font-semibold text-foreground">
                        {slide.trendDiffPercent === null ? (
                          <>
                            <span>
                              Tổng cộng {slide.totalCurrent} Job hoàn thành
                              trong {currentPeriodLabel} (so với{" "}
                              {slide.totalPrev} Job ở {prevPeriodLabel})
                            </span>
                            <TrendingUp className="size-3.5 sm:size-4 text-[#007a73]" />
                          </>
                        ) : slide.trendDiffPercent > 0 ? (
                          <>
                            <span>
                              Tăng {slide.trendDiffPercent}% số Job hoàn thành
                              trong {currentPeriodLabel} ({slide.totalCurrent}{" "}
                              vs {slide.totalPrev} Job)
                            </span>
                            <TrendingUp className="size-3.5 sm:size-4 text-emerald-600" />
                          </>
                        ) : slide.trendDiffPercent < 0 ? (
                          <>
                            <span>
                              Giảm {Math.abs(slide.trendDiffPercent)}% so với{" "}
                              {prevPeriodLabel} ({slide.totalCurrent} vs{" "}
                              {slide.totalPrev} Job)
                            </span>
                            <TrendingDown className="size-3.5 sm:size-4 text-amber-600" />
                          </>
                        ) : (
                          <>
                            <span>
                              Bằng với {prevPeriodLabel} ({slide.totalCurrent}{" "}
                              Job hoàn thành)
                            </span>
                            <Minus className="size-3.5 sm:size-4 text-muted-foreground" />
                          </>
                        )}
                      </div>
                      <div className="hidden sm:block leading-snug text-xs text-muted-foreground">
                        Hiển thị Top 10 nhân sự dẫn đầu{" "}
                        {slide.title.replace("Bảng Leo Rank ", "")} · Số bên
                        dưới cột trái là {currentPeriodLabel}, cột phải là{" "}
                        {prevPeriodLabel}
                      </div>
                    </CardFooter>
                  </Card>
                </CarouselItem>
              );
            })}
          </CarouselContent>
          <CarouselPrevious
            onClick={() => autoplayPlugin.current.reset()}
            className="hidden sm:inline-flex -left-3.5 bg-background hover:bg-muted border border-solid border-slate-300"
          />
          <CarouselNext
            onClick={() => autoplayPlugin.current.reset()}
            className="hidden sm:inline-flex -right-3.5 bg-background hover:bg-muted border border-solid border-slate-300"
          />
        </Carousel>

        <div className="flex items-center justify-center gap-2 mt-2">
          {CAROUSEL_BLOCKS.map((b, idx) => (
            <button
              key={b.specCode}
              type="button"
              onClick={() => {
                carouselApi?.scrollTo(idx);
                autoplayPlugin.current.reset();
              }}
              aria-label={`Chuyển tới ${b.title}`}
              className={`h-2 rounded-full transition-all cursor-pointer border-0 ${
                activeSlideIndex === idx
                  ? "w-7 bg-[#007a73]"
                  : "w-2 bg-slate-300 hover:bg-slate-400"
              }`}
            />
          ))}
        </div>
      </div>

      {/* PHẦN 2A: Thanh điều khiển gọn gàng dành cho Mobile (< md) */}
      <Card className="md:hidden rounded-xl border border-solid border-slate-200 shadow-xs p-3 gap-2.5">
        {/* Hàng 1: Segmented Pills chọn Chuyên môn */}
        <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1">
          {[
            { key: "ALL", label: "Tất cả" },
            { key: "TECHNICAL", label: "Kỹ Thuật" },
            { key: "CONTENT", label: "Biên Tập" },
            { key: "LOGISTICS", label: "Hậu Cần" },
          ].map((item) => {
            const active = selectedSpec === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSelectedSpec(item.key)}
                className={`h-7 rounded-lg text-[11px] font-bold transition-all cursor-pointer border-0 truncate px-1 ${
                  active
                    ? "bg-white text-[#007a73] shadow-xs"
                    : "bg-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Hàng 2: Tìm kiếm + Nút Bộ lọc + Chuyển Danh sách / Bục Vinh Danh */}
        <div className="flex items-center gap-1.5">
          <InputGroup className="h-8 flex-1 min-w-0 bg-slate-50/70 border border-solid border-slate-200">
            <InputGroupAddon align="inline-start">
              <Search className="size-3.5 text-slate-400" />
            </InputGroupAddon>
            <InputGroupInput
              placeholder="Tìm tên..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="text-xs"
            />
            {searchQuery && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  onClick={() => setSearchQuery("")}
                  aria-label="Xóa tìm kiếm"
                >
                  <X />
                </InputGroupButton>
              </InputGroupAddon>
            )}
          </InputGroup>

          <button
            type="button"
            onClick={() => setMobileFilterOpen((v) => !v)}
            className={`inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold border border-solid shrink-0 cursor-pointer transition-colors ${
              mobileFilterOpen ||
              timeRangeType !== "MONTH" ||
              sortMetric !== "COMPLETED_JOBS"
                ? "bg-teal-50 text-[#007a73] border-teal-200"
                : "bg-white text-slate-700 border-slate-200"
            }`}
          >
            <SlidersHorizontal className="size-3.5" />
            <span>Lọc</span>
          </button>

          <div className="inline-flex rounded-lg bg-slate-100 p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("TABLE")}
              className={`h-7 px-2 rounded-md text-[11px] font-bold border-0 cursor-pointer transition-all ${
                viewMode === "TABLE"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "bg-transparent text-slate-500"
              }`}
            >
              Xếp hạng
            </button>
            <button
              type="button"
              onClick={() => setViewMode("PODIUM")}
              className={`h-7 px-2 rounded-md text-[11px] font-bold border-0 cursor-pointer transition-all ${
                viewMode === "PODIUM"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "bg-transparent text-slate-500"
              }`}
            >
              MVP
            </button>
          </div>
        </div>

        {/* Ngăn lọc mở rộng trên Mobile */}
        {mobileFilterOpen && (
          <div className="pt-2 border-0 border-t border-solid border-slate-200 space-y-2">
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
              {(
                [
                  { key: "MONTH", label: "Theo Tháng" },
                  { key: "YEAR", label: "Theo Năm" },
                  { key: "ALL", label: "Toàn thời gian" },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTimeRangeType(t.key)}
                  className={`h-7 rounded-md text-[11px] font-bold border-0 cursor-pointer transition-all ${
                    timeRangeType === t.key
                      ? "bg-white text-[#007a73] shadow-2xs"
                      : "bg-transparent text-slate-600"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {timeRangeType === "MONTH" && (
                <>
                  <SelectField
                    size="sm"
                    value={selectedMonth}
                    onChange={(val) => val && setSelectedMonth(Number(val))}
                    className="h-8 w-full text-xs"
                    options={Array.from({ length: 12 }, (_, i) => ({
                      value: i + 1,
                      label: `Tháng ${i + 1}`,
                    }))}
                  />
                  <SelectField
                    size="sm"
                    value={selectedYear}
                    onChange={(val) => val && setSelectedYear(Number(val))}
                    className="h-8 w-full text-xs"
                    options={[2024, 2025, 2026, 2027].map((y) => ({
                      value: y,
                      label: `Năm ${y}`,
                    }))}
                  />
                </>
              )}

              {timeRangeType === "YEAR" && (
                <SelectField
                  size="sm"
                  value={selectedYear}
                  onChange={(val) => val && setSelectedYear(Number(val))}
                  className="h-8 w-full text-xs col-span-2"
                  options={[2024, 2025, 2026, 2027].map((y) => ({
                    value: y,
                    label: `Năm ${y}`,
                  }))}
                />
              )}

              <SelectField
                size="sm"
                value={sortMetric}
                onChange={(val) => val && setSortMetric(val as any)}
                className="h-8 w-full text-xs col-span-2"
                options={[
                  {
                    value: "COMPLETED_JOBS",
                    label: "Xếp theo: Số Job hoàn thành",
                  },
                  { value: "TOTAL_JOBS", label: "Xếp theo: Tổng Job tham gia" },
                  {
                    value: "COMPLETION_RATE",
                    label: "Xếp theo: Tỷ lệ hoàn thành",
                  },
                  ...(!isEmployee
                    ? [
                        {
                          value: "EARNINGS",
                          label: "Xếp theo: Thù lao chuyên môn",
                        },
                      ]
                    : []),
                ]}
              />
            </div>
          </div>
        )}
      </Card>

      {/* PHẦN 2B: Thanh điều khiển bộ lọc dành cho Desktop (>= md) */}
      <Card className="hidden md:block rounded-xl border border-solid border-slate-200 shadow-xs py-2 px-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <SelectField
              size="sm"
              value={selectedSpec}
              onChange={(val) => val && setSelectedSpec(String(val))}
              className="h-8 w-[155px] text-xs"
              options={[
                { value: "ALL", label: "Tất cả chuyên môn" },
                ...Object.keys(SPEC_CONFIG)
                  .filter((k) => k !== "OTHER")
                  .map((specKey) => ({
                    value: specKey,
                    label: SPEC_CONFIG[specKey].name.split("(")[0].trim(),
                  })),
              ]}
            />

            <Tabs
              value={timeRangeType}
              onValueChange={(val) => setTimeRangeType(val as any)}
            >
              <TabsList className="h-8 p-0.5">
                <TabsTrigger
                  value="MONTH"
                  className="h-7 px-2.5 text-xs font-medium"
                >
                  Tháng
                </TabsTrigger>
                <TabsTrigger
                  value="YEAR"
                  className="h-7 px-2.5 text-xs font-medium"
                >
                  Năm
                </TabsTrigger>
                <TabsTrigger
                  value="ALL"
                  className="h-7 px-2.5 text-xs font-medium"
                >
                  Tất cả
                </TabsTrigger>
              </TabsList>
            </Tabs>

            {timeRangeType === "MONTH" && (
              <div className="flex items-center gap-1">
                <SelectField
                  size="sm"
                  value={selectedMonth}
                  onChange={(val) => val && setSelectedMonth(Number(val))}
                  className="h-8 w-[92px] text-xs"
                  options={Array.from({ length: 12 }, (_, i) => ({
                    value: i + 1,
                    label: `Tháng ${i + 1}`,
                  }))}
                />
                <SelectField
                  size="sm"
                  value={selectedYear}
                  onChange={(val) => val && setSelectedYear(Number(val))}
                  className="h-8 w-[76px] text-xs"
                  options={[2024, 2025, 2026, 2027].map((y) => ({
                    value: y,
                    label: String(y),
                  }))}
                />
              </div>
            )}

            {timeRangeType === "YEAR" && (
              <SelectField
                size="sm"
                value={selectedYear}
                onChange={(val) => val && setSelectedYear(Number(val))}
                className="h-8 w-[94px] text-xs"
                options={[2024, 2025, 2026, 2027].map((y) => ({
                  value: y,
                  label: `Năm ${y}`,
                }))}
              />
            )}

            <SelectField
              size="sm"
              value={sortMetric}
              onChange={(val) => val && setSortMetric(val as any)}
              className="h-8 w-[155px] text-xs"
              options={[
                { value: "COMPLETED_JOBS", label: "Số Job hoàn thành" },
                { value: "TOTAL_JOBS", label: "Tổng Job tham gia" },
                { value: "COMPLETION_RATE", label: "Tỷ lệ hoàn thành" },
                ...(!isEmployee
                  ? [{ value: "EARNINGS", label: "Thù lao chuyên môn" }]
                  : []),
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <InputGroup className="h-8 w-[170px] bg-background">
              <InputGroupAddon align="inline-start">
                <Search className="size-3.5 text-muted-foreground" />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Tìm tên, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="text-xs"
              />
              {searchQuery && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton
                    size="icon-xs"
                    onClick={() => setSearchQuery("")}
                    aria-label="Xóa tìm kiếm"
                  >
                    <X />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>

            <Tabs
              value={viewMode}
              onValueChange={(val) => setViewMode(val as any)}
            >
              <TabsList className="h-8 p-0.5">
                <TabsTrigger
                  value="TABLE"
                  className="h-7 px-2.5 text-xs font-semibold"
                >
                  Bảng
                </TabsTrigger>
                <TabsTrigger
                  value="PODIUM"
                  className="h-7 px-2.5 text-xs font-semibold"
                >
                  Bục Vinh Danh
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>
      </Card>

      {/* Chế độ Xếp hạng / Bảng chi tiết */}
      {viewMode === "TABLE" && (
        <>
          {/* MOBILE (< md): Bục Top 3 Olympic ngang 3 cột + Danh sách thẻ xếp hạng */}
          <div className="md:hidden space-y-3">
            {!searchQuery && renderMobileOlympicPodium()}

            {loading ? (
              <Card className="rounded-xl border border-solid border-slate-200 p-8 flex flex-col items-center justify-center gap-2">
                <Spinner className="size-6 text-[#007a73]" />
                <span className="text-xs font-medium text-slate-500">
                  Đang tải bảng leo rank...
                </span>
              </Card>
            ) : displayedRows.length === 0 ? (
              <Card className="rounded-xl border border-solid border-slate-200 p-6">
                <Empty className="border-0 py-4">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Trophy />
                    </EmptyMedia>
                    <EmptyTitle>Không tìm thấy dữ liệu xếp hạng</EmptyTitle>
                    <EmptyDescription>
                      Thử thay đổi bộ lọc thời gian hoặc chuyên môn.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              </Card>
            ) : (
              <div className="space-y-2">
                {displayedRows.map((record, index) => {
                  const rank = index + 1;
                  const specVariant =
                    record.specCode === "TECHNICAL"
                      ? "info"
                      : record.specCode === "CONTENT"
                        ? "purple"
                        : record.specCode === "LOGISTICS"
                          ? "success"
                          : "neutral";
                  const shortSpecLabel = (
                    SPEC_CONFIG[record.specCode]?.name || record.specName
                  )
                    .split("(")[0]
                    .replace("Khối ", "")
                    .trim();

                  return (
                    <div
                      key={`${record.userId}__${record.specCode}`}
                      onClick={() => {
                        setSelectedDetail(record);
                        setDetailModalOpen(true);
                      }}
                      className={`cursor-pointer rounded-xl bg-white border border-solid p-3 shadow-xs active:scale-99 transition-all flex items-center gap-2.5 ${
                        rank === 1
                          ? "border-amber-300 bg-amber-50/20"
                          : "border-slate-200 hover:border-[#007a73]/50"
                      }`}
                    >
                      {/* Huy hiệu thứ hạng */}
                      <div className="shrink-0">
                        {rank === 1 ? (
                          <span className="inline-flex size-7 items-center justify-center rounded-full bg-amber-400 text-white font-black text-xs shadow-2xs">
                            1
                          </span>
                        ) : rank === 2 ? (
                          <span className="inline-flex size-7 items-center justify-center rounded-full bg-slate-300 text-slate-800 font-black text-xs">
                            2
                          </span>
                        ) : rank === 3 ? (
                          <span className="inline-flex size-7 items-center justify-center rounded-full bg-amber-700 text-white font-black text-xs">
                            3
                          </span>
                        ) : (
                          <span className="inline-flex size-7 items-center justify-center rounded-full bg-slate-100 text-slate-600 font-bold text-[11px] tabular-nums">
                            #{rank}
                          </span>
                        )}
                      </div>

                      {/* Avatar */}
                      <UserAvatar
                        src={record.avatarUrl}
                        name={record.name}
                        className="size-10 border border-solid border-slate-200 shrink-0"
                      />

                      {/* Thông tin chính */}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                            {record.name}
                          </span>
                          <Badge
                            variant={specVariant}
                            className="text-[10px] px-1.5 py-0 font-semibold"
                          >
                            {shortSpecLabel}
                          </Badge>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge
                            variant={mapColorToBadgeVariant(
                              record.honorBadgeColor,
                            )}
                            className="text-[10px] px-1.5 py-0 font-semibold"
                          >
                            {record.honorTitle}
                          </Badge>
                          {record.personalDeviceCount > 0 && (
                            <Badge
                              variant="cyan"
                              className="text-[10px] px-1.5 py-0 font-semibold"
                            >
                              +{record.personalDeviceCount} máy cá nhân
                            </Badge>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-0.5">
                          <Progress
                            value={record.completionRate}
                            indicatorClassName={
                              record.completionRate < 40
                                ? "bg-rose-500"
                                : record.completionRate < 60
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }
                            className="h-1.5 flex-1 max-w-[110px]"
                          />
                          <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                            {record.completionRate}% ({record.completedJobs}/
                            {record.totalJobs})
                          </span>
                        </div>
                      </div>

                      {/* Số Job bên phải */}
                      <div className="text-right shrink-0 flex items-center gap-1">
                        <div>
                          <div className="text-sm font-black text-emerald-600 tabular-nums leading-tight">
                            {record.completedJobs}
                          </div>
                          <div className="text-[10px] text-slate-500 font-medium">
                            Job xong
                          </div>
                          {!isEmployee && record.totalEarnings > 0 && (
                            <div className="text-[10px] font-bold text-slate-700 tabular-nums mt-0.5">
                              {(record.totalEarnings / 1000).toFixed(0)}k
                            </div>
                          )}
                        </div>
                        <ChevronRight className="size-4 text-slate-400" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* DESKTOP (>= md): Bảng đầy đủ */}
          <Card className="hidden md:block rounded-xl border border-solid border-slate-200 shadow-xs overflow-hidden p-0">
            {podiumTop3.length > 0 && (
              <div className="bg-amber-50/70 border-0 border-b border-solid border-amber-200/80 px-3.5 py-1.5 flex items-center justify-between text-xs gap-2 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-amber-900 flex items-center gap-1">
                    <Crown className="size-3.5 text-amber-500" /> Dẫn Đầu:
                  </span>
                  {podiumTop3.map((champ, idx) => {
                    const medal = idx === 0 ? "1" : idx === 1 ? "2" : "3";
                    return (
                      <span
                        key={`${champ.userId}_${champ.specCode}`}
                        onClick={() => {
                          setSelectedDetail(champ);
                          setDetailModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 bg-white px-2.5 py-0.5 rounded-full border border-solid border-amber-200/90 shadow-2xs font-medium text-slate-800 cursor-pointer hover:border-amber-400 hover:bg-amber-50/50 transition-colors"
                        title="Bấm để xem lịch sử tác nghiệp"
                      >
                        <span>{medal}</span>
                        <strong className="text-slate-900">{champ.name}</strong>
                        <span className="text-emerald-700 font-bold tabular-nums">
                          ({champ.completedJobs} Job)
                        </span>
                      </span>
                    );
                  })}
                </div>
                <div className="text-[11px] text-slate-500 font-medium hidden sm:block">
                  Hiển thị <strong>{displayedRows.length}</strong> thành viên
                  tác nghiệp
                </div>
              </div>
            )}

            <DataTable
              dataSource={displayedRows}
              columns={columns as any}
              rowKey={(r) => `${r.userId}__${r.specCode}`}
              loading={loading}
              pagination={{
                pageSize: 7,
                showSizeChanger: true,
                pageSizeOptions: ["7", "10", "15", "25"],
                size: "small",
                showTotal: (total) => `Tổng ${total} nhân sự`,
              }}
              size="middle"
              locale={{
                emptyText: (
                  <Empty className="border-0 py-6">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Trophy />
                      </EmptyMedia>
                      <EmptyTitle>
                        Không tìm thấy dữ liệu xếp hạng phù hợp
                      </EmptyTitle>
                      <EmptyDescription>
                        Thử thay đổi bộ lọc thời gian hoặc chuyên môn để xem kết
                        quả.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ),
              }}
              className="overflow-x-auto"
            />
          </Card>
        </>
      )}

      {/* Chế độ Bục Vinh Danh / MVP */}
      {viewMode === "PODIUM" && (
        <div className="flex flex-col gap-3.5 sm:gap-4">
          {/* MOBILE (< md): Bục Top 3 Olympic ngang 3 cột */}
          <div className="md:hidden">{renderMobileOlympicPodium()}</div>

          {/* DESKTOP (>= md): Bục Vinh Danh 3 thẻ lớn */}
          {podiumTop3.length > 0 && (
            <Card className="hidden md:block rounded-2xl border border-solid border-slate-200 shadow-sm overflow-hidden p-5">
              <div className="text-center max-w-md mx-auto mb-4">
                <div className="inline-flex items-center gap-2 text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-solid border-amber-200 mb-1">
                  <Crown className="size-3.5" />
                  <span>BỤC VINH QUANG TÁC NGHIỆP</span>
                </div>
                <h3 className="text-base font-black text-slate-900 m-0">
                  {selectedSpec === "ALL"
                    ? "Top 3 Thành Viên Dẫn Đầu Toàn Hệ Thống"
                    : `Top 3 Chiến Thần Chuyên Môn ${SPEC_CONFIG[selectedSpec]?.name || selectedSpec}`}
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end max-w-4xl mx-auto">
                {podiumTop3[1] && (
                  <div className="order-2 md:order-1 bg-gradient-to-t from-slate-100 via-white to-slate-50 p-4 rounded-2xl border-2 border-solid border-slate-300 text-center shadow-sm">
                    <div className="inline-flex items-center justify-center size-8 rounded-full bg-slate-200 text-slate-700 font-black text-base border-2 border-solid border-slate-300 mb-1.5">
                      2
                    </div>
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                      Hạng 2 • Á Quân
                    </div>
                    <UserAvatar
                      src={podiumTop3[1].avatarUrl}
                      name={podiumTop3[1].name}
                      className="size-12 mx-auto mb-1.5 border-2 border-solid border-slate-300 shadow"
                    />
                    <div className="font-bold text-slate-900 text-sm">
                      {podiumTop3[1].name}
                    </div>
                    <div className="text-[11px] text-slate-500 mb-2">
                      {podiumTop3[1].department || "UTH Media"}
                    </div>

                    <div className="bg-white p-2.5 rounded-xl border border-solid border-slate-200 flex flex-col gap-0.5 mb-2">
                      <div className="text-base font-black text-slate-800">
                        {podiumTop3[1].completedJobs}{" "}
                        <span className="text-xs font-medium text-slate-500">
                          Job hoàn thành
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">
                        Tỷ lệ: <strong>{podiumTop3[1].completionRate}%</strong>
                      </div>
                    </div>

                    <Badge variant="cyan" className="font-semibold">
                      {podiumTop3[1].honorTitle}
                    </Badge>
                  </div>
                )}

                {podiumTop3[0] && (
                  <div className="order-1 md:order-2 bg-gradient-to-t from-amber-100 via-amber-50 to-yellow-50 p-5 rounded-2xl border-2 border-solid border-amber-400 text-center shadow-md relative transform md:-translate-y-2">
                    <div className="absolute -top-3.5 left-1/2 transform -translate-x-1/2">
                      <Badge
                        variant="gold"
                        className="bg-amber-500 text-white border-amber-500 font-black text-[11px] shadow-sm"
                      >
                        <Crown className="size-3" /> QUÁN QUÂN
                      </Badge>
                    </div>

                    <div className="inline-flex items-center justify-center size-10 rounded-full bg-gradient-to-br from-amber-400 to-yellow-500 text-white font-black text-xl shadow border-2 border-solid border-amber-200 mb-1.5 mt-1">
                      1
                    </div>
                    <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider mb-1.5">
                      Hạng 1 • Dẫn Đầu
                    </div>
                    <UserAvatar
                      src={podiumTop3[0].avatarUrl}
                      name={podiumTop3[0].name}
                      className="size-14 mx-auto mb-1.5 border-4 border-solid border-amber-300 shadow-md ring-2 ring-amber-100"
                    />
                    <div className="font-black text-slate-900 text-base">
                      {podiumTop3[0].name}
                    </div>
                    <div className="text-[11px] text-slate-600 mb-2">
                      {podiumTop3[0].department || "UTH Media"}
                    </div>

                    <div className="bg-white p-3 rounded-xl border border-solid border-amber-200 shadow-xs flex flex-col gap-0.5 mb-2">
                      <div className="text-xl font-black text-emerald-600">
                        {podiumTop3[0].completedJobs}{" "}
                        <span className="text-xs font-normal text-slate-500">
                          Job hoàn thành
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">
                        Tỷ lệ: <strong>{podiumTop3[0].completionRate}%</strong>
                        {!isEmployee && (
                          <>
                            {" "}
                            • Thù lao:{" "}
                            <strong>
                              {podiumTop3[0].totalEarnings.toLocaleString(
                                "vi-VN",
                              )}{" "}
                              ₫
                            </strong>
                          </>
                        )}
                      </div>
                    </div>

                    <Badge variant="gold" className="font-bold">
                      {podiumTop3[0].honorTitle}
                    </Badge>
                  </div>
                )}

                {podiumTop3[2] && (
                  <div className="order-3 md:order-3 bg-gradient-to-t from-orange-100/50 via-white to-amber-50/30 p-4 rounded-2xl border-2 border-solid border-amber-600/40 text-center shadow-sm">
                    <div className="inline-flex items-center justify-center size-8 rounded-full bg-amber-700 text-white font-black text-base border-2 border-solid border-amber-600 mb-1.5">
                      3
                    </div>
                    <div className="text-[11px] font-bold text-amber-800 uppercase tracking-wider mb-1.5">
                      Hạng 3 • Top 3
                    </div>
                    <UserAvatar
                      src={podiumTop3[2].avatarUrl}
                      name={podiumTop3[2].name}
                      className="size-12 mx-auto mb-1.5 border-2 border-solid border-amber-600/50 shadow"
                    />
                    <div className="font-bold text-slate-900 text-sm">
                      {podiumTop3[2].name}
                    </div>
                    <div className="text-[11px] text-slate-500 mb-2">
                      {podiumTop3[2].department || "UTH Media"}
                    </div>

                    <div className="bg-white p-2.5 rounded-xl border border-solid border-slate-200 flex flex-col gap-0.5 mb-2">
                      <div className="text-base font-black text-slate-800">
                        {podiumTop3[2].completedJobs}{" "}
                        <span className="text-xs font-medium text-slate-500">
                          Job hoàn thành
                        </span>
                      </div>
                      <div className="text-xs text-slate-600 font-medium">
                        Tỷ lệ: <strong>{podiumTop3[2].completionRate}%</strong>
                      </div>
                    </div>

                    <Badge variant="info" className="font-semibold">
                      {podiumTop3[2].honorTitle}
                    </Badge>
                  </div>
                )}
              </div>
            </Card>
          )}

          {selectedSpec === "ALL" && (
            <div className="flex flex-col gap-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {["TECHNICAL", "CONTENT", "LOGISTICS"].map((specKey) => {
                  const conf = SPEC_CONFIG[specKey];
                  const mvp = departmentMvps[specKey];

                  return (
                    <div
                      key={specKey}
                      onClick={() => {
                        if (mvp) {
                          setSelectedDetail(mvp);
                          setDetailModalOpen(true);
                        }
                      }}
                      className={`bg-white rounded-xl p-3 border border-solid border-slate-200 shadow-2xs flex flex-col justify-between ${
                        mvp
                          ? "cursor-pointer hover:border-amber-300 transition-colors"
                          : ""
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-2">
                          <span
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                            style={{ backgroundColor: conf.color }}
                          >
                            {conf.icon}
                            <span>{conf.name.split("(")[0].trim()}</span>
                          </span>
                          <span className="text-amber-500 text-xs font-black">
                            #1
                          </span>
                        </div>

                        {mvp ? (
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2">
                              <UserAvatar
                                src={mvp.avatarUrl}
                                name={mvp.name}
                                className="size-9 border border-solid border-amber-300 shadow-2xs shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-bold text-slate-900 text-xs truncate">
                                  {mvp.name}
                                </div>
                                <div className="text-[10px] text-slate-500 truncate">
                                  {mvp.department || "UTH Media"}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-sm font-black text-emerald-600 tabular-nums">
                                  {mvp.completedJobs} Job
                                </div>
                                <div className="text-[10px] text-slate-500 tabular-nums">
                                  {mvp.completionRate}%
                                </div>
                              </div>
                            </div>

                            <div className="pt-1 flex items-center justify-between gap-2">
                              <Badge
                                variant="gold"
                                className="text-[10px] py-0 px-2 font-semibold"
                              >
                                {conf.titleMvp}
                              </Badge>
                              <span className="text-[11px] font-semibold text-emerald-600">
                                Chi tiết →
                              </span>
                            </div>
                          </div>
                        ) : (
                          <Empty className="border-0 py-4 px-2">
                            <EmptyHeader>
                              <EmptyDescription>
                                Chưa có dữ liệu
                              </EmptyDescription>
                            </EmptyHeader>
                          </Empty>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Dialog Chi Tiết Lịch Sử Tác Nghiệp */}
      <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
        <DialogContent className="sm:max-w-[780px] max-h-[90vh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900 font-bold">
              <Trophy className="size-4 text-amber-500" />
              <span>Lịch Sử Hoạt Động & Đóng Góp Job Chuyên Môn</span>
            </DialogTitle>
          </DialogHeader>

          {selectedDetail && (
            <div className="flex flex-col gap-4">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <UserAvatar
                    src={selectedDetail.avatarUrl}
                    name={selectedDetail.name}
                    className="size-12 border-2 border-emerald-500 shadow-sm"
                  />
                  <div>
                    <h3 className="font-bold text-slate-900 text-base m-0 flex items-center gap-2 flex-wrap">
                      {selectedDetail.name}
                      <Badge
                        variant={mapColorToBadgeVariant(
                          selectedDetail.honorBadgeColor,
                        )}
                        className="font-semibold"
                      >
                        {selectedDetail.honorTitle}
                      </Badge>
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {selectedDetail.email} •{" "}
                      {selectedDetail.department || "UTH Media"}
                    </div>
                  </div>
                </div>

                <div className="text-right sm:border-l sm:border-slate-200 sm:pl-4">
                  <div className="text-xs text-slate-500">
                    Chuyên môn tác nghiệp
                  </div>
                  <div className="font-bold text-emerald-700 text-sm">
                    {selectedDetail.specName}
                  </div>
                </div>
              </div>

              <div
                className={`grid grid-cols-2 ${!isEmployee ? "sm:grid-cols-4" : "sm:grid-cols-3"} gap-3 text-center`}
              >
                <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-100">
                  <div className="text-xs text-emerald-700 font-medium">
                    Hoàn thành
                  </div>
                  <div className="text-xl font-black text-emerald-600 mt-0.5">
                    {selectedDetail.completedJobs} Job
                  </div>
                </div>
                <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-100">
                  <div className="text-xs text-blue-700 font-medium">
                    Tỷ lệ hoàn thành
                  </div>
                  <div className="text-xl font-black text-blue-600 mt-0.5">
                    {selectedDetail.completionRate}%
                  </div>
                </div>
                <div className="bg-cyan-50/60 p-3 rounded-xl border border-cyan-100">
                  <div className="text-xs text-cyan-700 font-medium">
                    Dùng máy cá nhân
                  </div>
                  <div className="text-xl font-black text-cyan-600 mt-0.5">
                    {selectedDetail.personalDeviceCount} Job (+15%)
                  </div>
                </div>
                {!isEmployee && (
                  <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-100">
                    <div className="text-xs text-amber-700 font-medium">
                      Tổng thù lao
                    </div>
                    <div className="text-lg font-black text-amber-600 mt-0.5">
                      {selectedDetail.totalEarnings.toLocaleString("vi-VN")} ₫
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="font-bold text-slate-800 text-sm mb-2 flex items-center justify-between">
                  <span>
                    Danh Sách Lịch Trình Đã Tham Gia (
                    {selectedDetail.jobsList.length} Job)
                  </span>
                  <span className="text-xs text-slate-400 font-normal">
                    Chỉ tính các Job trong khoảng thời gian đang lọc
                  </span>
                </div>

                <div className="max-h-72 overflow-y-auto flex flex-col gap-2 pr-1">
                  {selectedDetail.jobsList.map((j, idx) => (
                    <div
                      key={`${j.jobId}_${idx}`}
                      className="p-3 bg-white rounded-xl border border-slate-200 hover:border-emerald-300 transition-colors flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex flex-col gap-1">
                        <div className="font-bold text-slate-800 flex items-center gap-2 flex-wrap">
                          <span>{j.jobTitle}</span>
                          {j.level && (
                            <Badge
                              variant="gold"
                              className="text-[10px] py-0 px-2 font-bold"
                            >
                              {j.level}
                            </Badge>
                          )}
                          {j.hasPersonalDevice && (
                            <Badge
                              variant="cyan"
                              className="text-[10px] py-0 px-2"
                            >
                              Máy cá nhân (+15%)
                            </Badge>
                          )}
                        </div>
                        <div className="text-slate-500 flex items-center gap-3 flex-wrap">
                          <span>{j.jobDate}</span>
                          {j.shiftTime && <span>{j.shiftTime}</span>}
                          {j.location && <span>{j.location}</span>}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div>
                          {j.status === "APPROVED" ? (
                            <Badge variant="success" className="font-semibold">
                              Hoàn thành
                            </Badge>
                          ) : j.status === "PENDING" ? (
                            <Badge variant="warning" className="font-semibold">
                              Đang xử lý
                            </Badge>
                          ) : (
                            <Badge variant="error" className="font-semibold">
                              Từ chối
                            </Badge>
                          )}
                        </div>
                        {!isEmployee && (
                          <div className="font-bold text-slate-900 mt-1">
                            {Number(j.dailyPay || 0).toLocaleString("vi-VN")} ₫
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="default"
              onClick={() => setDetailModalOpen(false)}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SpecializationLeaderboardView;
