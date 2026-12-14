import { useState } from "react";
import { ArrowUp, Check, ChevronDown, Loader2, Sparkles } from "lucide-react";
import type { Mode, Repository } from "../types";
import { POPOVER_DISMISS, SECTION_LABEL } from "../uiClasses";

const modeOptions: { value: Mode; label: string; description: string }[] = [
  {
    value: "hybrid",
    label: "Hybrid",
    description: "Semantic search + dependency graph",
  },
  {
    value: "paper_graph",
    label: "Paper-style graph",
    description: "LLM writes one read-only Cypher query",
  },
  {
    value: "paper_both",
    label: "Paper-style both",
    description: "Semantic search + Cypher graph agent",
  },
  { value: "semantic", label: "Semantic", description: "Find code by meaning" },
  {
    value: "baseline",
    label: "Baseline",
    description: "General knowledge, without retrieval",
  },
];

interface ChatComposerProps {
  repo: Repository | undefined;
  ready: boolean;
  ingesting: boolean;
  querying: boolean;
  busy: boolean;
  isBackendBlocked: boolean;
  backendBlockedReason: string;
  question: string;
  onQuestionChange: (q: string) => void;
  onSend: (text?: string, m?: Mode) => void;
  mode: Mode;
  onModeChange: (m: Mode) => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}

export default function ChatComposer({
  repo,
  ready,
  ingesting,
  querying,
  busy,
  isBackendBlocked,
  backendBlockedReason,
  question,
  onQuestionChange,
  onSend,
  mode,
  onModeChange,
  inputRef,
}: ChatComposerProps) {
  const [showMode, setShowMode] = useState(false);

  return (
    <div className="px-[25px] pb-[17px] max-1270:px-[19px] max-800:px-[14px] max-800:pb-[14px] max-620:px-[13px] max-620:pb-[13px] short-desktop:pb-[13px] shrink-0">
      {ingesting && (
        <div className="flex items-center justify-center gap-[7px] text-muted text-[9px] mb-[10px]">
          <Loader2 className="animate-spin" size={13} />
          Indexing your repository. Your conversation starts in a moment.
        </div>
      )}
      <div
        className={`border rounded-[16px] max-620:rounded-[14px] pt-[16px] px-[14px] pb-[11px] max-620:pt-[13px] max-620:px-[12px] max-620:pb-[9px] transition-[border-color,box-shadow] duration-150 focus-within:border-[#aabbd6] focus-within:shadow-[0_0_0_3px_#8eafd910] ${
          !ready
            ? "bg-soft border-[#dfe3e9] dark:border-[#414650] shadow-none"
            : "bg-panel border-[#dfe3e9] dark:border-[#414650] shadow-[0_2px_7px_#202d4d03]"
        }`}
      >
        <textarea
          ref={inputRef}
          className="w-full min-h-[31px] max-620:min-h-[28px] max-h-[130px] resize-none border-0 bg-transparent text-text px-[2px] text-[11px] wide:text-[13px] max-1149:text-[12px] laptop:text-[12px] max-620:text-[11px] leading-[1.7] block placeholder:text-[#9a9faa]"
          aria-label="Ask a question about your code"
          value={question}
          onChange={(e) => {
            onQuestionChange(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = `${Math.min(e.target.scrollHeight, 130)}px`;
          }}
          placeholder={
            ingesting
              ? "Your code is getting connected…"
              : !repo
                ? "Connect a repository to get started…"
                : repo.status === "failed"
                  ? "Re-index the repository to start chatting…"
                  : "Ask anything about your code…"
          }
          disabled={!ready || querying}
          rows={1}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              void onSend();
            }
          }}
        />
        <div className="flex items-center gap-[10px] mt-[9px] max-620:mt-[5px]">
          <div className="relative">
            <button
              className="border-0 rounded-[20px] bg-[#f1f3f8] text-[#5e6a82] dark:bg-[#30394c] dark:text-[#bbcae7] flex items-center justify-center gap-[6px] py-[7px] px-[9px] text-[9px] laptop:text-[10px] hover:bg-accent disabled:opacity-60"
              onClick={() => !querying && setShowMode(!showMode)}
              aria-label="Retrieval mode"
              aria-haspopup="menu"
              aria-expanded={showMode}
              disabled={querying}
              title={
                querying
                  ? "Mode selection is locked while a query is running"
                  : "Retrieval mode"
              }
            >
              <Sparkles size={14} />
              {modeOptions.find((m) => m.value === mode)?.label ?? mode}
              <ChevronDown size={13} />
            </button>
            {showMode && (
              <>
                <div
                  className={POPOVER_DISMISS}
                  onClick={() => setShowMode(false)}
                />
                <div
                  className="absolute z-[20] border border-border bg-panel rounded-[12px] shadow-[0_10px_35px_#141c3620] animate-[appear_0.15s_ease_both] bottom-[43px] left-0 w-[294px] max-620:w-[270px] pt-[14px] px-[7px] pb-[7px]"
                  role="menu"
                >
                  <span
                    className={`${SECTION_LABEL} block text-[8px] px-[9px] pb-[9px]`}
                  >
                    RETRIEVAL MODE
                  </span>
                  {modeOptions.map((m) => (
                    <button
                      key={m.value}
                      className="flex items-center justify-between border-0 bg-transparent rounded-[8px] py-[11px] px-[9px] w-full text-left hover:bg-soft"
                      role="menuitemradio"
                      aria-checked={mode === m.value}
                      onClick={() => {
                        onModeChange(m.value);
                        setShowMode(false);
                      }}
                    >
                      <span className="flex flex-col gap-[5px]">
                        <strong className="flex items-center gap-[7px] text-[11px] font-medium">
                          {m.label}
                          {m.value === "hybrid" && (
                            <small className="text-[6px] bg-green-soft text-green py-[3px] px-[5px] rounded-[4px]">
                              Recommended
                            </small>
                          )}
                        </strong>
                        <span className="text-[9px] text-muted">
                          {m.description}
                        </span>
                      </span>
                      {mode === m.value && (
                        <Check className="text-blue" size={16} />
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <span className="flex max-800:hidden items-center gap-[4px] text-[8px] laptop:text-[9px] text-subtle">
            {ready ? (
              <>
                <span className="w-[4px] h-[4px] rounded-full bg-[#9ab39b]" />
                Repository context on
              </>
            ) : (
              "Your code stays in context"
            )}
          </span>

          <button
            className="border-0 bg-[#dce6fb] text-[#536c95] rounded-full w-[31px] h-[31px] grid place-items-center ml-auto enabled:hover:bg-[#bfd0f1] enabled:hover:-translate-y-[2px] disabled:bg-[#eff1f5] disabled:text-[#b0b6c1] dark:disabled:bg-[#303641] dark:disabled:text-[#69768a]"
            onClick={() => void onSend()}
            disabled={
              !ready || !question.trim() || querying || isBackendBlocked
            }
            aria-label="Send question"
            title={
              isBackendBlocked
                ? backendBlockedReason
                : "Send question (Enter)"
            }
          >
            {busy ? (
              <Loader2 className="animate-spin" size={18} />
            ) : (
              <ArrowUp size={19} />
            )}
          </button>
        </div>
      </div>
      <div className="flex justify-between items-center pt-[10px] px-[3px] max-620:pt-[8px] text-[7.5px] wide:text-[8px] max-800:text-[6px] max-620:text-[7px] text-subtle">
        <span>Codebase can make mistakes. Follow the citations.</span>
        <span className="flex max-800:hidden max-620:flex items-center gap-[4px]">
          <kbd>↵</kbd> to send
        </span>
      </div>
    </div>
  );
}
