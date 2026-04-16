import { Button } from '@/components/ui/button';
import FieldTypes from '@/components/common/bulk-upload/bulk-options-constants';
import { MultiSelect } from '@/components/ui/multi-select';
import SearchableDropdown from '@/components/ui/custom-dropdown';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import { format, parse, isValid } from 'date-fns';
import { cn } from '@/lib/utils';
import {
    Select,
    SelectTrigger,
    SelectValue,
    SelectContent,
    SelectItem,
} from '@/components/ui/select';

// ─── Shared Helpers ──────────────────────────────────────────────────────────

/** Build the common wrapper class string for every cell-editor popover */
function getCommonWrapperClasses(moduleFields, fieldKey, rowsLength, rowIndex, extraClasses = '') {
    const isLastField = moduleFields[moduleFields.length - 1]?.value?.toLowerCase() === fieldKey;
    const isNearBottom = rowsLength > 3 && rowsLength === rowIndex;
    return [
        'p-4 bg-white rounded-sm shadow-md w-[310px] absolute z-[9999]',
        isLastField ? 'right-0' : '',
        isNearBottom ? 'bottom-0' : '',
        extraClasses,
    ]
        .filter(Boolean)
        .join(' ');
}

/**
 * Find the matching option value from a list, falling back to the raw cell value.
 * Shared across functions that previously redefined showSelectedData locally.
 */
function showSelectedData(data, options, updatedFileData, rowIndex, col) {
    if (!data) return '';
    const dataLower = String(data)?.toLowerCase();
    const selected = options?.find(item => item?.value?.toLowerCase() === dataLower)?.value;
    return selected ?? updatedFileData[rowIndex]?.[col] ?? '';
}

/** Map a FieldTypes array to { label, value, key } objects for SearchableDropdown */
function mapFieldTypeOptions(optionsArray) {
    return optionsArray?.map(o => ({ label: o.label, value: o.value, key: o.value })) || [];
}

/** Parse supported bulk-upload date strings into a Date object, or return undefined */
function parseDDMMYYYY(dateStr) {
    if (!dateStr) return undefined;

    const normalized = String(dateStr).trim();
    const supportedFormats = [
        'dd-MM-yyyy',
        'd-M-yyyy',
        'yyyy-MM-dd',
        'yyyy-M-d',
        'dd/MM/yyyy',
        'd/M/yyyy',
        'MM/dd/yyyy',
        'M/d/yyyy',
    ];

    for (const dateFormat of supportedFormats) {
        const parsed = parse(normalized, dateFormat, new Date());
        if (isValid(parsed) && format(parsed, dateFormat) === normalized) {
            return parsed;
        }
    }

    // Fallback: strip ordinal suffixes (8th → 8, 1st → 1, 22nd → 22, 3rd → 3)
    // so native Date can parse 'June 8th, 2025' → 'June 8, 2025'
    const cleaned = normalized.replace(/(\d+)(st|nd|rd|th)/gi, '$1');
    const fallback = new Date(cleaned);
    return isNaN(fallback.getTime()) ? undefined : fallback;
}

/** Format a Date to "dd-mm-yyyy" */
function formatToDDMMYYYY(date) {
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
}

// ─── Shared Sub-components ───────────────────────────────────────────────────

/** Close + Update button row */
function ActionButtons({
    rowIndex,
    colIndex,
    col,
    rowId,
    handleCloseDetailModal,
    handleDetailUpdate,
}) {
    return (
        <div className="flex justify-end space-x-2 pt-3">
            <Button
                type="button"
                className="h-8 cursor-pointer border border-gray-300 bg-white text-xs text-gray-600 shadow-none hover:bg-white"
                onClick={() => handleCloseDetailModal(rowIndex, colIndex)}
            >
                Close
            </Button>
            <Button
                type="button"
                className="h-8 text-xs"
                onClick={() => handleDetailUpdate(rowIndex, col, colIndex, rowId)}
            >
                Update
            </Button>
        </div>
    );
}

/** Simple text / email input field */
function TextInputField({
    label,
    required,
    placeholder,
    value,
    onChange,
    type = 'text',
    maxLength,
}) {
    return (
        <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
                {label}
                {required && <span className="text-red-500">*</span>}
            </label>
            <Input
                type={type}
                placeholder={placeholder}
                maxLength={maxLength}
                value={value || ''}
                onChange={onChange}
                className="text-xs"
            />
        </div>
    );
}

/** Textarea field */
function TextareaField({ label, required, placeholder, value, onChange, topOffset }) {
    return (
        <div className={topOffset ? 'top-[-40px]' : ''}>
            <label className="mb-1 block text-xs font-medium text-gray-700">
                {label}
                {required && <span className="text-red-500">*</span>}
            </label>
            <Textarea
                placeholder={placeholder}
                value={value || ''}
                onChange={onChange}
                className="min-h-[80px] resize-none text-xs"
                rows={3}
            />
        </div>
    );
}

/** Non-negative number input field — prevents negative values */
function NonNegativeNumberField({ label, required, placeholder, value, onChange, min, max }) {
    return (
        <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
                {label}
                {required && <span className="text-red-500">*</span>}
            </label>
            <Input
                type="number"
                placeholder={placeholder}
                value={value || ''}
                onChange={e => {
                    const raw = e.target.value;
                    const num = Number(raw);
                    if ((raw === '' || num >= 0) && !raw.startsWith('-')) {
                        if (max === undefined || num <= max) {
                            onChange(raw);
                        }
                    }
                }}
                className="text-xs"
                min={min ?? 0}
                max={max}
            />
        </div>
    );
}

/** SearchableDropdown wrapped in a labelled div */
function DropdownField({
    label,
    required,
    options,
    value,
    onChange,
    placeholder,
    searchPlaceholder,
    usePortal,
    disabled,
}) {
    return (
        <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
                {label}
                {required && <span className="text-red-500">*</span>}
            </label>
            <SearchableDropdown
                options={options || []}
                value={value || ''}
                onChange={onChange}
                placeholder={placeholder}
                searchPlaceholder={searchPlaceholder}
                usePortal={usePortal}
                disabled={disabled}
            />
        </div>
    );
}

/** Date picker field (dd-mm-yyyy storage, PPP display), supports optional future-only or past-only */
function DatePickerField({ label, required, value, onChange, allowFuture = false }) {
    const parsed = parseDDMMYYYY(value);
    const dayjsValue = parsed ? dayjs(parsed) : null;
    return (
        <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
                {label}
                {required && <span className="text-red-500">*</span>}
            </label>
            <DatePicker
                className="w-full text-xs"
                style={{ height: '32px' }}
                format="DD MMM YYYY"
                value={dayjsValue}
                onChange={date => {
                    if (date) {
                        onChange(formatToDDMMYYYY(date.toDate()));
                    } else {
                        onChange('');
                    }
                }}
                disabledDate={current => {
                    if (!current) return false;
                    const today = dayjs().startOf('day');
                    if (!allowFuture && current.isAfter(today)) return true;
                    return current.isBefore(dayjs('1900-01-01'));
                }}
                getPopupContainer={triggerNode => triggerNode.parentNode}
            />
        </div>
    );
}

/** MultiSelect field with invalid-chip renderValue pattern */
function MultiSelectField({
    label,
    required,
    options,
    value,
    onValueChange,
    placeholder,
    noData,
    rowType,
    renderLabel,
}) {
    const baseOptions = options || [];
    const baseValues = new Set(baseOptions.map(o => o.value));

    return (
        <div>
            <label className="mb-1 block text-xs font-medium text-gray-700">
                {label}
                {required && <span className="text-red-500">*</span>}
            </label>
            <MultiSelect
                options={baseOptions}
                onValueChange={onValueChange}
                placeholder={placeholder}
                value={(value || []).map(String)}
                variant="default"
                animation={2}
                maxCount={100}
                isBulkUploadClasses={true}
                dropdownClassName="max-h-60 overflow-y-auto"
                noData={noData}
                renderValue={selected =>
                    selected.map(val =>
                        baseValues.has(val)
                            ? baseOptions.find(o => o.value === val)?.label || val
                            : `${val} (not available)`
                    )
                }
                rowType={rowType}
            />
        </div>
    );
}

/** Disabled dropdown with optional helper message */
function DisabledDropdown({ placeholder, message }) {
    return (
        <div>
            <SearchableDropdown
                options={[]}
                value=""
                onChange={() => {}}
                placeholder={placeholder}
                searchPlaceholder={`${placeholder}...`}
                disabled={true}
            />
            {message && <p className="mt-1 text-xs text-amber-600">{message}</p>}
        </div>
    );
}

