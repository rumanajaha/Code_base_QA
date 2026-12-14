import { useState } from "react";
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpRight,
  CircleHelp,
  GitBranch,
  Github,
  MessageSquare,
  MoreHorizontal,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCw,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import type { Ingestion, Repository } from "../types";
import type { BackendStatus } from "../hooks/useBackendStatus";
import { ICON_BTN, POPOVER_DISMISS } from "../uiClasses";

interface ChatHeaderProps {
  repo: Repository | undefined;
  currentStats: Ingestion | undefined;
  isBackendBlocked: boolean;
  backendBlockedReason: string;
  backendStatus: BackendStatus;
  ready: boolean;
  busy: boolean;
  ingesting: boolean;
  reindexing: boolean;
  hasMessages: boolean;
  isDemo: boolean;
  showEvidence: boolean;
  onToggleEvidence: () => void;
  onNewChat: () => void;
  onExportChat: () => void;
  onReindex: () => void;
  onResetDemo: () => void;
}

export default function ChatHeader({
  repo,
  currentStats,
  isBackendBlocked,
  backendStatus,
  ready,
  busy,
  ingesting,
  reindexing,
  hasMessages,
  isDemo,
  showEvidence,
  onToggleEvidence,
  onNewChat,
  onExportChat,
  onReindex,
  onResetDemo,
}: ChatHeaderProps) {
  const [showMenu, setShowMenu] = useState(false);

  return (
    <>
      {isBackendBlocked && (
        <div
          className="flex items-center justify-between gap-[12px] py-[7px] px-[18px] bg-red-500/8 border-b border-red-500/20 text-red-500 text-[11px] leading-[1.4] z-[10]"
          role="alert"
        >
          <div className="flex items-center gap-[8px] flex-1">
            <TriangleAlert className="shrink-0" size={15} />
            <span>
              <strong className="font-semibold">
                {backendStatus.state === "misconfigured"
                  ? "Backend URL misconfigured:"
                  : "Backend unreachable:"}
              </strong>{" "}
              {backendStatus.message || "Cannot communicate with backend."}{" "}
              <span className="text-muted text-[10px] ml-[4px]">
                (What to try: start the backend server; check VITE_API_URL; check CORS)
              </span>
            </span>
          </div>
          <button
            type="button"
            className="py-[4px] px-[10px] bg-red-500 text-white border-0 rounded-[5px] text-[11px] font-medium cursor-pointer shrink-0 transition-opacity duration-150 hover:opacity-90"
            onClick={() => backendStatus.retry()}
          >
            Retry
          </button>
        </div>
      )}

      <div className="h-[76px] wide:h-[78px] max-800:h-[70px] max-620:h-[68px] short-desktop:h-[69px] px-[25px] max-1270:px-[19px] max-800:px-[15px] max-620:px-[14px] border-b border-border flex items-center justify-between shrink-0">
        <div className="flex items-center gap-[11px] min-w-0">
          <span className="w-[35px] h-[35px] grid max-800:hidden place-items-center bg-soft border border-border rounded-[10px] text-[#7b8497]">
            <MessageSquare size={17} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-[10px] flex-wrap">
              <h1 className="font-display text-[14px] max-1149:text-[15px] max-620:text-[14px] laptop:text-[15px] font-[650] m-0 mb-[5px] tracking-[-0.3px] whitespace-nowrap text-ellipsis overflow-hidden">
                {repo?.name || "A new perspective on your code"}
              </h1>
              {repo?.url && (
                <a
                  href={repo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-[5px] text-[11px] text-muted py-[2px] px-[8px] border border-border rounded-[6px] no-underline transition-[color,border-color] duration-150 bg-hover hover:text-text hover:border-accent"
                  title={`Open ${repo.name} on GitHub`}
                  aria-label={`Open ${repo.name} on GitHub in a new tab`}
                >
                  <Github size={12} />
                  <span>GitHub</span>
                  <ArrowUpRight size={11} />
                </a>
              )}
            </div>
            <span className="flex items-center gap-[4px] text-[9px] laptop:text-[10px] max-620:text-[8px] text-muted">
              {repo ? (
                <>
                  <GitBranch size={11} />
                  {repo.branch}
                  <span className="mx-[3px]">·</span>
                  {repo.demo ? "Sample Python repository" : "Python repository"}
                  {currentStats && currentStats.unresolved_calls > 0 && (
                    <>
                      <span className="mx-[3px]">·</span>
                      <span
                        className="inline-flex items-center gap-[4px] text-[10.5px] text-[#b45309] bg-[#fef3c7] border border-[#fde68a] dark:text-[#fcd34d] dark:bg-[rgba(245,158,11,0.15)] dark:border-[rgba(245,158,11,0.3)] py-[1px] px-[6px] rounded-[6px] font-medium cursor-help select-none"
                        title="Calls the parser could not resolve statically (dynamic Python). The graph only contains resolved calls."
                      >
                        <CircleHelp size={11} />
                        {currentStats.unresolved_calls} unresolved calls
                      </span>
                    </>
                  )}
                </>
              ) : (
                "Your repository, in conversation"
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-[1px] max-1270:gap-0 ml-[10px] max-620:ml-[4px]">
          <button
            className={`${ICON_BTN} max-620:w-[27px]`}
            onClick={onNewChat}
            disabled={!ready || busy}
            title="New conversation"
            aria-label="New conversation"
          >
            <Plus size={18} />
          </button>

          <div className="relative">
            <button
              className={`${ICON_BTN} max-620:w-[27px]`}
              onClick={() => setShowMenu(!showMenu)}
              aria-label="Conversation options"
              aria-expanded={showMenu}
            >
              <MoreHorizontal size={20} />
            </button>
            {showMenu && (
              <>
                <div
                  className={POPOVER_DISMISS}
                  onClick={() => setShowMenu(false)}
                />
                <div className="absolute z-[20] border border-border bg-panel rounded-[12px] shadow-[0_10px_35px_#141c3620] animate-[appear_0.15s_ease_both] right-0 top-[39px] w-[205px] p-[5px]">
                  <button
                    className="py-[11px] px-[10px] flex items-center gap-[9px] w-full bg-transparent border-0 text-[10px] text-muted rounded-[7px] text-left hover:enabled:bg-soft hover:enabled:text-text disabled:opacity-40"
                    onClick={() => {
                      setShowMenu(false);
                      onReindex();
                    }}
                    disabled={!repo || ingesting || reindexing}
                  >
                    <RotateCw size={14} />
                    Re-index repository
                  </button>
                  <button
                    className="py-[11px] px-[10px] flex items-center gap-[9px] w-full bg-transparent border-0 text-[10px] text-muted rounded-[7px] text-left hover:enabled:bg-soft hover:enabled:text-text disabled:opacity-40"
                    onClick={() => {
                      setShowMenu(false);
                      onExportChat();
                    }}
                    disabled={!hasMessages}
                  >
                    <ArrowDownToLine size={14} />
                    Export conversation
                  </button>
                  <button
                    className="py-[11px] px-[10px] flex items-center gap-[9px] w-full bg-transparent border-0 text-[10px] text-muted rounded-[7px] text-left hover:enabled:bg-soft hover:enabled:text-text disabled:opacity-40"
                    onClick={() => {
                      setShowMenu(false);
                      onNewChat();
                    }}
                    disabled={!hasMessages || busy}
                  >
                    <Trash2 size={14} />
                    Clear conversation
                  </button>
                  {isDemo && (
                    <button
                      className="py-[11px] px-[10px] flex items-center gap-[9px] w-full bg-transparent border-0 text-[10px] text-muted rounded-[7px] text-left hover:enabled:bg-soft hover:enabled:text-text disabled:opacity-40"
                      onClick={() => {
                        setShowMenu(false);
                        onResetDemo();
                      }}
                      disabled={busy}
                    >
                      <ArrowLeft size={14} />
                      Show onboarding
                    </button>
                  )}
                </div>
              </>
            )}
          </div>

          <button
            className={`${ICON_BTN} max-620:w-[27px] ml-[5px] max-1149:inline-flex ${
              showEvidence ? "bg-hover text-text" : ""
            }`}
            aria-label={
              showEvidence ? "Hide evidence panel" : "Show evidence panel"
            }
            onClick={onToggleEvidence}
            title="Toggle evidence panel"
          >
            {showEvidence ? (
              <PanelRightClose size={18} />
            ) : (
              <PanelRightOpen size={18} />
            )}
          </button>
        </div>
      </div>
    </>
  );
}
