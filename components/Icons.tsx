// Minimal premium SVG icon set (stroke style, no emoji).
type P = { className?: string };

const base = (children: React.ReactNode) => {
  // Shared icon factory; each exported icon is a small SVG component.
  // eslint-disable-next-line react/display-name
  return ({ className = "h-5 w-5" }: P) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
  );
};

export const IconShield = base(<><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></>);
export const IconLock = base(<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></>);
export const IconCard = base(<><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>);
export const IconArrow = base(<><path d="M5 12h14M13 6l6 6-6 6" /></>);
export const IconCheck = base(<><path d="M5 13l4 4L19 7" /></>);
export const IconBell = base(<><path d="M6 9a6 6 0 0112 0c0 5 2 6 2 6H4s2-1 2-6z" /><path d="M10 20a2 2 0 004 0" /></>);
export const IconUser = base(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" /></>);
export const IconSearch = base(<><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>);
export const IconMenu = base(<><path d="M4 7h16M4 12h16M4 17h16" /></>);
export const IconX = base(<><path d="M6 6l12 12M18 6L6 18" /></>);
export const IconHome = base(<><path d="M4 11l8-7 8 7v9a1 1 0 01-1 1h-5v-6h-4v6H5a1 1 0 01-1-1v-9z" /></>);
export const IconTransfer = base(<><path d="M4 8h13l-3-3M20 16H7l3 3" /></>);
export const IconDownload = base(<><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14" /></>);
export const IconEye = base(<><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" /><circle cx="12" cy="12" r="3" /></>);
export const IconEyeOff = base(<><path d="M3 3l18 18M10.5 6.2A9.8 9.8 0 0112 6c6.5 0 10 6 10 6a17 17 0 01-3 3.4M6.6 8A16 16 0 002 12s3.5 6 10 6c1.4 0 2.7-.3 3.9-.8" /></>);
export const IconGlobe = base(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z" /></>);
export const IconPhone = base(<><path d="M5 4h4l2 5-2.5 1.5a12 12 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" /></>);
export const IconMail = base(<><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></>);
export const IconPin = base(<><path d="M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>);
export const IconClock = base(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const IconChart = base(<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>);
export const IconPlus = base(<><path d="M12 5v14M5 12h14" /></>);
export const IconMinus = base(<><path d="M5 12h14" /></>);
export const IconReceipt = base(<><path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21V3z" /><path d="M9 8h6M9 12h6" /></>);
export const IconSettings = base(<><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3 1a7 7 0 00-2-1.2L14.2 3h-4l-.4 2.7a7 7 0 00-2 1.2l-2.3-1-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-1a7 7 0 002 1.2l.4 2.7h4l.4-2.7a7 7 0 002-1.2l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z" /></>);
export const IconLogout = base(<><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" /></>);
export const IconChevron = base(<><path d="M6 9l6 6 6-6" /></>);
export const IconSpark = base(<><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z" /></>);
export const IconWallet = base(<><path d="M4 7a2 2 0 012-2h12a2 2 0 012 2v1H6a2 2 0 00-2 2v8a2 2 0 002 2h13a1 1 0 001-1v-7a1 1 0 00-1-1H6" /><circle cx="16.5" cy="15.5" r="1" fill="currentColor" /></>);
export const IconBuilding = base(<><path d="M4 21V5a2 2 0 012-2h8a2 2 0 012 2v16M2 21h20M9 7h2m-2 4h2m-2 4h2m4-8h2m-2 4h2m-2 4h2" /></>);
export const IconAnchor = base(<><circle cx="12" cy="5" r="2.5" /><path d="M12 7.5V21M5 12H2a10 10 0 0020 0h-3" /></>);
