'use client';

import { useEffect, useState } from 'react';
import { Modal } from '@/components/ui/modal';
import { Button } from '@/components/ui/button';

export default function SummaryModal({
    isOpen,
    onClose,
    loading,
    summaryTitle = 'Are you sure?',
    summaryDescription = 'Data will be deleted permanently and this action cannot be undone.',
    icon,
}) {
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        setIsMounted(true);
    }, []);

    if (!isMounted) return null;

    return (
        <Modal title="" description="" isOpen={isOpen} onClose={onClose} className="pt-2">
            <div className="flex gap-5">
                <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center rounded-full bg-[#f1f9fe]">
                    <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-[#e2f1fc]">
                        {icon}
                    </div>
                </div>
                <div className="flex flex-col space-y-1.5 text-center sm:text-left">
                    <div className="text-lg font-semibold leading-none tracking-tight">
                        {summaryTitle}
                    </div>
                    <div className="text-sm">{summaryDescription}</div>
                </div>
            </div>

            <div className="flex w-full items-center justify-end space-x-3 pt-5">
                <Button disabled={loading} variant="outline" onClick={onClose}>
                    Close
                </Button>
            </div>
        </Modal>
    );
}
