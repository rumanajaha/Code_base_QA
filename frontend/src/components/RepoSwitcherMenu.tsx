import { useEffect, useRef } from "react";
import {
  Check,
  Folder,
  GitBranch,
  Plus,
  RotateCw,
  Search,
  X,
} from "lucide-react";
import type { Repository } from "../types";
import { BRANCH_CHIP, repoDotClass, statePillColorClass } from "../uiClasses";

interface RepoSwitcherMenuProps {
  repos: Repository[];
  filteredRepos: Repository[];
  activeId: string;
  switcherFilter: string;
  onFilterChange: (val: string) => void;
  switcherIndex: number;
  onIndexChange: (idx: number) => void;
  onSelectRepo: (id: string) => void;
  onClose: () => void;
  onConnect: () => void;
  onReindex: () => void;
  canReindex: boolean;
  reindexing: boolean;
  activeRepo: Repository | undefined;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

export default function RepoSwitcherMenu({
  repos,
  filteredRepos,
  activeId,
  switcherFilter,
  onFilterChange,
  switcherIndex,
  onIndexChange,
  onSelectRepo,
  onClose,
  onConnect,
  onReindex,
  canReindex,
  reindexing,
  activeRepo,
  triggerRef,
}: RepoSwitcherMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Focus search input when menu mounts
  useEffect(() => {
    requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
  }, []);

  // Keep highlighted item visible when navigating with Arrow Up/Down
  useEffect(() => {
    const highlightedEl = listRef.current?.querySelector<HTMLElement>(
      `.repo-switcher-item[data-index="${switcherIndex}"]`,
    );
    highlightedEl?.scrollIntoView({ block: "nearest" });
  }, [switcherIndex]);

  // Ensure menu never overflows viewport on the right
  useEffect(() => {
    if (!menuRef.current) return;
    const menu = menuRef.current;
    const rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth - 12) {
      const overflow = rect.right - (window.innerWidth - 12);
      menu.style.left = `-${overflow}px`;
    } else {
      menu.style.left = "0px";
    }
  }, [switcherFilter]);

  // Outside click listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [onClose, triggerRef]);

