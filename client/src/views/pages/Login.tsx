import React, { useState, useEffect, useRef } from "react";
import { Form } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import {
  ArrowRight,
  Mail,
  Lock,
  Phone,
  HelpCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  KeyRound,
} from "lucide-react";
import gsap from "gsap";
import { User } from "../../models/entities";
import { authApi } from "../../controllers";
import "./Login.css";

interface LoginProps {
  onLoginSuccess: (user: User) => void;
  availableUsers?: User[];
}

const GALLERY_IMAGES = [
  ["1baf8d3c3332e426ee2cebd3f86072bc", "Tập thể UTH-TV tại lễ vinh danh"],
  ["1k28rrotf_8i32us", "Đội ngũ UTH-TV tại sân khấu lễ vinh danh"],
  ["dat_6035", "Tập thể UTH-TV tại sự kiện ngoài trời"],
  ["e41a0346", "Khoảnh khắc tập thể tại lễ vinh danh"],
  ["hb-117-", "Đội ngũ UTH-TV trong đồng phục xanh"],
  ["img_0855", "Đội ngũ UTH-TV chuẩn bị sự kiện"],
  ["img_0950", "Ảnh tập thể trên sân khấu lễ vinh danh"],
  ["img_1440", "Tập thể UTH-TV trước hội trường"],
  ["img_1792", "Tập thể UTH-TV tại hội trường sự kiện"],
  ["img_2096", "Đội ngũ UTH-TV tại sự kiện buổi tối"],
  ["img_4555", "Khoảnh khắc tập thể trên sân khấu ngoài trời"],
  ["img_5312", "Đội ngũ UTH-TV tại sân khấu lễ vinh danh buổi tối"],
  ["img_5317", "Tập thể UTH-TV cùng khách mời tại lễ vinh danh"],
  ["img_5703", "Khoảnh khắc gắn kết của đội ngũ UTH-TV"],
  ["img_8818", "Tập thể UTH-TV trên sân khấu hội trường"],
  ["img_9073", "Đội ngũ UTH-TV tại khuôn viên trường buổi tối"],
  ["qa--383", "Tập thể UTH-TV tại sự kiện trong khuôn viên trường"],
  ["tn_01723", "Đội ngũ UTH-TV bên sân khấu ngoài trời"],
  ["_sbl4981", "Tập thể UTH-TV tại chương trình trong hội trường"],
].map(([file, title]) => ({
  type: "image",
  url: `/assets/login-gallery/${file}.webp`,
  title,
}));

const GALLERY_COLUMN_1 = [
  GALLERY_IMAGES[0],
  {
    type: "solid",
    variant: "coral",
    tag: "GIÁ TRỊ CỐT LÕI",
    title: "Tự tin",
  },
  GALLERY_IMAGES[1],
  {
    type: "solid",
    variant: "navy",
    tag: "SỨ MỆNH TRUYỀN THÔNG",
    title: "Giao tri thức",
  },
  ...GALLERY_IMAGES.slice(2, 7),
];

const GALLERY_COLUMN_2 = [
  GALLERY_IMAGES[7],
  {
    type: "solid",
    variant: "black",
    tag: "GIÁ TRỊ CỐT LÕI",
    title: "Tôn trọng",
  },
  GALLERY_IMAGES[8],
  {
    type: "solid",
    variant: "cream",
    tag: "SỨ MỆNH TRUYỀN THÔNG",
    title: "Tải chuyện hay",
  },
  ...GALLERY_IMAGES.slice(9, 13),
];

const GALLERY_COLUMN_3 = [
  GALLERY_IMAGES[13],
  {
    type: "solid",
    variant: "teal",
    tag: "GIÁ TRỊ CỐT LÕI",
    title: "Trách nhiệm",
  },
  ...GALLERY_IMAGES.slice(14),
];

const GALLERY_MOBILE_ROW = [
  {
    type: "solid",
    variant: "coral",
    tag: "GIÁ TRỊ CỐT LÕI",
    title: "Tự tin",
  },
  GALLERY_IMAGES[0],
  {
    type: "solid",
    variant: "black",
    tag: "GIÁ TRỊ CỐT LÕI",
    title: "Tôn trọng",
  },
  GALLERY_IMAGES[1],
  {
    type: "solid",
    variant: "teal",
    tag: "GIÁ TRỊ CỐT LÕI",
    title: "Trách nhiệm",
  },
  GALLERY_IMAGES[2],
  {
    type: "solid",
    variant: "navy",
    tag: "SỨ MỆNH TRUYỀN THÔNG",
    title: "Giao tri thức",
  },
  GALLERY_IMAGES[3],
  {
    type: "solid",
    variant: "cream",
    tag: "SỨ MỆNH TRUYỀN THÔNG",
    title: "Tải chuyện hay",
  },
  GALLERY_IMAGES[4],
  ...GALLERY_IMAGES.slice(5),
];

