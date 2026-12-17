import React, { useState } from "react"
import { Eye, EyeOff, KeyRound, Lock, Menu } from "lucide-react"
import { toast } from "@/components/ui/toast"
import { Spinner } from "@/components/ui/spinner"

import {
  AppSidebar,
  getVisibleNavItems,
  type NavItemConfig,
} from "@/components/app-sidebar"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import {
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { FeedbackDialog } from "./FeedbackDialog"
import { authApi } from "../../controllers"
import type { User } from "../../models/entities"

interface NavbarProps {
  activeTab: string
  setActiveTab: (tab: string) => void
  currentUser: User | null
  onLogout?: () => void
  children?: React.ReactNode
}

function MobileBottomDock({
  visibleItems,
  activeTab,
  setActiveTab,
  role,
}: {
  visibleItems: NavItemConfig[]
  activeTab: string
  setActiveTab: (tab: string) => void
  role?: string
}) {
  const { setOpenMobile } = useSidebar()

  const preferredOrder =
    role === "EMPLOYEE"
      ? ["portal", "jobs", "devices", "leaderboard"]
      : ["jobs", "devices", "matrix", "personnel"]

  const dockItems = preferredOrder
    .map((key) => visibleItems.find((item) => item.key === key))
    .filter((item): item is NavItemConfig => Boolean(item))
    .slice(0, 4)

  const compactLabel = (key: string, fallback: string) => {
    switch (key) {
      case "jobs":
        return "Lịch Quay"
      case "devices":
        return "Thiết Bị"
      case "matrix":
        return "Bảng Lương"
      case "personnel":
        return "Nhân Sự"
      case "portal":
        return "Cá Nhân"
      case "leaderboard":
        return "Leo Rank"
      default:
        return fallback
    }
  }

  return (
    <nav
      aria-label="Điều hướng nhanh di động"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-card/95 backdrop-blur-xl md:hidden pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-[58px] items-stretch px-1">
        {dockItems.map((item) => {
          const Icon = item.icon
          const isActive = activeTab === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setActiveTab(item.key)}
              className={cn(
                "relative flex flex-col items-center justify-center gap-0.5 border-0 bg-transparent px-1 text-[10px] font-semibold transition-colors cursor-pointer",
                isActive
                  ? "text-primary dark:text-teal-300"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2.5px] w-8 rounded-b-full bg-primary"
                />
              )}
              <Icon className={cn("size-[18px]", isActive && "stroke-[2.3]")} />
              <span className="truncate max-w-[68px]">
                {compactLabel(item.key, item.shortLabel)}
              </span>
            </button>
          )
        })}

        <button
          type="button"
          onClick={() => setOpenMobile(true)}
          className="relative flex flex-col items-center justify-center gap-0.5 border-0 bg-transparent px-1 text-[10px] font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          <Menu className="size-[18px]" />
          <span>Menu</span>
        </button>
      </div>
    </nav>
  )
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  onLogout,
  children,
}) => {
  const [isPasswordModalVisible, setIsPasswordModalVisible] = useState(false)
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState(false)
  const [loadingPassword, setLoadingPassword] = useState(false)
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [showCurrentPw, setShowCurrentPw] = useState(false)
  const [showNewPw, setShowNewPw] = useState(false)
  const [showConfirmPw, setShowConfirmPw] = useState(false)

  const visibleNavItems = getVisibleNavItems(currentUser?.role)
  const currentNav =
    visibleNavItems.find((item) => item.key === activeTab) || visibleNavItems[0]

  const resetPasswordForm = () => {
    setCurrentPassword("")
    setNewPassword("")
    setConfirmPassword("")
    setPasswordError(null)
    setShowCurrentPw(false)
    setShowNewPw(false)
    setShowConfirmPw(false)
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPasswordError(null)

    if (!currentPassword) {
      setPasswordError("Vui lòng nhập mật khẩu hiện tại!")
      return
    }
    if (!newPassword) {
      setPasswordError("Vui lòng nhập mật khẩu mới!")
      return
    }
    if (newPassword.length < 6) {
      setPasswordError("Mật khẩu phải có ít nhất 6 ký tự!")
      return
    }
    if (!confirmPassword) {
      setPasswordError("Vui lòng xác nhận mật khẩu mới!")
      return
    }
    if (confirmPassword !== newPassword) {
      setPasswordError("Mật khẩu xác nhận không khớp!")
      return
    }

    try {
      setLoadingPassword(true)
      await authApi.changePassword(currentPassword, newPassword)
      toast.success("Đổi mật khẩu thành công! Vui lòng ghi nhớ mật khẩu mới.")
      setIsPasswordModalVisible(false)
      resetPasswordForm()
    } catch (error: any) {
      const msg = error?.message || "Không thể đổi mật khẩu"
      setPasswordError(msg)
      toast.error(`Đổi mật khẩu thất bại: ${msg}`)
    } finally {
      setLoadingPassword(false)
    }
  }

  return (
    <SidebarProvider>
      <AppSidebar
        variant="inset"
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        currentUser={currentUser}
        onOpenChangePassword={() => {
          resetPasswordForm()
          setIsPasswordModalVisible(true)
        }}
        onOpenFeedback={() => setIsFeedbackModalOpen(true)}
        onLogout={onLogout}
      />

      <SidebarInset className="min-w-0 bg-background md:rounded-2xl md:border md:border-solid md:border-border/80 md:shadow-sm">
        <SiteHeader
          currentNav={currentNav}
          currentUser={currentUser}
          setActiveTab={setActiveTab}
        />

        <div className="flex flex-1 flex-col min-w-0 overflow-x-hidden pb-[74px] md:pb-0">
          <div className="w-full max-w-[1660px] mx-auto px-3.5 py-4 sm:px-5 sm:py-5 lg:px-7 lg:py-6 min-w-0">
            {children}
          </div>
        </div>
      </SidebarInset>

      <MobileBottomDock
        visibleItems={visibleNavItems}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        role={currentUser?.role}
      />

      <Dialog
        open={isPasswordModalVisible}
        onOpenChange={(open) => {
          setIsPasswordModalVisible(open)
          if (!open) resetPasswordForm()
        }}
      >
        <DialogContent className="sm:max-w-[460px] rounded-2xl border border-border bg-card p-6 text-foreground shadow-xl">
          <DialogHeader>
            <DialogTitle className="font-editorial-title text-base sm:text-lg text-foreground">
              Đổi Mật Khẩu Tài Khoản
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground pt-1">
              Cập nhật mật khẩu bảo mật cho tài khoản UTH-TV Media của bạn.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-xl border border-border/80 bg-muted/60 p-3 text-xs text-muted-foreground leading-relaxed">
            <strong className="text-foreground">Lưu ý:</strong> Mật khẩu mới phải có tối thiểu 6 ký tự. Sau khi đổi mật khẩu, bạn sẽ sử dụng mật khẩu mới cho lần đăng nhập tiếp theo.
          </div>

          <form onSubmit={handleChangePassword} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="uth-current-password" className="text-xs font-bold text-foreground">
                  Mật khẩu hiện tại
                </FieldLabel>
                <InputGroup className="h-10 border-input">
                  <InputGroupAddon align="inline-start">
                    <Lock className="size-4 text-muted-foreground" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="uth-current-password"
                    type={showCurrentPw ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Nhập mật khẩu hiện tại"
                    className="text-sm"
                    autoComplete="current-password"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      tabIndex={-1}
                      onClick={() => setShowCurrentPw((v) => !v)}
                      aria-label={showCurrentPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showCurrentPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </Field>

              <Field>
                <FieldLabel htmlFor="uth-new-password" className="text-xs font-bold text-foreground">
                  Mật khẩu mới
                </FieldLabel>
                <InputGroup className="h-10 border-input">
                  <InputGroupAddon align="inline-start">
                    <KeyRound className="size-4 text-muted-foreground" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="uth-new-password"
                    type={showNewPw ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
                    className="text-sm"
                    autoComplete="new-password"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      tabIndex={-1}
                      onClick={() => setShowNewPw((v) => !v)}
                      aria-label={showNewPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showNewPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
                <FieldDescription>Mật khẩu mới phải có tối thiểu 6 ký tự.</FieldDescription>
              </Field>

              <Field>
                <FieldLabel htmlFor="uth-confirm-password" className="text-xs font-bold text-foreground">
                  Xác nhận mật khẩu mới
                </FieldLabel>
                <InputGroup className="h-10 border-input">
                  <InputGroupAddon align="inline-start">
                    <KeyRound className="size-4 text-muted-foreground" />
                  </InputGroupAddon>
                  <InputGroupInput
                    id="uth-confirm-password"
                    type={showConfirmPw ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    className="text-sm"
                    autoComplete="new-password"
                  />
                  <InputGroupAddon align="inline-end">
                    <InputGroupButton
                      size="icon-xs"
                      tabIndex={-1}
                      onClick={() => setShowConfirmPw((v) => !v)}
                      aria-label={showConfirmPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showConfirmPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </InputGroupButton>
                  </InputGroupAddon>
                </InputGroup>
              </Field>

              {passwordError && (
                <FieldError className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 font-semibold text-destructive">
                  {passwordError}
                </FieldError>
              )}
            </FieldGroup>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={loadingPassword}
                onClick={() => {
                  setIsPasswordModalVisible(false)
                  resetPasswordForm()
                }}
                className="rounded-lg px-4 py-2 text-xs font-semibold"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={loadingPassword}
                className="rounded-lg px-4 py-2 text-xs font-bold"
              >
                {loadingPassword && <Spinner className="size-3.5" />}
                <span>Cập Nhật Mật Khẩu</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <FeedbackDialog
        open={isFeedbackModalOpen}
        onOpenChange={setIsFeedbackModalOpen}
        currentUser={currentUser}
      />
    </SidebarProvider>
  )
}
