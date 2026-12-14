import { useEffect, useRef, useState } from "react";
import {
  Folder,
  Github,
  Loader2,
  PanelLeftClose,
  Plus,
  RotateCw,
  Search,
  TriangleAlert,
} from "lucide-react";
import type { Ingestion, Repository } from "../types";
import type { BackendStatus } from "../hooks/useBackendStatus";
import {
  ICON_BTN_SM,
  INPUT_WRAP,
  PANEL_SURFACE,
  TEXT_BTN,
} from "../uiClasses";
import StatusPopover from "./StatusPopover";
import SidebarRepoCard from "./SidebarRepoCard";
import SidebarActiveRepoIndex from "./SidebarActiveRepoIndex";

interface SidebarProps {
  showSidebar: boolean;
  onCloseSidebar: () => void;
  repos: Repository[];
  activeId: string;
  onSelectRepo: (id: string) => void;
  onConnect: () => void;
  loadingRepos: boolean;
  repoError: string;
  onRetryRepos: () => void;
  stats: Record<string, Ingestion>;
  reindexing: boolean;
  onReindex: () => void;
  backendStatus: BackendStatus;
  pollingPaused?: boolean;
  onRetryPolling?: () => void;
  getElapsedSeconds?: (id: string) => number;
  onRequestRemove?: (repo: Repository) => void;
  onIndexAnotherBranch?: (repo: Repository) => void;
}

