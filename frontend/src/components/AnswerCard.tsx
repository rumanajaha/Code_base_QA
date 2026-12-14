import { useState } from "react";
import {
  Check,
  CheckCheck,
  ChevronDown,
  Copy,
  FileText,
  GitBranch,
  RotateCw,
  ShieldCheck,
  TriangleAlert,
  Zap,
} from "lucide-react";
import type { Answer, Citation, Mode } from "../types";
import { ICON_BTN_SM, POPOVER_DISMISS, TEXT_BTN } from "../uiClasses";
import RichText from "./RichText";
import SourcesUsedList from "./SourcesUsedList";

export { RichText };

const ALL_MODES: { value: Mode; label: string; desc: string }[] = [
  { value: "hybrid", label: "Hybrid", desc: "Best of both: semantic search + call graph" },
  { value: "paper_graph", label: "Paper-style graph", desc: "LLM-generated read-only Cypher query" },
  { value: "paper_both", label: "Paper-style both", desc: "Semantic search + Cypher graph agent" },
  { value: "semantic", label: "Semantic", desc: "Embeddings only; pure vector search" },
  { value: "baseline", label: "Baseline", desc: "Direct LLM generation without retrieval" },
];

export default function AnswerCard({
  answer,
  onCitation,
  onInspect,
  selected,
  onAskAgainInMode,
  querying = false,
}: {
  answer: Answer;
  onCitation: (c: Citation) => void;
  onInspect: () => void;
  selected: boolean;
  onAskAgainInMode?: (mode: Mode) => void;
  querying?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [showModeMenu, setShowModeMenu] = useState(false);

  const copyPlain = async () => {
    try {
      await navigator.clipboard.writeText(answer.text);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      setCopiedText(false);
    }
  };

  const copyMarkdown = async () => {
    try {
      let md = answer.text;
      if (answer.citations && answer.citations.length > 0) {
        md += "\n\n### Sources Used\n";
        answer.citations.forEach((c, idx) => {
          const loc =
            c.start_line === c.end_line
              ? `${c.file_path}:${c.start_line}`
              : `${c.file_path}:${c.start_line}-${c.end_line}`;
          md += `${idx + 1}. \`${loc}\`${c.valid ? "" : " *(unverified)*"}\n`;
        });
      }
      await navigator.clipboard.writeText(md.trim());
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      setCopiedMd(false);
    }
  };

  const otherModes = ALL_MODES.filter((m) => m.value !== answer.mode);

  return (
    <article className={selected ? "selected-answer" : ""}>
      <div className="flex items-center gap-[8px] text-[11px] font-semibold mb-[17px]">
        <span className="w-[24px] h-[24px] bg-[#f0f2f8] border border-[#e5e9f2] dark:bg-[#303849] dark:border-[#3d465b] rounded-[7px] flex items-center justify-center gap-0 text-[#7e92b4] dark:text-[#a7bddf] font-semibold font-display">
          <span className="text-[16px]">c</span>
          <span className="text-[14px] -ml-[2px] -mt-[4px]">↗</span>
        </span>
        <span>Codebase</span>
        <span className="text-[6px] tracking-[1.1px] text-subtle font-normal ml-[3px] max-800:hidden">
          REPOSITORY ANSWER
        </span>
      </div>

      <RichText text={answer.text} answer={answer} onCitation={onCitation} />

      {/* Collapsible Sources used section */}
      <SourcesUsedList
        retrieved={answer.retrieved}
        onCitation={onCitation}
      />

      <div className="flex flex-wrap items-center gap-[7px] max-800:gap-[5px] mt-[21px]">
        {answer.grounding_score !== null && (
          <button
            className={`text-[8px] max-620:text-[7px] flex items-center gap-[4px] py-[5px] px-[7px] border rounded-[6px] ${
              answer.low_confidence
                ? "bg-[#fff6e4] border-[#f2e0bc] text-[#aa8030] dark:bg-[#483b24] dark:border-[#675332] dark:text-[#e2bd76]"
                : "border-[#dcebdd] dark:border-[#3a5846] bg-green-soft text-green"
            }`}
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
            title={
              answer.unsupported_items.length
                ? answer.unsupported_items
                    .map((x) =>
                      typeof x === "string" ? x : JSON.stringify(x),
                    )
                    .join("\n")
                : "All cited claims are supported by retrieved code."
            }
          >
            {answer.low_confidence ? (
              <TriangleAlert size={13} />
            ) : (
              <ShieldCheck size={13} />
            )}{" "}
            {answer.low_confidence ? "Low confidence" : "Grounded"}{" "}
            {answer.grounding_score.toFixed(2)}
            <ChevronDown size={12} />
          </button>
        )}
        {answer.query_type && (
          <span className="flex items-center gap-[3px] bg-soft py-[4px] px-[6px] rounded-[5px] text-[8px] max-620:text-[7px] text-muted">
            {answer.query_type.replace(/_/g, " ")}
          </span>
        )}
        <span className="flex items-center gap-[3px] bg-soft py-[4px] px-[6px] rounded-[5px] text-[8px] max-620:text-[7px] text-muted">
          <Zap size={11} />
          {answer.mode}
        </span>
        <span className="text-[8px] max-620:text-[7px] text-subtle ml-auto">
          {(answer.latency_ms / 1000).toFixed(2)}s
        </span>
      </div>

      {expanded && answer.grounding_score !== null && (
        <div
          className={`text-[10px] leading-[1.7] rounded-[8px] p-[12px] mt-[10px] ${
            answer.low_confidence
              ? "bg-[#fff6e4] text-[#a17b32] dark:bg-[#483b24] dark:text-[#e2bd76]"
              : "bg-green-soft text-green"
          }`}
        >
          <strong className="font-[550]">
            {answer.low_confidence
              ? "Review this answer carefully"
              : "Evidence you can verify"}
          </strong>
          {answer.unsupported_items.length ? (
            <ul className="pl-[16px] my-[7px] list-disc">
              {answer.unsupported_items.map((x, i) => (
                <li key={i}>{typeof x === "string" ? x : JSON.stringify(x)}</li>
              ))}
            </ul>
          ) : (
            <p className="my-[5px]">
              All cited claims are supported by the retrieved code. Click a
              citation to inspect the exact lines.
            </p>
          )}
          {answer.tokens_used !== null && (
            <span className="text-[8px] opacity-75">
              {answer.tokens_used.toLocaleString()} tokens used
            </span>
          )}
        </div>
      )}

      <div className="mt-[14px] border-t border-border pt-[11px] pb-[8px] flex items-center gap-[9px]">
        <button className={TEXT_BTN} onClick={onInspect}>
          <GitBranch size={14} /> {answer.retrieved.length} sources retrieved{" "}
          <span>↗</span>
        </button>

        <div className="flex items-center gap-[6px] ml-auto">
          {/* Copy plain answer */}
          <button
            className={ICON_BTN_SM}
            onClick={copyPlain}
            title={copiedText ? "Copied" : "Copy answer"}
            aria-label={copiedText ? "Copied answer" : "Copy answer"}
          >
            {copiedText ? <CheckCheck size={14} /> : <Copy size={14} />}
          </button>

          {/* Copy as Markdown */}
          <button
            className={ICON_BTN_SM}
            onClick={copyMarkdown}
            title={
              copiedMd
                ? "Copied Markdown"
                : "Copy as Markdown (with citations)"
            }
            aria-label={
              copiedMd
                ? "Copied Markdown"
                : "Copy as Markdown including citations"
            }
          >
            {copiedMd ? <CheckCheck size={14} /> : <FileText size={14} />}
          </button>

          {/* Ask again in another mode */}
          {onAskAgainInMode && (
            <div className="relative">
              <button
                className="text-[10px] py-[3px] px-[8px] rounded-[5px] bg-panel border border-border text-muted cursor-pointer flex items-center gap-[4px] transition-all duration-150 hover:enabled:text-text hover:enabled:border-subtle disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => setShowModeMenu(!showModeMenu)}
                disabled={querying}
                title="Ask this question again in another retrieval mode"
                aria-haspopup="menu"
                aria-expanded={showModeMenu}
              >
                <RotateCw size={12} />
                <span>Ask again in…</span>
                <ChevronDown size={11} />
              </button>
              {showModeMenu && (
                <>
                  <div
                    className={POPOVER_DISMISS}
                    onClick={() => setShowModeMenu(false)}
                  />
                  <div
                    className="absolute bottom-[calc(100%+6px)] right-0 w-[230px] bg-panel dark:bg-[#181c24] border border-border rounded-[8px] shadow-[0_10px_25px_-5px_rgba(0,0,0,0.15)] dark:shadow-[0_10px_25px_-5px_rgba(0,0,0,0.5)] p-[6px] z-[100] flex flex-col gap-[2px]"
                    role="menu"
                  >
                    <span className="text-[9px] font-bold tracking-[0.5px] text-muted py-[4px] px-[8px]">
                      ASK IN ANOTHER MODE
                    </span>
                    {otherModes.map((m) => (
                      <button
                        key={m.value}
                        role="menuitem"
                        className="flex flex-col items-start gap-[2px] w-full py-[6px] px-[8px] bg-transparent border-0 rounded-[6px] cursor-pointer text-left text-text transition-colors duration-150 hover:bg-hover dark:hover:bg-white/[0.06]"
                        onClick={() => {
                          setShowModeMenu(false);
                          onAskAgainInMode(m.value);
                        }}
                      >
                        <strong className="text-[11px]">{m.label}</strong>
                        <small className="text-[9px] text-muted">
                          {m.desc}
                        </small>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {answer.grounding_score !== null && (
          <span className="flex max-800:hidden items-center gap-[3px] text-[7px] text-subtle">
            <Check size={12} />{" "}
            {answer.low_confidence ? "Review recommended" : "Citations checked"}
          </span>
        )}
      </div>
    </article>
  );
}
