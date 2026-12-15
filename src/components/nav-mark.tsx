/** 品牌商標（藍色 A，#0064E6）。頁首、頁尾、串接圖中樞共用；分頁圖示是 src/app/icon.svg，圖形要一起改。 */
export function NavMark({ className = 'nav-mark' }: { className?: string }) {
  return (
    <svg className={className} viewBox="40 40 662 762" aria-hidden="true">
      <path
        fill="#0064e6"
        fillRule="evenodd"
        d="M702 40H506L194 455H301L40 802H198.5L367.5 576H576V802H702ZM576 158V375L702 455H353Z"
      />
    </svg>
  );
}
