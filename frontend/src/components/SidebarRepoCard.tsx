import { Check, GitBranch, Github, MoreHorizontal, Trash2 } from "lucide-react";
import type { Ingestion, Repository } from "../types";
import { BRANCH_CHIP, statePillColorClass } from "../uiClasses";

interface SidebarRepoCardProps {
  repo: Repository;
  isActive: boolean;
  onSelect: () => void;
  stats?: Ingestion;
  isMenuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onRequestRemove: (repo: Repository) => void;
  onIndexAnotherBranch?: (repo: Repository) => void;
  menuRef?: React.RefObject<HTMLDivElement | null>;
}

export default function SidebarRepoCard({
  repo,
  isActive,
  onSelect,
  stats,
  isMenuOpen,
  onToggleMenu,
  onCloseMenu,
  onRequestRemove,
  onIndexAnotherBranch,
  menuRef,
}: SidebarRepoCardProps) {
  const isReady = repo.status === "ready";
  const isNonDefault =
    Boolean(repo.branch) &&
    !["main", "master", "default"].includes(repo.branch.toLowerCase()) &&
    (repo.id.split("__").length > 2 ||
      !["main", "master"].includes(repo.branch.toLowerCase()));

  return (
    <div
      className="group relative w-full"
      ref={isMenuOpen ? menuRef : undefined}
    >
      <button
        type="button"
        className={`py-[14px] px-[12px] pb-[12px] max-800:py-[12px] max-800:px-[9px] w-full border rounded-[11px] text-left mb-[9px] ${
          isActive
            ? "bg-[#edf2fd] border-[#dde6f9] dark:bg-[#293449] dark:border-[#3b4b66]"
            : "bg-transparent border-border hover:border-[#bac7dd]"
        }`}
        onClick={onSelect}
        aria-pressed={isActive}
      >
        <div className="flex items-center gap-[9px]">
          <span
            className={`w-[31px] h-[33px] grid place-items-center rounded-[8px] ${
              isActive
                ? "bg-[#dce7fb] text-[#52658b] dark:bg-[#354563] dark:text-[#afc1df]"
                : "bg-soft text-muted"
            }`}
          >
            <Github size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <strong className="block text-[11px] laptop:text-[12px] max-800:text-[10px] max-620:text-[12px] font-semibold whitespace-nowrap overflow-hidden text-ellipsis">
              {repo.name}
              {isNonDefault && (
                <span className={BRANCH_CHIP} title={`Branch: ${repo.branch}`}>
                  <GitBranch size={9} />
                  {repo.branch}
                </span>
              )}
            </strong>
            <span className="flex items-center gap-[5px] text-[9px] laptop:text-[10px] text-muted mt-[5px]">
              <GitBranch size={11} />
              {repo.branch}{" "}
              <i className="h-[2px] w-[2px] rounded-full bg-subtle mx-[1px]" />
              Python
            </span>
          </div>
          {isActive && (
            <span className="grid place-items-center bg-[#7c94be] text-white w-[15px] h-[15px] rounded-full self-start mt-[3px]">
              <Check size={12} />
            </span>
          )}
          <button
            type="button"
            className="opacity-0 ml-auto transition-opacity duration-150 w-[22px] h-[22px] p-[2px] border-0 bg-transparent text-muted inline-flex items-center justify-center rounded-[8px] shrink-0 hover:enabled:bg-hover hover:enabled:text-text disabled:opacity-35 group-hover:opacity-100 group-focus-within:opacity-100"
            title={`Options for ${repo.name}`}
            aria-label={`Options for ${repo.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleMenu();
            }}
          >
            <MoreHorizontal size={14} />
          </button>
        </div>
        <div className="flex items-center justify-between mt-[14px]">
          <span
            className={`text-[8px] laptop:text-[9px] inline-flex items-center gap-[4px] ${statePillColorClass(repo.status)}`}
          >
            <span className="w-[4px] h-[4px] rounded-full bg-current" />
            {repo.status === "ready"
              ? "Ready to explore"
              : repo.status === "ingesting"
                ? "Indexing"
                : repo.status.charAt(0).toUpperCase() + repo.status.slice(1)}
          </span>
          <span className="text-[8px] laptop:text-[9px] text-subtle max-w-[72px] overflow-hidden text-ellipsis">
            {repo.demo ? "Sample repo" : repo.url.split("/")[3]}
          </span>
        </div>
        {isReady && stats && (
          <div className="text-[10.5px] text-muted mt-[6px] pt-[5px] border-t border-dashed border-border font-mono truncate">
            {stats.files} files · {stats.chunks} chunks · {stats.graph_nodes}{" "}
            graph nodes · {stats.graph_edges} edges
          </div>
        )}
      </button>
      {isMenuOpen && (
        <div
          className="absolute right-[12px] top-[36px] bg-panel border border-border rounded-[8px] shadow-[0_8px_24px_rgba(0,0,0,0.15)] p-[4px] z-[60] min-w-[110px] animate-[appear_0.12s_ease]"
          role="menu"
        >
          {onIndexAnotherBranch && (
            <button
              type="button"
              className="flex items-center gap-[8px] w-full py-[6px] px-[10px] text-[12px] border-0 bg-transparent rounded-[6px] cursor-pointer text-left transition-colors duration-120 hover:bg-hover"
              onClick={(e) => {
                e.stopPropagation();
                onCloseMenu();
                onIndexAnotherBranch(repo);
              }}
              role="menuitem"
            >
              <GitBranch size={13} />
              <span>Index another branch…</span>
            </button>
          )}
          <button
            type="button"
            className="flex items-center gap-[8px] w-full py-[6px] px-[10px] text-[12px] border-0 bg-transparent rounded-[6px] cursor-pointer text-left transition-colors duration-120 text-[#dc2626] hover:bg-[#fee2e2] dark:text-[#f87171] dark:hover:bg-[rgba(220,38,38,0.2)]"
            onClick={(e) => {
              e.stopPropagation();
              onCloseMenu();
              onRequestRemove(repo);
            }}
            role="menuitem"
          >
            <Trash2 size={13} />
            <span>Remove</span>
          </button>
        </div>
      )}
    </div>
  );
}