/** Store → Rack dependent dropdown pattern (reused in Item, Product, Assembly modules) */
function StoreRackDropdown({
    selectedStore,
    selectedRack,
    storeList,
    col,
    rowIndex,
    handleFileDataChange,
    storeFieldKey = 'Store',
    rackLabel = 'Rack',
    emptyMessage = 'Please select a store first',
    filterByModule,
}) {
    let filteredStoreList = storeList || [];
    if (filterByModule) {
        filteredStoreList = filteredStoreList.filter(
            item =>
                item?.store_type?.toString()?.toLowerCase() ===
                filterByModule?.toString()?.toLowerCase()
        );
    }
    const storeObj = filteredStoreList.find(
        store =>
            store?.label?.toLowerCase() === selectedStore?.toLowerCase() ||
            store?.store_name?.toLowerCase() === selectedStore?.toLowerCase() ||
            store?.value == selectedStore
    );
    const subStoreOptions =
        storeObj?.sub_store?.map(sub => ({
            label: sub?.sub_Store_name,
            value: sub?.sub_Store_name,
        })) || [];

    if (!selectedStore) {
        return (
            <DisabledDropdown
                placeholder={`Select ${storeFieldKey.toLowerCase()} first`}
                message={emptyMessage}
            />
        );
    }
    if (subStoreOptions.length === 0) {
        return <DisabledDropdown placeholder="No racks available" />;
    }
    return (
        <SearchableDropdown
            key={`${rackLabel}-${rowIndex}-${selectedStore || 'no-store'}`}
            options={subStoreOptions}
            value={selectedRack || ''}
            onChange={value => handleFileDataChange(col, value, rowIndex)}
            placeholder={`Select ${rackLabel}`}
            searchPlaceholder={`Search ${rackLabel.toLowerCase()}..`}
        />
    );
}

// ─── Exported Module Field Functions ─────────────────────────────────────────

