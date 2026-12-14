import { Loader2, RotateCw, TriangleAlert } from "lucide-react";
import type { Message, Mode, Repository } from "../types";
import { TEXT_BTN } from "../uiClasses";

interface QueryErrorCardProps {
  message: Message;
  repo: Repository | undefined;
  querying: boolean;
  onSend: (text?: string, m?: Mode) => void;
  onQuestionChange: (q: string) => void;
  onReloadRepos?: () => void;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}

export default function QueryErrorCard({
  message: m,
  repo,
  querying,
  onSend,
  onQuestionChange,
  onReloadRepos,
  inputRef,
}: QueryErrorCardProps) {
  return (
    <div
      className="flex items-start gap-[10px] border border-[#f1dfcc] bg-[#fffaf4] dark:bg-[#3b3328] dark:border-[#574633] dark:text-[#d4b08b] p-[15px] rounded-[10px] text-[11px] text-[#b28d66] leading-[1.8]"
      role="alert"
    >
      <TriangleAlert size={18} />
      <div className="flex flex-col gap-[4px] flex-1">
        <strong>
          {m.status === 404
            ? "Repository missing on backend (404)"
            : m.status === 409
              ? "Repository not ready yet (409)"
              : m.status === 422
                ? "Invalid query request (422)"
                : m.status === 501
                  ? "Mode not supported (501)"
                  : "We couldn’t get that answer."}
        </strong>
        <p className="text-[10px] text-muted my-[7px]">{m.error}</p>
        {m.errorDetail && (
          <p className="text-[10px] text-muted font-mono bg-black/[0.03] dark:bg-white/[0.04] py-[4px] px-[8px] rounded-[4px] mt-[2px]">
            {m.errorDetail}
          </p>
        )}
        <div className="flex items-center flex-wrap gap-[12px] mt-[6px]">
          {m.status === 404 && onReloadRepos && (
            <button
              type="button"
              className={`${TEXT_BTN} text-inherit mt-[8px]`}
              onClick={onReloadRepos}
            >
              <RotateCw size={13} />
              Refresh repository list
            </button>
          )}
          {m.status === 409 &&
            repo &&
            (repo.stage || repo.progress !== undefined) && (
              <div className="flex items-center gap-[6px] text-[10px] text-muted">
                <Loader2 className="animate-spin" size={13} />
                <span>
                  {repo.stage || "Indexing"}{" "}
                  {repo.progress !== undefined ? `(${repo.progress}%)` : "…"}
                </span>
              </div>
            )}
          {m.retryQuestion && (
            <>
              <button
                type="button"
                className={`${TEXT_BTN} text-inherit mt-[8px]`}
                disabled={querying}
                onClick={() => onSend(m.retryQuestion, m.retryMode)}
              >
                <RotateCw size={13} />
                {m.status === 501 ? "Retry in available mode" : "Try again"}
              </button>
              <button
                type="button"
                className={`${TEXT_BTN} text-muted underline cursor-pointer mt-[8px] hover:text-text`}
                onClick={() => {
                  if (m.retryQuestion) {
                    onQuestionChange(m.retryQuestion);
                    inputRef.current?.focus();
                  }
                }}
                title="Put question back into the input box"
              >
                Restore to input
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
