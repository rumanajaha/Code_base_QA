import { useEffect } from "react";
import { CircleHelp, Sparkles, TriangleAlert } from "lucide-react";
import type { Citation, Ingestion, Message, Mode, Repository } from "../types";
import type { BackendStatus } from "../hooks/useBackendStatus";
import { PANEL_SURFACE } from "../uiClasses";
import AnswerCard from "./AnswerCard";
import ChatHeader from "./ChatHeader";
import ChatWelcome from "./ChatWelcome";
import ChatComposer from "./ChatComposer";
import QueryErrorCard from "./QueryErrorCard";

interface ChatPanelProps {
  repo: Repository | undefined;
  currentStats: Ingestion | undefined;
  messages: Message[];
  selectedAnswerId: string;
  onOpenCitation: (c: Citation, answerId?: string) => void;
  onInspectAnswer: (id: string) => void;
  showEvidence: boolean;
  onToggleEvidence: () => void;
  onNewChat: () => void;
  onExportChat: () => void;
  onReindex: () => void;
  onResetDemo: () => void;
  onConnect: () => void;
  querying: boolean;
  busy: boolean;
  ready: boolean;
  ingesting: boolean;
  reindexing: boolean;
  question: string;
  onQuestionChange: (q: string) => void;
  onSend: (text?: string, m?: Mode) => void;
  mode: Mode;
  onModeChange: (m: Mode) => void;
  backendStatus: BackendStatus;
  isBackendBlocked: boolean;
  backendBlockedReason: string;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  endRef: React.RefObject<HTMLDivElement | null>;
  isDemo: boolean;
  userInitial?: string;
  elapsedQuerySeconds?: number;
  onCancelQuery?: () => void;
  onReloadRepos?: () => void;
}

