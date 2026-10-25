import logoIcon from "@/assets/logo-icon.png";
import { useState, useEffect } from "react";
import { useBackClose } from "@/hooks/useBackClose";
import { useNavigate } from "@tanstack/react-router";
import { LogOut, Moon, Search, Sun, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { GlobalSearch } from "./GlobalSearch";
import { useTheme } from "@/hooks/useTheme";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

type Props = {
  title: string;
  subtitle?: string;
  user?: { name: string; role: string } | null;
};

export function AppTopbar({ title, subtitle, user: explicitUser }: Props) {
  const { user: ctxUser, logout } = useAuth();
  const qc = useQueryClient();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  useBackClose(mobileSearchOpen, () => setMobileSearchOpen(false));
  // Incrementing this tells the desktop GlobalSearch to focus itself
  const [desktopFocusTrigger, setDesktopFocusTrigger] = useState(0);

  const display = explicitUser ?? (ctxUser
    ? { name: ctxUser.full_name ?? "User", role: ctxUser.tenant_name ?? ctxUser.role ?? "" }
    : { name: "User", role: "" });

  const initials = (display.name || "U")
    .split(" ").map((p) => p[0]).join("").slice(0, 2).toUpperCase();

  // Global ⌘K / Ctrl+K shortcut
  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        const isMobile = window.innerWidth < 768;
        if (isMobile) {
          setMobileSearchOpen(true);
        } else {
          setDesktopFocusTrigger((n) => n + 1);
        }
      }
    }
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, []);

  async function handleLogout() {
    try {
      qc.clear(); // Clear cache when logging out
      await logout();
      toast.success("Signed out");
    } catch {
      toast.success("Signed out");
    }
    navigate({ to: "/login", replace: true });
  }

  return (
    <>
      <header className="safe-pad-top sticky top-0 z-30 flex flex-row items-center justify-between gap-3 text-on-ink shadow-[var(--shadow-elegant)] px-4 py-2.5 [&_.text-muted-foreground]:text-on-ink/70 [&_button]:text-on-ink [&_button:hover]:bg-on-ink/10" style={{ backgroundImage: "var(--gradient-header)" }} data-x=" md:px-8 md:py-4">
        {/* Brand mark */}
        <div className="mr-1 flex shrink-0 items-center gap-2.5 lg:mr-4 lg:border-r lg:border-on-ink/15 lg:pr-6">
          <div className="relative">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-xl text-primary-foreground shadow-[var(--shadow-elegant)] lg:h-10 lg:w-10"
              style={{ backgroundImage: "var(--gradient-primary)" }}
            >
              <img src={logoIcon} alt="SipTrack" className="absolute inset-0 h-full w-full rounded-xl object-cover" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-success ring-2 ring-background" />
          </div>
          <span className="hidden font-display text-lg font-extrabold tracking-tight lg:inline">SipTrack</span>
        </div>

        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[19px] font-extrabold tracking-tight md:text-3xl">{title}</h1>
          {subtitle && (
            <p className="hidden text-sm text-muted-foreground sm:block">{subtitle}</p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          {/* Desktop global search */}
          <div className="hidden md:block">
            <GlobalSearch mode="desktop" focusTrigger={desktopFocusTrigger} />
          </div>

          {/* Mobile search icon */}
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 md:hidden"
            aria-label="Search (Ctrl+K)"
            onClick={() => setMobileSearchOpen(true)}
          >
            <Search className="h-5 w-5" />
          </Button>

          {/* Dark / light mode toggle */}
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 md:h-9 md:w-9"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-[18px] w-[18px] md:h-4 md:w-4" />
            ) : (
              <Moon className="h-[18px] w-[18px] md:h-4 md:w-4" />
            )}
          </Button>

          <div className="flex items-center gap-2 rounded-full border border-on-ink/15 bg-on-ink/10 pl-1 pr-2 py-1 shadow-[var(--shadow-soft)] md:pr-3">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-primary-foreground"
              style={{ backgroundImage: "var(--gradient-primary)" }}
            >
              {initials}
            </div>
            <div className="hidden md:block leading-tight">
              <div className="text-xs font-semibold">{display.name}</div>
              <div className="text-[10px] text-muted-foreground">{display.role}</div>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 md:h-9 md:w-9"
            onClick={handleLogout}
            aria-label="Sign out"
          >
            <LogOut className="h-[18px] w-[18px] md:h-4 md:w-4" />
          </Button>
        </div>
      </header>

      {/* Mobile search sheet */}
      <Sheet open={mobileSearchOpen} onOpenChange={setMobileSearchOpen}>
        <SheetContent
          side="top"
          className="rounded-b-2xl border-b border-border px-4 pt-4 pb-5"
          style={{ paddingTop: "calc(1rem + env(safe-area-inset-top, 0px))" }}
        >
          <SheetHeader className="mb-3">
            <SheetTitle className="text-left text-base">Search</SheetTitle>
          </SheetHeader>
          <GlobalSearch
            mode="overlay"
            autoFocus
            onClose={() => setMobileSearchOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
