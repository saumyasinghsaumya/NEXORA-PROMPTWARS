export function BrandLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Sharp architectural emergency shield */}
      <path
        d="M3.5 3H28.5V16.5L16 29.5L3.5 16.5V3Z"
        fill="#ECB914"
        stroke="#9D8108"
        strokeWidth="1.5"
        strokeLinejoin="miter"
      />
      <path
        d="M6.5 6H25.5V15.5L16 25.5L6.5 15.5V6Z"
        fill="#4F3D35"
      />
      {/* Emergency triage & signal intelligence pulse */}
      <path
        d="M8.5 14.5H12L14 9.5L16.5 19.5L18.5 12.5L20 14.5H23.5"
        stroke="#F6D579"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}
