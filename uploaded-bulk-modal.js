// PERF OPTIMIZATIONS APPLIED:
// 1. Added useCallback/useMemo for memoization throughout
// 2. Debounced filterInvalidRows (300ms) and filter search (200ms) to prevent UI freeze
// 3. Real pagination: only PAGE_SIZE(50) rows rendered at a time instead of all rows
// 4. Replaced useWatch (whole-form subscriber) with getValues() to eliminate mass re-renders
// 5. Memoized vendorList/hsnList/columnOptions transformations done on every render
// 6. Pre-computed O(1) lookup Maps for machines/tools/vendors/hsn/stores
// 7. Removed duplicate setUpdatedFileData call in validation useEffect
// 8. Optimized handleFindReplace: pre-computed regex and column list outside loop
// 9. handleShowInvalidRows memoized - was called 4+ times in render
// 10. handleRowVisibility/handleConfirm/handleDeleteRow wrapped in useCallback
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
    IconAlertTriangle,
    IconEdit,
    IconOctagonPlusFilled,
    IconSearch,
    IconTrash,
} from '@tabler/icons-react';
import { encodeData } from '../../../helpers/auth';
import { toast } from 'sonner';
import { Sheet, SheetFooter, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { useForm } from 'react-hook-form';
import { EmptyState } from '@/components/ui/empty-state';
import API from '@/helpers/api';
import { ComboBox } from '@/components/ui/comboBox';
import { Input } from '@/components/ui/input';
import styles from '@/styles/bulkUpload.module.scss';
import { getMachineryList } from '@/stores/actions/machinery';
import { getToolList } from '@/stores/actions/tools';
import { getProcessList } from '@/stores/actions/process';
import {
    getItemMasterList,
    getItemMasterWIPList,
    getItemNamesList,
} from '@/stores/actions/itemMaster';
import { getAssemblyLineList } from '@/stores/actions/assemblyLine';
import { filterInvalidRows } from './bulk-upload-validation';
import {
    getMachineryFieldsItem,
    getToolFieldsItem,
    getProcessFieldsItem,
    getItemFieldsItem,
    getAssemblyLineFieldsItem,
    getVendorFieldsItem,
    getHSNFieldsItem,
    getMachineryChecksFieldItem,
    getToolsMaintenanceFieldItem,
    getProductsFieldItem,
    getProductsCustomerFieldItem,
    getProductsComponentFieldItem,
    getCustomersFieldItem,
    getGradeFieldsItem,
    getEmployeeFieldsItem,
    getWorkSkillFieldsItem,
    getDepartmentFieldsItem,
    getStoreFieldsItem,
    getPackagingFieldsItem,
} from './module-fields-getter';
import FieldTypes from '@/components/common/bulk-upload/bulk-options-constants';
import { getVendorList } from '@/stores/actions/vendor';
import { getHsnList } from '@/stores/actions/hsn';
import { handleErrorMessage } from '@/utils/common-functions';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { ChevronLeftIcon, ChevronRightIcon, CircleAlert, CircleCheckBig } from 'lucide-react';
import SearchableDropdown from '@/components/ui/custom-dropdown';
import CustomPopover from './custom-popover';
import {
    Tooltip,
    TooltipArrow,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import { getPackagingMasterList } from '@/stores/actions/packaging';
import { getConfigWorkSkillList } from '@/stores/actions/configuration';
import { getCustomerList } from '@/stores/actions/client';
import { getProductList } from '@/stores/actions/product';
import { all } from 'axios';
import { getUserList } from '@/stores/actions/user';
import { getQualityCheckGradeList } from '@/stores/actions/qualityCheck';
import DiscardAlertModal from '@/components/ui/modals/discardAlert-modal';
import AlertModal from '@/components/ui/modals/alert-modal';
import { isEmpty } from 'lodash';
import TruncateTooltip from '../truncateTooltip';
import { DoubleArrowLeftIcon, DoubleArrowRightIcon } from '@radix-ui/react-icons';
import {
    buildAssemblyPayload,
    buildCustomerPayload,
    buildEmployeePayload,
    buildGradePayload,
    buildHSNPayload,
    buildItemPayload,
    buildMachineryPayload,
    buildProcessPayload,
    buildProductPayload,
    buildRawMaterialPayload,
    buildToolPayload,
    buildVendorPayload,
    buildWIPPayload,
    buildWorkSkillPayload,
    buildDepartmentPayload,
    buildStoreBulkPayload,
    buildPackagingBulkPayload,
} from './builders';
import SummaryModal from './summary-modal';
import { useQueryClient } from '@tanstack/react-query';

const INTERNAL_BULK_ROW_ID = '__bulkRowId';

export default function UploadedBulkColumnModal({
    uploadedColumnsModal,
    setUploadedColumnsModal,
    setShowColumnMapperModal,
    filterMappedData,
    setFilterMappedData,
    setShowBulkUpload,
    module,
    setSelectedValues,
    setBulkListPagination,
    handleCloseDrawer,
    moduleFields,
    machinesList,
    fetchMachineList,
    bulkUploadType,
    userNamesList,
    departmentList,
    rolesList,
    tenantCode,
}) {
    const {
        control,
        register,
        handleSubmit,
        setValue,
        getValues,
        formState: { errors },
    } = useForm({});
    const dispatch = useDispatch();
    const queryClient = useQueryClient();
    const [isLoading, setIsLoading] = useState(false);
    const [isBulkUploadInitiated, setIsBulkUploadInitiated] = useState(false);
    const [isBulkListEmpty, setIsBulkListEmpty] = useState(false);
    const [mappedData, setMappedData] = useState(filterMappedData);
    const [toolsList, setToolsList] = useState([]);
    const [qualityList, setQualityList] = useState([]);
    const [qcGradeList, setQcGradeList] = useState([]);
    const [processList, setProcessList] = useState([]);
    const [vendorList, setVendorList] = useState([]);
    const [hsnList, setHsnList] = useState([]);
    const [storeList, setStoreList] = useState([]);
    const [filteredInvalidData, setFilteredInvalidData] = useState([]);
    const [showInvalidRows, setShowInvalidRows] = useState(false);
    const dropdownRef = useRef(null);
    const findReplaceModalRef = useRef(null);
    const [openInvalidModel, setOpenInvalidModel] = useState(false);
    const [openReplaceAllModal, setOpenReplaceAllModal] = useState(false);
    const [openDeleteRowModal, setOpenDeleteRowModal] = useState(false);
    const [deleteRowIndex, setDeleteRowIndex] = useState(null);
    // near other refs
    const headerRef = useRef(null);
    const bulkRowIdRef = useRef(0);

    const BULK_BUILDERS = {
        Machinery: buildMachineryPayload,
        Tool: buildToolPayload,
        Process: buildProcessPayload,
        'Raw Material': buildRawMaterialPayload,
        BOP: buildItemPayload,
        Consumables: buildItemPayload,
        WIP: buildWIPPayload,
        'Assembly Line': buildAssemblyPayload,
        Vendor: buildVendorPayload,
        HSN: buildHSNPayload,
        Products: buildProductPayload,
        Customer: buildCustomerPayload,
        Grade: buildGradePayload,
        Employee: buildEmployeePayload,
        'Work Skill': buildWorkSkillPayload,
        Department: buildDepartmentPayload,
        Store: buildStoreBulkPayload,
        Packaging: buildPackagingBulkPayload,
    };

    // close cell when user clicks anywhere in the header (open dropdowns / search / find)
    useEffect(() => {
        const handleHeaderClick = e => {
            // if click is inside the header area, close any open cell
            if (headerRef.current && headerRef.current.contains(e.target)) {
                setSelectedCell({ rowIndex: null, colIndex: null });
                setUpdatedFileData([]);
            }
        };

        // use mousedown so it fires before focus/other handlers
        document.addEventListener('mousedown', handleHeaderClick);

        return () => {
            document.removeEventListener('mousedown', handleHeaderClick);
        };
    }, []); // empty deps - attach while component mounted

    const getDisplayedRows = () => {
        return filteredInvalidData;
    };

    const [originalData, setOriginalData] = useState([...mappedData]);
    const [selectedColumn, setSelectedColumn] = useState(null);
    const [findTerm, setFindTerm] = useState(null);
    const [highlightFindTerm, setHighlightFindTerm] = useState(null);
    const [replaceTerm, setReplaceTerm] = useState(null);
    const [filterColumn, setFilterColumn] = useState(null);
    const [filterTerm, setFilterTerm] = useState('');
    const [showFindAndReplaceModal, setShowFindAndReplaceModal] = useState(false);
    const [rowType, setRowType] = useState(null);
    const [filteredData, setFilteredData] = useState([]);
    const [showConfirmModal, setShowConfirmModal] = useState(false);

    // PERF: Real pagination — only render PAGE_SIZE rows at a time.
    // Previously paginatedData held ALL rows (defeating pagination entirely).
    const PAGE_SIZE = 50;
    const [currentPage, setCurrentPage] = useState(1);

    // The active display list is always driven by the current row visibility + search filters.
    // This avoids page-level empty states when "invalid rows" is selected.
    const displayRows = useMemo(() => filteredData || [], [filteredData]);

    const mappedRowIndexById = useMemo(() => {
        const indexMap = new Map();
        (mappedData || []).forEach((row, index) => {
            const key = row?.[INTERNAL_BULK_ROW_ID] || row?.id;
            if (key !== undefined && key !== null) {
                indexMap.set(String(key), index);
            }
        });
        return indexMap;
    }, [mappedData]);

    // Only the current page slice — this is the key DOM size reduction
    const paginatedRows = useMemo(() => {
        const start = (currentPage - 1) * PAGE_SIZE;
        return displayRows.slice(start, start + PAGE_SIZE);
    }, [displayRows, currentPage]);

    const totalPages = useMemo(
        () => Math.max(1, Math.ceil(displayRows.length / PAGE_SIZE)),
        [displayRows.length]
    );

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    // Backward-compatible shape so existing callers still work
    const pagination = useMemo(
        () => ({ current: currentPage, pageSize: PAGE_SIZE, paginatedData: paginatedRows }),
        [currentPage, paginatedRows]
    );

    // PERF: Legacy setPagination calls only need page number; data is derived
    const setPagination = useCallback(
        updater => {
            const next =
                typeof updater === 'function'
                    ? updater({ current: currentPage, pageSize: PAGE_SIZE })
                    : updater;
            if (next?.current !== undefined && next.current !== currentPage)
                setCurrentPage(next.current);
        },
        [currentPage]
    );
    const [selectedCell, setSelectedCell] = useState({
        rowIndex: null,
        colIndex: null,
    });
    const [updatedFileData, setUpdatedFileData] = useState([]);
    // PERF: Replaced useWatch({control}) which caused re-render on EVERY form field change.
    // bulkUploadForm is passed as <form form={...}> attribute (not read as values), so getValues
    // as a stable function reference is functionally equivalent with zero render cost.
    const bulkUploadForm = getValues;

    const [columns, setColumns] = useState([]);
    const [isLastRowDeleted, setIsLastRowDeleted] = useState(false);
    const [isBulkLoadingModalOpen, setIsBulkLoadingModalOpen] = useState(false);
    const assemblyToolList = useSelector(state => state.tools.toolList);
    const { productNamesList } = useSelector(state => state.product);
    const { packagingList } = useSelector(state => state.packaging);
    const { workSkillConfigList } = useSelector(state => state.configuration);
    const { itemMasterNamesList, itemMasterWIPList } = useSelector(state => state.itemMaster);
    const { clientList } = useSelector(state => state.client);
    const { userData } = useSelector(state => state?.user);

    // PERF: O(1) lookup Maps — replaces O(n) .find() calls on every cell click/render
    const machinesByLabel = useMemo(() => {
        const m = new Map();
        machinesList?.forEach(item => item?.label && m.set(item.label.toLowerCase(), item));
        return m;
    }, [machinesList]);

    const toolsByLabel = useMemo(() => {
        const m = new Map();
        toolsList?.forEach(item => item?.label && m.set(item.label.toLowerCase(), item));
        return m;
    }, [toolsList]);

    // PERF: Memoized list transformations — were recreated inline on every render
    const formattedVendorList = useMemo(
        () =>
            vendorList
                ?.filter(v => v?.status == 'Active')
                ?.map(v => ({
                    label: v?.vendor_name,
                    value: v?.id.toString(),
                    ...v,
                })) || [],
        [vendorList]
    );

    const formattedHsnList = useMemo(
        () =>
            hsnList?.map(h => ({
                label: h.hsn_unit,
                value: h.id.toString(),
                ...h,
            })) || [],
        [hsnList]
    );

    const attachBulkRowIds = useCallback(rows => {
        return (rows || []).map(row => {
            if (row?.[INTERNAL_BULK_ROW_ID]) return row;
            return {
                ...row,
                [INTERNAL_BULK_ROW_ID]: `bulk-row-${bulkRowIdRef.current++}`,
            };
        });
    }, []);

    // PERF: Column dropdown options memoized — was rebuilt on every render
    const columnOptions = useMemo(
        () => [
            { label: 'All Columns', value: '' },
            ...columns.filter(c => c !== 'id').map(c => ({ label: c, value: c })),
        ],
        [columns]
    );

    const fetchToolList = async () => {
        try {
            const response = await API.apiGet('getToolNameList');
            if (response.data && response.data.success === true) {
                setToolsList(
                    response.data.data.map(item => ({
                        label: item.tool_name,
                        value: item.id.toString(),
                        tool_id: item?.toolID,
                    }))
                );
            }
        } catch (err) {
            handleErrorMessage(err);
        }
    };
    const fetchQualityList = async () => {
        try {
            const response = await API.apiGet('qualityCheckNameList');
            if (response.data && response.data.success === true) {
                setQualityList(
                    response.data.data.map(item => ({
                        label: item.QCID,
                        value: item.id.toString(),
                    }))
                );
            }
        } catch (err) {
            handleErrorMessage(err);
        }
    };
    const fetchQCGradeList = async () => {
        try {
            const response = await API.apiGet('getQCGradeNameList');
            if (response.data && response.data.success === true) {
                setQcGradeList(
                    response.data.data.map(item => ({
                        label: item.name,
                        value: item.id.toString(),
                    }))
                );
            }
        } catch (err) {
            handleErrorMessage(err);
        }
    };
    const fetchProcessList = async () => {
        try {
            const response = await API.apiGet('processNameList');
            if (response.data && response.data.success === true) {
                setProcessList(
                    response.data.data.map(item => ({
                        label: item.processID,
                        value: item.id.toString(),
                    }))
                );
            }
        } catch (err) {
            handleErrorMessage(err);
        }
    };
    const fetchVendorList = () => {
        API.apiGet('vendorList')
            .then(response => {
                if (response?.data?.success) {
                    // Format vendor list to match validation expectations
                    const formattedVendors = (response?.data?.data || [])
                        ?.filter(
                            item => item?.vendor_subcategory == module && item?.status === 'Active'
                        )
                        ?.map(vendor => ({
                            label: vendor.vendor_name,
                            value: vendor.id.toString(),
                            ...vendor,
                        }));
                    setVendorList(formattedVendors);
                }
            })
            .catch(err => {
                console.error('Error fetching vendor list:', err);
            });
    };
    const fetchHsnList = () => {
        const payload = {
            limit: 5000,
            offset: 0,
            sortField: 'created_at',
            sortOrder: 'desc',
            filters: {},
        };
        API.apiGet('hsnList', `?payload=${encodeData(payload)}`)
            .then(response => {
                if (response?.data?.success) {
                    // Format HSN list to match validation expectations
                    const formattedHsn = response.data.data.map(hsn => ({
                        label: hsn.hsn_unit,
                        value: hsn.id.toString(),
                        ...hsn,
                    }));
                    setHsnList(formattedHsn);
                }
            })
            .catch(err => {
                console.error('Error fetching HSN list:', err);
            });
    };
    const fetchStoreList = () => {
        API.apiGet('getStoreList')
            .then(response => {
                if (response?.data?.success) {
                    // Format store list to match validation expectations
                    const formattedStores = response.data.data.map(store => ({
                        label: store.store_name,
                        value: store.id.toString(),
                        ...store,
                    }));
                    setStoreList(formattedStores);
                }
            })
            .catch(err => {
                console.error('Error fetching store list:', err);
            });
    };

    useEffect(() => {
        if (module == 'Tool') {
            bulkUploadType == 'maintenance' ? fetchToolList() : fetchMachineList();
        }
        if (module == 'Process') {
            fetchMachineList();
            fetchToolList();
            fetchQualityList();
        }
        if (
            module == 'Raw Material' ||
            module == 'BOP' ||
            module == 'Consumables' ||
            module == 'WIP'
        ) {
            fetchVendorList();
            fetchHsnList();
            fetchStoreList();
            fetchQCGradeList();
        }
        if (module == 'Assembly Line') {
            fetchMachineList();
            fetchToolList();
            fetchProcessList();
            dispatch(getToolList({ limit: 1000, offset: 0 }));
        }
        if (module == 'Packaging') {
            fetchStoreList();
        }
        if (module == 'Products') {
            if (bulkUploadType == 'customer') {
                dispatch(getPackagingMasterList({ limit: 1000, offset: 0 }));
                dispatch(getCustomerList({}));
            }
            if (bulkUploadType == 'component') {
                fetchToolList();
                dispatch(getConfigWorkSkillList({ limit: 1000, offset: 0 }));
                dispatch(getItemNamesList());
                dispatch(
                    getItemMasterWIPList({
                        limit: 5000,
                        offset: 0,
                        sortField: 'created_at',
                        sortOrder: 'desc',
                    })
                );
            }
            if (bulkUploadType == 'component' || bulkUploadType == 'product') {
                fetchStoreList();
            }
        }
    }, [module, bulkUploadType]);

    useEffect(() => {
        if (filterMappedData) {
            // PERF: Process data once on prop change, don't depend on stale pagination state
            const processedData = attachBulkRowIds(filterMappedData).map(item => {
                const newItem = { ...item };
                if (
                    newItem?.['Sequence ID'] &&
                    /^\d+$/.test(String(newItem['Sequence ID']).trim())
                ) {
                    newItem['Sequence ID'] = `SID-${newItem['Sequence ID']}`;
                }
                if (newItem?.['Associated Machines']) {
                    newItem['Associated Machines'] = String(newItem['Associated Machines']);
                }
                return newItem;
            });
            setMappedData(processedData);
            setOriginalData(processedData);
            setCurrentPage(1);
            setColumns(
                filterMappedData?.length > 0
                    ? [...Object.keys(filterMappedData[0])].filter(
                          key => key !== INTERNAL_BULK_ROW_ID
                      )
                    : []
            );
        }
    }, [attachBulkRowIds, filterMappedData]);

    const handleCloseUploadedColumns = () => {
        setUploadedColumnsModal(false);
    };

    useEffect(() => {
        if (isLastRowDeleted) {
            setTimeout(() => {
                setIsLastRowDeleted(false);
            }, 3000);
        } else if (isBulkListEmpty) {
            setTimeout(() => {
                setIsBulkListEmpty(false);
            }, 3000);
        }
    }, [isLastRowDeleted, isBulkListEmpty]);

    const handleDeleteRow = useCallback(rowIndex => {
        setDeleteRowIndex(rowIndex);
        setOpenDeleteRowModal(true);
    }, []);

    const handleDeleteRowConfirm = useCallback(() => {
        // PERF: useCallback + simplified - no longer stores all rows in paginatedData
        if (deleteRowIndex === null) return;

        if (mappedData?.length == 1) {
            setIsLastRowDeleted(true);
            toast.warning(
                'At least one row is required for bulk upload. You cannot delete the last remaining row.'
            );
            setOpenDeleteRowModal(false);
            setDeleteRowIndex(null);
            return;
        }
        setIsLastRowDeleted(false);

        // Use current page slice to find the target row
        const targetRow = paginatedRows?.[deleteRowIndex];
        if (!targetRow || !targetRow['id']) {
            toast.error('Unable to find row ID for selected row.');
            setOpenDeleteRowModal(false);
            setDeleteRowIndex(null);
            return;
        }

        // PERF: Single filter pass instead of map+filter
        const updatedData = mappedData.filter(data => data?.['id'] !== targetRow?.['id']);
        setMappedData(updatedData);
        // filteredData and paginatedRows recompute automatically via useMemo

        setOpenDeleteRowModal(false);
        setDeleteRowIndex(null);
    }, [deleteRowIndex, mappedData, paginatedRows]);

    // PERF: useCallback + pre-compute regex and column list outside inner loops
    const handleFindReplace = useCallback(
        type => {
            if (!findTerm) {
                setMappedData([...originalData]);
                return;
            }
            setHighlightFindTerm(findTerm);

            // PERF: Compile regex and column list once, not inside the forEach
            const findRegex = new RegExp(findTerm, 'gi');
            const lowerFind = findTerm.toLowerCase();
            const targetColumns = selectedColumn ? [selectedColumn] : columns;

            const matchedRows = [];
            const unmatchedRows = [];

            mappedData?.forEach(row => {
                const newRow = { ...row };
                let isRowMatched = false;

                for (const column of targetColumns) {
                    const columnValue = newRow?.[column]?.toString();
                    if (columnValue && columnValue.toLowerCase().includes(lowerFind)) {
                        isRowMatched = true;
                        if (type === 'replace' && replaceTerm) {
                            newRow[column] = columnValue.replace(findRegex, replaceTerm);
                        }
                    }
                }

                if (isRowMatched) {
                    matchedRows.push(newRow);
                } else {
                    unmatchedRows.push(newRow);
                }
            });

            if (type === 'find') {
                setShowFindAndReplaceModal(false);
            }

            setMappedData([...matchedRows, ...unmatchedRows]);

            if (type === 'replace') {
                setShowFindAndReplaceModal(false);
                setFindTerm(null);
                setHighlightFindTerm(null);
                setReplaceTerm(null);
                setSelectedColumn(null);
            }
        },
        [findTerm, replaceTerm, selectedColumn, columns, mappedData, originalData]
    );

    // Track previous filter criteria to know when to reset pagination
    const prevFilterCriteriaRef = useRef({ filterColumn, filterTerm, showInvalidRows });

    useEffect(() => {
        // PERF: Debounce filtering to prevent freeze while typing (200ms)
        const debounceTimer = setTimeout(() => {
            const sourceData = showInvalidRows
                ? (filteredInvalidData || []).filter(row => row?.isInvalid)
                : filteredInvalidData || [];

            // Only reset to page 1 when the filter criteria themselves change,
            // NOT when filteredInvalidData changes due to a cell edit on another page.
            const prev = prevFilterCriteriaRef.current;
            const filterCriteriaChanged =
                prev.filterColumn !== filterColumn ||
                prev.filterTerm !== filterTerm ||
                prev.showInvalidRows !== showInvalidRows;
            prevFilterCriteriaRef.current = { filterColumn, filterTerm, showInvalidRows };

            if (!filterTerm) {
                setFilteredData(sourceData);
                if (filterCriteriaChanged) setCurrentPage(1);
                return;
            }

            const lowerTerm = filterTerm.toLowerCase();
            const data = sourceData.filter(row => {
                if (!filterColumn) {
                    return columns.some(col =>
                        row?.[col]?.toString()?.toLowerCase()?.includes(lowerTerm)
                    );
                }
                return row?.[filterColumn]?.toString()?.toLowerCase()?.includes(lowerTerm);
            });
            setFilteredData(data);
            if (filterCriteriaChanged) setCurrentPage(1);
        }, 200);
        return () => clearTimeout(debounceTimer);
    }, [filterColumn, filterTerm, filteredInvalidData, showInvalidRows, columns]);

    const fetchLabelOnCellClick = (colData, list, labelKey = 'label', valueKey = 'value') => {
        if (!colData) return [];

        // Step 1: Normalize input into array
        const items = Array.isArray(colData)
            ? colData.map(i => i?.trim())
            : colData.split(',').map(i => i?.trim());

        // Step 2: Build Set of available labels
        const labelSet = new Set(list.map(item => item?.[labelKey]?.trim()));

        // Step 3: Check if at least one matches
        const hasMatch = items.some(item => labelSet.has(item));

        // Step 4: If matched → map to `value`
        if (hasMatch) {
            return items
                .map(item => {
                    const found = list.find(i => i?.[labelKey]?.trim() === item);
                    return found ? found?.[valueKey] : item;
                })
                .filter(Boolean);
        }

        // Step 5: If no match → return original
        return items;
    };

    const fetchMachineLabelOnCellClick = colData =>
        fetchLabelOnCellClick(colData, machinesList, 'label', 'value');

    const fetchToolLabelOnCellClick = colData =>
        fetchLabelOnCellClick(colData, toolsList, 'label', 'value');

    const fetchToolItemOnCellClick = colData =>
        fetchLabelOnCellClick(colData, FieldTypes?.toolItemOptions, 'label', 'value');

    const fetchToolTypeOnCellClick = colData =>
        fetchLabelOnCellClick(colData, FieldTypes?.toolTypeOptions, 'label', 'value');

    const fetchQualityLabelOnCellClick = colData =>
        fetchLabelOnCellClick(colData, qualityList, 'label', 'value');

    const fetchVendorLabelOnCellClick = colData =>
        fetchLabelOnCellClick(
            colData,
            vendorList
                ?.filter(v => v?.status === 'Active')
                ?.map(v => ({ label: v.label || v.vendor_name, value: v.value }))
        );

    const fetchStoreLabelOnCellClick = colData =>
        fetchLabelOnCellClick(
            colData,
            storeList?.map(s => ({ label: s.label || s.store_name, value: s.value }))
        );

    const fetchProcessLabelOnCellClick = colData =>
        fetchLabelOnCellClick(colData, processList, 'label', 'value');

    // Helper function to get tool information
    const getToolInfoFromValue = toolValue => {
        return assemblyToolList?.find(
            tool =>
                tool.toolID === toolValue ||
                tool.tool_name === toolValue ||
                tool.id.toString() === toolValue
        );
    };

    // Helper function to check if machine is associated with tool
    const isMachineAssociatedWithTool = (machineValue, toolValue) => {
        const tool = getToolInfoFromValue(toolValue);
        if (!tool || !tool.associated_machine) return false;

        const machine = machinesList?.find(
            m =>
                m.label === machineValue ||
                m.machine_name === machineValue ||
                m.machineID === machineValue ||
                m.value === machineValue
        );

        if (!machine) return false;

        const machineId = parseInt(machine.value || machine.id);
        return tool.associated_machines.includes(machineId);
    };

    const handleCellClick = (e, rowIndex, colIndex, colData, col) => {
        e.stopPropagation();
        const cell = document.querySelector(`.cell-${rowIndex}-${colIndex}`);

        if (cell) {
            setSelectedCell({ rowIndex, colIndex });
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];
                const currentRow = updatedArray[rowIndex] || {};

                const lower = val =>
                    String(val || '')
                        .toLowerCase()
                        .trim();

                const findByLabel = (list, labelKey, valueKey = 'value') =>
                    list?.find(item => lower(item?.[labelKey]) === lower(colData))?.[valueKey];

                const getSkillLevelId = () => {
                    const workSkill = workSkillConfigList?.find(
                        item =>
                            lower(item?.work_skill_name) === lower(currentRow?.['Work Skill']) ||
                            item?.id == currentRow?.['Work Skill']
                    );

                    if (!workSkill) return '';

                    // Combine levels and ids together first
                    const combined =
                        workSkill?.skill_levels?.map((level, i) => ({
                            level,
                            id: workSkill?.skill_level_ids?.[i],
                        })) || [];
                    const filtered = combined?.filter(
                        item => item.level != null || item.level != undefined
                    );
                    const index = filtered?.findIndex(
                        item => lower(item?.level) === lower(colData)
                    );

                    return index !== -1 ? String(filtered?.[index]?.id || '') : colData;
                };

                const getItemId = () => {
                    const category = lower(currentRow?.['Input Item Category']);

                    if (bulkUploadType === 'component') {
                        if (category === 'raw material') {
                            return itemMasterNamesList
                                ?.find(item => lower(item?.item_size) === lower(colData))
                                ?.id?.toString();
                        }

                        if (category === 'wip') {
                            return itemMasterWIPList
                                ?.find(item => lower(item?.item_name) === lower(colData))
                                ?.id?.toString();
                        }
                    }

                    return itemMasterNamesList
                        ?.find(item => lower(item?.item_name) === lower(colData))
                        ?.id?.toString();
                };

                const getOutputNameId = () => {
                    const outputCategory = lower(currentRow?.['Output Category']);

                    if (outputCategory === 'finished goods') {
                        return (
                            productNamesList
                                ?.find(item => lower(item?.product_name) === lower(colData))
                                ?.id?.toString() ?? colData
                        );
                    }

                    if (outputCategory === 'wip') {
                        return (
                            itemMasterWIPList
                                ?.find(item => lower(item?.item_name) === lower(colData))
                                ?.id?.toString() ?? colData
                        );
                    }

                    return colData;
                };

                let finalValue = colData;

                switch (col) {
                    case 'Associated Machines':
                    case 'Machine Used':
                        finalValue = fetchMachineLabelOnCellClick(colData);
                        break;

                    case 'Machine ID':
                        if (module !== 'Machinery')
                            finalValue = fetchMachineLabelOnCellClick(colData);
                        if (bulkUploadType === 'daily' || bulkUploadType === 'preventive')
                            finalValue = machinesList?.find(
                                item => lower(item?.label) === lower(colData)
                            )?.value;
                        break;

                    case 'Tool Used':
                        finalValue = fetchToolLabelOnCellClick(colData);
                        break;

                    case 'Tool Item':
                        finalValue = fetchToolItemOnCellClick(colData);
                        break;

                    case 'Tool Type':
                        finalValue = fetchToolTypeOnCellClick(colData);
                        break;

                    case 'Process':
                        finalValue = fetchProcessLabelOnCellClick(colData);
                        break;

                    case 'Quality Check':
                        if (module !== 'Item') finalValue = fetchQualityLabelOnCellClick(colData);
                        break;

                    case 'Approved Vendors':
                        finalValue = fetchVendorLabelOnCellClick(colData);
                        break;

                    case 'Store':
                    case 'Scrap Store':
                    case 'Store Name':
                        finalValue = findByLabel(storeList, 'label');
                        break;

                    case 'HSN Code':
                        if (module !== 'HSN') finalValue = findByLabel(hsnList, 'label');
                        break;

                    case 'Check Type':
                        if (['daily', 'preventive'].includes(bulkUploadType))
                            finalValue = findByLabel(FieldTypes?.CheckType, 'label');
                        break;

                    case 'Responsible Person':
                        if (['daily', 'preventive'].includes(bulkUploadType))
                            finalValue = findByLabel(FieldTypes?.responsiblePerson, 'label');
                        break;

                    case 'Tool ID':
                        if (bulkUploadType === 'maintenance')
                            finalValue = toolsList?.find(
                                item => lower(item?.tool_id) === lower(colData)
                            )?.value;
                        break;

                    case 'Product ID':
                    case 'Product Code':
                        if (bulkUploadType === 'customer' || bulkUploadType === 'component')
                            finalValue = productNamesList
                                ?.find(item => lower(item?.product_code) === lower(colData))
                                ?.id?.toString();
                        break;

                    case 'Packaging Standard':
                        finalValue = packagingList
                            ?.find(item => lower(item?.package_name) === lower(colData))
                            ?.id?.toString();
                        break;

                    case 'Customer Name':
                        if (module !== 'Customer')
                            finalValue = clientList
                                ?.find(item => lower(item?.customer_name) === lower(colData))
                                ?.id?.toString();
                        break;

                    case 'Work Skill':
                        finalValue = workSkillConfigList
                            ?.find(item => lower(item?.work_skill_name) === lower(colData))
                            ?.id?.toString();
                        break;

                    case 'Skill Level':
                        finalValue = getSkillLevelId();
                        break;

                    case 'Tool Name':
                        finalValue = findByLabel(toolsList, 'label');
                        break;

                    case 'Item Name':
                        if (
                            !['Raw Material', 'BOP', 'Consumables', 'WIP'].includes(module) &&
                            bulkUploadType !== 'component'
                        )
                            finalValue = itemMasterNamesList
                                ?.find(item => lower(item?.item_name) === lower(colData))
                                ?.id?.toString();
                        break;

                    case 'Item':
                        if (bulkUploadType === 'component') finalValue = getItemId();
                        break;

                    case 'Output Name':
                        finalValue = getOutputNameId();
                        break;

                    case 'Unit':
                        if (module === 'Grade')
                            finalValue = FieldTypes?.gradeUnitList?.find(
                                item => lower(item?.label) === lower(colData)
                            )?.value;
                        break;
                }

                updatedArray[rowIndex] = {
                    ...currentRow,
                    [col]: finalValue ?? colData,
                };

                return updatedArray;
            });

            if (module == 'Machinery') {
                if (bulkUploadType == 'machine') {
                    switch (col) {
                        case 'Machine ID':
                            setValue('machine_id', colData);
                            break;
                        case 'Machine Name':
                            setValue('machine_name', colData);
                            break;
                        case 'Machine Type':
                            setValue('machine_type', colData);
                            break;
                        case 'Capacity':
                            setValue('capacity', colData);
                            break;
                        case 'Unit':
                            setValue('unit', colData);
                            break;
                        case 'Machine Hour Rate':
                            setValue('machine_hour_rate', colData);
                            break;
                        case 'Strokes Per Minute':
                            setValue('strokes_per_minute', colData);
                            break;
                        case 'Purchase Date':
                            setValue('purchase_date', colData);
                            break;
                        case 'Description':
                            setValue('description', colData);
                            break;
                        case 'Status':
                            setValue('status', colData);
                            break;
                        case 'Maintenance Interval':
                            setValue('maintenance_interval', colData);
                            break;
                        case 'Interval Duration':
                            setValue('interval_duration', colData);
                            break;
                        case 'Shop Category':
                            setValue('shop_category', colData);
                            break;
                        default:
                            break;
                    }
                } else {
                    switch (col) {
                        case 'Machine ID':
                            setValue('machine_id', colData);
                            break;
                        case 'Check Name':
                            setValue('machine_check', colData);
                            break;
                        case 'Check Type':
                            setValue('check_type', colData);
                            break;
                        case 'Check Point':
                            setValue('check_point', colData);
                            break;
                        case 'Duration (hrs)':
                            setValue('duration', colData);
                            break;
                        case 'Responsible Person':
                            setValue('responsible_person', colData);
                            break;
                        case 'Action On Deviation':
                            setValue('action_on_deviation', colData);
                            break;
                    }
                }
            } else if (module == 'Tool') {
                if (bulkUploadType == 'tool') {
                    switch (col) {
                        case 'Tool ID':
                            setValue('item_id', colData);
                            break;
                        case 'Tool Name':
                            setValue('tool_name', colData);
                            break;
                        case 'Tool Type':
                            setValue('tool_type', colData);
                            let updatedToolTypeColData = [];
                            if (typeof colData == 'string') {
                                updatedToolTypeColData = colData
                                    .split(',')
                                    .map(item => item.trim());
                            } else {
                                updatedToolTypeColData = [...colData];
                            }
                            setValue('tool_type', updatedToolTypeColData);
                            break;
                        case 'Tool Item':
                            setValue('tool_item', colData);
                            let updatedToolItemColData = [];
                            if (typeof colData == 'string') {
                                updatedToolItemColData = colData
                                    .split(',')
                                    .map(item => item.trim());
                            } else {
                                updatedToolItemColData = [...colData];
                            }
                            setValue('tool_item', updatedToolItemColData);
                            break;
                        case 'Tool Dimensions':
                            setValue('tool_dimensions', colData);
                            break;
                        case 'Tool Unit':
                            setValue('tool_unit', colData);
                            break;
                        case 'Associated Machines':
                            let updatedColData = [];
                            if (typeof colData == 'string') {
                                updatedColData.push(...colData?.split(','));
                            } else {
                                updatedColData = [...colData];
                            }
                            setValue('associated_machines', updatedColData);
                            break;
                        case 'Description':
                            setValue('description', colData);
                            break;
                        case 'Usage Frequency':
                            setValue('usage_frequency', colData);
                            break;
                        case 'Maintenance Cycle':
                            setValue('maintenance_cycle', colData);
                            break;
                        case 'Cycle Unit':
                            setValue('cycle_unit', colData);
                            break;
                        case 'Resharpening Cycle':
                            setValue('resharpening_cycle', colData);
                            break;
                        case 'Status':
                            setValue('status', colData);
                            break;
                        case 'Purchase Date':
                            setValue('purchase_date', colData);
                            break;
                        case 'Shop Category':
                            setValue('shop_category', colData);
                            break;
                        default:
                            break;
                    }
                } else {
                    switch (col) {
                        case 'Tool ID':
                            setValue('item_id', colData);
                            break;
                        case 'Check Point':
                            setValue('check_point', colData);
                            break;
                        case 'Sequence No.':
                            setValue('sequence_no', colData);
                            break;
                        default:
                            break;
                    }
                }
            } else if (module == 'Process') {
                switch (col) {
                    case 'Process ID':
                        setValue('process_id', colData);
                        break;
                    case 'Process Name':
                        setValue('process_name', colData);
                        break;
                    case 'Tool Used':
                        let updatedToolColData = [];
                        if (typeof colData == 'string') {
                            updatedToolColData.push(...colData.split(','));
                        } else {
                            updatedToolColData = [...colData];
                        }
                        setValue('tool_used', updatedToolColData);
                        break;
                    case 'Cycle Time':
                        setValue('cycle_time', colData);
                        break;
                    case 'Cycle Unit':
                        setValue('cycle_unit', colData);
                        break;
                    case 'Machine Used':
                        let updatedMachineColData = [];
                        if (typeof colData == 'string') {
                            updatedMachineColData = colData.split(',').map(item => item.trim());
                        } else {
                            updatedMachineColData = [...colData];
                        }
                        setValue('machine_used', updatedMachineColData);
                        break;
                    case 'Job Work':
                        setValue('job_work', colData);
                        break;
                    case 'Description':
                        setValue('description', colData);
                        break;
                    case 'Quality Check':
                        let updatedQualityColData = [];
                        if (typeof colData == 'string') {
                            updatedQualityColData.push(...colData.split(','));
                        } else {
                            updatedQualityColData = [...colData];
                        }
                        setValue('quality_check', updatedQualityColData);
                        break;
                    default:
                        // handle or ignore unknown columns as needed
                        break;
                }
            } else if (module == 'Raw Material') {
                switch (col) {
                    case 'Item ID':
                        setValue('item_id', colData);
                        break;
                    case 'Item Name':
                        setValue('item_name', colData);
                        break;
                    case 'Item Category':
                        setValue('item_category', colData);
                        break;
                    case 'Item Size':
                        setValue('item_size', colData);
                        break;
                    // case 'HSN Code':
                    //     setValue('hsn_code', colData);
                    //     break;
                    case 'HSN Code':
                        const hsnId = hsnList?.find(
                            hsn =>
                                String(hsn?.label)?.toLowerCase() == String(colData)?.toLowerCase()
                        )?.value;
                        setValue('hsn_code', hsnId?.toString());
                        break;
                    case 'Item UOM':
                        setValue('item_uom', colData);
                        break;
                    case 'Form':
                        setValue('form', colData);
                        break;
                    case 'Grade':
                        setValue('grade', colData);
                        break;
                    case 'Alternative Grade':
                        setValue('alternative_grade', colData);
                        break;
                    case 'Quality Check':
                        setValue('quality_check', colData);
                        break;
                    case 'Approved Vendors':
                        let updatedVendorColData = [];
                        if (typeof colData == 'string') {
                            updatedVendorColData.push(...colData.split(','));
                        } else {
                            updatedVendorColData = [...colData];
                        }
                        setValue('approved_vendors', updatedVendorColData);
                        break;
                    case 'Description':
                        setValue('description', colData);
                        break;
                    case 'Minimum Order Quantity':
                        setValue('minimum_order_quantity', colData);
                        break;
                    case 'Reorder Level':
                        setValue('safety_stock_level', colData);
                        break;
                    case 'Lead Time':
                        setValue('lead_time', colData);
                        break;
                    case 'Lead Time Unit':
                        setValue('lead_time_unit', colData);
                        break;
                    case 'Store':
                        const storeId = storeList?.find(
                            st => st?.label?.toLowerCase() == colData?.toLowerCase()
                        )?.value;
                        setValue('store_name', storeId?.toString());
                        break;
                    case 'Rack':
                        setValue('sub_store', colData);
                        break;
                    case 'Min Capacity':
                        setValue('min_capacity', colData);
                        break;
                    case 'Max Capacity':
                        setValue('max_capacity', colData);
                        break;
                    default:
                        break;
                }
            } else if (module == 'BOP' || module == 'Consumables') {
                switch (col) {
                    case 'Item ID':
                        setValue('item_id', colData);
                        break;
                    case 'Item Name':
                        setValue('item_name', colData);
                        break;
                    case 'Item Category':
                        setValue('item_category', colData);
                        break;
                    case 'HSN Code':
                        const hsnId = hsnList?.find(
                            hsn =>
                                String(hsn?.label)?.toLowerCase() == String(colData)?.toLowerCase()
                        )?.value;
                        setValue('hsn_code', hsnId?.toString());
                        break;
                    case 'Item UOM':
                        setValue('item_uom', colData);
                        break;
                    case 'Form':
                        setValue('form', colData);
                        break;
                    case 'Grade':
                        setValue('grade', colData);
                        break;
                    case 'Alternative Grade':
                        setValue('alternative_grade', colData);
                        break;
                    case 'Quality Check':
                        setValue('quality_check', colData);
                        break;
                    case 'Approved Vendors':
                        let updatedVendorColData = [];
                        if (typeof colData == 'string') {
                            updatedVendorColData.push(...colData.split(','));
                        } else {
                            updatedVendorColData = [...colData];
                        }
                        setValue('approved_vendors', updatedVendorColData);
                        break;
                    case 'Description':
                        setValue('description', colData);
                        break;
                    case 'Minimum Order Quantity':
                        setValue('minimum_order_quantity', colData);
                        break;
                    case 'Reorder Level':
                        setValue('safety_stock_level', colData);
                        break;
                    case 'Lead Time':
                        setValue('lead_time', colData);
                        break;
                    case 'Store':
                        const storeId = storeList?.find(
                            st => st?.label?.toLowerCase() == colData?.toLowerCase()
                        )?.value;
                        setValue('store_name', storeId?.toString());
                        break;
                    case 'Rack':
                        setValue('sub_store', colData);
                        break;
                    case 'Min Capacity':
                        setValue('min_capacity', colData);
                        break;
                    case 'Max Capacity':
                        setValue('max_capacity', colData);
                        break;
                    default:
                        break;
                }
            } else if (module == 'WIP') {
            } else if (module == 'Assembly Line') {
                switch (col) {
                    case 'List Name':
                        setValue('list_name', colData);
                        break;
                    case 'Process':
                        setValue('process', colData);
                        break;
                    case 'Machine ID':
                        // Get the selected tool for this row to validate machine selection
                        const currentRowTool = row?.['Tool Used'];
                        const selectedTool = getToolInfoFromValue(currentRowTool);

                        if (selectedTool && selectedTool.associated_machines) {
                            // Find machine from the machinesList
                            const machineFromAssembly = machinesList?.find(
                                machine =>
                                    machine.label === colData ||
                                    machine.machine_name === colData ||
                                    machine.machineID === colData ||
                                    machine.value === colData
                            );

                            if (machineFromAssembly) {
                                const machineId = parseInt(
                                    machineFromAssembly.value || machineFromAssembly.id
                                );

                                // Check if this machine is associated with the selected tool
                                if (selectedTool.associated_machines.includes(machineId)) {
                                    setValue(
                                        'machine_id',
                                        machineFromAssembly.value || machineFromAssembly.id
                                    );
                                } else {
                                    // Machine not associated with selected tool - still set the value for validation error
                                    setValue('machine_id', colData);
                                }
                            } else {
                                setValue('machine_id', colData);
                            }
                        } else {
                            // No tool selected or tool has no associated machines
                            setValue('machine_id', colData);
                        }
                        break;
                    case 'Tool Used':
                        // When tool changes, clear the machine selection
                        const toolFromAssembly = assemblyToolList?.find(
                            tool =>
                                tool.toolID === colData ||
                                tool.tool_name === colData ||
                                tool.id.toString() === colData
                        );
                        setValue(
                            'tool_used',
                            toolFromAssembly ? toolFromAssembly.id.toString() : colData
                        );

                        // Clear machine selection when tool changes
                        setValue('machine_id', '');

                        // Also clear machine from updatedFileData to ensure UI consistency
                        setUpdatedFileData(prev => {
                            const updatedArray = [...prev];
                            updatedArray[rowIndex] = {
                                ...updatedArray[rowIndex],
                                ['Machine ID']: '', // Clear machine selection
                            };
                            return updatedArray;
                        });
                        break;
                    default:
                        break;
                }
            } else if (module == 'Vendor') {
                switch (col) {
                    case 'Vendor Name':
                        setValue('vendor_name', colData);
                        break;
                    case 'Vendor Code':
                        setValue('vendor_code', colData);
                        break;
                    case 'Vendor Category':
                        setValue('industry_type', colData);
                        break;
                    case 'Vendor Sub Category':
                        setValue('vendor_subcategory', colData);
                        break;
                    case 'PAN Number':
                        setValue('pan_no', colData);
                        break;
                    case 'Distance':
                        setValue('distance', colData);
                        break;
                    case 'Distance Unit':
                        setValue('distance_unit', colData);
                        break;
                    case 'About':
                        setValue('about', colData);
                        break;
                    case 'Primary Street Address':
                        setValue('primary_street_address', colData);
                        break;
                    case 'Primary City':
                        setValue('primary_city', colData);
                        break;
                    case 'Primary State / Province':
                        setValue('primary_state', colData);
                        break;
                    case 'Primary Postal Code':
                        setValue('primary_postal_code', colData);
                        break;
                    case 'Primary Country':
                        setValue('primary_country', colData);
                        break;
                    case 'Billing Street Address':
                        setValue('billing_street_address', colData);
                        break;
                    case 'Billing City':
                        setValue('billing_city', colData);
                        break;
                    case 'Billing State / Province':
                        setValue('billing_state', colData);
                        break;
                    case 'Billing Postal Code':
                        setValue('billing_postal_code', colData);
                        break;
                    case 'Billing Country':
                        setValue('billing_country', colData);
                        break;
                    case 'Primary Contact Name':
                        setValue('primary_contact_name', colData);
                        break;
                    case 'Primary Contact Email':
                        setValue('primary_contact_email', colData);
                        break;
                    case 'Primary Contact Phone':
                        setValue('primary_contact_phone', colData);
                        break;
                    case 'Primary Contact Position':
                        setValue('primary_contact_position', colData);
                        break;
                    case 'Billing Contact Name':
                        setValue('billing_contact_name', colData);
                        break;
                    case 'Billing Contact Email':
                        setValue('billing_contact_email', colData);
                        break;
                    case 'Billing Contact Phone':
                        setValue('billing_contact_phone', colData);
                        break;
                    case 'Billing Contact Position':
                        setValue('billing_contact_position', colData);
                        break;
                    case 'Account Number':
                        setValue('account_number', colData);
                        break;
                    case 'Bank Name':
                        setValue('bank_name', colData);
                        break;
                    case 'Branch':
                        setValue('branch', colData);
                        break;
                    case 'IFSC Code':
                        setValue('ifsc_code', colData);
                        break;
                    case 'Registration Number':
                        setValue('registration_no', colData);
                        break;
                    case 'GST Number':
                        setValue('gst_number', colData);
                        break;
                    case 'Domain Name':
                        setValue('domain_name', colData);
                        break;
                    case 'Delivery Rating':
                        setValue('vendor_performance_rating', colData);
                        break;
                    case 'Quality Rating':
                        setValue('quality_rating', colData);
                        break;
                    default:
                        break;
                }
            } else if (module == 'HSN') {
                switch (col) {
                    case 'HSN Code':
                        setValue('hsn_unit', colData);
                        break;
                    case 'Commodity':
                        setValue('description', colData);
                        break;
                    case 'Domestic IGST Rate (%)':
                        setValue('domestic_igst_rate', colData);
                        break;
                    case 'Domestic CGST Rate (%)':
                        setValue('domestic_cgst_rate', colData);
                        break;
                    case 'Domestic SGST Rate (%)':
                        setValue('domestic_sgst_rate', colData);
                        break;
                    case 'Domestic CESS Rate (%)':
                        setValue('domestic_cess_rate', colData);
                        break;
                    case 'Deemed IGST Rate (%)':
                        setValue('domestic_igst_rate', colData);
                        break;
                    case 'Deemed CGST Rate (%)':
                        setValue('domestic_cgst_rate', colData);
                        break;
                    case 'Deemed SGST Rate (%)':
                        setValue('domestic_sgst_rate', colData);
                        break;
                    case 'Deemed CESS Rate (%)':
                        setValue('domestic_cess_rate', colData);
                        break;
                    default:
                        break;
                }
            }
        } else {
            console.error('Cell element not found');
        }
    };

    const handleShowFindAndReplaceModal = () => {
        setSelectedCell({ rowIndex: null, colIndex: null });
        setUpdatedFileData([]);
        setShowFindAndReplaceModal(!showFindAndReplaceModal);
    };

    const handleCloseFindReplaceModal = () => {
        setShowFindAndReplaceModal(false);
        setFindTerm(null);
        setHighlightFindTerm(null);
        setReplaceTerm(null);
        setSelectedColumn(null);
    };

    const invalidateModuleQueries = useCallback(
        moduleName => {
            switch (moduleName) {
                case 'Machinery':
                    queryClient.invalidateQueries(['machinery']);
                    break;
                case 'Tool':
                    queryClient.invalidateQueries(['tools']);
                    break;
                case 'Process':
                    queryClient.invalidateQueries(['process']);
                    break;
                case 'Raw Material':
                case 'BOP':
                case 'Consumables':
                    queryClient.invalidateQueries(['itemMaster']);
                    break;
                case 'WIP':
                    queryClient.invalidateQueries(['itemMasterWIP']);
                    break;
                case 'Assembly Line':
                    queryClient.invalidateQueries(['assemblyLine']);
                    break;
                case 'Vendor':
                    queryClient.invalidateQueries(['vendorList']);
                    break;
                case 'HSN':
                    queryClient.invalidateQueries(['hsnList']);
                    break;
                case 'Products':
                    queryClient.invalidateQueries(['productList']);
                    break;
                case 'Customer':
                    queryClient.invalidateQueries(['customerList']);
                    break;
                case 'Employee':
                    queryClient.invalidateQueries(['userList']);
                    break;
                case 'Grade':
                    queryClient.invalidateQueries(['qcGradeList']);
                    break;
                case 'Work Skill':
                    queryClient.invalidateQueries(['workSkillList']);
                    break;
                case 'Department':
                    queryClient.invalidateQueries(['department']);
                    break;
                case 'Store':
                    queryClient.invalidateQueries(['store']);
                    break;
                default:
                    // fallback - invalidate generic list queries
                    queryClient.invalidateQueries();
            }
        },
        [queryClient]
    );

    const handleBulkUpload = () => {
        let allFilteredData = [];
        if (filteredInvalidData?.length) {
            allFilteredData = filteredInvalidData?.filter(
                item => !item?.isInvalid && isEmpty(item?.validationErrors)
            );
        }

        if (!filteredData?.length && !allFilteredData?.length) {
            setIsBulkListEmpty(true);
            toast.warning('At least one row must be added to proceed.');
            return;
        }

        const finalBulkUploadData = filteredData?.length ? filteredData : allFilteredData;
        const builder = BULK_BUILDERS[module];
        if (!builder) {
            toast.error(`Bulk upload is not configured for ${module}.`);
            return;
        }

        const { payload, endPoint } = builder({
            data: finalBulkUploadData,
            module,
            bulkUploadType,
            dependencies: {
                fieldTypes: FieldTypes,
                machinesList,
                toolsList,
                qualityList,
                qcGradeList,
                vendorList,
                hsnList,
                storeList,
                processList,
                assemblyToolList,
                productNamesList,
                packagingList,
                itemMasterNamesList,
                itemMasterWIPList,
                workSkillConfigList,
                clientList,
                userNamesList,
                departmentList,
                rolesList,
            },
        });

        setIsLoading(true);
        API.apiPost(endPoint, { payload: encodeData(payload) })
            .then(response => {
                if (response && response?.data?.success) {
                    setUploadedColumnsModal(false);
                    setShowColumnMapperModal(false);
                    setShowBulkUpload(false);
                    setIsLoading(false);
                    module == 'Vendor'
                        ? toast.success('Bulk vendor creation completed')
                        : toast.success(response?.data?.message);
                    handleCloseDrawer();
                    setIsBulkLoadingModalOpen(true);
                    if (setBulkListPagination) {
                        setBulkListPagination({ current: 1, pageSize: 5 });
                    }
                    setIsBulkUploadInitiated(false);
                    try {
                        invalidateModuleQueries(module);
                    } catch (error) {
                        console.error('Error invalidating module queries:', error);
                    }
                    setShowConfirmModal(true);
                } else {
                    handleErrorMessage(response?.data?.message || 'Bulk upload failed.');
                    setIsLoading(false);
                }
            })
            .catch(err => {
                handleErrorMessage(err);
                setIsLoading(false);
            });
    };

    // PERF: useCallback + no longer storing full dataset in paginatedData state
    const handleRowVisibility = useCallback(
        filterOption => {
            setSelectedCell({ rowIndex: null, colIndex: null });
            setUpdatedFileData([]);
            if (filterOption === 'invalid_rows') {
                setShowInvalidRows(true);
                setFilteredData(filteredInvalidData?.filter(row => row?.isInvalid) || []);
            } else {
                setShowInvalidRows(false);
                setFilteredData(filteredInvalidData || []);
            }
            setCurrentPage(1);
            setRowType(filterOption);
        },
        [filteredInvalidData]
    );

    const handleRemoveInvalidRows = () => {
        setOpenInvalidModel(true);
    };

    const handleReplaceAllConfirm = () => {
        handleFindReplace('replace');
        setOpenReplaceAllModal(false);
    };

    const handleConfirm = useCallback(() => {
        // PERF: useCallback, no longer manually managing paginatedData
        const validRows = filteredInvalidData?.filter(row => !row.isInvalid) || [];
        setMappedData(validRows);
        setFilteredData(validRows);
        setCurrentPage(1);
        setRowType(null);
        setShowInvalidRows(false);
        setOpenInvalidModel(false);
    }, [filteredInvalidData]);

    const handleCloseDetailModal = useCallback((rowIndex, colIndex) => {
        setSelectedCell({ rowIndex: null, colIndex: null });
        // setUpdatedFileData([]);
    }, []);

    const handleInvalidData = () => {
        const finalData = filteredData?.filter(row => row?.isInvalid);
        if (finalData?.length) {
            toast.warning('Please resolve or remove the invalid rows before proceeding.');
            return;
        } else {
            handleBulkUpload();
        }
    };

    const handleDetailUpdate = async (rowIndex, col, colIndex, id) => {
        setMappedData(prev => {
            const updatedArray = [...prev];
            updatedArray?.forEach(item => {
                if (item?.id == id) {
                    // Handle different modules
                    if (module === 'Tool' || module === 'Process') {
                        item[col] =
                            col === 'Associated Machines' || col === 'Machine Used'
                                ? fetchMachineLabel(item, id, rowIndex, col)
                                : col === 'Tool Used'
                                  ? fetchToolLabel(item, id, rowIndex, col)
                                  : col === 'Quality Check'
                                    ? fetchQualityLabel(item, id, rowIndex, col)
                                    : col === 'Tool Item'
                                      ? fetchToolItemLabel(item, id, rowIndex, col)
                                      : col === 'Tool Type'
                                        ? fetchToolTypeLabel(item, id, rowIndex, col)
                                        : col == 'Tool ID'
                                          ? bulkUploadType == 'maintenance'
                                              ? toolsList?.find(
                                                    tool =>
                                                        tool?.value ==
                                                        updatedFileData?.[rowIndex]?.[col]
                                                )?.tool_id || updatedFileData?.[rowIndex]?.[col]
                                              : updatedFileData?.[rowIndex]?.[col]
                                          : updatedFileData?.[rowIndex]?.[col];
                    } else if (
                        module === 'Raw Material' ||
                        module === 'BOP' ||
                        module === 'Consumables' ||
                        module === 'WIP'
                    ) {
                        item[col] =
                            col === 'Approved Vendors'
                                ? fetchVendorLabel(item, id, rowIndex, col)
                                : col === 'HSN Code'
                                  ? hsnList?.find(
                                        item =>
                                            item?.value == updatedFileData?.[rowIndex]?.[col] ||
                                            item?.label == updatedFileData?.[rowIndex]?.[col]
                                    )?.label || ''
                                  : col === 'Store'
                                    ? storeList?.find(
                                          item =>
                                              item?.value == updatedFileData?.[rowIndex]?.[col] ||
                                              item?.label == updatedFileData?.[rowIndex]?.[col]
                                      )?.label || ''
                                    : col === 'Grade'
                                      ? qcGradeList?.find(
                                            item =>
                                                item?.value == updatedFileData?.[rowIndex]?.[col] ||
                                                item?.label == updatedFileData?.[rowIndex]?.[col]
                                        )?.label || ''
                                      : updatedFileData?.[rowIndex]?.[col];
                    } else if (module === 'Assembly Line') {
                        item[col] =
                            col === 'Machine ID'
                                ? machinesList?.find(
                                      item => item?.value == updatedFileData?.[rowIndex]?.[col]
                                  )?.label || ''
                                : col === 'Tool Used'
                                  ? toolsList?.find(
                                        item => item?.value == updatedFileData?.[rowIndex]?.[col]
                                    )?.label || ''
                                  : col === 'Process'
                                    ? processList?.find(
                                          item => item?.value == updatedFileData?.[rowIndex]?.[col]
                                      )?.label || ''
                                    : updatedFileData?.[rowIndex]?.[col];
                    } else if (module === 'Vendor') {
                        item[col] =
                            col === 'Vendor Category'
                                ? FieldTypes?.vendorCategory?.find(
                                      cat =>
                                          cat.code === updatedFileData?.[rowIndex]?.[col] ||
                                          cat.label === updatedFileData?.[rowIndex]?.[col]
                                  )?.label || updatedFileData?.[rowIndex]?.[col]
                                : col === 'Vendor Sub Category'
                                  ? (() => {
                                        const categoryValue =
                                            item?.['Vendor Category'] || row?.['Vendor Category'];
                                        const categoryObj = FieldTypes?.vendorCategory?.find(
                                            cat =>
                                                cat.label?.toLowerCase() ===
                                                    categoryValue?.toLowerCase() ||
                                                cat.code?.toLowerCase() ===
                                                    categoryValue?.toLowerCase()
                                        );
                                        const subCat = categoryObj?.subs?.find(
                                            sub =>
                                                sub.code === updatedFileData?.[rowIndex]?.[col] ||
                                                sub.label === updatedFileData?.[rowIndex]?.[col]
                                        );
                                        return subCat?.label || updatedFileData?.[rowIndex]?.[col];
                                    })()
                                  : updatedFileData?.[rowIndex]?.[col];
                    } else if (module == 'Machinery') {
                        item[col] =
                            col == 'Check Type'
                                ? FieldTypes?.CheckType?.find(
                                      check => check?.value == updatedFileData?.[rowIndex]?.[col]
                                  )?.label || updatedFileData?.[rowIndex]?.[col]
                                : col == 'Responsible Person'
                                  ? FieldTypes?.responsiblePerson?.find(
                                        person =>
                                            person?.value == updatedFileData?.[rowIndex]?.[col]
                                    )?.label || updatedFileData?.[rowIndex]?.[col]
                                  : col == 'Machine ID'
                                    ? machinesList?.find(
                                          mch => mch?.value == updatedFileData?.[rowIndex]?.[col]
                                      )?.label || updatedFileData?.[rowIndex]?.[col]
                                    : updatedFileData?.[rowIndex]?.[col];
                    } else if (module == 'Products') {
                        item[col] =
                            col == 'Product ID' || col == 'Product Code'
                                ? bulkUploadType == 'customer' || bulkUploadType == 'component'
                                    ? productNamesList?.find(
                                          product =>
                                              product?.id == updatedFileData?.[rowIndex]?.[col]
                                      )?.product_code || updatedFileData?.[rowIndex]?.[col]
                                    : updatedFileData?.[rowIndex]?.[col]
                                : col == 'Packaging Standard'
                                  ? packagingList?.find(
                                        pack => pack?.id == updatedFileData?.[rowIndex]?.[col]
                                    )?.package_name || updatedFileData?.[rowIndex]?.[col]
                                  : col == 'Customer Name'
                                    ? clientList?.find(
                                          client => client?.id == updatedFileData?.[rowIndex]?.[col]
                                      )?.customer_name || updatedFileData?.[rowIndex]?.[col]
                                    : col == 'Work Skill'
                                      ? workSkillConfigList?.find(
                                            skill => skill?.id == updatedFileData?.[rowIndex]?.[col]
                                        )?.work_skill_name || updatedFileData?.[rowIndex]?.[col]
                                      : col == 'Skill Level'
                                        ? (() => {
                                              const workSkill = workSkillConfigList?.find(
                                                  item =>
                                                      item?.work_skill_name
                                                          ?.toLowerCase()
                                                          ?.trim() ==
                                                          updatedFileData?.[rowIndex]?.[
                                                              'Work Skill'
                                                          ]
                                                              ?.toString()
                                                              ?.toLowerCase()
                                                              ?.trim() ||
                                                      item?.id?.toString() ==
                                                          updatedFileData?.[rowIndex]?.[
                                                              'Work Skill'
                                                          ]
                                              );

                                              if (!workSkill) return null;

                                              // Combine levels + ids safely
                                              const combined = (workSkill?.skill_levels || []).map(
                                                  (level, i) => ({
                                                      level,
                                                      id: workSkill?.skill_level_ids?.[i],
                                                  })
                                              );

                                              const filtered = combined?.filter(
                                                  item =>
                                                      item.level != null && item.level != undefined
                                              );
                                              const matched = filtered?.find(
                                                  item =>
                                                      item?.id?.toString() ===
                                                      updatedFileData?.[rowIndex]?.[col]?.toString()
                                              );

                                              return matched ? matched?.level : null;
                                          })()
                                        : col == 'Item Name' || col == 'Item'
                                          ? (() => {
                                                const selectedId =
                                                    updatedFileData?.[rowIndex]?.[col];
                                                const category =
                                                    item?.['Input Item Category'] ??
                                                    updatedFileData?.[rowIndex]?.[
                                                        'Input Item Category'
                                                    ];

                                                const categoryLower = category
                                                    ?.toString()
                                                    ?.toLowerCase()
                                                    ?.trim();

                                                const selectedItem =
                                                    categoryLower == 'wip'
                                                        ? itemMasterWIPList?.find(
                                                              it => it?.id == selectedId
                                                          )
                                                        : itemMasterNamesList?.find(
                                                              it => it?.id == selectedId
                                                          );

                                                if (
                                                    String(category || '')
                                                        .trim()
                                                        .toLowerCase() === 'raw material'
                                                ) {
                                                    return (
                                                        selectedItem?.item_size ||
                                                        selectedItem?.item_name ||
                                                        selectedId
                                                    );
                                                }

                                                return selectedItem?.item_name || selectedId;
                                            })()
                                          : col === 'Scrap Store' || col === 'Store Name'
                                            ? storeList?.find(
                                                  item =>
                                                      item?.value ==
                                                          updatedFileData?.[rowIndex]?.[col] ||
                                                      item?.label ==
                                                          updatedFileData?.[rowIndex]?.[col]
                                              )?.label || ''
                                            : col === 'Tool Name'
                                              ? toolsList?.find(
                                                    item =>
                                                        item?.value ==
                                                            updatedFileData?.[rowIndex]?.[col] ||
                                                        item?.label ==
                                                            updatedFileData?.[rowIndex]?.[col]
                                                )?.label || ''
                                              : col === 'Output Name'
                                                ? (() => {
                                                      const outputCategory =
                                                          item?.['Output Category'] ??
                                                          updatedFileData?.[rowIndex]?.[
                                                              'Output Category'
                                                          ];

                                                      const categoryLower = outputCategory
                                                          ?.toString()
                                                          ?.toLowerCase()
                                                          ?.trim();

                                                      const selectedValue =
                                                          updatedFileData?.[rowIndex]?.[col];

                                                      if (categoryLower === 'wip') {
                                                          const selectedItem =
                                                              itemMasterWIPList?.find(
                                                                  it =>
                                                                      it?.id == selectedValue ||
                                                                      it?.item_name == selectedValue
                                                              );

                                                          return (
                                                              selectedItem?.item_name ||
                                                              selectedValue ||
                                                              ''
                                                          );
                                                      }

                                                      if (categoryLower === 'finished goods') {
                                                          const selectedProduct =
                                                              productNamesList?.find(
                                                                  it =>
                                                                      it?.id == selectedValue ||
                                                                      it?.product_name ==
                                                                          selectedValue
                                                              );

                                                          return (
                                                              selectedProduct?.product_name ||
                                                              selectedValue ||
                                                              ''
                                                          );
                                                      }

                                                      return selectedValue || '';
                                                  })()
                                                : updatedFileData?.[rowIndex]?.[col];
                    } else if (module == 'Grade') {
                        item[col] =
                            col == 'Unit'
                                ? FieldTypes?.gradeUnitList?.find(
                                      item =>
                                          item?.value == updatedFileData?.[rowIndex]?.[col] ||
                                          item?.label == updatedFileData?.[rowIndex]?.[col]
                                  )?.label || ''
                                : updatedFileData?.[rowIndex]?.[col];
                    } else if (module == 'Work Skill') {
                        item[col] = updatedFileData?.[rowIndex]?.[col];
                    } else if (module == 'Department') {
                        item[col] = updatedFileData?.[rowIndex]?.[col];
                    } else if (module == 'Store') {
                        item[col] =
                            col === 'Store Type'
                                ? FieldTypes?.storeTypeOptions?.find(
                                      o =>
                                          o?.value?.toLowerCase() ===
                                          updatedFileData?.[rowIndex]?.[col]
                                              ?.toString()
                                              ?.toLowerCase()
                                  )?.label || updatedFileData?.[rowIndex]?.[col]
                                : col === 'Unit of Measurement'
                                  ? FieldTypes?.storeUOMOptions?.find(
                                        o =>
                                            o?.value?.toLowerCase() ===
                                            updatedFileData?.[rowIndex]?.[col]
                                                ?.toString()
                                                ?.toLowerCase()
                                    )?.label || updatedFileData?.[rowIndex]?.[col]
                                  : col === 'Store Head Name'
                                    ? (() => {
                                          const val = updatedFileData?.[rowIndex]?.[col];
                                          const user = (userNamesList || []).find(
                                              u =>
                                                  String(u?.id) === String(val) ||
                                                  `${(u?.first_name || '').trim()} ${(u?.last_name || '').trim()}`
                                                      .trim()
                                                      .toLowerCase() ===
                                                      String(val || '').toLowerCase()
                                          );
                                          return user
                                              ? `${(user.first_name || '').trim()} ${(user.last_name || '').trim()}`.trim()
                                              : val;
                                      })()
                                    : updatedFileData?.[rowIndex]?.[col];
                    } else {
                        item[col] = updatedFileData?.[rowIndex]?.[col];
                    }
                }
            });
            return updatedArray;
        });
        setSelectedCell({ colIndex: null, rowIndex: null });
    };

    const fetchMachineLabel = (item, id, rowIndex, col) => {
        const machines = updatedFileData?.[rowIndex]?.[col];
        const updatedMachine = machines?.map(
            item => machinesList?.find(mch => mch?.value === item)?.label || item
        );
        return updatedMachine?.join(', ');
    };
    const fetchToolLabel = (item, id, rowIndex, col) => {
        const tools = updatedFileData?.[rowIndex]?.[col];
        const updatedTool = tools?.map(
            item => toolsList?.find(mch => mch?.value === item)?.label || item
        );
        return updatedTool?.join(', ');
    };
    const fetchToolItemLabel = (item, id, rowIndex, col) => {
        const toolItems = updatedFileData?.[rowIndex]?.[col];
        const updatedTool = toolItems?.map(
            item => FieldTypes?.toolItemOptions?.find(mch => mch?.value === item)?.label || item
        );
        return updatedTool?.join(', ');
    };
    const fetchToolTypeLabel = (item, id, rowIndex, col) => {
        const toolTypes = updatedFileData?.[rowIndex]?.[col];
        const updatedTool = toolTypes?.map(
            item => FieldTypes?.toolTypeOptions?.find(mch => mch?.value === item)?.label || item
        );
        return updatedTool?.join(', ');
    };
    const fetchQualityLabel = (item, id, rowIndex, col) => {
        const quality = updatedFileData?.[rowIndex]?.[col];
        const updatedQuality = quality?.map(
            item => qualityList?.find(mch => mch?.value === item)?.label || item
        );
        return updatedQuality?.join(', ');
    };
    const fetchVendorLabel = (item, id, rowIndex, col) => {
        const vendors = updatedFileData?.[rowIndex]?.[col];
        if (!vendors || !Array.isArray(vendors)) return '';
        const updatedVendors = vendors
            ?.map(vendorId => {
                const vendor = vendorList?.find(v => v?.value == vendorId);
                return vendor?.label || vendor?.vendor_name || vendorId;
            })
            ?.filter(Boolean);
        return updatedVendors?.join(', ');
    };
    const fetchStoreLabel = (item, id, rowIndex, col) => {
        const stores = updatedFileData?.[rowIndex]?.[col];
        if (!stores || !Array.isArray(stores)) return '';
        const updatedStores = stores
            ?.map(storeId => {
                const storeLabel =
                    storeList?.find(store => store?.value == storeId)?.label ||
                    storeList?.find(store => store?.value == storeId)?.store_name;
                return storeLabel;
            })
            .filter(Boolean);
        return updatedStores?.join(', ');
    };
    const fetchProcessLabel = (item, id, rowIndex, col) => {
        const processes = updatedFileData?.[rowIndex]?.[col];
        const updatedProcess = processes?.map(
            item => processList?.find(proc => proc?.id == item)?.label || item
        );
        return updatedProcess?.join(', ');
    };

    useEffect(() => {
        if (!mappedData) return;

        // PERF: Debounce validation — filterInvalidRows is O(n*m) and was running
        // synchronously on every keystroke, causing UI freeze with large datasets.
        const debounceTimer = setTimeout(() => {
            const invalidRows = filterInvalidRows(
                mappedData,
                module,
                FieldTypes,
                machinesList || [],
                toolsList || [],
                qualityList || [],
                qcGradeList || [],
                vendorList || [],
                hsnList || [],
                storeList || [],
                processList || [],
                assemblyToolList || [],
                bulkUploadType,
                productNamesList,
                packagingList,
                itemMasterNamesList,
                itemMasterWIPList,
                workSkillConfigList,
                clientList,
                mappedData,
                userNamesList,
                departmentList,
                rolesList,
                userData
            );

            setFilteredInvalidData(invalidRows);
            // PERF: Removed duplicate setUpdatedFileData (was called twice before)
            setUpdatedFileData(mappedData);
        }, 300);

        return () => clearTimeout(debounceTimer);
    }, [
        mappedData,
        module,
        bulkUploadType,
        machinesList,
        toolsList,
        qualityList,
        qcGradeList,
        vendorList,
        hsnList,
        storeList,
        processList,
        assemblyToolList,
        productNamesList,
        packagingList,
        itemMasterNamesList,
        itemMasterWIPList,
        workSkillConfigList,
        clientList,
        userNamesList,
        departmentList,
        rolesList,
    ]);

    function formatDate(dateString, column) {
        const date = new Date(dateString);
        if (
            module == 'Attendance' &&
            (column?.toLowerCase() == 'punch in' || column?.toLowerCase() == 'punch out')
        ) {
            const hours = String(date.getHours()).padStart(2, '0');
            const minutes = String(date.getMinutes()).padStart(2, '0');
            const seconds = String(date.getSeconds()).padStart(2, '0');

            return `${hours}:${minutes}:${seconds}`;
        } else {
            const day = String(date.getDate()).padStart(2, '0');
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const year = date.getFullYear();

            return `${day}-${month}-${year}`;
        }
    }

    const handleFileDataChange = (col, value, rowIndex) => {
        if (module == 'Machinery') {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];
                updatedArray[rowIndex] = {
                    ...updatedArray[rowIndex],
                    [col]:
                        col?.toLowerCase() == 'date of birth' ||
                        col?.toLowerCase() == 'joining date'
                            ? formatDate(value?.$d)
                            : value,
                };
                return updatedArray;
            });
        }
        if (module == 'Tool') {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];
                updatedArray[rowIndex] = {
                    ...updatedArray[rowIndex],
                    [col]:
                        col?.toLowerCase() == 'date of birth' ||
                        col?.toLowerCase() == 'joining date'
                            ? formatDate(value?.$d)
                            : value,
                };
                return updatedArray;
            });
        }
        if (module == 'Process') {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];
                updatedArray[rowIndex] = {
                    ...updatedArray[rowIndex],
                    [col]:
                        col?.toLowerCase() == 'date of birth' ||
                        col?.toLowerCase() == 'joining date'
                            ? formatDate(value?.$d)
                            : value,
                };
                return updatedArray;
            });
        }
        if (['Raw Material', 'BOP', 'Consumables', 'HSN', 'WIP'].includes(module)) {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];
                const currentRow = updatedArray[rowIndex] || {};

                // 🔹 Date handling only for Raw Material
                const finalValue =
                    module === 'Raw Material' &&
                    (col?.toLowerCase() === 'date of birth' ||
                        col?.toLowerCase() === 'joining date')
                        ? formatDate(value?.$d)
                        : value;

                // 🔹 Special handling for Store → clear Sub Store
                if (['Raw Material', 'BOP', 'Consumables'].includes(module) && col === 'Store') {
                    updatedArray[rowIndex] = {
                        ...currentRow,
                        [col]: finalValue,
                        ['Rack']: '',
                    };

                    setValue('sub_store', '');
                } else {
                    updatedArray[rowIndex] = {
                        ...currentRow,
                        [col]: finalValue,
                    };
                }

                return updatedArray;
            });
        }
        if (module == 'Assembly Line') {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];

                // Special handling for Tool Used - clear Machine ID when tool changes
                if (col === 'Tool Used') {
                    updatedArray[rowIndex] = {
                        ...updatedArray[rowIndex],
                        [col]: value,
                        ['Machine ID']: '', // Clear machine selection when tool changes
                    };

                    // Also clear the form value for machine
                    setValue('machine_id', '');
                } else {
                    updatedArray[rowIndex] = {
                        ...updatedArray[rowIndex],
                        [col]:
                            col?.toLowerCase() == 'date of birth' ||
                            col?.toLowerCase() == 'joining date'
                                ? formatDate(value?.$d)
                                : value,
                    };
                }

                return updatedArray;
            });
        }
        if (module == 'Vendor') {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];

                // Special handling for Vendor Category change
                if (col === 'Vendor Category') {
                    updatedArray[rowIndex] = {
                        ...updatedArray[rowIndex],
                        [col]: value,
                        ['Vendor Sub Category']: '', // Clear sub category when category changes
                    };

                    // Also clear the form value for sub category
                    setValue('vendor_subcategory', '');
                } else {
                    updatedArray[rowIndex] = {
                        ...updatedArray[rowIndex],
                        [col]: value,
                    };
                }

                return updatedArray;
            });
        }
        if (
            module == 'Products' ||
            module == 'Customer' ||
            module == 'Grade' ||
            module == 'Employee'
        ) {
            setUpdatedFileData(prev => {
                let updatedArray = [...prev];
                if (col == 'Item') {
                    updatedArray[rowIndex] = {
                        ...updatedArray[rowIndex],
                        [col]: value?.label ? value?.label : value,
                    };
                } else {
                    updatedArray[rowIndex] = {
                        ...updatedArray[rowIndex],
                        [col]: value,
                    };
                }
                return updatedArray;
            });
        }
        if (module == 'Work Skill') {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];
                updatedArray[rowIndex] = {
                    ...updatedArray[rowIndex],
                    [col]: value,
                };
                return updatedArray;
            });
        }
        if (module == 'Department') {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];
                updatedArray[rowIndex] = { ...updatedArray[rowIndex], [col]: value };
                return updatedArray;
            });
        }
        if (module == 'Store') {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];
                updatedArray[rowIndex] = { ...updatedArray[rowIndex], [col]: value };
                return updatedArray;
            });
        }
        if (module == 'Packaging') {
            setUpdatedFileData(prev => {
                const updatedArray = [...prev];
                updatedArray[rowIndex] = { ...updatedArray[rowIndex], [col]: value };
                return updatedArray;
            });
        }
    };

    const handleResetFilters = () => {
        setFindTerm('');
        setHighlightFindTerm(null);
        setReplaceTerm(null);
        setSelectedColumn(null);
        // PERF: No longer manually setting paginatedData - it's derived via useMemo
        setFilteredData([]);
        setCurrentPage(1);
        setSelectedCell({ rowIndex: null, colIndex: null });
    };

    const highlightErrorField = (col, row, item, isMultiple) => {
        if (isMultiple) {
            if (col == 'Machine Used' || col == 'Associated Machines' || col == 'Machine ID') {
                return item?.some(it => row?.validationErrors?.['Invalid Machine']?.includes(it));
            } else if (col == 'Tool Used') {
                return item?.some(it => row?.validationErrors?.['Invalid Tools']?.includes(it));
            } else if (col == 'Tool Item') {
                return item?.some(it =>
                    row?.validationErrors?.['Invalid Tool Items']?.includes(it)
                );
            } else if (col == 'Tool Type') {
                return item?.some(it =>
                    row?.validationErrors?.['Invalid Tool Types']?.includes(it)
                );
            } else if (col == 'Quality Check') {
                return item?.some(it => row?.validationErrors?.['Invalid QC']?.includes(it));
            } else if (col == 'Approved Vendors') {
                return item?.some(it => row?.validationErrors?.['Invalid Vendors']?.includes(it));
            }
        } else {
            if (col == 'Machine Used' || col == 'Associated Machines' || col == 'Machine ID') {
                return (
                    row?.validationErrors?.['Invalid Machine']?.includes(item?.[0]) ||
                    row?.validationErrors?.['Non-Associated Machine']?.includes(item?.[0])
                );
            } else if (col == 'Tool Used') {
                return row?.validationErrors?.['Invalid Tools']?.includes(item?.[0]);
            } else if (col == 'Tool Item') {
                return row?.validationErrors?.['Invalid Tool Items']?.includes(item?.[0]);
            } else if (col == 'Tool Type') {
                return row?.validationErrors?.['Invalid Tool Types']?.includes(item?.[0]);
            } else if (col == 'Quality Check') {
                return row?.validationErrors?.['Invalid QC']?.includes(item?.[0]);
            } else if (col == 'Approved Vendors') {
                return row?.validationErrors?.['Invalid Vendors']?.includes(item?.[0]);
            }
        }
        return false;
    };

    // PERF: Memoized — was called 4 times per render, recalculating each time
    const invalidRowsList = useMemo(
        () => filteredInvalidData?.filter(item => item?.isInvalid) || [],
        [filteredInvalidData]
    );

    const handleShowInvalidRows = data => {
        return data?.filter(item => item?.isInvalid) || [];
    };

    useEffect(() => {
        if (isBulkLoadingModalOpen) {
            const timerId = setTimeout(() => {
                setIsBulkLoadingModalOpen(false);
                setTimer(60);
                setSelectedValues([]);
            }, 60000);

            const countdownInterval = setInterval(() => {
                setTimer(prevTime => {
                    if (prevTime <= 1) {
                        clearInterval(countdownInterval);
                        return 0;
                    }
                    return prevTime - 1;
                });
            }, 1000);

            return () => {
                clearTimeout(timerId);
                clearInterval(countdownInterval);
            };
        }
    }, [isBulkLoadingModalOpen]);

    useEffect(() => {
        if (isBulkUploadInitiated) {
            setTimeout(() => {
                setIsBulkUploadInitiated(false);
            }, 5000);
        }
    }, [isBulkUploadInitiated]);

    return (
        <>
            <AlertModal
                isOpen={openInvalidModel || openReplaceAllModal || openDeleteRowModal}
                onClose={() => {
                    setOpenInvalidModel(false);
                    setOpenReplaceAllModal(false);
                    setOpenDeleteRowModal(false);
                    setDeleteRowIndex(null);
                }}
                onConfirm={
                    openInvalidModel
                        ? handleConfirm
                        : openReplaceAllModal
                          ? handleReplaceAllConfirm
                          : handleDeleteRowConfirm
                }
                deleteTitle={
                    openInvalidModel
                        ? 'Remove All Invalid Rows'
                        : openReplaceAllModal
                          ? 'Bulk Replace Confirmation'
                          : 'Confirm Deletion'
                }
                iconSrc={
                    openInvalidModel
                        ? '/images/logo/alertCircle.svg'
                        : openReplaceAllModal
                          ? '/images/logo/replaceIcon.svg'
                          : '/images/logo/deleteIcon.svg'
                }
                deleteDescription={
                    openInvalidModel
                        ? 'This will permanently delete every row that contains errors or missing data. Only valid records will be Created.'
                        : openReplaceAllModal
                          ? `This will overwrite the current data with new values for all selected records.`
                          : 'This action will permanently remove the selected data and cannot be undone.'
                }
                buttonName={
                    openInvalidModel ? 'Confirm' : openReplaceAllModal ? 'Replace All' : 'Delete'
                }
            />

            <SummaryModal
                isOpen={showConfirmModal}
                onClose={() => setShowConfirmModal(false)}
                summaryTitle={<div className="pt-2">Bulk Upload Summary</div>}
                summaryDescription={
                    <>
                        <ul className="flex list-disc flex-col gap-2 marker:text-xs">
                            <span className="mt-1 text-gray-500">
                                Out of 100 records processed:
                            </span>
                            <li className="ml-5 marker:text-green-500">
                                <span className="text-green-500">80 new records created</span>
                            </li>
                            <li className="ml-5 marker:text-red-500">
                                <span className="text-red-500">20 duplicate records</span>
                            </li>
                        </ul>
                    </>
                }
                icon={<CircleCheckBig color="#0e79b6" size={24} />}
            />

            <div>
                {uploadedColumnsModal && (
                    <Sheet open={uploadedColumnsModal} onOpenChange={handleCloseUploadedColumns}>
                        <SheetContent
                            side="right"
                            padding="default"
                            className="w-[80%] p-0"
                            sheetOverlayClassName="bg-transparent"
                        >
                            <SheetHeader className="">
                                <SheetTitle className="mt-[14px]">Verify Data</SheetTitle>
                            </SheetHeader>
                            <div className="mb-1 h-[calc(100vh-125px)] overflow-y-auto border-b px-4 pt-2">
                                <div
                                    ref={headerRef}
                                    className={`mt-2 flex items-center justify-between`}
                                >
                                    <div className="flex flex-wrap items-center gap-4">
                                        <ComboBox
                                            items={[
                                                { label: 'All Rows', value: 'all_rows' },
                                                {
                                                    label: 'All Invalid Rows',
                                                    value: 'invalid_rows',
                                                },
                                            ]}
                                            value={rowType || 'all_rows'}
                                            onValueChange={handleRowVisibility}
                                            onMouseDown={() => {
                                                setSelectedCell({ rowIndex: null, colIndex: null });
                                                setUpdatedFileData([]);
                                            }}
                                            placeholder="Select Row Type"
                                            dropdownClassName="text-xs"
                                            className={`focus-none h-8 w-[132px] rounded text-xs text-gray-800 outline-none`}
                                        />

                                        {showInvalidRows && (
                                            <button
                                                className={`h-8 rounded border border-gray-300 px-2 text-xs text-gray-800`}
                                                onClick={handleRemoveInvalidRows}
                                            >
                                                Remove all invalid rows
                                            </button>
                                        )}

                                        <div className="relative">
                                            <button
                                                className={`h-8 rounded-md border border-gray-300 px-3 text-xs text-gray-800`}
                                                onClick={handleShowFindAndReplaceModal}
                                            >
                                                Find and replace
                                            </button>
                                            {showFindAndReplaceModal && (
                                                <div
                                                    ref={findReplaceModalRef}
                                                    className={`absolute mt-4 flex flex-col gap-4 border border-gray-300 bg-white p-3 shadow ${styles.findAndReplace_modalContainer}`}
                                                >
                                                    <div className="flex flex-col gap-1">
                                                        <label className="text-xs text-gray-800">
                                                            Column Name
                                                        </label>
                                                        <SearchableDropdown
                                                            required
                                                            options={columns?.map(
                                                                (item, index) => ({
                                                                    value: item,
                                                                    label: item,
                                                                })
                                                            )}
                                                            value={selectedColumn || ''}
                                                            onChange={value =>
                                                                setSelectedColumn(value || null)
                                                            }
                                                            className="h-8 text-xs"
                                                            popupClassName="text-xs"
                                                            placeholder="Select Column"
                                                            searchPlaceholder="Search Column"
                                                            maxVisibleOptions={10}
                                                            maxDropdownHeight={400}
                                                        />
                                                    </div>

                                                    <div className="flex flex-col gap-1">
                                                        <label className="text-xs text-gray-800">
                                                            Find
                                                        </label>
                                                        <input
                                                            type="text"
                                                            placeholder="Find"
                                                            className={`focus-none h-8 rounded border border-gray-300 px-3 py-2 text-xs text-gray-800 outline-none ${styles.columnsFilterInput} commonWithoutThemeBtn`}
                                                            value={findTerm}
                                                            onChange={e => {
                                                                setFindTerm(e.target.value);
                                                            }}
                                                        />
                                                    </div>

                                                    <div className="flex flex-col gap-1">
                                                        <label className="text-xs text-gray-800">
                                                            Replace
                                                        </label>
                                                        <input
                                                            type="text"
                                                            placeholder="Replace with"
                                                            className="commonWithoutThemeBtn focus-none h-8 rounded border border-gray-300 px-3 py-2 text-xs text-gray-800 outline-none"
                                                            value={replaceTerm}
                                                            onChange={e =>
                                                                setReplaceTerm(e.target.value)
                                                            }
                                                        />
                                                    </div>

                                                    <div className="flex justify-between">
                                                        <button
                                                            className="rounded border border-gray-300 px-4 py-2 text-xs"
                                                            onClick={handleResetFilters}
                                                        >
                                                            Reset
                                                        </button>
                                                        <div className="flex gap-3">
                                                            <button
                                                                className="rounded border border-gray-300 px-4 py-2 text-xs"
                                                                onClick={
                                                                    handleCloseFindReplaceModal
                                                                }
                                                            >
                                                                Close
                                                            </button>
                                                            <button
                                                                className="rounded border border-gray-300 px-4 py-2 text-xs"
                                                                onClick={() =>
                                                                    handleFindReplace('find')
                                                                }
                                                            >
                                                                Find
                                                            </button>
                                                            <Button
                                                                className="rounded-sm text-xs"
                                                                onClick={() =>
                                                                    setOpenReplaceAllModal(true)
                                                                }
                                                                disabled={
                                                                    !replaceTerm ||
                                                                    replaceTerm.trim() === ''
                                                                }
                                                            >
                                                                Replace all
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex gap-4">
                                            {/* PERF: columnOptions is memoized, not rebuilt every render */}
                                            <ComboBox
                                                items={columnOptions}
                                                value={filterColumn || ''}
                                                onValueChange={val => {
                                                    // Close edit modal when changing filter column
                                                    setSelectedCell({
                                                        rowIndex: null,
                                                        colIndex: null,
                                                    });
                                                    setUpdatedFileData([]);
                                                    setFilterColumn(val || null);
                                                }}
                                                placeholder="All Columns"
                                                dropdownClassName="text-xs"
                                                className={`z-50 w-[160px] rounded text-xs text-gray-800 focus:outline-none`}
                                            />

                                            <div className="relative">
                                                <Input
                                                    type="text"
                                                    placeholder="Enter text..."
                                                    className={`focus-none h-8 w-48 rounded-md border border-gray-300 px-3 pr-7 text-xs outline-none`}
                                                    value={filterTerm}
                                                    onChange={e => {
                                                        // Close edit modal when typing in search
                                                        setSelectedCell({
                                                            rowIndex: null,
                                                            colIndex: null,
                                                        });
                                                        setUpdatedFileData([]);
                                                        setFilterTerm(e.target.value);
                                                    }}
                                                />
                                                <span
                                                    className={`absolute right-3 top-2 ${styles.fileHeadersInputSearchIcon}`}
                                                >
                                                    <IconSearch size={16} color="lightgray" />
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <h4 className="mb-0 text-xs">Verify Data</h4>
                                        <span className="rounded border border-gray-300 bg-white px-3 py-1.5 text-xs text-gray-800">
                                            {mappedData?.length} records
                                        </span>
                                    </div>
                                </div>

                                <div
                                    ref={findReplaceModalRef}
                                    className={`custom-table mt-1 overflow-hidden ${styles.bulkCard}`}
                                >
                                    <div
                                        className={`${styles.mapperTable_mainContainer} ${styles.uploadedFile_dataTable} mb-4 overflow-auto`}
                                    >
                                        <table
                                            className={`w-full text-sm ${styles.bulkUploadedColumn_table} ${pagination?.paginatedData?.length > 0 ? 'border' : ''}`}
                                        >
                                            <thead>
                                                <tr>
                                                    {columns
                                                        ?.filter(col => col?.toLowerCase() !== 'id')
                                                        ?.map((col, index) => (
                                                            <th
                                                                key={index}
                                                                className={`h-12 text-nowrap text-xs ${styles.uploadedColumns_tableHeader} ${col === 'Phone' ? styles.phone_header : ''}`}
                                                            >
                                                                {col}
                                                            </th>
                                                        ))}
                                                    <th
                                                        className={`${styles.uploadedColumns_tableHeader} text-center text-xs`}
                                                    >
                                                        Remove
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {pagination?.paginatedData?.length > 0 ? (
                                                    pagination?.paginatedData?.map(
                                                        (row, rowIndex) => {
                                                            const rowKey =
                                                                row?.[INTERNAL_BULK_ROW_ID] ||
                                                                row?.id ||
                                                                `row-${currentPage}-${rowIndex}`;
                                                            const sourceRowIndex =
                                                                mappedRowIndexById.get(
                                                                    String(rowKey)
                                                                ) ?? rowIndex;

                                                            return (
                                                                <tr
                                                                    key={rowKey}
                                                                    className={` ${showInvalidRows && row?.isInvalid ? 'bg-[#fdf2f4]' : 'bg-transparent'} `}
                                                                >
                                                                    {columns
                                                                        ?.filter(
                                                                            col =>
                                                                                col?.toLowerCase() !==
                                                                                'id'
                                                                        )
                                                                        ?.map((col, colIndex) => (
                                                                            <td
                                                                                key={`${rowKey}-${col}`}
                                                                                className={` cell-${sourceRowIndex}-${colIndex} relative ps-[16px] ${styles.uploadedColumns_tableData} ${showInvalidRows && row?.validationErrors?.[col] ? 'bg-[#f5c6ca]' : 'bg-transparent'} `}
                                                                            >
                                                                                <div
                                                                                    className={`flex w-full items-center`}
                                                                                >
                                                                                    <div className="w-full text-center text-sm">
                                                                                        {(() => {
                                                                                            const cellValue =
                                                                                                row?.[
                                                                                                    col
                                                                                                ];

                                                                                            if (
                                                                                                col ===
                                                                                                    'Machine Used' ||
                                                                                                (col ===
                                                                                                    'Tool Used' &&
                                                                                                    module !=
                                                                                                        'Assembly Line') ||
                                                                                                (col ===
                                                                                                    'Quality Check' &&
                                                                                                    module ==
                                                                                                        'Process') ||
                                                                                                col ===
                                                                                                    'Associated Machines' ||
                                                                                                col ===
                                                                                                    'Approved Vendors' ||
                                                                                                (col ===
                                                                                                    'Machine ID' &&
                                                                                                    module ===
                                                                                                        'Assembly Line' &&
                                                                                                    typeof cellValue ===
                                                                                                        'string' &&
                                                                                                    cellValue.includes(
                                                                                                        ','
                                                                                                    )) ||
                                                                                                (col ===
                                                                                                    'Tool Used' &&
                                                                                                    module ===
                                                                                                        'Assembly Line' &&
                                                                                                    typeof cellValue ===
                                                                                                        'string' &&
                                                                                                    cellValue.includes(
                                                                                                        ','
                                                                                                    ))
                                                                                            ) {
                                                                                                const items =
                                                                                                    typeof cellValue ===
                                                                                                    'string'
                                                                                                        ? cellValue
                                                                                                              .split(
                                                                                                                  ','
                                                                                                              )
                                                                                                              .map(
                                                                                                                  item =>
                                                                                                                      item.trim()
                                                                                                              )
                                                                                                        : [];

                                                                                                if (
                                                                                                    items.length >
                                                                                                    0
                                                                                                ) {
                                                                                                    const isInvalidItemPresent =
                                                                                                        items
                                                                                                            ?.slice(
                                                                                                                1
                                                                                                            ) // skip index 0
                                                                                                            .some(
                                                                                                                it =>
                                                                                                                    ((col ==
                                                                                                                        'Machine Used' ||
                                                                                                                        col ==
                                                                                                                            'Associated Machines') &&
                                                                                                                        row?.validationErrors?.[
                                                                                                                            'Invalid Machine'
                                                                                                                        ]?.includes(
                                                                                                                            it
                                                                                                                        )) ||
                                                                                                                    (col ==
                                                                                                                        'Tool Used' &&
                                                                                                                        row?.validationErrors?.[
                                                                                                                            'Invalid Tools'
                                                                                                                        ]?.includes(
                                                                                                                            it
                                                                                                                        )) ||
                                                                                                                    (col ==
                                                                                                                        'Tool Item' &&
                                                                                                                        row?.validationErrors?.[
                                                                                                                            'Invalid Tool Items'
                                                                                                                        ]?.includes(
                                                                                                                            it
                                                                                                                        )) ||
                                                                                                                    (col ==
                                                                                                                        'Tool Type' &&
                                                                                                                        row?.validationErrors?.[
                                                                                                                            'Invalid Tool Types'
                                                                                                                        ]?.includes(
                                                                                                                            it
                                                                                                                        )) ||
                                                                                                                    (col ==
                                                                                                                        'Quality Check' &&
                                                                                                                        row?.validationErrors?.[
                                                                                                                            'Invalid QC'
                                                                                                                        ]?.includes(
                                                                                                                            it
                                                                                                                        )) ||
                                                                                                                    (col ==
                                                                                                                        'Approved Vendors' &&
                                                                                                                        row?.validationErrors?.[
                                                                                                                            'Invalid Vendors'
                                                                                                                        ]?.includes(
                                                                                                                            it
                                                                                                                        ))
                                                                                                            );

                                                                                                    const isItemsPresent =
                                                                                                        items?.filter(
                                                                                                            it =>
                                                                                                                it?.trim()
                                                                                                        )
                                                                                                            ?.length >
                                                                                                        0;
                                                                                                    return (
                                                                                                        <div className="flex items-center gap-2 ps-[37px]">
                                                                                                            {/* First capsule */}
                                                                                                            {isItemsPresent ? (
                                                                                                                <span
                                                                                                                    className={`whitespace-nowrap rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-800 ${showInvalidRows && highlightErrorField(col, row, items, false) && 'border border-red-500 bg-transparent text-red-500'} ${showInvalidRows && row?.validationErrors?.[col] && 'border border-gray-500 bg-transparent'}`}
                                                                                                                >
                                                                                                                    {
                                                                                                                        items?.[0]
                                                                                                                    }
                                                                                                                </span>
                                                                                                            ) : (
                                                                                                                <div className="m-auto">
                                                                                                                    -
                                                                                                                </div>
                                                                                                            )}

                                                                                                            {/* Show +N if more items */}
                                                                                                            {items?.length >
                                                                                                                1 && (
                                                                                                                <CustomPopover
                                                                                                                    trigger={
                                                                                                                        <span
                                                                                                                            className={`cursor-pointer whitespace-nowrap rounded-full bg-gray-200 px-2 py-1 text-xs font-medium text-gray-700 ${
                                                                                                                                showInvalidRows &&
                                                                                                                                highlightErrorField(
                                                                                                                                    col,
                                                                                                                                    row,
                                                                                                                                    items,
                                                                                                                                    true
                                                                                                                                ) &&
                                                                                                                                isInvalidItemPresent
                                                                                                                                    ? 'border border-red-500 bg-transparent text-red-500'
                                                                                                                                    : 'border border-gray-500 bg-transparent'
                                                                                                                            } `}
                                                                                                                        >
                                                                                                                            +
                                                                                                                            {items.length -
                                                                                                                                1}
                                                                                                                        </span>
                                                                                                                    }
                                                                                                                    width="w-40"
                                                                                                                    height="max-h-60"
                                                                                                                >
                                                                                                                    {items
                                                                                                                        ?.slice(
                                                                                                                            1
                                                                                                                        )
                                                                                                                        ?.map(
                                                                                                                            (
                                                                                                                                item,
                                                                                                                                index
                                                                                                                            ) => {
                                                                                                                                const isInvalid =
                                                                                                                                    (showInvalidRows &&
                                                                                                                                        (row?.validationErrors?.[
                                                                                                                                            'Invalid Machine'
                                                                                                                                        ]?.includes(
                                                                                                                                            item
                                                                                                                                        ) ||
                                                                                                                                            row?.validationErrors?.[
                                                                                                                                                'Invalid Tools'
                                                                                                                                            ]?.includes(
                                                                                                                                                item
                                                                                                                                            ) ||
                                                                                                                                            row?.validationErrors?.[
                                                                                                                                                'Invalid Tool Items'
                                                                                                                                            ]?.includes(
                                                                                                                                                item
                                                                                                                                            ))) ||
                                                                                                                                    row?.validationErrors?.[
                                                                                                                                        'Invalid QC'
                                                                                                                                    ]?.includes(
                                                                                                                                        item
                                                                                                                                    ) ||
                                                                                                                                    row?.validationErrors?.[
                                                                                                                                        'Invalid Vendors'
                                                                                                                                    ]?.includes(
                                                                                                                                        item
                                                                                                                                    );

                                                                                                                                return (
                                                                                                                                    <div
                                                                                                                                        key={
                                                                                                                                            index
                                                                                                                                        }
                                                                                                                                        className={`flex items-center justify-between px-3 py-2 text-xs ${
                                                                                                                                            isInvalid
                                                                                                                                                ? 'bg-[#fdf2f4]'
                                                                                                                                                : 'hover:bg-gray-100'
                                                                                                                                        }`}
                                                                                                                                    >
                                                                                                                                        {
                                                                                                                                            item
                                                                                                                                        }
                                                                                                                                        {isInvalid && (
                                                                                                                                            <CircleAlert className="h-4 w-4 text-red-500" />
                                                                                                                                        )}
                                                                                                                                    </div>
                                                                                                                                );
                                                                                                                            }
                                                                                                                        )}
                                                                                                                </CustomPopover>
                                                                                                            )}
                                                                                                        </div>
                                                                                                    );
                                                                                                }
                                                                                                return '-';
                                                                                            } else if (
                                                                                                module ===
                                                                                                    'Assembly Line' &&
                                                                                                (col ===
                                                                                                    'Machine ID' ||
                                                                                                    col ===
                                                                                                        'Tool Used')
                                                                                            ) {
                                                                                                // Handle single values for Assembly Line Machine ID and Tool Used
                                                                                                if (
                                                                                                    cellValue &&
                                                                                                    showInvalidRows &&
                                                                                                    row
                                                                                                        ?.validationErrors?.[
                                                                                                        col
                                                                                                    ]
                                                                                                ) {
                                                                                                    return (
                                                                                                        <span className="text-xs">
                                                                                                            {cellValue.length >=
                                                                                                            15
                                                                                                                ? `${cellValue.substring(0, 15)}...`
                                                                                                                : cellValue}
                                                                                                        </span>
                                                                                                    );
                                                                                                } else if (
                                                                                                    cellValue
                                                                                                ) {
                                                                                                    const displayValue =
                                                                                                        cellValue.length >=
                                                                                                        15
                                                                                                            ? `${cellValue.substring(0, 15)}...`
                                                                                                            : cellValue;
                                                                                                    return (
                                                                                                        <span className="text-xs">
                                                                                                            {
                                                                                                                displayValue
                                                                                                            }
                                                                                                        </span>
                                                                                                    );
                                                                                                }
                                                                                                return '-';
                                                                                            }

                                                                                            // Default rendering - Convert to string for comparison
                                                                                            const cellValueStr =
                                                                                                String(
                                                                                                    cellValue ??
                                                                                                        ''
                                                                                                );
                                                                                            const lowerCell =
                                                                                                cellValueStr.toLowerCase();
                                                                                            const selectedValueStr =
                                                                                                String(
                                                                                                    row?.[
                                                                                                        selectedColumn
                                                                                                    ] ??
                                                                                                        ''
                                                                                                );
                                                                                            const lowerSelected =
                                                                                                selectedValueStr.toLowerCase();
                                                                                            const searchLc =
                                                                                                String(
                                                                                                    highlightFindTerm ??
                                                                                                        ''
                                                                                                ).toLowerCase();

                                                                                            if (
                                                                                                !selectedColumn &&
                                                                                                searchLc &&
                                                                                                lowerCell.includes(
                                                                                                    searchLc
                                                                                                )
                                                                                            ) {
                                                                                                return (
                                                                                                    <span className="text-xs">
                                                                                                        {highlightMatches(
                                                                                                            cellValueStr,
                                                                                                            highlightFindTerm
                                                                                                        )}
                                                                                                    </span>
                                                                                                );
                                                                                            }

                                                                                            if (
                                                                                                selectedColumn &&
                                                                                                cellValue ===
                                                                                                    row?.[
                                                                                                        selectedColumn
                                                                                                    ] &&
                                                                                                searchLc &&
                                                                                                lowerSelected.includes(
                                                                                                    searchLc
                                                                                                )
                                                                                            ) {
                                                                                                return (
                                                                                                    <span className="text-xs">
                                                                                                        {highlightMatches(
                                                                                                            selectedValueStr,
                                                                                                            highlightFindTerm
                                                                                                        )}
                                                                                                    </span>
                                                                                                );
                                                                                            }

                                                                                            if (
                                                                                                cellValue
                                                                                            ) {
                                                                                                const displayValue =
                                                                                                    cellValue.length >=
                                                                                                    15
                                                                                                        ? `${cellValue.substring(0, 15)}...`
                                                                                                        : cellValue;
                                                                                                return (
                                                                                                    <div className="text-xs">
                                                                                                        <TruncateTooltip
                                                                                                            text={
                                                                                                                cellValue
                                                                                                            }
                                                                                                            className="max-w-40"
                                                                                                        />
                                                                                                    </div>
                                                                                                );
                                                                                            }

                                                                                            // Fallback for empty or zero
                                                                                            return cellValue ===
                                                                                                '0' ||
                                                                                                cellValue ===
                                                                                                    0
                                                                                                ? 0
                                                                                                : '-';
                                                                                        })()}
                                                                                    </div>
                                                                                    {module ===
                                                                                        'Machinery' &&
                                                                                        bulkUploadType ==
                                                                                            'machine' &&
                                                                                        getMachineryFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields
                                                                                        )}
                                                                                    {((module ===
                                                                                        'Machinery' &&
                                                                                        bulkUploadType ==
                                                                                            'daily') ||
                                                                                        bulkUploadType ==
                                                                                            'preventive') &&
                                                                                        getMachineryChecksFieldItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields,
                                                                                            machinesList
                                                                                        )}
                                                                                    {module ===
                                                                                        'Tool' &&
                                                                                        bulkUploadType ==
                                                                                            'tool' &&
                                                                                        getToolFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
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
                                                                                        )}
                                                                                    {module ==
                                                                                        'Tool' &&
                                                                                        bulkUploadType ==
                                                                                            'maintenance' &&
                                                                                        getToolsMaintenanceFieldItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields,
                                                                                            toolsList
                                                                                        )}
                                                                                    {module ===
                                                                                        'Process' &&
                                                                                        getProcessFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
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
                                                                                        )}

                                                                                    {(module ===
                                                                                        'Raw Material' ||
                                                                                        module ===
                                                                                            'BOP' ||
                                                                                        module ===
                                                                                            'Consumables' ||
                                                                                        module ===
                                                                                            'WIP') &&
                                                                                        getItemFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields,
                                                                                            filteredInvalidData,
                                                                                            formattedVendorList,
                                                                                            formattedHsnList,
                                                                                            storeList ||
                                                                                                [],
                                                                                            qualityList ||
                                                                                                [],
                                                                                            qcGradeList ||
                                                                                                [],
                                                                                            rowType,
                                                                                            module
                                                                                        )}
                                                                                    {module ===
                                                                                        'Assembly Line' &&
                                                                                        getAssemblyLineFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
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
                                                                                        )}

                                                                                    {module ===
                                                                                        'Vendor' &&
                                                                                        getVendorFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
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
                                                                                        )}

                                                                                    {module ===
                                                                                        'HSN' &&
                                                                                        getHSNFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields
                                                                                        )}

                                                                                    {module ===
                                                                                        'Products' &&
                                                                                        bulkUploadType ==
                                                                                            'product' &&
                                                                                        getProductsFieldItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields,
                                                                                            storeList
                                                                                        )}

                                                                                    {module ==
                                                                                        'Products' &&
                                                                                        bulkUploadType ==
                                                                                            'customer' &&
                                                                                        getProductsCustomerFieldItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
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
                                                                                        )}

                                                                                    {module ==
                                                                                        'Products' &&
                                                                                        bulkUploadType ==
                                                                                            'component' &&
                                                                                        getProductsComponentFieldItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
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
                                                                                        )}

                                                                                    {module ==
                                                                                        'Customer' &&
                                                                                        getCustomersFieldItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields
                                                                                        )}

                                                                                    {module ===
                                                                                        'Grade' &&
                                                                                        getGradeFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields
                                                                                        )}
                                                                                    {module ===
                                                                                        'Employee' &&
                                                                                        getEmployeeFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields,
                                                                                            userNamesList ||
                                                                                                [],
                                                                                            departmentList ||
                                                                                                [],
                                                                                            rolesList ||
                                                                                                [],
                                                                                            tenantCode
                                                                                        )}
                                                                                    {module ===
                                                                                        'Work Skill' &&
                                                                                        getWorkSkillFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields
                                                                                        )}

                                                                                    {module ===
                                                                                        'Department' &&
                                                                                        getDepartmentFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields,
                                                                                            userNamesList ||
                                                                                                []
                                                                                        )}

                                                                                    {module ===
                                                                                        'Store' &&
                                                                                        getStoreFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields,
                                                                                            userNamesList ||
                                                                                                []
                                                                                        )}
                                                                                    {module ===
                                                                                        'Packaging' &&
                                                                                        getPackagingFieldsItem(
                                                                                            col,
                                                                                            sourceRowIndex,
                                                                                            colIndex,
                                                                                            row,
                                                                                            pagination
                                                                                                ?.paginatedData
                                                                                                ?.length -
                                                                                                1,
                                                                                            selectedCell,
                                                                                            dropdownRef,
                                                                                            bulkUploadForm,
                                                                                            updatedFileData,
                                                                                            handleDetailUpdate,
                                                                                            handleFileDataChange,
                                                                                            handleCloseDetailModal,
                                                                                            moduleFields,
                                                                                            storeList
                                                                                        )}

                                                                                    <span
                                                                                        className={`cursor-pointer pr-2 ${styles.editIconContainer}`}
                                                                                        onClick={e =>
                                                                                            handleCellClick(
                                                                                                e,
                                                                                                sourceRowIndex,
                                                                                                colIndex,
                                                                                                row?.[
                                                                                                    col
                                                                                                ],
                                                                                                col
                                                                                            )
                                                                                        }
                                                                                    >
                                                                                        <IconEdit
                                                                                            size={
                                                                                                14
                                                                                            }
                                                                                            color="gray"
                                                                                            style={{
                                                                                                marginBottom:
                                                                                                    '3px',
                                                                                            }}
                                                                                            className="ms-1"
                                                                                        />
                                                                                    </span>
                                                                                </div>
                                                                            </td>
                                                                        ))}
                                                                    <td
                                                                        className={`flex w-full items-center justify-center text-center ${styles.uploadedColumns_tableData}`}
                                                                    >
                                                                        <IconTrash
                                                                            size={14}
                                                                            color="red"
                                                                            className="cursor-pointer"
                                                                            onClick={() =>
                                                                                handleDeleteRow(
                                                                                    rowIndex
                                                                                )
                                                                            }
                                                                        />
                                                                    </td>
                                                                </tr>
                                                            );
                                                        }
                                                    )
                                                ) : (
                                                    <tr>
                                                        <td colSpan={columns.length}>
                                                            <div
                                                                className={`m-3 flex w-full items-center justify-center ${styles.noBulkDataContainer}`}
                                                            >
                                                                <EmptyState
                                                                    title={
                                                                        showInvalidRows
                                                                            ? 'No invalid records remaining'
                                                                            : 'No Data Found'
                                                                    }
                                                                />
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                        {/* {pagination?.paginatedData?.length <= 0 && (
                                        <div
                                            className={`m-3 flex w-full items-center justify-center ${styles.noBulkDataContainer}`}
                                        >
                                            <EmptyState />
                                        </div>
                                    )} */}
                                    </div>
                                </div>

                                {/* PERF: Page controls — only PAGE_SIZE rows rendered at a time.
                                    Navigate with Prev/Next instead of rendering all rows. */}
                                {totalPages > 1 && (
                                    <div className="flex items-center justify-between border-gray-200 text-xs text-gray-600">
                                        <span>
                                            Showing {(currentPage - 1) * PAGE_SIZE + 1}–
                                            {Math.min(currentPage * PAGE_SIZE, displayRows.length)}{' '}
                                            of {displayRows.length} rows
                                        </span>
                                        <div className="flex items-center space-x-2">
                                            <Button
                                                variant="outline"
                                                className="hidden h-8 w-8 p-0 lg:flex"
                                                onClick={() => setCurrentPage(1)}
                                                disabled={currentPage === 1}
                                            >
                                                <span className="sr-only">Go to first page</span>
                                                <DoubleArrowLeftIcon className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                variant="outline"
                                                className="h-8 w-8 p-0"
                                                onClick={() => setCurrentPage(p => p - 1)}
                                                disabled={currentPage === 1}
                                            >
                                                <span className="sr-only">Go to previous page</span>
                                                <ChevronLeftIcon className="h-4 w-4" />
                                            </Button>
                                            <div className="flex items-center gap-1 text-xs font-medium">
                                                Page {currentPage} of {totalPages}
                                            </div>
                                            <Button
                                                variant="outline"
                                                className="h-8 w-8 p-0"
                                                disabled={currentPage === totalPages}
                                                onClick={() => setCurrentPage(p => p + 1)}
                                            >
                                                <span className="sr-only">Go to next page</span>
                                                <ChevronRightIcon className="h-4 w-4" />
                                            </Button>
                                            <Button
                                                variant="outline"
                                                className="hidden h-8 w-8 p-0 lg:flex"
                                                onClick={() => setCurrentPage(totalPages)}
                                                disabled={currentPage === totalPages}
                                            >
                                                <span className="sr-only">Go to last page</span>
                                                <DoubleArrowRightIcon className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <SheetFooter className="pb-2">
                                <div
                                    className={`flex w-full items-center py-3 ${rowType == 'invalid_rows' && invalidRowsList?.length > 0 ? 'justify-between' : 'justify-end'}`}
                                >
                                    {rowType == 'invalid_rows' && invalidRowsList?.length > 0 ? (
                                        <TooltipProvider>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <div className="flex cursor-pointer items-center truncate ps-3 text-sm text-red-500">
                                                        <CircleAlert size={18} />
                                                        <span className="ps-1">
                                                            {/* PERF: invalidRowsList is memoized - was called 4x here */}
                                                            {invalidRowsList?.length}{' '}
                                                            {invalidRowsList?.length == 1
                                                                ? 'record'
                                                                : 'records'}{' '}
                                                            have errors — please review and correct
                                                            them.
                                                        </span>
                                                    </div>
                                                </TooltipTrigger>
                                                <TooltipContent className="max-h-[300px] max-w-sm overflow-auto bg-opacity-100 pb-2 shadow-md">
                                                    <div>
                                                        <p className="mb-1 py-2 pt-1 text-sm font-semibold">
                                                            Error logs
                                                        </p>
                                                        {invalidRowsList?.map((item, index) => (
                                                            <div
                                                                key={item.id || index}
                                                                className="mb-3 ps-1"
                                                            >
                                                                <span className="block font-semibold">
                                                                    Row {index + 1}
                                                                </span>

                                                                <ul className="list-disc space-y-1 pl-4">
                                                                    {Object.keys(
                                                                        item?.validationErrors || {}
                                                                    ).map(key => (
                                                                        <li key={key}>
                                                                            {
                                                                                item
                                                                                    ?.validationErrors?.[
                                                                                    key
                                                                                ]
                                                                            }
                                                                        </li>
                                                                    ))}
                                                                </ul>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    <TooltipArrow />
                                                </TooltipContent>
                                            </Tooltip>
                                        </TooltipProvider>
                                    ) : (
                                        <></>
                                    )}
                                    <div className="flex items-center pr-4">
                                        <Button
                                            variant="secondary"
                                            className="me-4 w-24 rounded-sm border border-gray-300 bg-white shadow-none"
                                            onClick={handleCloseUploadedColumns}
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            type="submit"
                                            className="w-24 rounded-sm"
                                            onClick={handleInvalidData}
                                            disabled={isLoading}
                                        >
                                            {isLoading ? 'Processing...' : 'Submit'}
                                        </Button>
                                    </div>
                                </div>
                            </SheetFooter>
                        </SheetContent>
                    </Sheet>
                )}
            </div>
        </>
    );
}

function highlightMatches(text, search) {
    if (!search) return <span className="text-xs">{text}</span>;

    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = String(text).split(regex);

    return parts.map((part, i) =>
        part.toLowerCase() === search.toLowerCase() ? (
            <span key={i} className="bg-yellow-300 text-xs">
                {part}
            </span>
        ) : (
            <span key={i} className="text-xs">
                {part}
            </span>
        )
    );
}
