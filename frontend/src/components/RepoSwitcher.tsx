import { useRef, useState } from "react";
import { ChevronDown, GitBranch } from "lucide-react";
import type { Repository } from "../types";
import { BRANCH_CHIP, repoDotClass } from "../uiClasses";
import RepoSwitcherMenu from "./RepoSwitcherMenu";

interface RepoSwitcherProps {
  repos: Repository[];
  activeId: string;
  onSelectRepo: (id: string) => void;
  onConnect: () => void;
  onReindex: () => void;
  canReindex: boolean;
  reindexing: boolean;
}

export default function RepoSwitcher({
  repos,
  activeId,
  onSelectRepo,
  onConnect,
  onReindex,
  canReindex,
  reindexing,
}: RepoSwitcherProps) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [switcherFilter, setSwitcherFilter] = useState("");
  const [switcherIndex, setSwitcherIndex] = useState(0);

  const switcherTriggerRef = useRef<HTMLButtonElement>(null);

  const activeRepo = repos.find((r) => r.id === activeId);
  const isNonDefault =
    Boolean(activeRepo?.branch) &&
    !["main", "master", "default"].includes(activeRepo!.branch.toLowerCase()) &&
    (activeRepo!.id.split("__").length > 2 ||
      !["main", "master"].includes(activeRepo!.branch.toLowerCase()));

  const filteredSwitcherRepos = repos.filter((r) =>
    r.name.toLowerCase().includes(switcherFilter.toLowerCase()),
  );

  const openSwitcher = () => {
    setSwitcherFilter("");
    const activeIdx = repos.findIndex((r) => r.id === activeId);
    setSwitcherIndex(activeIdx >= 0 ? activeIdx : 0);
    setSwitcherOpen(true);
  };

  const selectRepo = (id: string) => {
    onSelectRepo(id);
    setSwitcherOpen(false);
    switcherTriggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      openSwitcher();
    }
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        ref={switcherTriggerRef}
        type="button"
        className="inline-flex items-center gap-[8px] max-800:gap-[6px] max-620:gap-[5px] bg-soft border border-border rounded-[8px] py-[5px] px-[11px] max-800:py-[4px] max-800:px-[8px] max-620:py-[3px] max-620:px-[6px] text-[12px] max-800:text-[11px] max-620:text-[10px] font-medium text-text cursor-pointer transition-all duration-150 max-w-[220px] max-800:max-w-[150px] max-620:max-w-[120px] hover:bg-hover focus-visible:outline-2 focus-visible:outline-blue focus-visible:outline-offset-2"
        onClick={() => {
          if (switcherOpen) {
            setSwitcherOpen(false);
          } else {
            openSwitcher();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        aria-haspopup="listbox"
        aria-expanded={switcherOpen}
        aria-label="Select repository"
      >
        <span className={repoDotClass(activeRepo?.status)} />
        <span className="truncate">
          {activeRepo?.name || "Select repository"}
          {isNonDefault && activeRepo?.branch && (
            <span
              className={BRANCH_CHIP}
              title={`Branch: ${activeRepo.branch}`}
            >
              <GitBranch size={9} />
              {activeRepo.branch}
            </span>
          )}
        </span>
        <ChevronDown
          size={13}
          className={`text-muted shrink-0 transition-transform duration-150 ${
            switcherOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {switcherOpen && (
        <RepoSwitcherMenu
          repos={repos}
          filteredRepos={filteredSwitcherRepos}
          activeId={activeId}
          switcherFilter={switcherFilter}
          onFilterChange={(val) => {
            setSwitcherFilter(val);
            setSwitcherIndex(0);
          }}
          switcherIndex={switcherIndex}
          onIndexChange={setSwitcherIndex}
          onSelectRepo={selectRepo}
          onClose={() => setSwitcherOpen(false)}
          onConnect={onConnect}
          onReindex={onReindex}
          canReindex={canReindex}
          reindexing={reindexing}
          activeRepo={activeRepo}
          triggerRef={switcherTriggerRef}
        />
      )}
    </div>
  );
}
