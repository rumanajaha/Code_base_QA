import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Code2,
  FileCode2,
  GitBranch,
  Github,
  ShieldCheck,
  Sparkles,
  Workflow,
} from "lucide-react";
import type { Ingestion, Repository } from "../types";
import { PRIMARY_BTN } from "../uiClasses";

const examples = [
  {
    icon: Workflow,
    tag: "TRACE A FLOW",
    text: "How does authentication work?",
    color: "blue",
  },
  {
    icon: GitBranch,
    tag: "CONNECT THE DOTS",
    text: "Which functions depend on each other?",
    color: "purple",
  },
  {
    icon: Code2,
    tag: "FIND AN IMPLEMENTATION",
    text: "Where is the main entry point?",
    color: "amber",
  },
];

interface ChatWelcomeProps {
  repo: Repository | undefined;
  currentStats: Ingestion | undefined;
  ready: boolean;
  querying: boolean;
  onSend: (text: string) => void;
  onConnect: () => void;
}

export default function ChatWelcome({
  repo,
  currentStats,
  ready,
  querying,
  onSend,
  onConnect,
}: ChatWelcomeProps) {
  return (
    <div className="pt-[26px] px-[30px] pb-[25px] wide:pt-[45px] max-1270:py-[26px] max-1270:px-[20px] max-1149:pt-[30px] max-800:p-[18px] max-620:pt-[17px] max-620:px-[20px] max-620:pb-[22px] short-desktop:pt-[15px] short-desktop:pb-[16px] short-laptop:pt-[20px] short-laptop:pb-[18px] max-w-[570px] wide:max-w-[600px] max-1149:max-w-[600px] max-620:max-w-[420px] w-full m-auto text-center animate-[appear_0.5s_ease_both]">
      <div className="h-[117px] max-800:h-[103px] max-620:h-[103px] short-desktop:h-[87px] w-[203px] mt-0 mx-auto mb-[19px] wide:mb-[29px] max-800:mb-[15px] max-620:mb-[7px] short-desktop:mb-[15px] short-desktop:-mt-[10px] relative max-800:scale-90 short-desktop:scale-[0.78] short-desktop:origin-bottom short-laptop:hidden">
        <div className="absolute flex flex-col items-start gap-[7px] w-[64px] h-[77px] rounded-[10px] border border-[#d9dfed] dark:border-[#455270] shadow-[0_5px_10px_#454d6410] p-[12px] bg-[#f3f6fe] dark:bg-[#303b52] dark:text-[#9cafd0] top-[26px] left-[34px] -rotate-[13deg] z-[1]">
          <FileCode2
            className="text-[#7186b0] dark:text-[#9cafd0] mb-[2px]"
            size={23}
          />
          <span className="h-[3px] w-[31px] bg-[#d5deef] dark:bg-[#53617c] rounded-[3px]" />
          <span className="h-[3px] w-[22px] bg-[#d5deef] dark:bg-[#53617c] rounded-[3px]" />
        </div>
        <div className="absolute flex flex-col items-start gap-[7px] w-[64px] h-[77px] rounded-[10px] border shadow-[0_5px_10px_#454d6410] p-[12px] top-[33px] left-[99px] rotate-[13deg] bg-[#f1f5ec] border-[#dfe6d9] dark:bg-[#343e2e] dark:border-[#48523f]">
          <GitBranch
            className="text-[#829375] dark:text-[#9eae8f] mb-[2px]"
            size={23}
          />
          <span className="h-[3px] w-[31px] bg-[#d7dfce] dark:bg-[#57644c] rounded-[3px]" />
          <span className="h-[3px] w-[27px] bg-[#d7dfce] dark:bg-[#57644c] rounded-[3px]" />
        </div>
        <div className="absolute top-[6px] left-[111px] text-[#aa9ac4] rotate-[7deg] z-[3]">
          <Sparkles size={25} />
        </div>
        <span className="absolute w-[5px] h-[5px] bg-[#b8c9e8] rounded-full left-[22px] top-[58px]" />
        <span className="absolute right-[15px] bottom-[28px] bg-[#c9bddc] w-[4px] h-[4px] rounded-full" />
        <svg
          className="absolute top-[9px] left-0 w-[200px] h-[100px] fill-none z-0"
          viewBox="0 0 200 100"
        >
          <path
            className="stroke-[#d8dfed] dark:stroke-[#454f65] [stroke-dasharray:3_4]"
            strokeWidth={1}
            d="M30 70 Q100 0 170 55"
          />
        </svg>
      </div>
      <span className="text-[8px] max-800:text-[6px] font-semibold tracking-[1.55px] max-800:tracking-[1.2px] text-[#8c92a0] inline-flex items-center gap-[6px]">
        <span className="w-[4px] h-[4px] rounded-full bg-[#a5b8d6]" /> LESS SEARCHING. MORE UNDERSTANDING.
      </span>
      <h2 className="font-display text-[45px] wide:text-[51px] max-1270:text-[41px] max-1149:text-[46px] max-800:text-[39px] max-620:text-[41px] short-desktop:text-[38px] short-laptop:text-[35px] leading-[1.18] max-620:leading-[1.15] short-laptop:leading-[1.14] tracking-[-2.2px] font-medium my-[14px] mb-[17px] max-620:my-[13px] max-620:mb-[15px] short-desktop:my-[10px] short-desktop:mb-[13px] short-laptop:my-[12px]">
        Your codebase,
        <br />
        <span className="text-[#8397ba]">connected.</span>
      </h2>
      <p className="whitespace-pre-line text-[12px] wide:text-[13px] laptop:text-[13px] max-800:text-[11px] short-desktop:text-[11px] short-laptop:text-[11px] leading-[1.9] short-laptop:leading-[1.8] text-muted m-0">
        {repo
          ? "Big-picture questions. Line-by-line answers.\nMake sense of your code, one conversation at a time."
          : "Connect a Python repository. Ask a question.\nDiscover how it all fits together."}
      </p>
      {repo ? (
        <>
          <div className="flex items-center justify-center gap-[6px] max-800:gap-[5px] text-[9px] max-800:text-[8px] text-muted mt-[17px] max-620:mt-[15px] short-desktop:mt-[13px] short-laptop:mt-[12px]">
            <span className="flex text-[#9ba2af]">
              <FileCode2 size={13} />
            </span>
            <span>{currentStats?.files ?? "—"} files</span>
            <span className="text-[#b5b8c0] mx-[2px]">·</span>
            <span>{currentStats?.chunks ?? "—"} code chunks</span>
            <span className="text-[#b5b8c0] mx-[2px]">·</span>
            <span>One connected picture</span>
          </div>
          <div className="text-[8px] tracking-[1.1px] text-subtle mt-[32px] mb-[11px] wide:mt-[36px] max-800:mt-[27px] max-620:mt-[25px] short-desktop:mt-[23px] short-laptop:mt-[22px] short-laptop:mb-[10px] flex items-center justify-center gap-[8px]">
            A FEW PLACES TO START <ArrowDown size={12} />
          </div>
          <div className="flex flex-col gap-[8px] max-w-[393px] wide:max-w-[425px] max-1149:max-w-[425px] mx-auto">
            {examples.map(({ icon: Icon, tag, text }) => (
              <button
                className="flex items-center gap-[13px] max-1270:gap-[10px] max-800:gap-[9px] text-left bg-[#f7f8fc] border border-[#ecedf3] dark:bg-[#292f3c] dark:border-[#343c4e] rounded-[11px] py-[13px] px-[14px] max-800:py-[12px] max-800:px-[10px] max-620:py-[11px] max-620:px-[12px] short-desktop:py-[10px] short-desktop:px-[13px] short-laptop:py-[9px] short-laptop:px-[13px] min-h-[67px] wide:min-h-[72px] max-800:min-h-[63px] short-desktop:min-h-[58px] short-laptop:min-h-[51px] enabled:hover:-translate-y-[2px] enabled:hover:border-[#d4dbeb] enabled:hover:shadow-[0_5px_12px_#33486e08] disabled:opacity-55"
                key={text}
                disabled={!ready || querying}
                onClick={() => onSend(text)}
              >
                <span className="w-[32px] h-[32px] max-800:w-[29px] max-800:h-[29px] short-desktop:w-[29px] short-desktop:h-[29px] short-laptop:w-[28px] short-laptop:h-[28px] bg-[#e9eef9] dark:bg-[#36425a] rounded-[8px] text-[#7b8faf] dark:text-[#aec1df] grid place-items-center">
                  <Icon size={18} />
                </span>
                <span className="flex flex-col gap-[5px] short-laptop:gap-[4px]">
                  <small className="text-[7px] wide:text-[8px] max-800:text-[6px] tracking-[0.8px] text-[#8f99ab] dark:text-[#9baac3] font-medium">
                    {tag}
                  </small>
                  <strong className="text-[10.5px] wide:text-[12px] max-1270:text-[10px] max-1149:text-[12px] max-800:text-[10px] max-620:text-[11px] font-medium dark:text-[#dce1ea]">
                    {text}
                  </strong>
                </span>
                <ArrowUpRight
                  className="text-[#959eaf] ml-auto w-[14px]"
                  size={16}
                />
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="mt-[27px] mx-auto flex items-center flex-col gap-[13px]">
          <button
            className={`${PRIMARY_BTN} max-620:text-[10px]`}
            onClick={onConnect}
          >
            <Github size={17} />
            Connect your first repository
            <ArrowRight size={16} />
          </button>
          <span className="text-[8px] text-subtle">
            Python repositories · No sign-in required
          </span>
        </div>
      )}
      <div className="flex items-center justify-center gap-[5px] text-[8px] text-subtle mt-[24px] max-620:mt-[21px] short-desktop:mt-[17px] short-laptop:mt-[18px]">
        <ShieldCheck className="text-[#94a28f]" size={13} />
        <span>Built for answers you can verify.</span>
      </div>
    </div>
  );
}