export default function Sidebar({
  showSidebar,
  onCloseSidebar,
  repos,
  activeId,
  onSelectRepo,
  onConnect,
  loadingRepos,
  repoError,
  onRetryRepos,
  stats,
  reindexing,
  onReindex,
  backendStatus,
  pollingPaused = false,
  onRetryPolling = () => {},
  getElapsedSeconds = () => 0,
  onRequestRemove = () => {},
  onIndexAnotherBranch,
}: SidebarProps) {
  const [filter, setFilter] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuRepoId, setMenuRepoId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuRepoId) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuRepoId(null);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuRepoId(null);
    };
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [menuRepoId]);

  const repo = repos.find((r) => r.id === activeId);
  const currentStats = activeId ? stats[activeId] : undefined;
  const ready = repo?.status === "ready";
  const ingesting = repo?.status === "queued" || repo?.status === "ingesting";

  const filteredRepos = repos.filter((r) =>
    r.name.toLowerCase().includes(filter.toLowerCase()),
  );

  return (
    <>
      {showSidebar && (
        <div
          className="hidden max-620:block fixed inset-0 bg-overlay z-[59] backdrop-blur-[3px]"
          onClick={onCloseSidebar}
        />
      )}
      <aside
        className={`${PANEL_SURFACE} flex-none w-[265px] wide:w-[285px] max-1270:w-[237px] max-1149:w-[260px] max-800:w-[225px] max-620:fixed max-620:top-[9px] max-620:left-[9px] max-620:bottom-[9px] max-620:z-[60] max-620:w-[285px] max-620:shadow-[0_15px_60px_#0003] flex-col ${
          showSidebar ? "flex" : "flex max-620:hidden"
        }`}
      >
        <div className="h-[62px] px-[20px] max-620:px-[18px] flex items-center justify-between shrink-0 border-b border-border [&>div]:flex [&>div]:items-center [&>div]:gap-[9px] [&_svg]:text-muted">
          <div>
            <Folder size={17} />
            <h2 className="text-[13px] laptop:text-[14px] font-semibold m-0">
              Repositories
            </h2>
            <span className="text-[10px] bg-soft py-[2px] px-[6px] text-muted rounded-[5px]">
              {repos.length}
            </span>
          </div>
          <div>
            <button
              className={ICON_BTN_SM}
              title="Search repositories"
              aria-label="Search repositories"
              onClick={() => setSearchOpen(!searchOpen)}
            >
              <Search size={16} />
            </button>
            <button
              className="hidden max-620:inline-flex w-[25px] h-[25px] border-0 bg-transparent text-muted items-center justify-center rounded-[8px] shrink-0 p-0 hover:enabled:bg-hover hover:enabled:text-text"
              aria-label="Close repositories"
              onClick={onCloseSidebar}
            >
              <PanelLeftClose size={17} />
            </button>
          </div>
        </div>
        <div className="py-[19px] px-[15px] wide:py-[21px] wide:px-[18px] max-800:py-[17px] max-800:px-[12px] max-620:py-[19px] max-620:px-[16px] overflow-y-auto min-h-0 flex-1">
          <button
            className="w-full bg-transparent border border-[#cfd3dc] rounded-[25px] flex items-center justify-center gap-[8px] text-[12px] font-[550] h-[40px] hover:bg-soft hover:border-muted"
            onClick={onConnect}
          >
            <Plus size={17} />
            Connect repository
          </button>
          {searchOpen && (
            <div className={`${INPUT_WRAP} p-[9px] mt-[12px]`}>
              <Search size={13} />
              <input
                className="border-0 bg-transparent text-text text-[10px] w-full min-w-0 outline-none placeholder:text-subtle"
                autoFocus
                placeholder="Find a repository…"
                aria-label="Filter repositories"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
          )}
          <div className="flex items-center justify-between mt-[26px] mx-[4px] mb-[12px] wide:mt-[30px] text-[8px] font-semibold tracking-[1px] text-muted">
            YOUR SOURCES{" "}
            <span className="text-[9px] tracking-normal font-normal text-subtle">
              {repos.length}{" "}
              {repos.length === 1 ? "repository" : "repositories"}
            </span>
          </div>
          {loadingRepos ? (
            <div className="flex items-center justify-center gap-[8px] text-[10px] text-muted py-[25px]">
              <Loader2 className="animate-spin" size={18} />
              Loading repositories…
            </div>
          ) : repoError && !repos.length ? (
            <div
              className="text-[#b18371] text-[10px] leading-[1.8] py-[15px] px-[5px]"
              role="alert"
            >
              <TriangleAlert size={17} />
              <p>{repoError}</p>
              <button
                className={`${TEXT_BTN} text-inherit`}
                onClick={onRetryRepos}
              >
                Try again <RotateCw size={12} />
              </button>
            </div>
          ) : repos.length ? (
            filteredRepos.map((r) => {
              const s =
                stats[r.id] ||
                (r.files !== undefined
                  ? (r as unknown as Ingestion)
                  : undefined);
              return (
                <SidebarRepoCard
                  key={r.id}
                  repo={r}
                  isActive={r.id === activeId}
                  onSelect={() => onSelectRepo(r.id)}
                  stats={s}
                  isMenuOpen={menuRepoId === r.id}
                  onToggleMenu={() =>
                    setMenuRepoId((prev) => (prev === r.id ? null : r.id))
                  }
                  onCloseMenu={() => setMenuRepoId(null)}
                  onRequestRemove={onRequestRemove}
                  onIndexAnotherBranch={onIndexAnotherBranch}
                  menuRef={menuRef}
                />
              );
            })
          ) : (
            <div className="text-center pt-[30px] px-[5px] pb-[20px] text-muted">
              <Github className="text-[#a4b1c5] mx-auto" size={26} />
              <h3 className="text-[12px] font-medium mt-[15px]">
                A home for your code.
              </h3>
              <p className="text-[10px] leading-[1.9]">
                Connect your first Python repository to start a conversation.
              </p>
            </div>
          )}
          {filter && !filteredRepos.length && (
            <p className="text-[10px] text-muted text-center p-[10px]">
              No matching repositories.
            </p>
          )}

          {repo && (
            <SidebarActiveRepoIndex
              repo={repo}
              currentStats={currentStats}
              ready={ready}
              ingesting={ingesting}
              reindexing={reindexing}
              onReindex={onReindex}
              onRequestRemove={onRequestRemove}
              getElapsedSeconds={getElapsedSeconds}
              pollingPaused={pollingPaused}
              onRetryPolling={onRetryPolling}
              repoError={repoError}
              onRetryRepos={onRetryRepos}
            />
          )}
        </div>
        <div className="px-[15px] pb-[17px] max-800:px-[12px] max-800:pb-[15px] max-620:px-[16px] max-620:pb-[16px] shrink-0">
          <StatusPopover status={backendStatus} />
        </div>
      </aside>
    </>
  );
}
