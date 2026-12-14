import type { Repository } from "../types";
import { MODAL_BACKDROP } from "../uiClasses";
import RepoConnectForm from "./RepoConnectForm";

interface ConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnected: (r: Repository, wasExisting?: boolean) => void;
  disabled?: boolean;
  disabledReason?: string;
  existingRepos?: Repository[];
  initialUrl?: string;
}

export default function ConnectModal({
  isOpen,
  onClose,
  onConnected,
  disabled,
  disabledReason,
  existingRepos = [],
  initialUrl = "",
}: ConnectModalProps) {
  if (!isOpen) return null;

  return (
    <div className={MODAL_BACKDROP} onClick={onClose}>
      <div
        className="w-[410px] max-w-full bg-panel border border-border rounded-[21px] shadow-[0_30px_80px_#141b3030] animate-[rise_0.2s_ease] max-h-[calc(100dvh-50px)] max-620:max-h-[calc(100dvh-32px)] overflow-auto"
        role="dialog"
        aria-modal="true"
        aria-label="Connect a repository"
        onClick={(e) => e.stopPropagation()}
      >
        <RepoConnectForm
          onConnected={onConnected}
          onClose={onClose}
          disabled={disabled}
          disabledReason={disabledReason}
          existingRepos={existingRepos}
          initialUrl={initialUrl}
        />
      </div>
    </div>
  );
}
