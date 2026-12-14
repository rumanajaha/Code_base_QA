import { AlertTriangle, Trash2, X } from "lucide-react";
import {
  DANGER_BTN,
  ICON_BTN,
  MODAL_BACKDROP,
  SECONDARY_BTN,
} from "../uiClasses";

interface ClearDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export default function ClearDataModal({
  isOpen,
  onClose,
  onConfirm,
}: ClearDataModalProps) {
  if (!isOpen) return null;

  return (
    <div className={MODAL_BACKDROP} onClick={onClose}>
      <div
        className="w-[440px] max-w-[calc(100vw-32px)] bg-panel border border-border rounded-[18px] shadow-[0_30px_80px_rgba(0,0,0,0.25)] p-[24px] flex flex-col gap-[18px] animate-[rise_0.2s_ease]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-data-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-[14px]">
          <div className="w-[38px] h-[38px] rounded-[10px] bg-[#fee2e2] text-[#dc2626] dark:bg-[rgba(220,38,38,0.2)] dark:text-[#f87171] grid place-items-center shrink-0">
            <AlertTriangle size={18} />
          </div>
          <div>
            <h3
              id="clear-data-title"
              className="text-[16px] font-semibold m-0 mb-[4px]"
            >
              Clear local data?
            </h3>
            <p className="text-[12px] text-muted leading-[1.5] m-0">
              This will remove all saved conversations, cached demo repositories,
              and local preferences from your browser&apos;s localStorage.
            </p>
          </div>
          <button
            type="button"
            className={`${ICON_BTN} ml-auto`}
            onClick={onClose}
            aria-label="Cancel and close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="text-[11px] leading-[1.5] py-[10px] px-[12px] rounded-[8px] bg-hover border border-border text-text">
          <strong>Backend safe:</strong> This will <em>never</em> delete or modify
          anything on the backend server or graph database.
        </div>

        <div className="flex justify-end gap-[10px] mt-[6px]">
          <button type="button" className={SECONDARY_BTN} onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className={DANGER_BTN}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            <Trash2 size={14} />
            Clear local data
          </button>
        </div>
      </div>
    </div>
  );
}
