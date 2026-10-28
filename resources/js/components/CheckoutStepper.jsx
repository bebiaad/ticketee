import { Fragment } from 'react';
import CheckIcon from '@/components/CheckIcon';

const steps = ['Pilih tiket', 'Data peserta', 'Pembayaran'];

export default function CheckoutStepper({
    currentStep = 2,
    allComplete = false,
}) {
    return (
        <ol
            className="flex flex-wrap items-center gap-2 text-xs sm:text-sm"
            aria-label="Langkah pemesanan"
        >
            {steps.map((label, index) => {
                const step = index + 1;
                const isComplete = allComplete || step < currentStep;
                const isActive = !allComplete && step === currentStep;

                let labelClass = 'text-slate-400';

                if (isComplete) {
                    labelClass = allComplete
                        ? 'font-semibold text-[#146C2E]'
                        : 'font-medium text-slate-700';
                } else if (isActive) {
                    labelClass = 'font-semibold text-[#0070D6]';
                }

                return (
                    <Fragment key={label}>
                        {index > 0 && (
                            <li
                                className={`h-px w-6 sm:w-8 ${
                                    allComplete
                                        ? 'bg-[#146C2E]'
                                        : 'bg-slate-300'
                                }`}
                                aria-hidden="true"
                            />
                        )}
                        <li className="flex items-center gap-2">
                            <span
                                className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                                    isComplete
                                        ? 'bg-[#146C2E] text-white'
                                        : isActive
                                          ? 'bg-[#0070D6] text-white'
                                          : 'border border-slate-300 text-slate-400'
                                }`}
                            >
                                {isComplete ? (
                                    <CheckIcon className="h-3.5 w-3.5" />
                                ) : (
                                    step
                                )}
                            </span>
                            <span className={labelClass}>{label}</span>
                        </li>
                    </Fragment>
                );
            })}
        </ol>
    );
}
