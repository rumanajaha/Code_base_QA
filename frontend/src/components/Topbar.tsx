import { useEffect, useRef, useState } from "react";
import {
  Activity,
  CircleHelp,
  Menu,
  Moon,
  Settings as SettingsIcon,
  Sun,
  Trash2,
} from "lucide-react";
import Brand from "./Brand";

interface TopbarProps {
  onOpenSidebar: () => void;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
  onOpenStatus: () => void;
  onOpenClearData: () => void;
  theme: string;
  onToggleTheme: () => void;
  isDemo: boolean;
  userInitial: string;
  displayName: string;
}

export default function Topbar({
  onOpenSidebar,
  onOpenHelp,
  onOpenSettings,
  onOpenStatus,
  onOpenClearData,
  theme,
  onToggleTheme,
  isDemo,
  userInitial,
  displayName,
}: TopbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const avatarBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        avatarBtnRef.current?.focus();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen]);

  return (
    <header className="h-[87px] short-desktop:h-[73px] max-800:h-[72px] max-620:h-[67px] shrink-0 flex items-center justify-between px-[4px] max-800:px-[2px]">
      <div className="flex items-center gap-[21px] max-1270:gap-[16px] max-800:gap-[12px] max-620:gap-[6px]">
        <button
          className="hidden max-620:inline-flex w-[31px] h-[31px] border-0 bg-transparent text-muted items-center justify-center rounded-[8px] shrink-0 p-0 hover:enabled:bg-hover hover:enabled:text-text disabled:opacity-35"
          aria-label="Open repositories"
          onClick={onOpenSidebar}
        >
          <Menu size={20} />
        </button>
        <Brand />
      </div>

      <div className="flex items-center gap-[19px] max-1270:gap-[14px] max-800:gap-[12px]">
        {isDemo && (
          <span className="bg-panel border border-border py-[7px] px-[10px] rounded-[20px] text-[10px] text-muted flex max-1149:hidden items-center gap-[6px]">
            <span className="w-[5px] h-[5px] rounded-full bg-[#a69ac8]" />
            Demo mode
          </span>
        )}
        <button
          className="border-0 bg-transparent flex items-center gap-[7px] text-[12px] text-muted py-[7px] max-620:p-[5px] hover:text-text"
          aria-label="Quick guide"
          onClick={onOpenHelp}
        >
          <CircleHelp size={16} />
          <span className="max-800:hidden">Quick guide</span>
        </button>
        <span className="h-[20px] w-px bg-border max-800:hidden" />
        <button
          className="flex items-center gap-[8px] max-620:gap-[6px] border-0 bg-transparent text-[11px] py-[5px] [&>svg]:text-muted"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
          title={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
        >
          {theme === "light" ? <Sun size={16} /> : <Moon size={16} />}
          <span className="max-800:hidden">
            {theme === "light" ? "Light" : "Dark"}
          </span>
          <span
            className={`w-[28px] h-[17px] rounded-[20px] p-[3px] inline-block ml-[3px] max-800:ml-0 ${
              theme === "dark" ? "bg-[#617ca8]" : "bg-[#e0e3e9]"
            }`}
          >
            <span
              className={`block w-[11px] h-[11px] bg-white rounded-full shadow-[0_1px_2px_#0002] transition-transform duration-200 ${
                theme === "dark" ? "translate-x-[11px]" : ""
              }`}
            />
          </span>
        </button>

        <div className="relative flex items-center" ref={menuContainerRef}>
          <button
            ref={avatarBtnRef}
            type="button"
            className="w-[29px] h-[29px] grid place-items-center bg-[#ddd5ec] text-[#625178] border-[3px] border-panel outline outline-1 outline-border text-[11px] font-[650] rounded-full cursor-pointer p-0 select-none transition-[transform,box-shadow,border-color] duration-150 hover:scale-105 hover:shadow-[0_2px_8px_rgba(0,0,0,0.12)] hover:border-accent focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={`Account menu for ${displayName || "You"}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
          >
            {userInitial}
          </button>

          {menuOpen && (
            <div
              className="absolute top-[calc(100%+10px)] right-0 min-w-[230px] bg-panel border border-border rounded-[14px] shadow-[0_16px_36px_rgba(0,0,0,0.16),0_4px_12px_rgba(0,0,0,0.08)] p-[6px] flex flex-col z-[120] animate-[appear_0.15s_ease]"
              role="menu"
              aria-label="Account options"
            >
              <div className="py-[10px] px-[12px] pb-[8px] flex flex-col gap-[2px]">
                <strong className="text-[13px] font-semibold text-text truncate">
                  {displayName || "You"}
                </strong>
                <span className="text-[11px] text-muted">Local session</span>
              </div>
              <div className="h-px bg-border my-[4px]" />
              <button
                type="button"
                className="flex items-center gap-[10px] w-full py-[8px] px-[12px] rounded-[8px] border-0 bg-transparent text-text text-[12.5px] cursor-pointer text-left transition-[background,color] duration-120 hover:bg-hover focus-visible:bg-hover focus-visible:outline-none"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenSettings();
                }}
                role="menuitem"
              >
                <SettingsIcon size={14} />
                <span>Settings…</span>
              </button>
              <button
                type="button"
                className="flex items-center gap-[10px] w-full py-[8px] px-[12px] rounded-[8px] border-0 bg-transparent text-text text-[12.5px] cursor-pointer text-left transition-[background,color] duration-120 hover:bg-hover focus-visible:bg-hover focus-visible:outline-none"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenStatus();
                }}
                role="menuitem"
              >
                <Activity size={14} />
                <span>Backend status</span>
              </button>
              <div className="h-px bg-border my-[4px]" />
              <button
                type="button"
                className="flex items-center gap-[10px] w-full py-[8px] px-[12px] rounded-[8px] border-0 bg-transparent text-[#dc2626] dark:text-[#f87171] text-[12.5px] cursor-pointer text-left transition-[background,color] duration-120 hover:bg-[#fef2f2] focus-visible:bg-[#fef2f2] dark:hover:bg-[rgba(220,38,38,0.15)] dark:focus-visible:bg-[rgba(220,38,38,0.15)] focus-visible:outline-none"
                onClick={() => {
                  setMenuOpen(false);
                  onOpenClearData();
                }}
                role="menuitem"
              >
                <Trash2 size={14} />
                <span>Clear local data…</span>
              </button>
              <div className="h-px bg-border my-[4px]" />
              <div className="py-[8px] px-[12px] pb-[6px] text-[10.5px] text-muted text-center select-none">
                Codebase Q&A Assistant · frontend v1.0
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
