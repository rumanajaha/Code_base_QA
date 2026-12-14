import {
  CircleHelp,
  Files,
  GitBranch,
  Layers3,
  Loader2,
  RotateCw,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  Workflow,
} from "lucide-react";
import type { Ingestion, Repository } from "../types";
import {
  DANGER_BTN,
  INLINE_ERROR,
  SECONDARY_BTN,
  TEXT_BTN,
} from "../uiClasses";

function formatElapsed(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}m ${s}s`;
}

interface SidebarActiveRepoIndexProps {
  repo: Repository;
  currentStats?: Ingestion;
  ready: boolean;
  ingesting: boolean;
  reindexing: boolean;
  onReindex: () => void;
  onRequestRemove: (repo: Repository) => void;
  getElapsedSeconds: (id: string) => number;
  pollingPaused: boolean;
  onRetryPolling: () => void;
  repoError: string;
  onRetryRepos: () => void;
}

export default function SidebarActiveRepoIndex({
  repo,
  currentStats,
  ready,
  ingesting,
  reindexing,
  onReindex,
  onRequestRemove,
  getElapsedSeconds,
  pollingPaused,
  onRetryPolling,
  repoError,
  onRetryRepos,
}: SidebarActiveRepoIndexProps) {
  return (
    <>
      <div className="h-px bg-border mt-[24px] mx-[4px] mb-[23px]" />
      <div className="flex items-center justify-between mx-[5px] mb-[16px]">
        <span className="font-semibold text-muted text-[8px] wide:text-[10px] tracking-[0.95px]">
          REPOSITORY INDEX
        </span>
        <span
          className={`text-[8px] text-subtle flex items-center gap-[4px] before:content-[""] before:w-[4px] before:h-[4px] before:rounded-full ${
            ready ? "before:bg-[#88ab94]" : "before:bg-[#c4a068]"
          }`}
        >
          {ready
            ? "Up to date"
            : ingesting
              ? "In progress"
              : "Needs attention"}
        </span>
      </div>
      <div className="flex flex-col gap-[17px] mx-[7px] [&>div]:flex [&>div]:items-center [&>div]:gap-[10px] [&>div]:text-[10px] laptop:[&>div]:text-[11px] [&>div]:text-muted [&_svg]:text-[#989da8] [&_strong]:ml-auto [&_strong]:text-[10px] laptop:[&_strong]:text-[11px] [&_strong]:text-text [&_strong]:font-medium [&_strong]:tabular-nums">
        <div>
          <Files size={15} />
          <span>Python files</span>
          <strong>{currentStats?.files ?? "—"}</strong>
        </div>
        <div>
          <Layers3 size={15} />
          <span>Code chunks</span>
          <strong>{currentStats?.chunks ?? "—"}</strong>
        </div>
        <div>
          <Workflow size={15} />
          <span>Graph nodes</span>
          <strong>{currentStats?.graph_nodes ?? "—"}</strong>
        </div>
        <div>
          <GitBranch size={15} />
          <span>Connections</span>
          <strong>{currentStats?.graph_edges ?? "—"}</strong>
        </div>
      </div>
      {ingesting && (
        <div
          className="border border-border rounded-[8px] py-[12px] px-[9px] mt-[20px]"
          role="status"
        >
          <div className="flex items-center gap-[6px] text-[12px] font-[550] text-text mb-[8px]">
            <Loader2 className="animate-spin text-blue" size={13} />
            <span>
              {currentStats?.stage || "Indexing"}
              {currentStats?.progress != null
                ? ` (${currentStats.progress}%)`
                : ""}
            </span>
            <span className="text-[11px] text-muted font-mono font-normal">
              · {formatElapsed(getElapsedSeconds(repo.id))}
            </span>
          </div>
          <div
            className="h-[3px] bg-soft rounded-[5px] mt-[12px] overflow-hidden"
            role="progressbar"
            aria-valuenow={currentStats?.progress ?? undefined}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span
              className={`block h-full bg-[#9db1d6] rounded-[5px] ${
                currentStats?.progress == null
                  ? "animate-[indeterminate_1.3s_ease-in-out_infinite]"
                  : "transition-[width] duration-300 ease-in-out"
              }`}
              style={{
                width:
                  currentStats?.progress != null
                    ? `${Math.min(100, Math.max(0, currentStats.progress))}%`
                    : undefined,
              }}
            />
          </div>
          <p className="text-[8px] leading-[1.8] text-subtle mt-[9px]">
            Chat will be ready when indexing finishes.
          </p>
          {pollingPaused && (
            <div className="flex items-center justify-between gap-[8px] text-[11px] text-[#b45309] dark:text-[#fcd34d] bg-[#fffbeb] dark:bg-[rgba(245,158,11,0.12)] border border-[#fde68a] dark:border-[rgba(245,158,11,0.25)] rounded-[6px] py-[6px] px-[10px] mt-[10px]">
              <span>Polling paused (network issues).</span>
              <button
                type="button"
                className={TEXT_BTN}
                onClick={onRetryPolling}
              >
                <RotateCw size={12} />
                Retry polling
              </button>
            </div>
          )}
        </div>
      )}
      {repo.status === "failed" && (
        <div
          className="text-[10px] bg-peach p-[12px] leading-[1.7] rounded-[9px] mt-[16px] text-[#b37c59]"
          role="alert"
        >
          <div className="flex items-center gap-[8px] text-[#dc2626] dark:text-[#f87171] text-[13px] font-semibold mb-[6px]">
            <TriangleAlert size={16} />
            <strong>Indexing failed</strong>
          </div>
          {(() => {
            const err =
              currentStats?.error ||
              repo.error ||
              "Indexing failed. Please check backend logs or retry.";
            const isLong = err.length > 90;
            return isLong ? (
              <details>
                <summary className="text-[11.5px] text-muted cursor-pointer leading-[1.4] mb-[6px]">
                  {err.slice(0, 80)}…{" "}
                  <span className="text-accent underline ml-[4px]">
                    Details
                  </span>
                </summary>
                <p className="text-[11px] text-text bg-hover py-[8px] px-[10px] rounded-[6px] border border-border leading-[1.45] my-[6px] mb-[8px] max-h-[150px] overflow-y-auto">
                  {err}
                </p>
              </details>
            ) : (
              <p className="text-[11px] text-text bg-hover py-[8px] px-[10px] rounded-[6px] border border-border leading-[1.45] my-[6px] mb-[8px] max-h-[150px] overflow-y-auto">
                {err}
              </p>
            );
          })()}
          <div className="flex items-center gap-[8px] mt-[10px]">
            <button
              type="button"
              className={SECONDARY_BTN}
              onClick={onReindex}
              disabled={reindexing}
            >
              <RotateCw size={13} />
              Re-index
            </button>
            <button
              type="button"
              className={DANGER_BTN}
              onClick={() => onRequestRemove(repo)}
            >
              <Trash2 size={13} />
              Remove
            </button>
          </div>
        </div>
      )}
      {ready && (
        <div className="flex items-center justify-center gap-[6px] mt-[23px] mx-[1px] bg-green-soft text-green rounded-[6px] py-[9px] px-[3px] text-[8px] laptop:text-[9px]">
          <ShieldCheck size={13} />
          <span>Indexed and ready for questions</span>
        </div>
      )}
      {ready && currentStats && currentStats.unresolved_calls > 0 && (
        <details className="text-[8px] text-subtle my-[12px] mx-[7px]">
          <summary className="flex items-center justify-center gap-[5px] cursor-pointer">
            {currentStats.unresolved_calls} unresolved calls{" "}
            <CircleHelp size={11} />
          </summary>
          <p className="text-[10px] leading-[1.6] p-[4px]">
            Dynamic or external calls could not be resolved. The dependency
            graph may be incomplete.
          </p>
        </details>
      )}
      {repoError && (
        <div className={INLINE_ERROR} role="alert">
          {repoError}
          <button
            className={`${TEXT_BTN} mt-[5px]`}
            onClick={onRetryRepos}
          >
            Retry connection
          </button>
        </div>
      )}
    </>
  );
}
