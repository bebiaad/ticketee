function Icon({ children, className = 'h-5 w-5' }) {
    return (
        <svg
            className={className}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.7}
            aria-hidden="true"
        >
            {children}
        </svg>
    );
}

export function GridIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 3.75h6v6h-6v-6Zm10.5 0h6v6h-6v-6Zm-10.5 10.5h6v6h-6v-6Zm10.5 0h6v6h-6v-6Z"
            />
        </Icon>
    );
}

export function CompassIcon({ className }) {
    return (
        <Icon className={className}>
            <circle cx="12" cy="12" r="8.25" />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m15.5 8.5-2.25 5-5 2.25 2.25-5 5-2.25Z"
            />
        </Icon>
    );
}

export function TicketIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 8.25A2.25 2.25 0 0 1 6 6h12a2.25 2.25 0 0 1 2.25 2.25v1.5a2.25 2.25 0 0 0 0 4.5v1.5A2.25 2.25 0 0 1 18 18H6a2.25 2.25 0 0 1-2.25-2.25v-1.5a2.25 2.25 0 0 0 0-4.5v-1.5Z"
            />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14.25 9.75v4.5"
            />
        </Icon>
    );
}

export function ReceiptIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7.5 3.75h9A2.25 2.25 0 0 1 18.75 6v14.25l-2.25-1.5-2.25 1.5-2.25-1.5-2.25 1.5-2.25-1.5V6A2.25 2.25 0 0 1 7.5 3.75Z"
            />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 8.25h6M9 11.25h6M9 14.25h3.75"
            />
        </Icon>
    );
}

export function CalendarIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6.75 3v2.25M17.25 3v2.25M3.75 18.75V7.5A2.25 2.25 0 0 1 6 5.25h12a2.25 2.25 0 0 1 2.25 2.25v11.25A2.25 2.25 0 0 1 18 21H6a2.25 2.25 0 0 1-2.25-2.25ZM3.75 9.75h16.5"
            />
        </Icon>
    );
}

export function PlusIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 4.5v15m7.5-7.5h-15"
            />
        </Icon>
    );
}

export function CheckInIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7.5 3.75h9A2.25 2.25 0 0 1 18.75 6v12A2.25 2.25 0 0 1 16.5 20.25h-9A2.25 2.25 0 0 1 5.25 18V6A2.25 2.25 0 0 1 7.5 3.75Z"
            />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M8.25 3.75V3a.75.75 0 0 1 .75-.75h6a.75.75 0 0 1 .75.75v.75M8.25 11.25h7.5M8.25 15h4.5"
            />
        </Icon>
    );
}

export function SettingsIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 15.75a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Z"
            />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 12c0-.52-.07-1.03-.2-1.51l1.63-1.27-1.7-2.94-1.94.78a7.5 7.5 0 0 0-2.61-1.51L14.4 3.5h-4.8l-.28 2.05a7.5 7.5 0 0 0-2.61 1.51l-1.94-.78-1.7 2.94 1.63 1.27a7.5 7.5 0 0 0 0 3.02l-1.63 1.27 1.7 2.94 1.94-.78a7.5 7.5 0 0 0 2.61 1.51l.28 2.05h4.8l.28-2.05a7.5 7.5 0 0 0 2.61-1.51l1.94.78 1.7-2.94-1.63-1.27c.13-.48.2-.99.2-1.51Z"
            />
        </Icon>
    );
}

export function LogoutIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15.75 9V5.25A2.25 2.25 0 0 0 13.5 3h-6a2.25 2.25 0 0 0-2.25 2.25v13.5A2.25 2.25 0 0 0 7.5 21h6a2.25 2.25 0 0 0 2.25-2.25V15m3 0 3-3m0 0-3-3m3 3H9"
            />
        </Icon>
    );
}

export function SearchIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m21 21-4.35-4.35M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0Z"
            />
        </Icon>
    );
}

export function BellIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14.25 18.75a2.25 2.25 0 0 1-4.5 0m7.5-3.75H6.75l.9-1.2A3.75 3.75 0 0 0 8.25 11.4V10.5a3.75 3.75 0 1 1 7.5 0v.9c0 1 .4 1.96 1.1 2.67l.9 1.18h-1.5Z"
            />
        </Icon>
    );
}

export function MenuIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5"
            />
        </Icon>
    );
}

export function CloseIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18 18 6M6 6l12 12"
            />
        </Icon>
    );
}

export function LocationIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
            />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z"
            />
        </Icon>
    );
}

export function AlertIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 9v3.75m0 3h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
            />
        </Icon>
    );
}

export function PencilIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L9.582 17.07a4.5 4.5 0 0 1-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 0 1 1.13-1.897L16.862 4.487Z"
            />
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19.5 14.25v4.875A2.625 2.625 0 0 1 16.875 21.75h-11.25A2.625 2.625 0 0 1 3 19.125V7.875A2.625 2.625 0 0 1 5.625 5.25H10.5"
            />
        </Icon>
    );
}

export function TrashIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14.74 9 14.394 18m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.2v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
            />
        </Icon>
    );
}

export function ChevronDownIcon({ className }) {
    return (
        <Icon className={className}>
            <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="m19.5 8.25-7.5 7.5-7.5-7.5"
            />
        </Icon>
    );
}
