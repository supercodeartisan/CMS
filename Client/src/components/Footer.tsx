const PRIMARY_BG = "#2C8FF4";

export function Footer() {
  return (
    <div className="flex shrink-0 w-full min-w-0">
      <footer
        className="w-full min-w-0 max-w-full 2xl:w-[80%] 2xl:max-w-[80%] 2xl:mx-auto py-2 px-3 sm:py-2.5 tablet-portrait:pb-6 text-center text-white text-xs sm:text-sm"
        style={{ backgroundColor: PRIMARY_BG }}
      >
        Aspire Fundraising | All rights reserved © 2026
      </footer>
    </div>
  );
}
