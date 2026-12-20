import type { ReactNode, SVGProps } from 'react';

// One icon language for the whole app: 24px grid, 1.75px round strokes.
const paths = {
  home: <path d="M4 10.6 12 4l8 6.6V19a1 1 0 0 1-1 1h-4.4v-5.6H9.4V20H5a1 1 0 0 1-1-1z" />,
  bars: (
    <>
      <rect x="4" y="12" width="4" height="8" rx="2" />
      <rect x="10" y="4" width="4" height="16" rx="2" />
      <rect x="16" y="9" width="4" height="11" rx="2" />
    </>
  ),
  database: (
    <>
      <ellipse cx="12" cy="6.2" rx="7" ry="2.9" />
      <path d="M5 6.2v5.6c0 1.6 3.1 2.9 7 2.9s7-1.3 7-2.9V6.2" />
      <path d="M5 11.8v5.6c0 1.6 3.1 2.9 7 2.9s7-1.3 7-2.9v-5.6" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 7.5h8.5M19.5 7.5H20M4 16.5h.5M11.5 16.5H20" />
      <circle cx="16" cy="7.5" r="2.6" />
      <circle cx="8" cy="16.5" r="2.6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  arrowUpRight: <path d="M7.5 16.5 16.5 7.5M9 7.5h7.5V15" />,
  chevronRight: <path d="m9.5 6 6 6-6 6" />,
  chevronLeft: <path d="m14.5 6-6 6 6 6" />,
  chevronDown: <path d="m6 9.5 6 6 6-6" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  copy: (
    <>
      <rect x="9" y="9" width="11" height="11" rx="2.6" />
      <path d="M15 9V6.6A2.6 2.6 0 0 0 12.4 4H6.6A2.6 2.6 0 0 0 4 6.6v5.8A2.6 2.6 0 0 0 6.6 15H9" />
    </>
  ),
  check: <path d="m5 12.6 4.4 4.4L19 7.4" />,
  edit: (
    <>
      <path d="M4 20v-3.6L15.4 5a2.1 2.1 0 0 1 3 0l.6.6a2.1 2.1 0 0 1 0 3L7.6 20z" />
      <path d="m13.4 7 3.6 3.6" />
    </>
  ),
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V5.2a1.2 1.2 0 0 1 1.2-1.2h2.6a1.2 1.2 0 0 1 1.2 1.2V7" />
      <path d="m6.5 7 .8 11.1A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.9L17.5 7M10 11v5M14 11v5" />
    </>
  ),
  download: <path d="M12 4v11M7.5 10.8 12 15.3l4.5-4.5M5 19.5h14" />,
  upload: <path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9M5 19.5h14" />,
  file: (
    <>
      <path d="M13.5 3.5h-6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-10z" />
      <path d="M13.5 3.5v5h5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="3" />
      <path d="M8 3.5v4M16 3.5v4M4 10.5h16" />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20a7 7 0 0 1 14 0" />
    </>
  ),
  instagram: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="4.6" />
      <circle cx="12" cy="12" r="3.6" />
      <circle cx="16.6" cy="7.4" r="0.5" fill="currentColor" />
    </>
  ),
  linkedin: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.6" />
      <path d="M8.4 11v5M8.4 7.9v.1M12 16v-5M12 13.3c0-1.3.9-2.3 2-2.3s1.9.9 1.9 2.3V16" />
    </>
  ),
  phone: (
    <path d="M6.7 4h2a1 1 0 0 1 1 .8l.7 3a1 1 0 0 1-.4 1L8.6 10a11 11 0 0 0 5.4 5.4l1.2-1.4a1 1 0 0 1 1-.4l3 .7a1 1 0 0 1 .8 1v2a2 2 0 0 1-2.1 2A15.3 15.3 0 0 1 4.7 6.1 2 2 0 0 1 6.7 4z" />
  ),
  whatsapp: (
    <>
      <path d="M20 11.8a8 8 0 0 1-11.7 7.1L4 20l1.2-4.1A8 8 0 1 1 20 11.8z" />
      <path d="M9.2 9c.1 2.7 2.6 5.3 5.6 5.7" />
    </>
  ),
  facebook: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12.8 20.3v-7.1M10.4 13.2h4.4M12.8 13.2v-2.3c0-1.2.8-2 2-2h.7" />
    </>
  ),
  more: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.3 12h.01M12 12h.01M15.7 12h.01" strokeWidth="2.2" />
    </>
  ),
  tag: (
    <>
      <path d="M4 12.4V5.5A1.5 1.5 0 0 1 5.5 4h6.9a1.5 1.5 0 0 1 1.1.4l6.1 6.1a1.5 1.5 0 0 1 0 2.1l-6.9 6.9a1.5 1.5 0 0 1-2.1 0l-6.1-6.1a1.5 1.5 0 0 1-.5-1z" />
      <path d="M8.5 8.5h.01" strokeWidth="2.2" />
    </>
  ),
  at: (
    <>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M15.5 8.5v4.8a2.25 2.25 0 0 0 4.5 0V12a8 8 0 1 0-3.2 6.4" />
    </>
  ),
  briefcase: (
    <>
      <rect x="3.5" y="7.5" width="17" height="12" rx="2.6" />
      <path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17" />
    </>
  ),
  none: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M6 18 18 6" />
    </>
  ),
  alert: <path d="M12 4.5 20.5 19h-17zM12 10v4M12 16.6v.1" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.3" />
      <path d="M12 12h.01" strokeWidth="2.2" />
    </>
  ),
  note: (
    <path d="M5 5.5h14A1.5 1.5 0 0 1 20.5 7v9a1.5 1.5 0 0 1-1.5 1.5h-8.5l-4.5 3v-3H5A1.5 1.5 0 0 1 3.5 16V7A1.5 1.5 0 0 1 5 5.5z" />
  ),
  trendUp: <path d="m4.5 16 5.5-5.5 3.5 3.5 6-6M15 8h4.5v4.5" />,
  trendDown: <path d="m4.5 8 5.5 5.5 3.5-3.5 6 6M15 16h4.5v-4.5" />,
  clipboard: (
    <>
      <rect x="5.5" y="5" width="13" height="15.5" rx="2.6" />
      <path d="M9 5V4.5A1 1 0 0 1 10 3.5h4a1 1 0 0 1 1 1V5a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1zM9 11h6M9 15h4" />
    </>
  ),
  refresh: <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5v4.2h-4.2" />,
  share: <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />,
  qr: (
    <>
      <rect x="4" y="4" width="6" height="6" rx="1" />
      <rect x="14" y="4" width="6" height="6" rx="1" />
      <rect x="4" y="14" width="6" height="6" rx="1" />
      <path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z" />
    </>
  ),
  smartphone: (
    <>
      <rect x="6" y="3" width="12" height="18" rx="2.5" />
      <path d="M10 17.5h4" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof paths;

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  size?: number;
}

export function Icon({ name, size = 20, strokeWidth = 1.75, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}

/** The app mark: three ascending pills, the same motif as the weekday chart. */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden="true" focusable="false">
      <rect width="28" height="28" rx="8" fill="var(--surface-3)" />
      <rect x="6.5" y="14.5" width="4" height="7" rx="2" fill="var(--text-3)" />
      <rect x="12" y="11" width="4" height="10.5" rx="2" fill="var(--accent-deep)" />
      <rect x="12" y="11" width="4" height="10.5" rx="2" fill="var(--accent)" opacity="0.55" />
      <rect x="17.5" y="6.5" width="4" height="15" rx="2" fill="var(--accent)" />
    </svg>
  );
}
