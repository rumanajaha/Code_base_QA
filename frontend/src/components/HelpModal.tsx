import { ArrowRight, Database, X } from "lucide-react";
import { ICON_BTN, MODAL_BACKDROP, PRIMARY_BTN } from "../uiClasses";
import Brand from "./Brand";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDemo: boolean;
}

export default function HelpModal({
  isOpen,
  onClose,
  isDemo,
}: HelpModalProps) {
  if (!isOpen) return null;

  return (
    <div className={MODAL_BACKDROP} onClick={onClose}>
      <div
        className="w-[500px] py-[28px] px-[32px] max-620:p-[24px] bg-panel border border-border rounded-[21px] shadow-[0_30px_80px_#141b3030] animate-[rise_0.2s_ease] max-h-[calc(100dvh-50px)] max-620:max-h-[calc(100dvh-32px)] overflow-auto"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-[32px]">
          <Brand small />
          <button
            className={ICON_BTN}
            aria-label="Close guide"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>
        <span className="text-[7px] font-semibold tracking-[1.55px] text-[#8c92a0] inline-flex items-center gap-[6px]">
          A CLEARER VIEW OF YOUR CODE
        </span>
        <h2
          id="help-title"
          className="font-display font-medium text-[26px] max-620:text-[23px] tracking-[-1px] leading-[1.4] mt-[12px] mb-[27px]"
        >
          Start with a question.
          <br />
          Leave with understanding.
        </h2>
        <div className="flex gap-[17px] mb-[23px]">
          <span className="font-mono text-[#a3b2cb] text-[11px] pt-[3px]">
            01
          </span>
          <div>
            <strong className="text-[11px] font-[550]">
              Bring your repository
            </strong>
            <p className="text-[10px] text-muted leading-[1.9] mt-[5px] mb-0">
              Connect a GitHub Python repository and choose a branch. Wait
              for files, code chunks, and dependencies to be indexed.
            </p>
          </div>
        </div>
        <div className="flex gap-[17px] mb-[23px]">
          <span className="font-mono text-[#a3b2cb] text-[11px] pt-[3px]">
            02
          </span>
          <div>
            <strong className="text-[11px] font-[550]">
              Follow your curiosity
            </strong>
            <p className="text-[10px] text-muted leading-[1.9] mt-[5px] mb-0">
              Ask about a flow, a function, or how files connect. Adaptive
              mode chooses a retrieval strategy for your question.
            </p>
          </div>
        </div>
        <div className="flex gap-[17px] mb-[23px]">
          <span className="font-mono text-[#a3b2cb] text-[11px] pt-[3px]">
            03
          </span>
          <div>
            <strong className="text-[11px] font-[550]">See the evidence</strong>
            <p className="text-[10px] text-muted leading-[1.9] mt-[5px] mb-0">
              Click citations for exact code. Open Retrieval to inspect
              semantic matches, graph connections, and the grounding score.
            </p>
          </div>
        </div>
        <div className="flex gap-[18px] max-620:gap-[10px] border-t border-border pt-[17px] text-muted text-[8px] max-620:text-[7px] [&_kbd]:max-620:text-[8px]">
          <span className="flex items-center gap-[5px]">
            <kbd>Enter</kbd>Send question
          </span>
          <span className="flex items-center gap-[5px]">
            <kbd>Shift</kbd> + <kbd>Enter</kbd>New line
          </span>
        </div>
        {isDemo && (
          <div className="p-[12px] rounded-[9px] bg-soft flex items-start gap-[9px] my-[20px] text-[9px] text-muted leading-[1.8]">
            <Database className="text-[#9991b0] mt-[3px]" size={17} />
            <p className="m-0">
              <strong>You’re exploring a frontend demo.</strong> Repository
              connections, indexing, and answers use local sample data.
              Configure <code className="font-mono text-[8px]">VITE_API_URL</code> to connect the FastAPI
              backend.
            </p>
          </div>
        )}
        <button className={`${PRIMARY_BTN} mt-[23px] w-full`} onClick={onClose}>
          Let’s explore
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
