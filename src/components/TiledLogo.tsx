interface TiledLogoProps {
  readonly className?: string;
}

/**
 * Iconic Tiled indigo-tile grid T-mark (#5b6ee1 / #4f46e5).
 */
export function TiledLogo({ className = 'h-6 w-6' }: TiledLogoProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="7" fill="#1e1b4b" />
      <g transform="translate(2, 4)">
        <rect x="1.5" y="2.5" width="8.5" height="7" rx="1.2" fill="#312e81" />
        <rect x="10.25" y="2.5" width="8.5" height="7" rx="1.2" fill="#312e81" />
        <rect x="19" y="2.5" width="8.5" height="7" rx="1.2" fill="#312e81" />
        <rect x="10.25" y="9.75" width="8.5" height="7" rx="1.2" fill="#312e81" />
        <rect x="10.25" y="17" width="8.5" height="7" rx="1.2" fill="#312e81" />

        <rect
          x="0.5"
          y="1.5"
          width="8.5"
          height="7"
          rx="1.2"
          fill="#5b6ee1"
          stroke="#c7d2fe"
          strokeWidth="0.9"
        />
        <rect
          x="9.25"
          y="1.5"
          width="8.5"
          height="7"
          rx="1.2"
          fill="#4f46e5"
          stroke="#c7d2fe"
          strokeWidth="0.9"
        />
        <rect
          x="18"
          y="1.5"
          width="8.5"
          height="7"
          rx="1.2"
          fill="#5b6ee1"
          stroke="#c7d2fe"
          strokeWidth="0.9"
        />
        <rect
          x="9.25"
          y="8.75"
          width="8.5"
          height="7"
          rx="1.2"
          fill="#5b6ee1"
          stroke="#c7d2fe"
          strokeWidth="0.9"
        />
        <rect
          x="9.25"
          y="16"
          width="8.5"
          height="7"
          rx="1.2"
          fill="#6366f1"
          stroke="#c7d2fe"
          strokeWidth="0.9"
        />
      </g>
    </svg>
  );
}
