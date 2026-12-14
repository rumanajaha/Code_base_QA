export default function Brand({ small = false }: { small?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-[9px] font-display font-[750] tracking-[-1.25px] leading-none ${
        small
          ? "text-[21px]"
          : "text-[25px] max-800:text-[23px] max-620:text-[22px]"
      }`}
    >
      <span
        className={`w-[30px] h-[31px] relative inline-block -rotate-[10deg] ${
          small ? "scale-[0.85] -mr-[3px]" : "max-620:scale-[0.8] max-620:-mr-[3px]"
        }`}
      >
        <span className="block absolute top-[4px] left-[1px] w-[13px] h-[23px] border-[2.5px] border-text rounded-[3px] -skew-y-[17deg]" />
        <span className="block absolute top-[4px] left-[8px] bg-bg w-[13px] h-[23px] border-[2.5px] border-text rounded-[3px] -skew-y-[17deg]" />
        <span className="block absolute top-[4px] left-[15px] bg-bg w-[13px] h-[23px] border-[2.5px] border-text rounded-[3px] -skew-y-[17deg]" />
      </span>
      <span>
        codebase<span className="text-[#849bc5]">.</span>
      </span>
    </span>
  );
}