const LoginEmailInput: React.FC<{
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  id?: string;
  "aria-invalid"?: boolean;
}> = ({ value = "", onChange, id, "aria-invalid": ariaInvalid }) => (
  <InputGroup className="h-11 rounded-xl border-[#e4e4e7] bg-[#fafafa] px-1 has-[[data-slot=input-group-control]:focus-visible]:bg-white has-[[data-slot=input-group-control]:focus-visible]:border-[#111215]">
    <InputGroupAddon align="inline-start">
      <Mail className="size-4 text-zinc-400" />
    </InputGroupAddon>
    <InputGroupInput
      id={id}
      type="email"
      value={value}
      onChange={onChange}
      aria-invalid={ariaInvalid}
      placeholder="email@uth.edu.vn"
      autoComplete="username"
      className="text-sm text-[#111215]"
    />
  </InputGroup>
);

const LoginPasswordInput: React.FC<{
  value?: string;
  onChange?: React.ChangeEventHandler<HTMLInputElement>;
  id?: string;
  "aria-invalid"?: boolean;
}> = ({ value = "", onChange, id, "aria-invalid": ariaInvalid }) => {
  const [visible, setVisible] = useState(false);
  return (
    <InputGroup className="h-11 rounded-xl border-[#e4e4e7] bg-[#fafafa] px-1 has-[[data-slot=input-group-control]:focus-visible]:bg-white has-[[data-slot=input-group-control]:focus-visible]:border-[#111215]">
      <InputGroupAddon align="inline-start">
        <Lock className="size-4 text-zinc-400" />
      </InputGroupAddon>
      <InputGroupInput
        id={id}
        type={visible ? "text" : "password"}
        value={value}
        onChange={onChange}
        aria-invalid={ariaInvalid}
        placeholder="••••••••"
        autoComplete="current-password"
        className="text-sm text-[#111215]"
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          tabIndex={-1}
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        >
          {visible ? <EyeOff /> : <Eye />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
};

export const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetSentEmail, setResetSentEmail] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [form] = Form.useForm();

  const col1Ref = useRef<HTMLDivElement>(null);
  const col2Ref = useRef<HTMLDivElement>(null);
  const col3Ref = useRef<HTMLDivElement>(null);
  const mobileTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const createLoop = (
      track: HTMLDivElement | null,
      axis: "x" | "y",
      duration: number,
      reverse = false,
    ) => {
      if (!track) return () => {};
      let tween: ReturnType<typeof gsap.fromTo> | undefined;

      const measure = () => {
        const first = track.children[0];
        const clone = track.children[track.children.length / 2];
        if (!first || !clone) return;

        const start = first.getBoundingClientRect();
        const end = clone.getBoundingClientRect();
        const distance =
          axis === "x" ? end.left - start.left : end.top - start.top;
        const progress = tween?.progress() ?? 0;
        tween?.revert();
        tween = undefined;
        if (distance <= 0) return;

        tween = gsap.fromTo(
          track,
          { [axis]: reverse ? -distance : 0 },
          {
            [axis]: reverse ? 0 : -distance,
            ease: "none",
            duration,
            repeat: -1,
          },
        );
        tween.progress(progress);
      };

      const observer = new ResizeObserver(measure);
      observer.observe(track);
      measure();
      return () => {
        observer.disconnect();
        tween?.revert();
      };
    };

    const cleanups = [
      createLoop(col1Ref.current, "y", (34 * GALLERY_COLUMN_1.length) / 4),
      createLoop(
        col2Ref.current,
        "y",
        (40 * GALLERY_COLUMN_2.length) / 4,
        true,
      ),
      createLoop(col3Ref.current, "y", (36 * GALLERY_COLUMN_3.length) / 4),
      createLoop(
        mobileTrackRef.current,
        "x",
        (26 * GALLERY_MOBILE_ROW.length) / 10,
      ),
    ];
    return () => cleanups.forEach((cleanup) => cleanup());
  }, []);

  useEffect(() => {
    const savedEmail = localStorage.getItem("uth_saved_email");
    localStorage.removeItem("uth_saved_password");
    const rememberMe = localStorage.getItem("uth_remember_me") !== "false";

    if (rememberMe && savedEmail) {
      form.setFieldsValue({
        email: savedEmail,
        password: "",
        remember: true,
      });
    }
  }, [form]);

  const handleLogin = async (values: {
    email: string;
    password: string;
    remember?: boolean;
  }) => {
    setLoading(true);
    try {
      const response = await authApi.login(values.email, values.password);
      toast.success(`Chào mừng ${response.user.name}!`);

      localStorage.removeItem("uth_saved_password");
      if (values.remember) {
        localStorage.setItem("uth_remember_me", "true");
        localStorage.setItem("uth_saved_email", values.email);
      } else {
        localStorage.removeItem("uth_remember_me");
        localStorage.removeItem("uth_saved_email");
      }

      onLoginSuccess(response.user);
    } catch (error: any) {
      toast.error(error?.message || "Đăng nhập thất bại! Email hoặc mật khẩu không đúng");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenForgotModal = () => {
    const currentInputEmail = form.getFieldValue("email") || "";
    setForgotEmail(currentInputEmail);
    setForgotError(null);
    setResetSentEmail(null);
    setIsForgotModalOpen(true);
  };

  const handleSendResetEmail = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setForgotError(null);
    const cleanEmail = forgotEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setForgotError("Vui lòng nhập địa chỉ email tài khoản!");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setForgotError("Địa chỉ email không đúng định dạng!");
      return;
    }

    try {
      setIsSendingReset(true);
      await authApi.sendPasswordResetEmail(cleanEmail);
      setResetSentEmail(cleanEmail);
      toast.success("Đã gửi email khôi phục mật khẩu thành công!");
    } catch (err: any) {
      const msg = err?.message || "Không thể gửi email khôi phục mật khẩu!";
      setForgotError(msg);
      toast.error(msg);
    } finally {
      setIsSendingReset(false);
    }
  };

  const renderCard = (item: any, index: number) => {
    if (item.type === "image") {
      return (
        <div key={`img-${index}`} className="atrium-card-image">
          <img
            src={item.url}
            alt={item.title}
            loading="lazy"
            decoding="async"
          />
        </div>
      );
    }

    let variantClass = "card-solid-coral";
    let textColor = "#ffffff";
    let tagOpacity = "opacity-90";

    if (item.variant === "black") {
      variantClass = "card-solid-black";
      textColor = "#ffffff";
    } else if (item.variant === "teal") {
      variantClass = "card-solid-teal";
      textColor = "#ffffff";
    } else if (item.variant === "navy") {
      variantClass = "card-solid-navy";
      textColor = "#ffffff";
    } else if (item.variant === "cream") {
      variantClass = "card-solid-cream";
      textColor = "#111215";
      tagOpacity = "opacity-65";
    }

    return (
      <div
        key={`solid-${index}`}
        className={`atrium-card-solid ${variantClass}`}
        style={{ color: textColor }}
      >
        <div className="text-left w-full" style={{ color: textColor }}>
          <span
            className={`text-[9px] sm:text-[10px] md:text-[11px] font-bold tracking-widest uppercase block mb-1 ${tagOpacity}`}
            style={{ color: textColor }}
          >
            {item.tag}
          </span>
          <h4
            className="font-editorial-title text-sm sm:text-base md:text-xl lg:text-2xl font-bold uppercase leading-tight"
            style={{ color: textColor }}
          >
            {item.title}
          </h4>
        </div>
      </div>
    );
  };

  return (
    <div className="atrium-page-root font-editorial-body flex flex-col justify-center overflow-x-hidden w-full max-w-full">
      <div className="w-full max-w-[1720px] mx-auto px-4 sm:px-8 lg:px-16 py-6 sm:py-8 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-14 items-start lg:items-center min-w-0 overflow-hidden lg:overflow-visible">
        <div className="lg:col-span-5 flex flex-col justify-center items-center lg:items-start gap-4 sm:gap-6 max-w-xl w-full mx-auto lg:mx-0 min-w-0">
          <div className="flex items-center justify-center lg:justify-start w-full pt-4 pb-2 sm:pt-2 sm:pb-0">
            <img
              src="/assets/logo-uthtv.png"
              alt="UTH-TV Logo"
              className="h-16 sm:h-20 w-auto object-contain select-none mx-auto lg:mx-0"
            />
          </div>

          <div className="w-full text-center lg:text-left">
            <h1 className="font-editorial-title text-4xl sm:text-6xl lg:text-7xl font-bold uppercase tracking-tight text-[#111215] leading-none select-none">
              UTH-TV
            </h1>
          </div>

          <p className="text-zinc-600 text-xs sm:text-sm lg:text-base leading-relaxed font-medium text-center lg:text-left max-w-md mx-auto lg:mx-0 px-2 sm:px-0">
            UTH-TV là ban truyền thông và phát triển thương hiệu của
            <br />
            Trường Đại học Giao thông vận tải Thành phố Hồ Chí Minh.
          </p>

          <div className="pt-2 sm:pt-1 w-full text-left min-w-0">
            <Form
              form={form}
              onFinish={handleLogin}
              layout="vertical"
              initialValues={{ remember: true }}
              className="flex flex-col gap-3.5 sm:gap-4 w-full"
            >
              <div>
                <label
                  htmlFor="login_email"
                  className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1"
                >
                  Tài khoản Email
                </label>
                <Form.Item
                  name="email"
                  rules={[
                    { required: true, message: "Vui lòng nhập email!" },
                    { type: "email", message: "Email không hợp lệ!" },
                  ]}
                >
                  <LoginEmailInput id="login_email" />
                </Form.Item>
              </div>

              <div>
                <label
                  htmlFor="login_password"
                  className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1"
                >
                  Mật khẩu
                </label>
                <Form.Item
                  name="password"
                  rules={[
                    { required: true, message: "Vui lòng nhập mật khẩu!" },
                  ]}
                >
                  <LoginPasswordInput id="login_password" />
                </Form.Item>
              </div>

              <Field orientation="horizontal" className="items-center gap-2">
                <Form.Item name="remember" valuePropName="checked" noStyle>
                  <Checkbox id="login_remember" />
                </Form.Item>
                <FieldLabel
                  htmlFor="login_remember"
                  className="cursor-pointer text-xs font-semibold text-zinc-600"
                >
                  Ghi nhớ tài khoản Email
                </FieldLabel>
              </Field>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="atrium-pill-btn atrium-pill-btn-black w-full sm:w-auto justify-center disabled:opacity-50"
                >
                  <span>{loading ? "Đang xác thực..." : "Đăng Nhập"}</span>
                  <ArrowRight className="size-4" />
                </button>

                <button
                  type="button"
                  onClick={handleOpenForgotModal}
                  className="atrium-pill-btn atrium-pill-btn-outline w-full sm:w-auto justify-center"
                >
                  <span>Quên mật khẩu?</span>
                </button>
              </div>
            </Form>
          </div>

          <div className="block lg:hidden pt-6 pb-2 w-full max-w-full overflow-hidden min-w-0">
            <div className="atrium-mobile-marquee-mask py-1 w-full max-w-full overflow-hidden">
              <div
                ref={mobileTrackRef}
                className="flex items-center gap-3 w-max will-change-transform"
              >
                {GALLERY_MOBILE_ROW.map((item, idx) => (
                  <div
                    key={`m-card-${idx}`}
                    className="w-[190px] sm:w-[220px] shrink-0"
                  >
                    {renderCard(item, idx)}
                  </div>
                ))}
                {GALLERY_MOBILE_ROW.map((item, idx) => (
                  <div
                    key={`m-card-clone-${idx}`}
                    className="w-[190px] sm:w-[220px] shrink-0"
                  >
                    {renderCard(item, idx + 500)}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="hidden lg:block lg:col-span-7 w-full">
          <div className="atrium-gallery-mask">
            <div className="grid grid-cols-3 gap-4 h-full">
              <div
                ref={col1Ref}
                className="flex flex-col gap-4 will-change-transform"
              >
                {GALLERY_COLUMN_1.map((item, idx) => renderCard(item, idx))}
                {GALLERY_COLUMN_1.map((item, idx) =>
                  renderCard(item, idx + 100),
                )}
              </div>

              <div
                ref={col2Ref}
                className="flex flex-col gap-4 will-change-transform"
              >
                {GALLERY_COLUMN_2.map((item, idx) => renderCard(item, idx))}
                {GALLERY_COLUMN_2.map((item, idx) =>
                  renderCard(item, idx + 200),
                )}
              </div>

              <div
                ref={col3Ref}
                className="flex flex-col gap-4 will-change-transform"
              >
                {GALLERY_COLUMN_3.map((item, idx) => renderCard(item, idx))}
                {GALLERY_COLUMN_3.map((item, idx) =>
                  renderCard(item, idx + 300),
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <Dialog
        open={isForgotModalOpen}
        onOpenChange={(open) => {
          if (isSendingReset) return;
          setIsForgotModalOpen(open);
          if (!open) {
            setResetSentEmail(null);
            setForgotError(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-editorial-title text-base sm:text-lg font-bold uppercase text-zinc-900">
              <KeyRound className="size-5 text-[#007a73]" />
              <span>Khôi Phục Mật Khẩu</span>
            </DialogTitle>
          </DialogHeader>

          {resetSentEmail ? (
            <div className="py-2 flex flex-col items-center text-center gap-3 font-editorial-body">
              <div className="size-12 rounded-full bg-teal-50 border border-teal-200 text-[#007a73] flex items-center justify-center">
                <CheckCircle2 className="size-6 text-[#007a73]" />
              </div>
              <h4 className="font-editorial-title text-base font-bold text-zinc-900">
                Đã Gửi Liên Kết Khôi Phục!
              </h4>
              <p className="text-xs text-zinc-600 leading-relaxed">
                Hệ thống đã gửi liên kết đặt lại mật khẩu an toàn đến hòm thư:
                <br />
                <strong className="text-zinc-900 font-bold">{resetSentEmail}</strong>
              </p>
              <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200 text-left w-full text-xs text-zinc-600 space-y-1.5">
                <p>• Vui lòng mở hòm thư của bạn và bấm vào liên kết để tạo mật khẩu mới.</p>
                <p>• Nếu không tìm thấy trong Hộp thư đến, bạn vui lòng kiểm tra cả mục <strong>Thư rác (Spam/Junk)</strong>.</p>
                <p>• Liên kết có hiệu lực trong vòng 24 giờ.</p>
              </div>

              <DialogFooter className="w-full pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetSentEmail(null);
                    setIsForgotModalOpen(false);
                  }}
                  className="atrium-pill-btn atrium-pill-btn-black text-xs py-2 px-5 w-full justify-center"
                >
                  Đã Hiểu & Quay Lại Đăng Nhập
                </button>
              </DialogFooter>
            </div>
          ) : (
            <form onSubmit={handleSendResetEmail} className="py-1 flex flex-col gap-3.5 text-sm text-zinc-600 leading-relaxed font-editorial-body">
              <p className="text-xs text-zinc-600">
                Nhập địa chỉ email tài khoản của bạn tại <strong>UTH-TV Media</strong>. Hệ thống sẽ tự động gửi một liên kết khôi phục an toàn để bạn tự thiết lập lại mật khẩu mới.
              </p>

              <div>
                <label
                  htmlFor="forgot_email"
                  className="block text-xs font-bold uppercase tracking-wider text-zinc-600 mb-1"
                >
                  Email tài khoản
                </label>
                <InputGroup className="h-11 rounded-xl border-[#e4e4e7] bg-[#fafafa] px-1 has-[[data-slot=input-group-control]:focus-visible]:bg-white has-[[data-slot=input-group-control]:focus-visible]:border-[#111215]">
                  <InputGroupAddon align="inline-start">
                    <Mail className="size-4 text-zinc-400" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="forgot_email"
                    type="email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="email@uth.edu.vn"
                    autoComplete="email"
                    disabled={isSendingReset}
                    className="text-sm text-[#111215]"
                  />
                </InputGroup>
              </div>

              {forgotError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {forgotError}
                </div>
              )}

              <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200 flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-zinc-700">Cần hỗ trợ trực tiếp?</span>
                <div className="flex items-center gap-2 text-zinc-600 text-xs">
                  <Phone className="size-3.5 text-zinc-500" />
                  <span>Hotline Kỹ Thuật: 028 3899 2862</span>
                </div>
                <div className="flex items-center gap-2 text-zinc-600 text-xs">
                  <Mail className="size-3.5 text-zinc-500" />
                  <span>Email: media@uth.edu.vn</span>
                </div>
              </div>

              <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(false)}
                  className="atrium-pill-btn atrium-pill-btn-outline text-xs py-2 px-4 justify-center"
                  disabled={isSendingReset}
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  disabled={isSendingReset || !forgotEmail.trim()}
                  className="atrium-pill-btn atrium-pill-btn-black text-xs py-2 px-5 justify-center disabled:opacity-50"
                >
                  <span>{isSendingReset ? "Đang gửi liên kết..." : "Gửi liên kết khôi phục"}</span>
                  <ArrowRight className="size-3.5 ml-1" />
                </button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
