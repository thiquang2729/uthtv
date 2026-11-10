import React, { useState, useEffect, useRef } from "react";
import { Form, Input, Checkbox, message, Modal } from "antd";
import { ArrowRight, Mail, Lock, Phone, HelpCircle } from "lucide-react";
import gsap from "gsap";
import { User } from "../types";
import { authApi } from "../services/supabaseApi";
import "./Login.css";

interface LoginProps {
  onLoginSuccess: (user: User) => void;
  availableUsers: User[];
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * BỘ SƯU TẬP ẢNH TẬP THỂ & SỰ KIỆN 16:9 CỦA UTH-TV
 * Khẩu hiệu: "Tự tin, Tôn trọng, Trách nhiệm, Giao tri thức, Tải chuyện hay"
 * ═══════════════════════════════════════════════════════════════════════════
 */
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

/**
 * Danh sách thẻ chạy ngang 1 hàng cho giao diện Mobile
 */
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

export const Login: React.FC<LoginProps> = ({
  onLoginSuccess,
  availableUsers = [],
}) => {
  const [loading, setLoading] = useState(false);
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [form] = Form.useForm();

  // GSAP animation refs
  const col1Ref = useRef<HTMLDivElement>(null);
  const col2Ref = useRef<HTMLDivElement>(null);
  const col3Ref = useRef<HTMLDivElement>(null);
  const mobileTrackRef = useRef<HTMLDivElement>(null);

  // Kích hoạt GSAP motion: dọc trên Desktop, ngang 1 hàng trên Mobile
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

        // One cycle ends at the first clone, including the gap between copies.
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

      // Re-measure after resizing or switching between mobile and desktop.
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

  // Tải thông tin tài khoản đã ghi nhớ
  useEffect(() => {
    const savedEmail = localStorage.getItem("uth_saved_email");
    const savedPassword = localStorage.getItem("uth_saved_password");
    const rememberMe = localStorage.getItem("uth_remember_me") !== "false";

    if (rememberMe && savedEmail) {
      form.setFieldsValue({
        email: savedEmail,
        password: savedPassword || "",
        remember: true,
      });
    }
  }, [form]);

  // Xử lý nộp form đăng nhập
  const handleLogin = async (values: {
    email: string;
    password: string;
    remember?: boolean;
  }) => {
    setLoading(true);
    try {
      const response = await authApi.login(values.email, values.password);
      message.success(`Chào mừng ${response.user.name}!`);

      if (values.remember) {
        localStorage.setItem("uth_remember_me", "true");
        localStorage.setItem("uth_saved_email", values.email);
        localStorage.setItem("uth_saved_password", values.password);
      } else {
        localStorage.removeItem("uth_remember_me");
        localStorage.removeItem("uth_saved_email");
        localStorage.removeItem("uth_saved_password");
      }

      onLoginSuccess(response.user);
    } catch (error: any) {
      message.error("Đăng nhập thất bại! Email hoặc mật khẩu không đúng");
    } finally {
      setLoading(false);
    }
  };

  // Chọn nhanh tài khoản demo
  const handleSelectQuickUser = (user: User) => {
    form.setFieldsValue({
      email: user.email,
      password: "password123",
    });
  };

  // Render thẻ ảnh 16:9 hoặc thẻ màu chữ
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

    // Các thẻ màu mang khẩu hiệu của trường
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
        {/* ═══════════════════════════════════════════════════════════
            CỘT TRÁI: LOGO, TIÊU ĐỀ UTH-TV, MÔ TẢ & FORM ĐĂNG NHẬP
            Mobile: Căn giữa logo, h1, mô tả & chống tràn ngang tuyệt đối
            Desktop: Căn trái editorial chuẩn phong cách
            ═══════════════════════════════════════════════════════════ */}
        <div className="lg:col-span-5 flex flex-col justify-center items-center lg:items-start space-y-4 sm:space-y-6 max-w-xl w-full mx-auto lg:mx-0 min-w-0">
          {/* Logo UTH-TV - Căn giữa trên Mobile, tăng padding thoáng đãng */}
          <div className="flex items-center justify-center lg:justify-start w-full pt-4 pb-2 sm:pt-2 sm:pb-0">
            <img
              src="/assets/logo-uthtv.png"
              alt="UTH-TV Logo"
              className="h-16 sm:h-20 w-auto object-contain select-none mx-auto lg:mx-0"
            />
          </div>

          {/* Tiêu đề UTH-TV - Căn giữa trên Mobile */}
          <div className="w-full text-center lg:text-left">
            <h1 className="font-editorial-title text-4xl sm:text-6xl lg:text-7xl font-bold uppercase tracking-tight text-[#111215] leading-none select-none">
              UTH-TV
            </h1>
          </div>

          {/* Đoạn mô tả theo yêu cầu: luôn có ngắt dòng trước chữ Trường để không tràn màn hình mobile */}
          <p className="text-zinc-600 text-xs sm:text-sm lg:text-base leading-relaxed font-medium text-center lg:text-left max-w-md mx-auto lg:mx-0 px-2 sm:px-0">
            UTH-TV là ban truyền thông và phát triển thương hiệu của
            <br />
            Trường Đại học Giao thông vận tải Thành phố Hồ Chí Minh.
          </p>

          {/* Form đăng nhập trực tiếp */}
          <div className="pt-2 sm:pt-1 w-full text-left min-w-0">
            <Form
              form={form}
              onFinish={handleLogin}
              layout="vertical"
              initialValues={{ remember: true }}
              className="space-y-3.5 sm:space-y-4 w-full"
            >
              {/* Trường Email */}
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
                  className="mb-0"
                >
                  <Input
                    id="login_email"
                    placeholder="email@uth.edu.vn"
                    prefix={<Mail className="w-4 h-4 text-zinc-400 mr-2" />}
                    className="atrium-form-input"
                    autoComplete="username"
                  />
                </Form.Item>
              </div>

              {/* Trường Mật khẩu */}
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
                  className="mb-0"
                >
                  <Input.Password
                    id="login_password"
                    placeholder="••••••••"
                    prefix={<Lock className="w-4 h-4 text-zinc-400 mr-2" />}
                    className="atrium-form-input"
                    autoComplete="current-password"
                  />
                </Form.Item>
              </div>

              {/* Checkbox Ghi nhớ tài khoản */}
              <div>
                <Form.Item
                  name="remember"
                  valuePropName="checked"
                  className="mb-0"
                >
                  <Checkbox className="text-xs font-semibold text-zinc-600">
                    Ghi nhớ tài khoản & mật khẩu
                  </Checkbox>
                </Form.Item>
              </div>

              {/* Cụm nút bấm: Đăng Nhập hoặc Quên mật khẩu */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="atrium-pill-btn atrium-pill-btn-black w-full sm:w-auto justify-center disabled:opacity-50"
                >
                  <span>{loading ? "Đang xác thực..." : "Đăng Nhập"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setIsForgotModalOpen(true)}
                  className="atrium-pill-btn atrium-pill-btn-outline w-full sm:w-auto justify-center"
                >
                  <span>Quên mật khẩu?</span>
                </button>
              </div>
            </Form>

            {/* Tài khoản mẫu / Demo (nếu có dữ liệu) */}
            {availableUsers.length > 0 && (
              <div className="mt-5 pt-4 border-t border-zinc-200">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block mb-2">
                  Tài khoản nhanh (Thử nghiệm):
                </span>
                <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto">
                  {availableUsers.slice(0, 6).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleSelectQuickUser(u)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-semibold rounded-full transition-colors"
                    >
                      <span>{u.name}</span>
                      <span className="opacity-50 text-[10px]">({u.role})</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ═══════════════════════════════════════════════════════════
              MOBILE: DẢI CHẠY NGANG 1 HÀNG THEO YÊU CẦU [Image 1]
              Hiện trên Mobile (< lg), ẩn trên Desktop
              ═══════════════════════════════════════════════════════════ */}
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

        {/* ═══════════════════════════════════════════════════════════
            DESKTOP (lg): 3 CỘT DỌC CHUYỂN ĐỘNG GSAP LÊN XUỐNG
            Ẩn trên Mobile (< lg), hiện trên Desktop
            ═══════════════════════════════════════════════════════════ */}
        <div className="hidden lg:block lg:col-span-7 w-full">
          <div className="atrium-gallery-mask">
            <div className="grid grid-cols-3 gap-4 h-full">
              {/* CỘT 1: GSAP TRƯỢT LÊN */}
              <div
                ref={col1Ref}
                className="flex flex-col gap-4 will-change-transform"
              >
                {GALLERY_COLUMN_1.map((item, idx) => renderCard(item, idx))}
                {GALLERY_COLUMN_1.map((item, idx) =>
                  renderCard(item, idx + 100),
                )}
              </div>

              {/* CỘT 2: GSAP TRƯỢT XUỐNG (NGƯỢC CHIỀU) */}
              <div
                ref={col2Ref}
                className="flex flex-col gap-4 will-change-transform"
              >
                {GALLERY_COLUMN_2.map((item, idx) => renderCard(item, idx))}
                {GALLERY_COLUMN_2.map((item, idx) =>
                  renderCard(item, idx + 200),
                )}
              </div>

              {/* CỘT 3: GSAP TRƯỢT LÊN */}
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

      {/* Modal Hướng dẫn Quên mật khẩu */}
      <Modal
        title={
          <div className="flex items-center gap-2 font-editorial-title text-base sm:text-lg font-bold uppercase text-zinc-900">
            <HelpCircle className="w-5 h-5 text-zinc-600" />
            <span>Khôi Phục Mật Khẩu</span>
          </div>
        }
        open={isForgotModalOpen}
        onOk={() => setIsForgotModalOpen(false)}
        onCancel={() => setIsForgotModalOpen(false)}
        footer={[
          <button
            key="ok"
            type="button"
            onClick={() => setIsForgotModalOpen(false)}
            className="atrium-pill-btn atrium-pill-btn-black text-xs py-2 px-5"
          >
            Đã Hiểu
          </button>,
        ]}
      >
        <div className="py-3 space-y-3 text-sm text-zinc-600 leading-relaxed font-editorial-body">
          <p>
            Hệ thống <strong>UTH-TV Media</strong> là cổng vận hành nội bộ. Để
            đảm bảo an toàn bảo mật thông tin, tính năng tự động đặt lại mật
            khẩu qua email được kiểm soát bởi ban quản trị.
          </p>
          <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200 space-y-2">
            <div className="flex items-center gap-2 text-zinc-800 font-semibold text-xs">
              <Phone className="w-4 h-4 text-zinc-500" />
              <span>Hotline Kỹ Thuật: 028 3899 2862</span>
            </div>
            <div className="flex items-center gap-2 text-zinc-800 font-semibold text-xs">
              <Mail className="w-4 h-4 text-zinc-500" />
              <span>Email: media@uth.edu.vn</span>
            </div>
          </div>
          <p className="text-xs text-zinc-500">
            Vui lòng liên hệ Trưởng bộ phận hoặc Quản trị viên để được cấp lại
            mật khẩu mới.
          </p>
        </div>
      </Modal>
    </div>
  );
};