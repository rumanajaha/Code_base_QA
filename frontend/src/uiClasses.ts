export const PANEL_SURFACE =
  "bg-panel border border-border rounded-[18px] shadow-panel overflow-hidden";

export const PANEL_TITLE =
  "h-[62px] px-[20px] flex items-center justify-between shrink-0 border-b border-border";

export const SECTION_LABEL =
  "text-[9px] font-semibold tracking-[1.1px] text-muted wide:text-[10px]";

export const ICON_BTN =
  "w-[31px] h-[31px] border-0 bg-transparent text-muted inline-flex items-center justify-center rounded-[8px] shrink-0 p-0 hover:enabled:bg-hover hover:enabled:text-text disabled:opacity-35";

export const ICON_BTN_SM =
  "w-[25px] h-[25px] border-0 bg-transparent text-muted inline-flex items-center justify-center rounded-[8px] shrink-0 p-0 hover:enabled:bg-hover hover:enabled:text-text disabled:opacity-35";

export const PRIMARY_BTN =
  "flex items-center justify-center gap-[8px] border border-[#c7d4ec] bg-accent text-accent-text text-[11px] font-medium rounded-[25px] py-[12px] px-[17px] enabled:hover:brightness-[0.98] enabled:hover:shadow-[0_3px_10px_#202c4510] disabled:opacity-60";

export const SECONDARY_BTN =
  "inline-flex items-center justify-center gap-[6px] border border-border rounded-[7px] py-[7px] px-[10px] bg-panel text-[10px]";

export const DANGER_BTN =
  "inline-flex items-center gap-[6px] py-[9px] px-[16px] bg-[#dc2626] text-white border-0 rounded-[8px] text-[12.5px] font-semibold cursor-pointer transition-colors duration-150 hover:enabled:bg-[#b91c1c] disabled:opacity-60";

export const TEXT_BTN =
  "bg-transparent border-0 p-0 flex items-center gap-[6px] text-[9px] text-muted hover:text-text";

export const INPUT_WRAP =
  "flex items-center gap-[8px] border border-border rounded-[8px] py-[11px] px-[12px] text-muted bg-soft focus-within:border-[#a3b4d2] focus-within:shadow-[0_0_0_2px_#8eafd910]";

export const MODAL_BACKDROP =
  "modal-backdrop fixed inset-0 bg-overlay backdrop-blur-[4px] grid place-items-center z-[100] p-[25px] max-620:p-[16px] animate-[appear_0.18s_ease]";

export const POPOVER_DISMISS = "fixed inset-0 z-[19] cursor-default";

export const BRANCH_CHIP =
  "inline-flex items-center gap-[3px] text-[10px] font-medium py-[1px] px-[6px] rounded-[4px] bg-[#6366f1]/12 text-[#6366f1] border border-[#6366f1]/25 ml-[6px] align-middle";

export const SEMANTIC_DOT =
  "inline-block shrink-0 h-[5px] w-[5px] rounded-full bg-[#a998c2]";

export const GRAPH_DOT =
  "inline-block shrink-0 h-[5px] w-[5px] rounded-full bg-[#8bad9b] ml-[8px]";

export const INLINE_ERROR =
  "text-[10px] text-[#af625e] dark:text-[#e9a6a0] bg-[#fff2ef] dark:bg-[#442e2c] p-[10px] rounded-[7px] mt-[12px] leading-[1.6]";

export const STATUS_CHIP_OK =
  "inline-flex items-center gap-[3px] py-[2px] px-[7px] rounded-[10px] text-[9px] font-medium bg-green-soft text-green";

export const STATUS_CHIP_FAIL =
  "inline-flex items-center gap-[3px] py-[2px] px-[7px] rounded-[10px] text-[9px] font-medium bg-red-500/12 text-red-500";

export function statusLightClass(state: string | undefined): string {
  const base = "w-[6px] h-[6px] rounded-full shrink-0";
  switch (state) {
    case "connected":
      return `${base} bg-[#10b981] shadow-[0_0_6px_rgba(16,185,129,0.4)]`;
    case "checking":
      return `${base} bg-[#f59e0b] shadow-[0_0_6px_rgba(245,158,11,0.4)] animate-[pulse-checking_1.5s_infinite]`;
    case "unreachable":
    case "misconfigured":
      return `${base} bg-[#ef4444] shadow-[0_0_6px_rgba(239,68,68,0.4)]`;
    case "demo":
      return `${base} bg-[#9ca3af]`;
    default:
      return `${base} bg-[#91ab92]`;
  }
}

export function statePillColorClass(status: string): string {
  switch (status) {
    case "ready":
      return "text-[#477a58]";
    case "ingesting":
    case "queued":
      return "text-[#a87c2b]";
    case "failed":
      return "text-[#b2615c]";
    default:
      return "text-[#798191]";
  }
}

export function repoDotClass(status: string | undefined): string {
  const base = "w-[7px] h-[7px] rounded-full shrink-0";
  switch (status) {
    case "ready":
      return `${base} bg-[#10b981] shadow-[0_0_6px_rgba(16,185,129,0.4)]`;
    case "ingesting":
    case "queued":
      return `${base} bg-[#f59e0b] shadow-[0_0_6px_rgba(245,158,11,0.4)]`;
    case "failed":
      return `${base} bg-[#ef4444] shadow-[0_0_6px_rgba(239,68,68,0.4)]`;
    default:
      return `${base} bg-[#9ca3af]`;
  }
}
