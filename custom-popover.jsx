import { useState, useRef, useEffect } from 'react';

const CustomPopover = ({ trigger, children, width = 'w-full', height = 'h-60' }) => {
    const [open, setOpen] = useState(false);
    const popoverRef = useRef(null);
    const triggerRef = useRef(null);

    // Close popover when clicking outside
    useEffect(() => {
        const handleClickOutside = e => {
            if (
                popoverRef.current &&
                !popoverRef.current.contains(e.target) &&
                !triggerRef.current.contains(e.target)
            ) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative inline-block">
            {/* Trigger */}
            <span ref={triggerRef} onClick={() => setOpen(!open)} className="cursor-pointer">
                {trigger}
            </span>

            {/* Popover content */}
            {open && (
                <div
                    ref={popoverRef}
                    className={`absolute left-0 z-50 mt-2 rounded-md border border-gray-200 bg-white shadow-lg ${width}`}
                >
                    <div className={`flex flex-col overflow-y-auto ${height} custom-scrollbar`}>
                        {children}
                    </div>
                </div>
            )}
        </div>
    );
};

export default CustomPopover;
