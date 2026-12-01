/** The app's mark, as its icon draws it: a door opened inward and an arrow stepping in. */
export function AppMark({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            focusable="false"
            className={className}
        >
            <rect width="64" height="64" rx="14" fill="#00695c" />
            <path d="M48 13.5 39 19.5v25l9 6z" fill="#ffffff" />
            <g
                fill="none"
                stroke="#ffffff"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path d="M32 10.5h14.5a4 4 0 0 1 4 4v35a4 4 0 0 1-4 4H32" />
                <path d="M8.5 32h22" />
                <path d="M22 23.5 30.5 32 22 40.5" />
            </g>
        </svg>
    )
}
