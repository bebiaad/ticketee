export default function CheckIcon({ className = 'h-4 w-4' }) {
    return (
        <svg
            className={className}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
        >
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2.5}
                d="m4.5 12.75 6 6 9-13.5"
            />
        </svg>
    );
}