  const handleMenuKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
      triggerRef.current?.focus();
      return;
    }
    if (e.key === "Tab") {
      onClose();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filteredRepos.length > 0) {
        onIndexChange(
          switcherIndex + 1 < filteredRepos.length ? switcherIndex + 1 : 0,
        );
      }
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filteredRepos.length > 0) {
        onIndexChange(
          switcherIndex - 1 >= 0
            ? switcherIndex - 1
            : filteredRepos.length - 1,
        );
      }
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      if (filteredRepos[switcherIndex]) {
        onSelectRepo(filteredRepos[switcherIndex].id);
      }
      return;
    }
  };

  return (
    <div
      ref={menuRef}
      className="absolute top-[calc(100%+6px)] left-0 w-[320px] max-w-[min(340px,calc(100vw-20px))] bg-panel border border-border rounded-[12px] shadow-[0_10px_35px_rgba(0,0,0,0.18)] p-[8px] z-[1000] flex flex-col gap-[8px] animate-[appear_0.12s_ease_both]"
      role="dialog"
      aria-label="Repository switcher"
      onKeyDown={handleMenuKeyDown}
    >
      <div className="flex items-center gap-[7px] py-[6px] px-[9px] bg-soft border border-border rounded-[7px] text-muted">
        <Search size={13} />
        <input
          ref={searchInputRef}
          className="bg-transparent border-0 outline-none text-[11px] text-text w-full"
          type="text"
          placeholder="Search repositories…"
          value={switcherFilter}
          onChange={(e) => onFilterChange(e.target.value)}
          aria-label="Search repositories"
        />
        {switcherFilter && (
          <button
            type="button"
            className="w-[16px] h-[16px] p-[2px] border-0 bg-transparent text-muted inline-flex items-center justify-center rounded-[8px] shrink-0 hover:enabled:bg-hover hover:enabled:text-text"
            onClick={() => {
              onFilterChange("");
              searchInputRef.current?.focus();
            }}
            aria-label="Clear search"
          >
            <X size={11} />
          </button>
        )}
      </div>

      <div
        ref={listRef}
        className="flex flex-col gap-[2px] max-h-[240px] overflow-y-auto overscroll-contain"
        role="listbox"
        aria-label="Repositories"
      >
        {filteredRepos.length > 0 ? (
          filteredRepos.map((r, i) => {
            const isActive = r.id === activeId;
            const isHighlighted = i === switcherIndex;
            const isNonDefault =
              Boolean(r.branch) &&
              !["main", "master", "default"].includes(r.branch.toLowerCase()) &&
              (r.id.split("__").length > 2 ||
                !["main", "master"].includes(r.branch.toLowerCase()));
            return (
              <button
                key={r.id}
                type="button"
                data-index={i}
                className={`repo-switcher-item flex items-center justify-between gap-[10px] py-[8px] px-[10px] border-0 rounded-[7px] cursor-pointer w-full text-left transition-colors duration-120 text-text hover:bg-soft ${
                  isActive || isHighlighted ? "bg-soft" : "bg-transparent"
                }`}
                onClick={() => onSelectRepo(r.id)}
                onMouseEnter={() => onIndexChange(i)}
                role="option"
                aria-selected={isActive}
              >
                <div className="flex items-center gap-[8px] min-w-0 flex-1">
                  <span className={repoDotClass(r.status)} />
                  <div className="flex flex-col gap-[2px] min-w-0 flex-1">
                    <span className="text-[11px] font-medium truncate">
                      {r.name}
                      {isNonDefault && (
                        <span className={BRANCH_CHIP} title={`Branch: ${r.branch}`}>
                          <GitBranch size={9} />
                          {r.branch}
                        </span>
                      )}
                    </span>
                    <span className="text-[9px] text-muted flex items-center gap-[4px]">
                      <GitBranch size={10} />
                      {r.branch}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-[6px] shrink-0">
                  <span
                    className={`text-[8px] inline-flex items-center gap-[4px] ${statePillColorClass(r.status)}`}
                  >
                    <span className="w-[4px] h-[4px] rounded-full bg-current" />
                    {r.status === "ready"
                      ? "Ready"
                      : r.status === "ingesting"
                        ? "Indexing"
                        : r.status.charAt(0).toUpperCase() + r.status.slice(1)}
                  </span>
                  {isActive && (
                    <span className="text-blue flex items-center">
                      <Check size={13} />
                    </span>
                  )}
                </div>
              </button>
            );
          })
        ) : (
          <div className="py-[22px] px-[12px] flex flex-col items-center gap-[8px] text-muted text-[11px] text-center">
            <Folder size={18} />
            <span>
              {repos.length === 0
                ? "No repositories yet"
                : `No repositories matching "${switcherFilter}"`}
            </span>
            {repos.length === 0 && (
              <button
                type="button"
                className="mt-[4px] py-[6px] px-[12px] bg-blue text-white border-0 rounded-[6px] text-[10px] font-medium cursor-pointer inline-flex items-center gap-[5px] transition-opacity duration-150 hover:opacity-90"
                onClick={() => {
                  onClose();
                  onConnect();
                }}
              >
                <Plus size={12} />
                Connect repository
              </button>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-border pt-[6px] flex flex-col gap-[2px]">
        <button
          type="button"
          className="flex items-center gap-[8px] py-[7px] px-[9px] bg-transparent border-0 rounded-[6px] text-[10px] text-muted cursor-pointer w-full text-left transition-all duration-120 hover:enabled:bg-soft hover:enabled:text-text disabled:opacity-45 disabled:cursor-not-allowed"
          onClick={() => {
            onClose();
            onConnect();
          }}
        >
          <Plus size={13} />
          <span>Connect repository</span>
        </button>
        <button
          type="button"
          className="flex items-center gap-[8px] py-[7px] px-[9px] bg-transparent border-0 rounded-[6px] text-[10px] text-muted cursor-pointer w-full text-left transition-all duration-120 hover:enabled:bg-soft hover:enabled:text-text disabled:opacity-45 disabled:cursor-not-allowed"
          onClick={() => {
            onClose();
            onReindex();
          }}
          disabled={!canReindex}
          title={
            !activeRepo
              ? "No repository selected"
              : !canReindex
                ? "Re-indexing is only available when ready or failed"
                : "Re-index current repository"
          }
        >
          <RotateCw size={12} className={reindexing ? "animate-spin" : ""} />
          <span>Re-index current repository</span>
        </button>
      </div>
    </div>
  );
}