export default function ChatPanel({
  repo,
  currentStats,
  messages,
  selectedAnswerId,
  onOpenCitation,
  onInspectAnswer,
  showEvidence,
  onToggleEvidence,
  onNewChat,
  onExportChat,
  onReindex,
  onResetDemo,
  onConnect,
  querying,
  busy,
  ready,
  ingesting,
  reindexing,
  question,
  onQuestionChange,
  onSend,
  mode,
  onModeChange,
  backendStatus,
  isBackendBlocked,
  backendBlockedReason,
  inputRef,
  endRef,
  isDemo,
  userInitial = "U",
  elapsedQuerySeconds = 0,
  onCancelQuery,
  onReloadRepos,
}: ChatPanelProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        return;
      }
      if (
        e.key === "/" &&
        !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName || "")
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [inputRef]);

  return (
    <main
      className={`${PANEL_SURFACE} flex flex-col flex-1 min-w-0 relative max-620:rounded-[15px]`}
    >
      <ChatHeader
        repo={repo}
        currentStats={currentStats}
        isBackendBlocked={isBackendBlocked}
        backendBlockedReason={backendBlockedReason}
        backendStatus={backendStatus}
        ready={ready}
        busy={busy}
        ingesting={ingesting}
        reindexing={reindexing}
        hasMessages={messages.length > 0}
        isDemo={isDemo}
        showEvidence={showEvidence}
        onToggleEvidence={onToggleEvidence}
        onNewChat={onNewChat}
        onExportChat={onExportChat}
        onReindex={onReindex}
        onResetDemo={onResetDemo}
      />

      <div
        className="flex-1 overflow-auto min-h-0 scroll-smooth"
        aria-live="polite"
      >
        {!messages.length ? (
          <ChatWelcome
            repo={repo}
            currentStats={currentStats}
            ready={ready}
            querying={querying}
            onSend={onSend}
            onConnect={onConnect}
          />
        ) : (
          <div className="max-w-[790px] pt-[18px] px-[29px] pb-[28px] max-800:py-[18px] max-800:px-[19px] max-620:pt-[16px] max-620:px-[17px] max-620:pb-[24px] mx-auto">
            <div className="flex items-center gap-[12px] text-subtle text-[7px] tracking-[1.15px] mb-[21px]">
              <span className="flex-1 h-px bg-border" />
              THE CONVERSATION STARTS HERE
              <span className="flex-1 h-px bg-border" />
            </div>
            {currentStats && currentStats.unresolved_calls > 0 && (
              <div className="flex items-center gap-[10px] py-[7px] px-[12px] bg-hover border border-border rounded-[8px] mt-[6px] mb-[14px]">
                <span
                  className="inline-flex items-center gap-[4px] text-[10.5px] text-[#b45309] bg-[#fef3c7] border border-[#fde68a] dark:text-[#fcd34d] dark:bg-[rgba(245,158,11,0.15)] dark:border-[rgba(245,158,11,0.3)] py-[1px] px-[6px] rounded-[6px] font-medium cursor-help select-none"
                  title="Calls the parser could not resolve statically (dynamic Python). The graph only contains resolved calls."
                >
                  <CircleHelp size={12} />
                  {currentStats.unresolved_calls} unresolved calls
                </span>
                <span className="text-[11px] text-muted">
                  Calls the parser could not resolve statically (dynamic Python). The graph only contains resolved calls.
                </span>
              </div>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`animate-[appear_0.3s_ease_both] ${
                  m.role === "user"
                    ? "flex justify-end mt-[23px] mb-[27px]"
                    : ""
                }`}
              >
                {m.role === "user" ? (
                  <div className="flex items-start gap-[11px] max-w-[91%] text-[12px] max-620:text-[11px]">
                    <span className="bg-[#edf2fb] text-[#4b5e7e] dark:bg-[#303d55] dark:text-[#c5d4ed] py-[12px] px-[16px] max-620:py-[11px] max-620:px-[13px] rounded-[13px_13px_3px_13px] leading-[1.8] whitespace-pre-wrap">
                      {m.text}
                    </span>
                    <span className="w-[24px] h-[24px] rounded-full bg-[#e6dfef] text-[#82718d] grid max-620:hidden place-items-center text-[9px] shrink-0 mt-[8px]">
                      {userInitial || "U"}
                    </span>
                  </div>
                ) : m.answer ? (
                  <AnswerCard
                    answer={m.answer}
                    selected={m.id === selectedAnswerId}
                    onCitation={(c) => onOpenCitation(c, m.id)}
                    onInspect={() => onInspectAnswer(m.id)}
                    onAskAgainInMode={(newMode) => {
                      const q = messages
                        .slice(0, messages.findIndex((msg) => msg.id === m.id))
                        .reverse()
                        .find((msg) => msg.role === "user")?.text;
                      if (q) {
                        onSend(q, newMode);
                      }
                    }}
                    querying={querying}
                  />
                ) : (
                  <QueryErrorCard
                    message={m}
                    repo={repo}
                    querying={querying}
                    onSend={onSend}
                    onQuestionChange={onQuestionChange}
                    onReloadRepos={onReloadRepos}
                    inputRef={inputRef}
                  />
                )}
              </div>
            ))}
            {busy && (
              <div
                className="flex flex-col items-start gap-[8px] mt-[18px] mb-[15px] text-[11px] text-muted"
                role="status"
              >
                <div className="flex items-center gap-[10px] text-[11px] text-muted">
                  <Sparkles
                    className="text-[#98aace] animate-[pulse-soft_1.5s_ease-in-out_infinite]"
                    size={17}
                  />
                  <span>Connecting the dots ({elapsedQuerySeconds}s)</span>
                  <span className="flex gap-[3px]">
                    <i className="w-[3px] h-[3px] rounded-full bg-[#9fa9be] animate-[pulse-soft_1s_infinite]" />
                    <i className="w-[3px] h-[3px] rounded-full bg-[#9fa9be] animate-[pulse-soft_1s_infinite] [animation-delay:0.15s]" />
                    <i className="w-[3px] h-[3px] rounded-full bg-[#9fa9be] animate-[pulse-soft_1s_infinite] [animation-delay:0.3s]" />
                  </span>
                  {onCancelQuery && (
                    <button
                      type="button"
                      className="ml-[8px] bg-panel border border-border rounded-[4px] text-muted text-[10px] font-medium py-[2px] px-[8px] cursor-pointer transition-all duration-150 hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/30"
                      onClick={onCancelQuery}
                      title="Abort query and restore question into input box"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                {elapsedQuerySeconds >= 15 && (
                  <div className="flex items-center gap-[8px] text-[11px] leading-[1.45] text-[#b28d66] bg-[#fffaf4] border border-[#f1dfcc] dark:bg-[rgba(217,119,6,0.1)] dark:border-[rgba(217,119,6,0.25)] dark:text-[#f59e0b] rounded-[6px] py-[7px] px-[11px] animate-[appear_0.25s_ease-out] max-w-[520px]">
                    <TriangleAlert size={14} />
                    <span>
                      Still working. The language model may be rate-limited; this can take up to a few minutes.
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <ChatComposer
        repo={repo}
        ready={ready}
        ingesting={ingesting}
        querying={querying}
        busy={busy}
        isBackendBlocked={isBackendBlocked}
        backendBlockedReason={backendBlockedReason}
        question={question}
        onQuestionChange={onQuestionChange}
        onSend={onSend}
        mode={mode}
        onModeChange={onModeChange}
        inputRef={inputRef}
      />
    </main>
  );
}