export function getMachineryFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);
    const getDropValue = options => showSelectedData(val, options, updatedFileData, rowIndex, col);

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'machine id' && (
                    <TextInputField
                        label="Machine ID"
                        required
                        placeholder="Enter Machine ID"
                        maxLength={25}
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'machine name' && (
                    <TextInputField
                        label="Machine Name"
                        required
                        placeholder="Enter Machine Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'machine type' && (
                    <DropdownField
                        label="Machine Type"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.machine_type)}
                        value={getDropValue(FieldTypes?.machine_type)}
                        onChange={onChange}
                        placeholder="Select Machine Type"
                        searchPlaceholder="Search machine type..."
                    />
                )}
                {fieldKey === 'capacity' && (
                    <NonNegativeNumberField
                        label="Capacity"
                        required
                        placeholder="Enter Capacity"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'unit' && (
                    <DropdownField
                        label="Unit"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.capacity_unit)}
                        value={getDropValue(FieldTypes?.capacity_unit)}
                        onChange={onChange}
                        placeholder="Select Unit"
                        searchPlaceholder="Search unit..."
                    />
                )}
                {fieldKey === 'machine hour rate' && (
                    <NonNegativeNumberField
                        label="Machine Hour Rate"
                        required
                        placeholder="Enter Machine Hour Rate"
                        value={val}
                        max={1000}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'strokes per minute' && (
                    <NonNegativeNumberField
                        label="Strokes Per Minute"
                        placeholder="Enter Strokes Per Minute"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'shop category' && (
                    <DropdownField
                        label="Shop Category"
                        options={mapFieldTypeOptions(FieldTypes?.shopCategoryOptions)}
                        value={getDropValue(FieldTypes?.shopCategoryOptions)}
                        onChange={onChange}
                        placeholder="Select Shop Category"
                        searchPlaceholder="Search shop category..."
                    />
                )}
                {fieldKey === 'purchase date' && (
                    <DatePickerField
                        label="Purchase Date"
                        required
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'description' && (
                    <TextareaField
                        label="Description"
                        placeholder="Enter Description"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'status' && (
                    <DropdownField
                        label="Status"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.status)}
                        value={getDropValue(FieldTypes?.status)}
                        onChange={onChange}
                        placeholder="Select Status"
                        searchPlaceholder="Search status..."
                    />
                )}
                {fieldKey === 'maintenance interval' && (
                    <NonNegativeNumberField
                        label="Maintenance Interval"
                        required
                        placeholder="Enter Maintenance Interval"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'interval duration' && (
                    <DropdownField
                        label="Interval Duration"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.days)}
                        value={getDropValue(FieldTypes?.days)}
                        onChange={onChange}
                        placeholder="Select Duration"
                        searchPlaceholder="Search duration..."
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getToolFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    machinesList,
    rowType
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);
    const getDropValue = options => showSelectedData(val, options, updatedFileData, rowIndex, col);

    const buildMultiSelectOptions = (list, labelProps, idProp) =>
        (list || []).map(o => ({
            label: o.label || o[labelProps[0]] || o[labelProps[1]] || `Item ${o.value || o.id}`,
            value: String(o.value || o.id || (idProp ? o[idProp] : undefined)),
        }));

    const machineOptions = buildMultiSelectOptions(
        machinesList,
        ['machine_name', 'name'],
        'machine_id'
    );

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'tool id' && (
                    <TextInputField
                        label="Tool ID"
                        required
                        placeholder="Enter Tool ID"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'tool name' && (
                    <TextInputField
                        label="Tool Name"
                        required
                        placeholder="Enter Tool Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'tool type' && (
                    <MultiSelectField
                        label="Tool Type"
                        required
                        options={buildMultiSelectOptions(
                            FieldTypes?.toolTypeOptions,
                            ['label'],
                            null
                        )}
                        value={updatedFileData?.[rowIndex]?.[col]}
                        onValueChange={sel => handleFileDataChange(col, sel, rowIndex)}
                        placeholder="Select Tool Type"
                        noData="No tool type found. Create tool type to associate."
                        rowType={rowType}
                    />
                )}
                {fieldKey === 'tool item' && (
                    <MultiSelectField
                        label="Tool Item"
                        required
                        options={buildMultiSelectOptions(
                            FieldTypes?.toolItemOptions,
                            ['label'],
                            null
                        )}
                        value={updatedFileData?.[rowIndex]?.[col]}
                        onValueChange={sel => handleFileDataChange(col, sel, rowIndex)}
                        placeholder="Select Tool Items"
                        noData="No tool items found. Create tool items to associate."
                        rowType={rowType}
                    />
                )}
                {fieldKey === 'tool dimensions' && (
                    <TextInputField
                        label="Tool Dimensions"
                        required
                        placeholder="Enter Tool Dimensions"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'tool unit' && (
                    <DropdownField
                        label="Tool Unit"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.toolDimensionUnitOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Unit"
                        searchPlaceholder="Search unit..."
                        usePortal
                    />
                )}
                {fieldKey === 'associated machines' && (
                    <MultiSelectField
                        label="Associated Machines"
                        required
                        options={machineOptions}
                        value={updatedFileData?.[rowIndex]?.[col]}
                        onValueChange={sel => handleFileDataChange(col, sel, rowIndex)}
                        placeholder="Select Machines"
                        noData="No machines found. Create a machine to associate."
                        rowType={rowType}
                    />
                )}
                {fieldKey === 'description' && (
                    <TextareaField
                        label="Description"
                        placeholder="Enter Description"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'shop category' && (
                    <DropdownField
                        label="Shop Category"
                        options={mapFieldTypeOptions(FieldTypes?.shopCategoryOptions)}
                        value={getDropValue(FieldTypes?.shopCategoryOptions)}
                        onChange={onChange}
                        placeholder="Select Shop Category"
                        searchPlaceholder="Search shop category..."
                        usePortal
                    />
                )}
                {fieldKey === 'total quantity' && (
                    <NonNegativeNumberField
                        label="Total Quantity"
                        required
                        placeholder="Enter Total Quantity"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'usage frequency' && (
                    <DropdownField
                        label="Usage Frequency"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.toolUsageFrequencyOptions)}
                        value={getDropValue(FieldTypes?.toolUsageFrequencyOptions)}
                        onChange={onChange}
                        placeholder="Select Usage Frequency"
                        searchPlaceholder="Search frequency..."
                    />
                )}
                {fieldKey === 'maintenance cycle' && (
                    <NonNegativeNumberField
                        label="Maintenance Cycle"
                        required
                        placeholder="Enter no. of strokes"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'resharpening cycle' && (
                    <TextInputField
                        label="Resharpening Cycle"
                        required
                        placeholder="Enter Resharpening Cycle"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'cycle unit' && (
                    <DropdownField
                        label="Cycle Unit"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.toolMaintananceCycleUnit)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Unit"
                        searchPlaceholder="Search unit..."
                    />
                )}
                {fieldKey === 'status' && (
                    <DropdownField
                        label="Status"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.status)}
                        value={getDropValue(FieldTypes?.status)}
                        onChange={onChange}
                        placeholder="Select Status"
                        searchPlaceholder="Search status..."
                    />
                )}
                {fieldKey === 'purchase date' && (
                    <DatePickerField
                        label="Purchase Date"
                        required
                        value={val}
                        onChange={onChange}
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getProcessFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    machinesList,
    toolsList,
    qualityList,
    rowType
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    const buildMultiSelectOptions = (list, labelProps, idProp) =>
        (list || []).map(o => ({
            label: o.label || o[labelProps[0]] || o[labelProps[1]] || `Item ${o.value || o.id}`,
            value: String(o.value || o.id || (idProp ? o[idProp] : undefined)),
        }));

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'process id' && (
                    <TextInputField
                        label="Process ID"
                        required
                        placeholder="Enter Process ID"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'process name' && (
                    <TextInputField
                        label="Process Name"
                        required
                        placeholder="Enter Process Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'tool used' && (
                    <MultiSelectField
                        label="Tool Used"
                        required
                        options={buildMultiSelectOptions(
                            toolsList,
                            ['tool_name', 'name'],
                            'tool_id'
                        )}
                        value={updatedFileData?.[rowIndex]?.[col]}
                        onValueChange={sel => handleFileDataChange(col, sel, rowIndex)}
                        placeholder="Select Tools"
                        noData="No tools found. Create a tool to associate."
                        rowType={rowType}
                    />
                )}
                {fieldKey === 'cycle time' && (
                    <NonNegativeNumberField
                        label="Cycle Time"
                        required
                        placeholder="Enter Cycle Time"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'cycle unit' && (
                    <DropdownField
                        label="Cycle Unit"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.processCycleUnitOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Unit"
                        searchPlaceholder="Search unit..."
                    />
                )}
                {fieldKey === 'machine used' && (
                    <MultiSelectField
                        label="Machine Used"
                        required
                        options={buildMultiSelectOptions(
                            machinesList,
                            ['machine_name', 'name'],
                            'machine_id'
                        )}
                        value={updatedFileData?.[rowIndex]?.[col]}
                        onValueChange={sel => handleFileDataChange(col, sel, rowIndex)}
                        placeholder="Select Machines"
                        noData="No machines found. Create a machine to associate."
                        rowType={rowType}
                    />
                )}
                {fieldKey === 'job work' && (
                    <DropdownField
                        label="Job Work"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.processJobWorkOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Job Work"
                        searchPlaceholder="Search job work..."
                    />
                )}
                {fieldKey === 'description' && (
                    <TextInputField
                        label="Description"
                        placeholder="Enter Description"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'quality check' && (
                    <MultiSelectField
                        label="Quality Check"
                        required
                        options={(qualityList || []).map(o => ({
                            label:
                                o.label || o.quality_name || o.name || `Quality ${o.value || o.id}`,
                            value: String(o.value || o.id || o.quality_check_id),
                        }))}
                        value={updatedFileData?.[rowIndex]?.[col]}
                        onValueChange={sel => handleFileDataChange(col, sel, rowIndex)}
                        placeholder="Select Quality Checks"
                        noData="No quality checks found. Create a quality check to associate."
                        rowType={rowType}
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getItemFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    filteredInvalidData,
    vendorList = [],
    hsnList = [],
    storeList = [],
    qualityList = [],
    qcGradeList = [],
    rowType,
    module
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;

    const filteredVendorList =
        vendorList
            ?.filter(v => v?.status === 'Active')
            ?.map(option => ({
                label:
                    option?.label ||
                    option?.vendor_name ||
                    option?.name ||
                    `Vendor ${option.value || option.id}`,
                value: String(option.value || option.id || option.vendor_id),
            })) || [];

    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'item id' && (
                    <TextInputField
                        label="Item ID"
                        required
                        placeholder="Enter Item ID"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'item name' && (
                    <TextInputField
                        label="Item Name"
                        required
                        placeholder="Enter Item Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'item category' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Item Category<span className="text-red-500">*</span>
                        </label>
                        <Select value={val == module ? val : ''} onValueChange={v => onChange(v)}>
                            <SelectTrigger className="w-full text-xs">
                                <SelectValue placeholder="Select category" />
                            </SelectTrigger>
                            <SelectContent className="w-full">
                                <SelectItem value={module}>{module}</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                )}
                {fieldKey === 'item size' && (
                    <div>
                        <TextInputField
                            label="Item Size"
                            required
                            placeholder="Enter Item Size"
                            value={val}
                            onChange={e => onChange(e.target.value)}
                        />
                        {filteredInvalidData[rowIndex]?.validationErrors?.[col] && (
                            <p className="text-xs text-red-500">
                                {filteredInvalidData[rowIndex]?.validationErrors?.[col]}
                            </p>
                        )}
                    </div>
                )}
                {fieldKey === 'hsn code' && (
                    <DropdownField
                        label="HSN Code"
                        options={(hsnList || []).map(hsn => ({
                            label: hsn.label || hsn.hsn_unit,
                            value: hsn.value.toString(),
                            key: hsn.value.toString(),
                        }))}
                        value={(() => {
                            if (!val) return '';
                            const found = (hsnList || []).find(
                                hsn =>
                                    hsn.value.toString() === val.toString() ||
                                    hsn.label === val ||
                                    hsn.hsn_unit === val
                            );
                            return found ? found.value.toString() : val;
                        })()}
                        onChange={onChange}
                        placeholder="Select HSN Code"
                        searchPlaceholder="Search HSN code..."
                        usePortal
                    />
                )}
                {fieldKey === 'item uom' && (
                    <DropdownField
                        label="Item UOM"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.itemUOMOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select UOM"
                        searchPlaceholder="Search UOM..."
                        usePortal
                    />
                )}
                {fieldKey === 'form' && (
                    <DropdownField
                        label="Form"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.itemFormOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Form"
                        searchPlaceholder="Search form..."
                        usePortal
                    />
                )}
                {fieldKey === 'grade' && (
                    <DropdownField
                        label="Grade"
                        options={(qcGradeList || []).map(q => ({
                            label: q?.label,
                            value: q?.value,
                            key: q?.value,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Grade"
                        searchPlaceholder="Search grade..."
                        usePortal
                    />
                )}
                {fieldKey === 'alternative grade' && (
                    <DropdownField
                        label="Alternative Grade"
                        options={mapFieldTypeOptions(FieldTypes?.itemGradeOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Alternative Grade"
                        searchPlaceholder="Search grade..."
                        usePortal
                    />
                )}
                {fieldKey === 'quality check' && (
                    <DropdownField
                        label="Quality Check"
                        required
                        options={(qualityList || []).map(q => ({
                            label: q.label,
                            value: q.label,
                            key: q.value,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Quality Check"
                        searchPlaceholder="Search quality check..."
                    />
                )}
                {fieldKey === 'approved vendors' && (
                    <MultiSelectField
                        label="Approved Vendors"
                        options={filteredVendorList}
                        value={updatedFileData?.[rowIndex]?.[col]}
                        onValueChange={sel => handleFileDataChange(col, sel, rowIndex)}
                        placeholder="Select Vendors"
                        noData="No vendors found. Create a vendor to associate."
                        rowType={rowType}
                    />
                )}
                {fieldKey === 'lead time unit' && (
                    <DropdownField
                        label="Lead Time Unit"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.itemLeadTimeUnitOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Lead Time Unit"
                        searchPlaceholder="Search unit..."
                        usePortal
                    />
                )}
                {['minimum order quantity', 'reorder level', 'lead time', 'price'].includes(
                    fieldKey
                ) && (
                    <NonNegativeNumberField
                        label={col}
                        required
                        placeholder={`Enter ${col}`}
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'description' && (
                    <TextareaField
                        label="Description"
                        placeholder="Enter description"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'store' &&
                    (() => {
                        const filteredStoreList =
                            storeList?.filter(
                                item =>
                                    item?.store_type?.toString()?.toLowerCase() ===
                                    module?.toString()?.toLowerCase()
                            ) || [];
                        if (filteredStoreList.length) {
                            return (
                                <DropdownField
                                    label="Store"
                                    options={filteredStoreList.map(o => ({
                                        label:
                                            o?.label ||
                                            o?.store_name ||
                                            `Store ${o?.value || o?.id}`,
                                        value: String(o?.value || o?.id),
                                        key: String(o?.value),
                                    }))}
                                    value={val}
                                    onChange={v => {
                                        handleFileDataChange(col, v, rowIndex);
                                        handleFileDataChange('Sub Category', '', rowIndex);
                                    }}
                                    placeholder="Select Store"
                                    searchPlaceholder="Search Store..."
                                />
                            );
                        }
                        return (
                            <DropdownField
                                label="Store"
                                options={[]}
                                value=""
                                onChange={() => {}}
                                placeholder="No stores available"
                                searchPlaceholder="No stores available..."
                                disabled
                            />
                        );
                    })()}
                {fieldKey === 'rack' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">Rack</label>
                        <StoreRackDropdown
                            selectedStore={row?.['Store']}
                            selectedRack={updatedFileData[rowIndex]?.[col] || row?.[col]}
                            storeList={storeList}
                            col={col}
                            rowIndex={rowIndex}
                            handleFileDataChange={handleFileDataChange}
                            filterByModule={module}
                            emptyMessage="Please select a store first"
                        />
                    </div>
                )}
                {fieldKey === 'min capacity' && (
                    <NonNegativeNumberField
                        label="Min Capacity"
                        placeholder="Enter Min Capacity"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'max capacity' && (
                    <NonNegativeNumberField
                        label="Max Capacity"
                        placeholder="Enter Max Capacity"
                        value={val}
                        onChange={onChange}
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getAssemblyLineFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    machinesList,
    toolsList,
    processList,
    assemblyToolList,
    rowType
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    const selectedToolValue = updatedFileData[rowIndex]?.['Tool Used'] || row?.['Tool Used'];
    const selectedTool = assemblyToolList?.find(
        tool =>
            tool.toolID === selectedToolValue ||
            tool.tool_name === selectedToolValue ||
            tool.id.toString() === selectedToolValue
    );

    const getFilteredMachineOptions = () => {
        if (!selectedToolValue || !selectedTool || !selectedTool.associated_machines) return [];
        return (machinesList || [])
            .filter(machine =>
                selectedTool.associated_machines.includes(parseInt(machine.value || machine.id))
            )
            .map(machine => ({
                label:
                    machine.label ||
                    machine.machine_name ||
                    machine.name ||
                    `Machine ${machine.value || machine.id}`,
                value: String(machine.value || machine.id || machine.machine_id),
                key: String(machine.value || machine.id || machine.machine_id),
            }));
    };

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'list name' && (
                    <TextInputField
                        label="List Name"
                        required
                        placeholder="Enter List Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'process' && (
                    <DropdownField
                        label="Process"
                        required
                        options={(processList || []).map(o => ({
                            label:
                                o.label || o.process_name || o.name || `Process ${o.value || o.id}`,
                            value: String(o.value || o.id || o.process_id),
                            key: String(o.value || o.id || o.process_id),
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Process"
                        searchPlaceholder="Search process..."
                    />
                )}
                {fieldKey === 'tool used' && (
                    <DropdownField
                        label="Tool Used"
                        required
                        options={(assemblyToolList || []).map(o => ({
                            label: o.toolID || o.tool_name || o.name || `Tool ${o.id}`,
                            value: String(o.id),
                            key: String(o.id),
                        }))}
                        value={val}
                        onChange={v => {
                            handleFileDataChange(col, v, rowIndex);
                            handleFileDataChange('Machine ID', '', rowIndex);
                        }}
                        placeholder="Select Tool"
                        searchPlaceholder="Search tool..."
                    />
                )}
                {fieldKey === 'machine id' && (
                    <div>
                        <DropdownField
                            label="Machine ID"
                            required
                            options={getFilteredMachineOptions()}
                            value={val}
                            onChange={onChange}
                            placeholder={
                                selectedToolValue ? 'Select Machine' : 'Select a tool first'
                            }
                            searchPlaceholder="Search machine..."
                            disabled={!selectedToolValue}
                        />
                        {!selectedToolValue && (
                            <p className="mt-1 text-xs text-gray-500">
                                Please select a tool first to see available machines
                            </p>
                        )}
                        {selectedToolValue && getFilteredMachineOptions().length === 0 && (
                            <p className="mt-1 text-xs text-yellow-600">
                                No machines are associated with the selected tool
                            </p>
                        )}
                    </div>
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getVendorFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    machinesList,
    rowType
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    const getDropValue = options => {
        if (!val) return '';
        const isNumber = v => typeof v === 'number' && !isNaN(v);
        const dataLower = isNumber(val) ? val : String(val).toLowerCase();
        const selected = options?.find(item => item?.value?.toLowerCase() == dataLower)?.value;
        return selected ?? val ?? '';
    };

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'vendor name' && (
                    <TextInputField
                        label="Vendor Name"
                        required
                        placeholder="Enter Vendor Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'vendor code' && (
                    <TextInputField
                        label="Vendor Code"
                        required
                        placeholder="Enter Vendor Code"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'vendor category' && (
                    <DropdownField
                        label="Vendor Category"
                        required
                        options={(FieldTypes?.vendorCategory || []).map(o => ({
                            label: o.label,
                            value: o.label,
                            key: o.code,
                        }))}
                        value={val}
                        onChange={v => {
                            handleFileDataChange(col, v, rowIndex);
                            handleFileDataChange('Vendor Sub Category', '', rowIndex);
                        }}
                        placeholder="Select Vendor Category"
                        searchPlaceholder="Search vendor category..."
                    />
                )}
                {fieldKey === 'vendor sub category' &&
                    (() => {
                        const selectedCategory = row?.['Vendor Category'];
                        const categoryObj = FieldTypes?.vendorCategory?.find(
                            cat =>
                                cat.label?.toLowerCase() == selectedCategory?.toLowerCase() ||
                                cat.code?.toLowerCase() == selectedCategory?.toLowerCase()
                        );
                        const subCategoryOptions =
                            categoryObj?.subs?.map(sub => ({
                                label: sub.label,
                                value: sub.code,
                                key: sub.code,
                            })) || [];

                        if (!selectedCategory) {
                            return (
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-gray-700">
                                        Vendor Sub Category<span className="text-red-500">*</span>
                                    </label>
                                    <DisabledDropdown
                                        placeholder="Select vendor category first"
                                        message="Please select a vendor category first"
                                    />
                                </div>
                            );
                        }
                        if (subCategoryOptions.length === 0) {
                            return (
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-gray-700">
                                        Vendor Sub Category<span className="text-red-500">*</span>
                                    </label>
                                    <DisabledDropdown placeholder="No sub-categories available" />
                                </div>
                            );
                        }
                        return (
                            <DropdownField
                                label="Vendor Sub Category"
                                required
                                options={subCategoryOptions}
                                value={val}
                                onChange={onChange}
                                placeholder="Select Vendor Sub Category"
                                searchPlaceholder="Search vendor sub category..."
                            />
                        );
                    })()}
                {fieldKey === 'website' && (
                    <TextInputField
                        label="Website"
                        placeholder="Enter Website"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'pan number' && (
                    <TextInputField
                        label="PAN Number"
                        placeholder="Enter PAN Number"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'distance' && (
                    <TextInputField
                        label="Distance"
                        placeholder="Enter Distance"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'distance unit' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Distance Unit
                        </label>
                        <Select value={val || ''} onValueChange={onChange}>
                            <SelectTrigger className="w-full text-xs">
                                <SelectValue placeholder="Select Unit" />
                            </SelectTrigger>
                            <SelectContent className="w-full">
                                {FieldTypes?.vendorDistanceUnit?.map(item => (
                                    <SelectItem key={item?.value} value={item?.value}>
                                        {item?.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
                {fieldKey === 'about' && (
                    <TextareaField
                        label="About"
                        placeholder="Enter About"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {[
                    'primary street address',
                    'primary city',
                    'primary state / province',
                    'primary country',
                    'billing street address',
                    'billing city',
                    'billing state / province',
                    'billing country',
                    'primary contact name',
                    'primary contact email',
                    'primary contact phone',
                    'primary contact position',
                    'billing contact name',
                    'billing contact email',
                    'billing contact phone',
                    'billing contact position',
                    'bank name',
                    'branch',
                    'ifsc code',
                    'registration number',
                    'gst number',
                    'domain name',
                ].includes(fieldKey) && (
                    <TextInputField
                        label={col}
                        required={[
                            'primary street address',
                            'primary city',
                            'primary state / province',
                            'primary country',
                            'primary contact name',
                            'primary contact phone',
                            'billing contact name',
                            'gst number',
                        ].includes(fieldKey)}
                        placeholder={`Enter ${col}`}
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {['primary postal code', 'billing postal code', 'account number'].includes(
                    fieldKey
                ) && (
                    <NonNegativeNumberField
                        label={col === 'account number' ? 'Account Number' : col}
                        placeholder={`Enter ${col}`}
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'delivery rating' && (
                    <DropdownField
                        label="Delivery Rating"
                        options={mapFieldTypeOptions(FieldTypes?.ratingOptions)}
                        value={getDropValue(FieldTypes?.ratingOptions)}
                        onChange={onChange}
                        placeholder="Select Delivery Rating"
                        searchPlaceholder="Search rating..."
                    />
                )}
                {fieldKey === 'quality rating' && (
                    <DropdownField
                        label="Quality Rating"
                        options={mapFieldTypeOptions(FieldTypes?.ratingOptions)}
                        value={getDropValue(FieldTypes?.ratingOptions)}
                        onChange={onChange}
                        placeholder="Select Quality Rating"
                        searchPlaceholder="Search rating..."
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getHSNFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields
) {
    const HSN_FIELD_CONFIG = {
        'hsn code': {
            label: 'HSN Code',
            type: 'text',
            required: true,
            maxLength: 25,
            placeholder: 'Enter HSN Code',
            component: 'input',
        },
        commodity: {
            label: 'Commodity',
            type: 'text',
            required: true,
            placeholder: 'Enter Commodity',
            component: 'textarea',
        },
        'domestic igst rate (%)': {
            label: 'Domestic IGST Rate (%)',
            type: 'number',
            required: true,
            placeholder: 'Enter IGST Rate %',
        },
        'domestic cgst rate (%)': {
            label: 'Domestic CGST Rate (%)',
            type: 'number',
            required: true,
            placeholder: 'Enter CGST Rate %',
        },
        'domestic sgst rate (%)': {
            label: 'Domestic SGST Rate (%)',
            type: 'number',
            required: true,
            placeholder: 'Enter SGST Rate %',
        },
        'domestic cess rate (%)': {
            label: 'Domestic CESS Rate (%)',
            type: 'number',
            required: true,
            placeholder: 'Enter CESS Rate %',
        },
        'deemed igst rate (%)': {
            label: 'Deemed IGST Rate (%)',
            type: 'number',
            required: true,
            placeholder: 'Enter IGST Rate %',
        },
        'deemed cgst rate (%)': {
            label: 'Deemed CGST Rate (%)',
            type: 'number',
            required: true,
            placeholder: 'Enter CGST Rate %',
        },
        'deemed sgst rate (%)': {
            label: 'Deemed SGST Rate (%)',
            type: 'number',
            required: true,
            placeholder: 'Enter SGST Rate %',
        },
        'deemed cess rate (%)': {
            label: 'Deemed CESS Rate (%)',
            type: 'number',
            required: true,
            placeholder: 'Enter CESS Rate %',
        },
    };

    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    const fieldConfig = HSN_FIELD_CONFIG[fieldKey];
    if (!fieldConfig) return null;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex,
        fieldConfig?.component === 'textarea' && rowIndex === 0 ? 'top-[-40px]' : ''
    );

    const FieldComponent = fieldConfig.component === 'textarea' ? Textarea : Input;

    if (!isCellSelected) return;

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                <div>
                    <label className="mb-1 block text-xs font-medium text-gray-700">
                        {fieldConfig?.label}
                        {fieldConfig?.required && <span className="text-red-500">*</span>}
                    </label>
                    <FieldComponent
                        type={fieldConfig?.type}
                        placeholder={fieldConfig?.placeholder}
                        maxLength={fieldConfig?.maxLength}
                        value={updatedFileData[rowIndex]?.[col] || ''}
                        onChange={e => handleFileDataChange(col, e.target.value, rowIndex)}
                        className="text-xs"
                        rows={fieldConfig?.component === 'textarea' ? 3 : undefined}
                        min={fieldConfig?.type === 'number' ? 0 : undefined}
                    />
                </div>
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getMachineryChecksFieldItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    machinesList
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const extraClasses = rowIndex === 0 && fieldKey === 'action on deviation' ? 'top-[-40px]' : '';
    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex,
        extraClasses
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'machine id' && (
                    <DropdownField
                        label="Machine ID"
                        required
                        options={(machinesList || []).map(o => ({
                            label:
                                o.label || o.machine_name || o.name || `Machine ${o.value || o.id}`,
                            value: String(o.value || o.id || o.machine_id),
                            key: o.code,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Machine"
                        searchPlaceholder="Search machine..."
                    />
                )}
                {fieldKey === 'check name' && (
                    <TextInputField
                        label="Check Name"
                        required
                        placeholder="Enter Check Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'check point' && (
                    <TextInputField
                        label="Check Point"
                        required
                        placeholder="Enter Check Point"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'duration (hrs)' && (
                    <TextInputField
                        label="Duration (hrs)"
                        required
                        placeholder="Enter Duration"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'check type' && (
                    <DropdownField
                        label="Check Type"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.CheckType)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Check Type"
                        searchPlaceholder="Search check type..."
                    />
                )}
                {fieldKey === 'responsible person' && (
                    <DropdownField
                        label="Responsible Person"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.responsiblePerson)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Responsible Person"
                        searchPlaceholder="Search responsible person..."
                    />
                )}
                {fieldKey === 'action on deviation' && (
                    <TextareaField
                        label="Action On Deviation"
                        placeholder="Enter Action On Deviation"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        topOffset={rowIndex === 0}
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getToolsMaintenanceFieldItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    toolsList
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'tool id' && (
                    <DropdownField
                        label="Tool ID"
                        required
                        options={(toolsList || []).map(o => ({
                            label:
                                o?.tool_id || o?.tool_name || o?.name || `Tool ${o.value || o.id}`,
                            value: String(o.value || o.id || o.tool_id),
                            key: o.code,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Tool"
                        searchPlaceholder="Search tool..."
                    />
                )}
                {fieldKey === 'check point' && (
                    <TextInputField
                        label="Check Point"
                        required
                        placeholder="Enter Check Point"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'sequence no.' && (
                    <TextInputField
                        label="Sequence No."
                        required
                        placeholder="Enter Sequence No."
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getProductsFieldItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    storeList
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const extraClasses = rowIndex === 0 && fieldKey === 'description' ? 'top-[-40px]' : '';
    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex,
        extraClasses
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);
    const getDropValue = options => showSelectedData(val, options, updatedFileData, rowIndex, col);

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'product type' && (
                    <DropdownField
                        label="Product Type"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.productType)}
                        value={getDropValue(FieldTypes?.productType)}
                        onChange={onChange}
                        placeholder="Select Product Type"
                        searchPlaceholder="Search product type..."
                    />
                )}
                {fieldKey === 'product name' && (
                    <TextInputField
                        label="Product Name"
                        required
                        placeholder="Enter Product Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'product code' && (
                    <TextInputField
                        label="Product Code"
                        required
                        placeholder="Enter Product Code"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'uom' && (
                    <DropdownField
                        label="UOM"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.itemUOMOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select UOM"
                        searchPlaceholder="Search UOM..."
                        usePortal
                    />
                )}
                {fieldKey === 'finished weight' && (
                    <TextInputField
                        label="Finished Weight"
                        required
                        placeholder="Enter Finished Weight"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'gross weight' && (
                    <TextInputField
                        label="Gross Weight"
                        placeholder="Enter Gross Weight"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'cost price' && (
                    <TextInputField
                        label="Cost Price"
                        required
                        placeholder="Enter Cost Price"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'safety stock level' && (
                    <TextInputField
                        label="Safety Stock Level"
                        required
                        placeholder="Enter Safety Stock Level"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'maximum stock level' && (
                    <TextInputField
                        label="Maximum Stock Level"
                        placeholder="Enter Maximum Stock Level"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'store name' && (
                    <DropdownField
                        label="Store Name"
                        options={(storeList || []).map(o => ({
                            label: o?.label || o?.store_name || `Store ${o?.value || o?.id}`,
                            value: String(o?.value || o?.id),
                            key: String(o?.value),
                        }))}
                        value={val}
                        onChange={v => {
                            handleFileDataChange(col, v, rowIndex);
                            handleFileDataChange('Rack Name', '', rowIndex);
                        }}
                        placeholder="Select Store"
                        searchPlaceholder="Search Store..."
                    />
                )}
                {fieldKey === 'rack name' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Rack Name
                        </label>
                        <StoreRackDropdown
                            selectedStore={
                                updatedFileData[rowIndex]?.['Store Name'] || row?.['Store Name']
                            }
                            selectedRack={updatedFileData[rowIndex]?.[col] || row?.[col]}
                            storeList={storeList}
                            col={col}
                            rowIndex={rowIndex}
                            handleFileDataChange={handleFileDataChange}
                            rackLabel="Rack"
                        />
                    </div>
                )}
                {fieldKey === 'description' && (
                    <TextareaField
                        label="Description"
                        placeholder="Enter Description"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        topOffset={rowIndex === 0}
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getProductsCustomerFieldItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    productNamesList,
    packagingList,
    clientList
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'product code' && (
                    <DropdownField
                        label="Product code"
                        required
                        options={(productNamesList || []).map(o => ({
                            label: o?.product_code,
                            value: String(o?.id),
                            key: o?.id,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Product Code"
                        searchPlaceholder="Search product code..."
                    />
                )}
                {fieldKey === 'customer name' && (
                    <DropdownField
                        label="Customer Name"
                        required
                        options={(clientList || []).map(o => ({
                            label: o.customer_name,
                            value: String(o?.id),
                            key: o?.id,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Customer"
                        searchPlaceholder="Search Customer..."
                    />
                )}
                {fieldKey === 'customer product code' && (
                    <TextInputField
                        label="Customer Product Code"
                        required
                        placeholder="Enter Customer Product Code"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'customer product name' && (
                    <TextInputField
                        label="Customer Product Name"
                        placeholder="Enter Customer Product Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'packaging standard' && (
                    <DropdownField
                        label="Packaging Standard"
                        options={(packagingList || []).map(o => ({
                            label: o.package_name,
                            value: String(o.id),
                            key: o?.id,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Packaging Standard"
                        searchPlaceholder="Search packaging standard..."
                    />
                )}
                {fieldKey === 'selling price' && (
                    <TextInputField
                        label="Selling Price"
                        placeholder="Enter Selling Price"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getProductsComponentFieldItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    productNamesList,
    toolsList,
    workSkillConfigList,
    itemMasterNamesList,
    itemMasterWIPList,
    storeList
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);
    const getDropValue = options => showSelectedData(val, options, updatedFileData, rowIndex, col);

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'product code' && (
                    <DropdownField
                        label="Product Code"
                        required
                        options={(productNamesList || []).map(o => ({
                            label: o?.product_code,
                            value: String(o?.id),
                            key: o?.id,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Product Code"
                        searchPlaceholder="Search product code..."
                    />
                )}
                {fieldKey === 'component name' && (
                    <TextInputField
                        label="Component Name"
                        required
                        placeholder="Enter Component Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'sequence type' && (
                    <DropdownField
                        label="Sequence Type"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.sequenceType)}
                        value={getDropValue(FieldTypes?.productType)}
                        onChange={onChange}
                        placeholder="Select Sequence Type"
                        searchPlaceholder="Search sequence type..."
                    />
                )}
                {fieldKey === 'sequence id' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Sequence ID<span className="text-red-500">*</span>
                        </label>
                        <div className="flex items-center overflow-hidden rounded border">
                            <span className="pl-3 text-sm text-gray-500">SID-</span>
                            <Input
                                type="text"
                                className="flex-1 border-0 px-0 text-xs focus:ring-0"
                                placeholder="Enter Sequence Number"
                                value={String(val || '').replace(/^SID-/i, '') || ''}
                                onChange={e => {
                                    const numericValue = e.target.value.replace(/\D/g, '');
                                    onChange(`SID-${numericValue}`);
                                }}
                            />
                        </div>
                    </div>
                )}
                {fieldKey === 'process type' && (
                    <DropdownField
                        label="Process Type"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.processTypeOptions)}
                        value={getDropValue(FieldTypes?.productType)}
                        onChange={onChange}
                        placeholder="Select Process Type"
                        searchPlaceholder="Search process type..."
                    />
                )}
                {fieldKey === 'process name' && (
                    <TextInputField
                        label="Process Name"
                        required
                        placeholder="Enter Process Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'shop category' && (
                    <DropdownField
                        label="Shop Category"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.shopCategoryOptions)}
                        value={getDropValue(FieldTypes?.productType)}
                        onChange={onChange}
                        placeholder="Select Shop Category"
                        searchPlaceholder="Search shop category..."
                    />
                )}
                {fieldKey === 'process cycle time' && (
                    <TextInputField
                        label="Process Cycle Time"
                        required
                        placeholder="Enter Process Cycle Time"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'tool id' && (
                    <DropdownField
                        label="Tool ID"
                        options={(toolsList || []).map(o => ({
                            label: o.tool_id || o.label || o.name || `Tool ${o.value || o.id}`,
                            value: String(o?.tool_id || o?.id),
                            key: o?.value,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Tool"
                        searchPlaceholder="Search tool..."
                    />
                )}
                {fieldKey === 'machine (yes or no)' && (
                    <DropdownField
                        label="Machine (Yes or No)"
                        options={mapFieldTypeOptions(FieldTypes?.associateMachineBool)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select"
                        searchPlaceholder="Search..."
                    />
                )}
                {fieldKey === 'work skill' && (
                    <DropdownField
                        label="Work Skill"
                        options={(workSkillConfigList || []).map(o => ({
                            label: o?.work_skill_name,
                            value: String(o?.id),
                            key: o?.id,
                        }))}
                        value={val}
                        onChange={v => {
                            handleFileDataChange(col, v, rowIndex);
                            handleFileDataChange('Skill Level', '', rowIndex);
                        }}
                        placeholder="Select Work Skill"
                        searchPlaceholder="Search work skill..."
                    />
                )}
                {fieldKey === 'skill level' &&
                    (() => {
                        const selectedWorkSkill = row?.['Work Skill'];
                        const workSkill = workSkillConfigList?.find(
                            item =>
                                item?.work_skill_name?.toLowerCase() ===
                                    selectedWorkSkill?.toLowerCase() ||
                                item?.id == selectedWorkSkill
                        );
                        const filtered =
                            workSkill?.skill_levels
                                ?.map((level, index) => ({
                                    level,
                                    id: workSkill?.skill_level_ids[index],
                                }))
                                ?.filter(item => item.level !== null && item.level !== undefined) ||
                            [];
                        const skillLevel = filtered
                            .filter(item => item.level && item.level !== '')
                            .map((item, index) => ({ label: item.level, value: String(item.id) }));

                        if (!selectedWorkSkill) {
                            return (
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-gray-700">
                                        Skill Level
                                    </label>
                                    <DisabledDropdown
                                        placeholder="Select work skill first"
                                        message="Please select a work skill first"
                                    />
                                </div>
                            );
                        }
                        if (skillLevel.length === 0) {
                            return (
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-gray-700">
                                        Skill Level
                                    </label>
                                    <DisabledDropdown placeholder="No skill level available" />
                                </div>
                            );
                        }
                        return (
                            <DropdownField
                                label="Skill Level"
                                options={skillLevel}
                                value={val}
                                onChange={onChange}
                                placeholder="Select Skill Level"
                                searchPlaceholder="Search skill level..."
                            />
                        );
                    })()}
                {fieldKey === 'no. of workers' && (
                    <TextInputField
                        label="No. of Workers"
                        placeholder="Enter No. of Workers"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="number"
                    />
                )}
                {fieldKey === 'input item category' && (
                    <DropdownField
                        label="Input Item Category"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.itemCategoryOptions)}
                        value={val}
                        onChange={v => {
                            handleFileDataChange(col, v, rowIndex);
                            handleFileDataChange('Item Name', '', rowIndex);
                        }}
                        placeholder="Select Category"
                        searchPlaceholder="Search Category..."
                        usePortal
                    />
                )}
                {fieldKey === 'output category' && (
                    <DropdownField
                        label="Output Category"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.outputCategory)}
                        value={val}
                        onChange={v => {
                            handleFileDataChange(col, v, rowIndex);
                            handleFileDataChange('Output Name', '', rowIndex);
                        }}
                        placeholder="Select Category"
                        searchPlaceholder="Search Category..."
                        usePortal
                    />
                )}
                {fieldKey === 'item' &&
                    (() => {
                        const selectedCategory = row?.['Input Item Category'] || '';
                        const categoryLower = selectedCategory.toLowerCase().trim();
                        let filteredItems =
                            categoryLower === 'wip'
                                ? itemMasterWIPList || []
                                : (itemMasterNamesList || []).filter(
                                      item =>
                                          item?.item_category?.toLowerCase()?.trim() ===
                                          categoryLower
                                  );
                        const options = filteredItems.map(o => ({
                            label:
                                categoryLower === 'raw material'
                                    ? o?.item_size || o?.item_name
                                    : o?.item_name,
                            value: String(o?.id),
                        }));
                        return (
                            <div>
                                <label className="mb-1 block text-xs font-medium text-gray-700">
                                    Item<span className="text-red-500">*</span>
                                </label>
                                <SearchableDropdown
                                    options={options}
                                    value={val || ''}
                                    onChange={v => handleFileDataChange('Item', v, rowIndex)}
                                    placeholder="Select Item"
                                    searchPlaceholder="Search item..."
                                    usePortal
                                />
                            </div>
                        );
                    })()}
                {fieldKey === 'output name' &&
                    (() => {
                        const selectedCategory = row?.['Output Category'] || '';
                        const categoryLower = selectedCategory.toLowerCase().trim();
                        let filteredItems =
                            categoryLower === 'wip'
                                ? itemMasterWIPList || []
                                : categoryLower === 'finished goods'
                                  ? productNamesList || []
                                  : [];
                        const inputCategory =
                            updatedFileData?.[rowIndex]?.['Input Item Category'] ||
                            row?.['Input Item Category'];
                        const selectedInputItem =
                            updatedFileData?.[rowIndex]?.['Item'] || row?.['Item'];
                        if (inputCategory?.toLowerCase() === 'wip') {
                            filteredItems = filteredItems.filter(
                                item =>
                                    item?.item_name?.toLowerCase() !==
                                    String(selectedInputItem)?.toLowerCase()
                            );
                        }
                        const options = filteredItems.map(o => ({
                            label:
                                categoryLower === 'finished goods' ? o?.product_name : o?.item_name,
                            value: String(o?.id),
                        }));
                        return (
                            <div>
                                <label className="mb-1 block text-xs font-medium text-gray-700">
                                    Output Name<span className="text-red-500">*</span>
                                </label>
                                <SearchableDropdown
                                    options={options}
                                    value={val || ''}
                                    onChange={v => handleFileDataChange('Output Name', v, rowIndex)}
                                    placeholder="Select Output Name"
                                    searchPlaceholder="Search output..."
                                    usePortal
                                />
                            </div>
                        );
                    })()}
                {['quantity', 'scrap quantity', 'output quantity'].includes(fieldKey) && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            {col}
                            {(col === 'quantity' || col === 'output quantity') && (
                                <span className="text-red-500">*</span>
                            )}
                        </label>
                        <Input
                            type="number"
                            placeholder={`Enter ${col}`}
                            value={val || ''}
                            onChange={e => onChange(e.target.value)}
                            className="text-xs"
                        />
                    </div>
                )}
                {fieldKey === 'scrap uom' && (
                    <DropdownField
                        label="Scrap UOM"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.itemUOMOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select UOM"
                        searchPlaceholder="Search UOM..."
                        usePortal
                    />
                )}
                {fieldKey === 'scrap store' && (
                    <DropdownField
                        label="Scrap Store"
                        options={(storeList || []).map(o => ({
                            label: o?.label || o?.store_name || `Store ${o?.value || o?.id}`,
                            value: String(o?.value || o?.id),
                            key: String(o?.value),
                        }))}
                        value={val}
                        onChange={v => {
                            handleFileDataChange(col, v, rowIndex);
                            handleFileDataChange('Scrap Rack', '', rowIndex);
                        }}
                        placeholder="Select Store"
                        searchPlaceholder="Search Store..."
                    />
                )}
                {fieldKey === 'scrap rack' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Scrap Rack
                        </label>
                        <StoreRackDropdown
                            selectedStore={
                                updatedFileData[rowIndex]?.['Scrap Store'] || row?.['Scrap Store']
                            }
                            selectedRack={updatedFileData[rowIndex]?.[col] || row?.[col]}
                            storeList={storeList}
                            col={col}
                            rowIndex={rowIndex}
                            handleFileDataChange={handleFileDataChange}
                            rackLabel="Scrap Rack"
                            emptyMessage="Please select a scrap store first"
                        />
                    </div>
                )}
                {fieldKey === 'quality inspection' && (
                    <DropdownField
                        label="Quality Inspection"
                        options={mapFieldTypeOptions(FieldTypes?.qualityInspectionOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Quality Inspection"
                        searchPlaceholder="Search quality inspection..."
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getGradeFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    gradeCategoryList = [],
    unitMasterList = []
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);
    const getDropValue = options => showSelectedData(val, options, updatedFileData, rowIndex, col);

    const nonNegativeNumericChange = v => {
        if (v === '' || (!isNaN(Number(v)) && Number(v) >= 0)) onChange(v);
    };

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'grade name' && (
                    <TextInputField
                        label="Grade Name"
                        required
                        placeholder="Enter Grade Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'category' && (
                    <DropdownField
                        label="Category"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.gradeCategoryList)}
                        value={getDropValue(gradeCategoryList)}
                        onChange={onChange}
                        placeholder="Select Category"
                        searchPlaceholder="Search category..."
                    />
                )}
                {fieldKey === 'parameter type' && (
                    <TextInputField
                        label="Parameter Type"
                        required
                        placeholder="Enter Parameter Type"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'parameter name' && (
                    <TextInputField
                        label="Parameter Name"
                        required
                        placeholder="Enter Parameter Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'unit' && (
                    <DropdownField
                        label="Unit"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.gradeUnitList)}
                        value={getDropValue(unitMasterList)}
                        onChange={onChange}
                        placeholder="Select Unit"
                        searchPlaceholder="Search unit..."
                        usePortal
                    />
                )}
                {fieldKey === 'min value' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Min Value
                        </label>
                        <Input
                            type="number"
                            placeholder="Enter Min Value"
                            value={val || ''}
                            onChange={e => nonNegativeNumericChange(e.target.value)}
                            className="text-xs"
                            min={0}
                        />
                    </div>
                )}
                {fieldKey === 'max value' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Max Value
                        </label>
                        <Input
                            type="number"
                            placeholder="Enter Max Value"
                            value={val || ''}
                            onChange={e => nonNegativeNumericChange(e.target.value)}
                            className="text-xs"
                            min={0}
                        />
                        {(() => {
                            const minVal = updatedFileData[rowIndex]?.['Min Value'];
                            const maxVal = val;
                            if (
                                minVal &&
                                maxVal &&
                                !isNaN(Number(minVal)) &&
                                !isNaN(Number(maxVal)) &&
                                Number(maxVal) < Number(minVal)
                            ) {
                                return (
                                    <p className="mt-1 text-xs text-red-500">
                                        Max value cannot be less than min value
                                    </p>
                                );
                            }
                            return null;
                        })()}
                    </div>
                )}
                {fieldKey === 'parameter order' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Parameter Order
                        </label>
                        <Input
                            type="number"
                            placeholder="Enter Parameter Order"
                            value={val || ''}
                            onChange={e => nonNegativeNumericChange(e.target.value)}
                            className="text-xs"
                            min={0}
                        />
                    </div>
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getCustomersFieldItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    const mandatoryFields = [
        'customer name',
        'customer code',
        'industry type',
        'primary street address',
        'primary city',
        'primary state/province',
        'primary postal code',
        'primary country',
        'billing street address',
        'billing city',
        'billing state/province',
        'billing postal code',
        'billing country',
        'primary contact name',
        'primary contact email',
        'primary contact phone',
        'primary contact position',
    ];
    const isMandatory = mandatoryFields.includes(fieldKey);
    const isNumberField = fieldKey === 'primary postal code' || fieldKey === 'billing postal code';

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'industry type' && (
                    <DropdownField
                        label="Industry Type"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.industryTypesOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Industry Type"
                        searchPlaceholder="Search industry type..."
                    />
                )}
                {fieldKey !== 'industry type' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            {col}
                            {isMandatory && <span className="text-red-500">*</span>}
                        </label>
                        <Input
                            type={isNumberField ? 'number' : 'text'}
                            placeholder={`Enter ${col}`}
                            value={val || ''}
                            onChange={e => onChange(e.target.value)}
                            className="text-xs"
                        />
                    </div>
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getEmployeeFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    userNamesList = [],
    departmentList = [],
    rolesList = [],
    tenantCode = ''
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    const getFullName = user =>
        user ? `${user.first_name || ''} ${user.last_name || ''}`.trim() : '';
    const getInitials = user => {
        if (!user) return '';
        return `${user.first_name?.[0] || ''}${user.last_name?.[0] || ''}`.toUpperCase();
    };

    const getDesignationOptions = () => {
        const selectedDepartment = updatedFileData[rowIndex]?.['Department'] || row?.['Department'];
        if (!selectedDepartment || !departmentList?.length) return [];
        const dept = departmentList.find(
            d =>
                d.department_name?.toLowerCase() === selectedDepartment?.toLowerCase() ||
                String(d.id) === String(selectedDepartment)
        );
        if (!dept?.designation) return [];
        return dept.designation
            .filter(desig => typeof desig?.name === 'string' && desig.name.trim() !== '')
            .map(desig => ({ value: desig.name.trim(), label: desig.name.trim() }));
    };

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'employee id' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Employee ID<span className="text-red-500">*</span>
                        </label>
                        <div className="flex items-center overflow-hidden rounded border">
                            <span className="pl-3 text-sm text-gray-500">{tenantCode}-</span>
                            <Input
                                type="text"
                                className="flex-1 border-0 px-0 focus:ring-0"
                                placeholder="Enter Employee Code"
                                value={
                                    val
                                        ? String(val).replace(new RegExp(`^${tenantCode}-`), '')
                                        : ''
                                }
                                onChange={e => {
                                    const numericValue = e.target.value.replace(/\D/g, '');
                                    onChange(`${tenantCode}-${numericValue}`);
                                }}
                            />
                        </div>
                    </div>
                )}
                {fieldKey === 'first name' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            First Name<span className="text-red-500">*</span>
                        </label>
                        <Input
                            placeholder="Enter First Name"
                            value={val || ''}
                            onChange={e => onChange(e.target.value.replace(/[^a-zA-Z\s]/g, ''))}
                            className="text-xs"
                        />
                    </div>
                )}
                {fieldKey === 'last name' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Last Name<span className="text-red-500">*</span>
                        </label>
                        <Input
                            placeholder="Enter Last Name"
                            value={val || ''}
                            onChange={e => onChange(e.target.value.replace(/[^a-zA-Z\s]/g, ''))}
                            className="text-xs"
                        />
                    </div>
                )}
                {fieldKey === 'date of birth' && (
                    <DatePickerField
                        label="Date of Birth"
                        required
                        value={val}
                        onChange={onChange}
                    />
                )}
                {fieldKey === 'gender' && (
                    <DropdownField
                        label="Gender"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.genderOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Gender"
                        searchPlaceholder="Search gender..."
                    />
                )}
                {fieldKey === 'marital status' && (
                    <DropdownField
                        label="Marital Status"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.maritalStatusOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Marital Status"
                        searchPlaceholder="Search status..."
                    />
                )}
                {fieldKey === 'work email' && (
                    <TextInputField
                        label="Work Email"
                        required
                        placeholder="Enter Work Email"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                        type="email"
                    />
                )}
                {fieldKey === 'phone' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Phone
                        </label>
                        <Input
                            placeholder="Enter Phone Number"
                            value={val || ''}
                            onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            className="text-xs"
                        />
                    </div>
                )}
                {fieldKey === 'employment type' && (
                    <DropdownField
                        label="Employment Type"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.employmentTypeOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Employment Type"
                        searchPlaceholder="Search type..."
                    />
                )}
                {fieldKey === 'department' && (
                    <DropdownField
                        label="Department"
                        required
                        options={(departmentList || []).map(dept => ({
                            label: dept.department_name,
                            value: dept.department_name,
                            key: String(dept.id),
                        }))}
                        value={val}
                        onChange={v => {
                            handleFileDataChange(col, v, rowIndex);
                            handleFileDataChange('Designation', '', rowIndex);
                        }}
                        placeholder="Select Department"
                        searchPlaceholder="Search department..."
                    />
                )}
                {fieldKey === 'designation' &&
                    (() => {
                        const selectedDepartment =
                            updatedFileData[rowIndex]?.['Department'] || row?.['Department'];
                        const designationOptions = getDesignationOptions();
                        if (!selectedDepartment) {
                            return (
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-gray-700">
                                        Designation<span className="text-red-500">*</span>
                                    </label>
                                    <DisabledDropdown
                                        placeholder="Select department first"
                                        message="Please select a department first"
                                    />
                                </div>
                            );
                        }
                        if (designationOptions.length === 0) {
                            return (
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-gray-700">
                                        Designation<span className="text-red-500">*</span>
                                    </label>
                                    <DisabledDropdown placeholder="No designations available" />
                                </div>
                            );
                        }
                        return (
                            <DropdownField
                                label="Designation"
                                required
                                options={designationOptions}
                                value={val}
                                onChange={onChange}
                                placeholder="Select Designation"
                                searchPlaceholder="Search designation..."
                            />
                        );
                    })()}
                {fieldKey === 'location' && (
                    <DropdownField
                        label="Location"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.locationOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Location"
                        searchPlaceholder="Search location..."
                    />
                )}
                {fieldKey === 'reporting manager' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Reporting Manager<span className="text-red-500">*</span>
                        </label>
                        <SearchableDropdown
                            options={(userNamesList || []).map(user => ({
                                label: getFullName(user),
                                value: getFullName(user),
                                key: String(user.id),
                                initials: getInitials(user),
                                image_url: user.image_url,
                                profile_color: user.profile_color,
                            }))}
                            showInitials={true}
                            value={val || ''}
                            onChange={onChange}
                            placeholder="Select Reporting Manager"
                            searchPlaceholder="Search manager..."
                        />
                    </div>
                )}
                {fieldKey === 'date of joining' && (
                    <DatePickerField
                        label="Date of Joining"
                        required
                        value={val}
                        onChange={onChange}
                        allowFuture={false}
                    />
                )}
                {fieldKey === 'employment status' && (
                    <DropdownField
                        label="Employment Status"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.employmentStatusOptions)}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Employment Status"
                        searchPlaceholder="Search status..."
                    />
                )}
                {fieldKey === 'role' && (
                    <DropdownField
                        label="Role"
                        required
                        options={(rolesList || []).map(role => ({
                            label: role.role_name,
                            value: role.role_name,
                            key: String(role.id),
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Role"
                        searchPlaceholder="Search role..."
                    />
                )}
                {fieldKey === 'pan number' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            PAN Number<span className="text-red-500">*</span>
                        </label>
                        <Input
                            placeholder="Enter PAN Number"
                            value={val || ''}
                            onChange={e => onChange(e.target.value.toUpperCase())}
                            className="text-xs"
                            maxLength={10}
                        />
                    </div>
                )}
                {fieldKey === 'aadhaar number' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Aadhaar Number<span className="text-red-500">*</span>
                        </label>
                        <Input
                            type="number"
                            placeholder="Enter Aadhaar Number"
                            value={val || ''}
                            onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, 12))}
                            className="text-xs"
                        />
                    </div>
                )}
                {fieldKey === 'relevant experience' && (
                    <div>
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Relevant Experience<span className="text-red-500">*</span>
                        </label>
                        <Input
                            type="number"
                            placeholder="Enter Years of Experience"
                            value={val || ''}
                            onChange={e => onChange(e.target.value.replace(/\D/g, '').slice(0, 2))}
                            className="text-xs"
                            min={0}
                            max={99}
                        />
                    </div>
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getWorkSkillFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    const skillLevelFields = [
        { key: 'applicable skill level 1', label: 'Applicable Skill Level 1', required: true },
        { key: 'applicable skill level 2', label: 'Applicable Skill Level 2', required: false },
        { key: 'applicable skill level 3', label: 'Applicable Skill Level 3', required: false },
        { key: 'applicable skill level 4', label: 'Applicable Skill Level 4', required: false },
        { key: 'applicable skill level 5', label: 'Applicable Skill Level 5', required: false },
    ];

    const skillField = skillLevelFields.find(f => f.key === fieldKey);

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'work skill name' && (
                    <TextInputField
                        label="Work Skill Name"
                        required
                        placeholder="Enter Work Skill Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {skillField && (
                    <TextInputField
                        label={skillField.label}
                        required={skillField.required}
                        placeholder={`Enter ${skillField.label}`}
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getDepartmentFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    userNamesList
) {
    const fieldKey = col?.toLowerCase();
    console.log('fieldKey', fieldKey);
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);

    const userOptions =
        userNamesList?.map(user => ({
            label: `${user.first_name} ${user.last_name} (${user.employee_id})`,
            value: `${user.first_name} ${user.last_name}`,
            id: user.id.toString(),
            profile_color: user.profile_color,
            image_url: user.image_url,
        })) || [];

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'department name' && (
                    <TextInputField
                        label="Department Name"
                        required
                        placeholder="Enter Department Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'department head' && (
                    <DropdownField
                        label="Department Head"
                        options={userOptions}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Department Head"
                        searchPlaceholder="Search user..."
                    />
                )}
                {fieldKey === 'designation' && (
                    <TextInputField
                        label="Designation"
                        required
                        placeholder="Enter Designation"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'reports to' && (
                    <DropdownField
                        label="Reports To"
                        options={userOptions}
                        value={val}
                        onChange={onChange}
                        placeholder="Select User"
                        searchPlaceholder="Search user..."
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}

export function getStoreFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    userNamesList
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);
    const getDropValue = options => showSelectedData(val, options, updatedFileData, rowIndex, col);

    const userOptions =
        userNamesList?.map(user => ({
            label: `${user.first_name} ${user.last_name} (${user.employee_id})`,
            value: `${user.first_name} ${user.last_name}`,
            id: user.id.toString(),
            profile_color: user.profile_color,
            image_url: user.image_url,
        })) || [];

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {fieldKey === 'store name' && (
                    <TextInputField
                        label="Store Name"
                        required
                        placeholder="Enter Store Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'store type' && (
                    <DropdownField
                        label="Store Type"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.storeTypeOptions)}
                        value={getDropValue(FieldTypes?.storeTypeOptions)}
                        onChange={onChange}
                        placeholder="Select Store Type"
                        searchPlaceholder="Search store type..."
                    />
                )}
                {fieldKey === 'store head name' && (
                    <DropdownField
                        label="Store Head Name"
                        required
                        options={userOptions}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Store Head"
                        searchPlaceholder="Search user..."
                    />
                )}
                {fieldKey === 'location' && (
                    <TextInputField
                        label="Location"
                        required
                        placeholder="Enter Location"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'description' && (
                    <TextareaField
                        label="Description"
                        placeholder="Enter Description"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'rack name' && (
                    <TextInputField
                        label="Rack Name"
                        required
                        placeholder="Enter Rack Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {fieldKey === 'unit of measurement' && (
                    <DropdownField
                        label="Unit of Measurement"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.storeUOMOptions)}
                        value={getDropValue(FieldTypes?.storeUOMOptions)}
                        onChange={onChange}
                        placeholder="Select UOM"
                        searchPlaceholder="Search unit..."
                    />
                )}
                {fieldKey === 'total capacity' && (
                    <NonNegativeNumberField
                        label="Total Capacity"
                        required
                        placeholder="Enter Total Capacity"
                        value={val}
                        onChange={onChange}
                    />
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}
export function getPackagingFieldsItem(
    col,
    rowIndex,
    colIndex,
    row,
    rowsLength,
    selectedCell,
    dropdownRef,
    bulkUploadForm,
    updatedFileData,
    handleDetailUpdate,
    handleFileDataChange,
    handleCloseDetailModal,
    moduleFields,
    storeList
) {
    const fieldKey = col?.toLowerCase();
    const isCellSelected =
        selectedCell?.rowIndex === rowIndex && selectedCell?.colIndex === colIndex;
    if (!isCellSelected) return;

    const commonWrapperClasses = getCommonWrapperClasses(
        moduleFields,
        fieldKey,
        rowsLength,
        rowIndex
    );
    const val = updatedFileData[rowIndex]?.[col];
    const onChange = v => handleFileDataChange(col, v, rowIndex);
    const getDropValue = options => showSelectedData(val, options, updatedFileData, rowIndex, col);

    return (
        <div className={commonWrapperClasses} ref={dropdownRef}>
            <form form={bulkUploadForm} className="space-y-3">
                {(fieldKey === 'packaging name' || fieldKey === 'package name') && (
                    <TextInputField
                        label="Packaging Name"
                        required
                        placeholder="Enter Packaging Name"
                        value={val}
                        onChange={e => onChange(e.target.value)}
                    />
                )}
                {(fieldKey === 'packaging type' || fieldKey === 'package type') && (
                    <DropdownField
                        label="Packaging Type"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.packagingTypeOptions)}
                        value={getDropValue(FieldTypes?.packagingTypeOptions)}
                        onChange={onChange}
                        placeholder="Select Type"
                        searchPlaceholder="Search type..."
                    />
                )}
                {(fieldKey === 'empty package weight' || fieldKey === 'empty weight') && (
                    <NonNegativeNumberField
                        label="Empty Package Weight"
                        required
                        placeholder="Enter Weight"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {(fieldKey === 'empty package weight uom' || fieldKey === 'weight uom') && (
                    <DropdownField
                        label="Weight UOM"
                        required
                        options={mapFieldTypeOptions(FieldTypes?.itemUOMOptions)}
                        value={getDropValue(FieldTypes?.itemUOMOptions)}
                        onChange={onChange}
                        placeholder="Select UOM"
                        searchPlaceholder="Search UOM..."
                    />
                )}
                {(fieldKey === 'package length' || fieldKey === 'length') && (
                    <NonNegativeNumberField
                        label="Package Length"
                        required
                        placeholder="Enter Length"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {(fieldKey === 'package width' || fieldKey === 'width') && (
                    <NonNegativeNumberField
                        label="Package Width"
                        required
                        placeholder="Enter Width"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {(fieldKey === 'package height' || fieldKey === 'height') && (
                    <NonNegativeNumberField
                        label="Package Height"
                        required
                        placeholder="Enter Height"
                        value={val}
                        onChange={onChange}
                    />
                )}
                {(fieldKey === 'store name' || fieldKey === 'store') && (
                    <DropdownField
                        label="Store Name"
                        required
                        options={storeList?.map(s => ({
                            label: s.label || s.store_name,
                            value: s.label || s.store_name,
                        }))}
                        value={val}
                        onChange={onChange}
                        placeholder="Select Store"
                        searchPlaceholder="Search store..."
                    />
                )}
                {(fieldKey === 'rack' || fieldKey === 'sub_store') && (
                    <div className="space-y-1">
                        <label className="mb-1 block text-xs font-medium text-gray-700">
                            Rack
                            <span className="text-red-500">*</span>
                        </label>
                        <StoreRackDropdown
                            selectedStore={updatedFileData[rowIndex]?.['Store Name']}
                            selectedRack={val}
                            storeList={storeList}
                            col={col}
                            rowIndex={rowIndex}
                            handleFileDataChange={handleFileDataChange}
                            storeFieldKey="Store Name"
                            rackLabel="Rack"
                        />
                    </div>
                )}
                <ActionButtons
                    rowIndex={rowIndex}
                    colIndex={colIndex}
                    col={col}
                    rowId={row?.id}
                    handleCloseDetailModal={handleCloseDetailModal}
                    handleDetailUpdate={handleDetailUpdate}
                />
            </form>
        </div>
    );
}
