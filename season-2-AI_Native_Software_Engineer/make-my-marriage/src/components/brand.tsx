export function Brand({
  href = "#top",
  className = "",
}: {
  href?: string;
  className?: string;
}) {
  return (
    <a href={href} className={`flex items-center gap-2.5 ${className}`}>
      <svg
        aria-hidden="true"
        width="41"
        height="40"
        viewBox="0 0 42 40"
        fill="none"
        strokeWidth="1.8"
      >
        <circle cx="14" cy="23" r="11.5" stroke="#702d43" />
        <circle cx="28" cy="23" r="11.5" stroke="#b08a52" />
        <path
          d="M21 1Q22 7 27 7Q22 8 21 14Q20 8 15 7Q20 7 21 1"
          fill="#ac8348"
        />
      </svg>
      <span className="display font-['Playfair_Display_Variable',Georgia,serif] tracking-tight text-[1.24rem] font-semibold sm:text-[1.4rem]">
        Make My Marriage
      </span>
    </a>
  );
}
