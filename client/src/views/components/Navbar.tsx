import React, { useState } from "react"
import { Eye, EyeOff, KeyRound, Loader2, Lock } from "lucide-react"
import { toast } from "@/components/ui/toast"
import { Spinner } from "@/components/ui/spinner"

import {
  AppSidebar,
  getVisibleNavItems,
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { authApi } from "../../controllers"
import type { User } from "../../models/entities"

interface NavbarProps {
  activeTab: string
  setActiveTab: (tab: string) => void
  currentUser: User | null
  onLogout?: () => void
  children?: React.ReactNode
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  onLogout,
  children,
}) => {
  const [isPasswordModalVisible, setIsPasswordModalVisible] = useState(false)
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
        onLogout={onLogout}
      />

      <SidebarInset className="min-w-0 bg-white md:border md:border-solid md:border-[#cbd5e1]">
        <SiteHeader
          currentNav={currentNav}
          currentUser={currentUser}
          setActiveTab={setActiveTab}
        />

        <div className="flex flex-1 flex-col min-w-0 overflow-x-hidden">
          <div className="w-full max-w-[1680px] mx-auto px-3.5 py-4 sm:px-5 sm:py-5 lg:px-6 lg:py-6 min-w-0">
            {children}
          </div>
        </div>
      </SidebarInset>

      <Dialog
        open={isPasswordModalVisible}
        onOpenChange={(open) => {
          setIsPasswordModalVisible(open)
          if (!open) resetPasswordForm()
        }}
      >
        <DialogContent className="sm:max-w-[460px] rounded-xl border border-[#cbd5e1] bg-white p-6 text-[#0f172a]">
          <DialogHeader>
            <DialogTitle className="font-editorial-title text-base sm:text-lg text-[#0f172a]">
              🔐 Đổi Mật Khẩu Tài Khoản
            </DialogTitle>
            <DialogDescription className="text-xs text-[#64748b] pt-1">
              Cập nhật mật khẩu bảo mật cho tài khoản UTH-TV Media của bạn.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs text-[#475569] leading-relaxed">
            💡 <strong>Lưu ý:</strong> Mật khẩu mới phải có tối thiểu 6 ký tự. Sau khi đổi mật khẩu, bạn sẽ sử dụng mật khẩu mới cho lần đăng nhập tiếp theo.
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="uth-current-password" className="text-xs font-bold text-[#334155]">
                Mật khẩu hiện tại
              </Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                <Input
                  id="uth-current-password"
                  type={showCurrentPw ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Nhập mật khẩu hiện tại"
                  className="h-10 rounded-lg border-[#cbd5e1] pl-9 pr-9 text-sm focus-visible:ring-[#007a73]"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowCurrentPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a]"
                >
                  {showCurrentPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="uth-new-password" className="text-xs font-bold text-[#334155]">
                Mật khẩu mới
              </Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                <Input
                  id="uth-new-password"
                  type={showNewPw ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
                  className="h-10 rounded-lg border-[#cbd5e1] pl-9 pr-9 text-sm focus-visible:ring-[#007a73]"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowNewPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a]"
                >
                  {showNewPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="uth-confirm-password" className="text-xs font-bold text-[#334155]">
                Xác nhận mật khẩu mới
              </Label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                <Input
                  id="uth-confirm-password"
                  type={showConfirmPw ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  className="h-10 rounded-lg border-[#cbd5e1] pl-9 pr-9 text-sm focus-visible:ring-[#007a73]"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowConfirmPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#0f172a]"
                >
                  {showConfirmPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {passwordError && (
              <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs font-semibold text-[#b91c1c]">
                {passwordError}
              </div>
            )}

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={loadingPassword}
                onClick={() => {
                  setIsPasswordModalVisible(false)
                  resetPasswordForm()
                }}
                className="rounded-lg border-[#cbd5e1] bg-white px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#f1f5f9]"
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={loadingPassword}
                className="rounded-lg bg-[#007a73] px-4 py-2 text-xs font-bold text-white hover:bg-[#005f5a]"
              >
                {loadingPassword && <Spinner className="size-3.5" />}
                <span>Cập Nhật Mật Khẩu</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  )
}
