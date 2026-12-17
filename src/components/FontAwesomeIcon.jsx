const ICONS = {
  "angle-up": {
    viewBox: "0 0 448 512",
    path: "M201.4 137.4c12.5-12.5 32.8-12.5 45.3 0l160 160c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L224 205.3 86.6 342.6c-12.5 12.5-32.8 12.5-45.3 0s-12.5-32.8 0-45.3l160-160z",
  },
  "angle-down": {
    viewBox: "0 0 448 512",
    path: "M201.4 374.6c12.5 12.5 32.8 12.5 45.3 0l160-160c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L224 306.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l160 160z",
  },
};

export const byPrefixAndName = {
  fas: {
    "angle-up": { prefix: "fas", iconName: "angle-up" },
    "angle-down": { prefix: "fas", iconName: "angle-down" },
  },
};

export function FontAwesomeIcon({ icon, className = "", size = 16, ...props }) {
  const name = icon?.iconName;
  const data = ICONS[name];
  if (!data) return null;
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className={className}
      width={size}
      height={size}
      viewBox={data.viewBox}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path d={data.path} />
    </svg>
  );
}
