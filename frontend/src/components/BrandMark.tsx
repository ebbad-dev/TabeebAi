export function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <div
        className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-on-primary shadow-sm"
        aria-hidden="true"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M12 3C7.02944 3 3 6.79812 3 11.4833C3 13.972 4.13694 16.2088 5.95222 17.758L5.2 21L8.68556 19.3492C9.72111 19.7448 10.8389 19.9667 12 19.9667C16.9706 19.9667 21 16.1685 21 11.4833C21 6.79812 16.9706 3 12 3Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M12 8V15M8.5 11.5H15.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <div className="flex flex-col">
        <span className="font-headline text-title-md text-on-surface tracking-tight">TABIB AI</span>
        <span className="font-label text-label-md text-on-surface-variant">ShifaCare Clinic Platform</span>
      </div>
    </div>
  );
}
