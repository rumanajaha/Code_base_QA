import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  GitBranch,
  Github,
  Loader2,
  Plus,
  X,
} from "lucide-react";
import { api, isDemo } from "../api";
import type { Repository } from "../types";
import {
  ICON_BTN_SM,
  INLINE_ERROR,
  INPUT_WRAP,
  PRIMARY_BTN,
} from "../uiClasses";

type BranchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "loaded"; defaultBranch: string; branches: string[] }
  | { status: "error"; message: string };

function parseValidUrl(raw: string): string | null {
  try {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    if (
      parsed.hostname !== "github.com" ||
      parsed.username ||
      parsed.password ||
      !/^\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+(?:\.git)?\/?$/.test(parsed.pathname)
    ) {
      return null;
    }
    const cleanPath = parsed.pathname.replace(/\.git\/?$/, "").replace(/\/$/, "");
    return `https://github.com${cleanPath}`;
  } catch {
    return null;
  }
}

export default function RepoConnectForm({
  onConnected,
  onClose,
  disabled = false,
  disabledReason,
  existingRepos = [],
  initialUrl = "",
}: {
  onConnected: (r: Repository, wasExisting?: boolean) => void;
  onClose?: () => void;
  disabled?: boolean;
  disabledReason?: string;
  existingRepos?: Repository[];
  initialUrl?: string;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [branch, setBranch] = useState("");
  const [branchState, setBranchState] = useState<BranchState>({ status: "idle" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialUrl && initialUrl !== url) {
      setUrl(initialUrl);
    }
  }, [initialUrl]);

  useEffect(() => {
    const targetUrl = parseValidUrl(url);
    if (!targetUrl) {
      setBranchState({ status: "idle" });
      setBranch("");
      return;
    }

    setBranchState({ status: "loading" });
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        const res = await api.branches(targetUrl, controller.signal);
        setBranchState({
          status: "loaded",
          defaultBranch: res.defaultBranch,
          branches: res.branches,
        });
        setBranch(res.defaultBranch);
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : "Request failed";
        setBranchState({ status: "error", message: msg });
        setBranch("");
      }
    }, 500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [url]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetUrl = parseValidUrl(url);
    if (!targetUrl) {
      setError("Enter a valid URL: https://github.com/owner/repository");
      return;
    }
    setError("");

    let branchToSend = branch.trim();
    if (branchState.status === "loaded" && branchToSend === branchState.defaultBranch) {
      branchToSend = "";
    }

    const effectiveBranch =
      branchToSend ||
      (branchState.status === "loaded" ? branchState.defaultBranch : "main");

    const normalizedTarget = targetUrl.toLowerCase();
    const existing = existingRepos.find((r) => {
      const u = r.url.toLowerCase().replace(/\.git$/, "").replace(/\/$/, "");
      const rBranch = r.branch || "main";
      return u === normalizedTarget && rBranch === effectiveBranch;
    });

    if (existing) {
      onConnected(existing, true);
      return;
    }

    setLoading(true);
    try {
      const repo = await api.connect(targetUrl, branchToSend);
      onConnected(repo, repo.already_indexed ?? false);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to connect. Please retry.",
      );
    } finally {
      setLoading(false);
    }
  };

  const isBranchLoading = branchState.status === "loading";

  const fieldCls =
    "border-0 bg-transparent text-text text-[11px] w-full min-w-0 outline-none placeholder:text-subtle";
  const selectCls =
    "border-0 bg-transparent text-text text-[11px] w-full min-w-0 outline-none cursor-pointer appearance-auto disabled:cursor-not-allowed disabled:opacity-60 [&>option]:bg-panel [&>option]:text-text";

  return (
    <form className="p-[27px] max-620:p-[23px]" onSubmit={submit}>
      <div className="flex items-center gap-[10px]">
        <Github size={19} />
        <strong className="font-display text-[16px] font-semibold tracking-[-0.4px]">
          Connect a repository
        </strong>
        {onClose && (
          <button
            className={`${ICON_BTN_SM} ml-auto`}
            type="button"
            aria-label="Close connect form"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        )}
      </div>
      <p className="text-[11px] text-muted leading-[1.7] mt-[13px] mb-[23px]">
        Bring your Python code into the conversation.
      </p>
      <label className="block text-[10px] mt-[16px] mb-[8px]" htmlFor="repo-url">
        GitHub repository URL
      </label>
      <div className={INPUT_WRAP}>
        <Github size={14} />
        <input
          className={fieldCls}
          id="repo-url"
          autoFocus
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://github.com/owner/repo"
          required
          disabled={loading}
        />
      </div>
      <label className="block text-[10px] mt-[16px] mb-[8px]" htmlFor="repo-branch">
        Branch{" "}
        <span className="text-[9px] text-subtle ml-[3px]">(optional)</span>
      </label>
      <div className={INPUT_WRAP}>
        <GitBranch size={14} />
        {branchState.status === "idle" && (
          <input
            className={fieldCls}
            id="repo-branch"
            value=""
            placeholder="Default branch"
            disabled
          />
        )}
        {branchState.status === "loading" && (
          <select className={selectCls} id="repo-branch" disabled value="">
            <option value="">Loading branches…</option>
          </select>
        )}
        {branchState.status === "loaded" && (
          <select
            className={selectCls}
            id="repo-branch"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            disabled={loading}
          >
            <option value={branchState.defaultBranch}>
              {branchState.defaultBranch} (default)
            </option>
            {branchState.branches
              .filter((b) => b !== branchState.defaultBranch)
              .map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
          </select>
        )}
        {branchState.status === "error" && (
          <input
            className={fieldCls}
            id="repo-branch"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            placeholder="Default branch"
            disabled={loading}
          />
        )}
      </div>
      {branchState.status === "error" && (
        <div className="text-[10px] text-muted mt-[4px]">
          Couldn't load branches ({branchState.message}). You can type a branch name instead.
        </div>
      )}
      {error && (
        <div className={INLINE_ERROR} role="alert">
          {error}
        </div>
      )}
      {isDemo && (
        <div className="bg-soft rounded-[7px] text-muted py-[10px] px-[12px] text-[9px] leading-[1.7] mt-[17px]">
          Demo mode simulates indexing with sample code. It does not fetch this
          repository.
        </div>
      )}
      <button
        className={`${PRIMARY_BTN} w-full mt-[22px]`}
        type="submit"
        disabled={loading || disabled || isBranchLoading}
        title={disabled ? disabledReason : undefined}
      >
        <span className="mr-auto">
          {loading ? (
            <Loader2 className="animate-spin" size={15} />
          ) : (
            <Plus size={15} />
          )}
        </span>{" "}
        {loading ? "Connecting…" : "Connect repository"}
        <span className="ml-auto">
          {!loading && <ArrowUpRight size={14} />}
        </span>
      </button>
    </form>
  );
}
