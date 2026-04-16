import React, { useEffect, useState } from 'react';
import Papa from 'papaparse';
import dayjs from 'dayjs';
import { Sheet, SheetFooter, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import UploadedBulkColumnModal from '@/components/common/bulk-upload/uploaded-bulk-modal';
import { ComboBox } from '@/components/ui/comboBox';
import styles from '../../../styles/bulkUpload.module.scss';
import { handleErrorMessage } from '@/utils/common-functions';
import API from '@/helpers/api';
import SearchableDropdown from '@/components/ui/custom-dropdown';
import { getUserNamesList } from '@/stores/actions/user';
import { getDepartmentList } from '@/stores/actions/department';
import { getRolesList } from '@/stores/actions/roles';
import { useDispatch, useSelector } from 'react-redux';

export default function ColumnMapperModal({
    showColumnMapperModal,
    setShowColumnMapperModal,
    fileListBulkUpload,
    fileHeaders,
    fileJsonData,
    setShowBulkUpload,
    moduleFields,
    module,
    handleCloseDrawer,
    requiredFields,
    bulkUploadType,
}) {
    const [fileJosnData, setFileJosnData] = useState([]);
    const [uploadedColumnsModal, setUploadedColumnsModal] = useState(false);
    const [mapping, setMapping] = useState({});
    const [selectedValues, setSelectedValues] = useState([]);
    const [filterMappedData, setFilterMappedData] = useState([]);
    const [errors, setErrors] = useState({});
    const [errorColumns, setErrorColumns] = useState([]);
    const [machinesList, setMachinesList] = useState([]);
    const { userNamesList, userData } = useSelector(state => state.user);

    const { departmentList } = useSelector(state => state.department);
    const { rolesList } = useSelector(state => state.roles);

    const tenantCode = userData?.Tenant?.tenant_code;
    const dispatch = useDispatch();
    const [pagination, setPagination] = useState({
        current: 1,
        pageSize: 50,
        paginatedData: [],
    });

    const normalizeString = str =>
        str
            ?.toLowerCase()
            ?.replace(/[\s_-]/g, '')
            ?.trim();

    // useEffect(() => {
    //     if (moduleFields?.length) {
    //         moduleFields?.forEach(item => {
    //             setMapping(prev => ({
    //                 ...prev,
    //                 [item?.label]: 'Select a column',
    //             }));
    //         });
    //     }
    // }, [fileHeaders]);

    // --- Smart Auto-Mapping ---
    // Common aliases: template field word → file header words that should match
    const ALIASES = {
        uom: ['unit', 'measurement'],
        unit: ['uom'],
        hsn: ['hsncode', 'hsnunit', 'hsn/sac'],
        qty: ['quantity'],
        quantity: ['qty'],
        no: ['number', 'num'],
        number: ['no', 'num'],
        num: ['no', 'number'],
        id: ['code', 'identifier'],
        code: ['id'],
        amt: ['amount'],
        amount: ['amt'],
        desc: ['description'],
        description: ['desc'],
        cat: ['category'],
        category: ['cat'],
        ph: ['phone'],
        phone: ['ph', 'mobile', 'contact'],
        mobile: ['phone', 'contact'],
        email: ['emailid', 'mail'],
        addr: ['address'],
        address: ['addr'],
        dt: ['date'],
        date: ['dt'],
        org: ['organization', 'organisation'],
        dept: ['department'],
        department: ['dept'],
        emp: ['employee'],
        employee: ['emp'],
    };

    /**
     * Score how well a template field matches a file header.
     * Higher score = better match. Returns 0 for no match.
     *
     * Priority tiers:
     *   100 — Exact normalized match           ("Store" ↔ "store")
     *    80 — One fully contains the other      ("Store" ↔ "Store Name")
     *    60 — Alias match                       ("HSN" ↔ "HSN Code")
     *  1-50 — Word-overlap ratio                ("Approved Vendors" ↔ "Vendor List")
     */
    const scoreMatch = (templateField, fileHeader) => {
        const normTemplate = normalizeString(templateField);
        const normHeader = normalizeString(fileHeader);

        if (!normTemplate || !normHeader) return 0;

        // Tier 1: Exact match after normalization
        if (normTemplate === normHeader) return 100;

        // Tier 2: One contains the other (e.g. "store" in "storename")
        if (normHeader.includes(normTemplate) || normTemplate.includes(normHeader)) return 80;

        // Tier 3: Alias match — check if any word in template has an alias match in header
        const templateWords = templateField
            ?.toLowerCase()
            ?.split(/[\s_-]+/)
            ?.filter(Boolean);
        const headerWords = fileHeader
            ?.toLowerCase()
            ?.split(/[\s_-]+/)
            ?.filter(Boolean);

        for (const tw of templateWords) {
            const aliasList = ALIASES?.[tw];
            if (aliasList) {
                for (const hw of headerWords) {
                    if (aliasList?.includes(hw)) return 60;
                }
            }
        }

        // Tier 4: Word overlap ratio (Jaccard-like)
        const templateSet = new Set(templateWords);
        const headerSet = new Set(headerWords);
        let overlap = 0;
        for (const word of templateSet) {
            if (headerSet.has(word)) overlap++;
        }
        const union = new Set([...templateSet, ...headerSet]).size;
        if (overlap > 0) return Math.round((overlap / union) * 50);

        return 0;
    };

    useEffect(() => {
        if (!moduleFields?.length || !fileHeaders?.length) return;

        const autoMapped = {};
        const selected = [];
        const usedHeaders = new Set();

        // Score all (field, header) pairs and sort by score descending
        const candidates = [];
        moduleFields.forEach(field => {
            const templateField = field?.value;
            fileHeaders?.forEach(header => {
                const score = scoreMatch(templateField, header);
                if (score > 0) {
                    candidates.push({ templateField, header, score });
                }
            });
        });

        // Sort highest score first — greedy assignment prevents duplicates
        candidates.sort((a, b) => b.score - a.score);

        const mappedFields = new Set();
        for (const { templateField, header, score } of candidates) {
            if (mappedFields.has(templateField) || usedHeaders.has(header)) continue;
            // Only accept if score is reasonably high (avoid weak word-overlap noise)
            if (score >= 20) {
                autoMapped[templateField] = header;
                selected.push(header);
                mappedFields.add(templateField);
                usedHeaders.add(header);
            }
        }

        // Fill unmapped fields with placeholder
        moduleFields.forEach(field => {
            if (!autoMapped[field?.value]) {
                autoMapped[field?.value] = 'Select a column';
            }
        });

        setMapping(autoMapped);
        setSelectedValues(selected);
    }, [fileHeaders, moduleFields]);

    useEffect(() => {
        if (fileListBulkUpload?.length) {
            handleCSVtoJSON(fileListBulkUpload[0]);
        }
    }, [fileListBulkUpload]);

    useEffect(() => {
        const errorColumns = Object.keys(errors) || [];
        setErrorColumns(errorColumns);
    }, [errors]);

    const handleCSVtoJSON = file => {
        const fileToRead = file.originFileObj || file;

        if (fileToRead instanceof Blob) {
            const reader = new FileReader();
            reader.onload = function (event) {
                const csvData = event.target.result;
                Papa.parse(csvData, {
                    header: true,
                    complete: function (results) {
                        setFileJosnData(results.data);
                    },
                    error: function (error) {
                        console.error('Parsing Error: ', error);
                    },
                });
            };

            // Read the file as text
            reader.readAsText(fileToRead);
        } else {
            console.error('The file is not of type Blob or File.');
        }
    };

    const closeBulkModal = () => {
        setShowColumnMapperModal(false);
        setSelectedValues([]);
        setErrors({});
    };

    const validateMappingFields = data => {
        const newErrors = {};
        Object.entries(mapping)?.forEach(([field, value]) => {
            if (requiredFields?.includes(field) && (value == 'Select a column' || value == '')) {
                newErrors[field] = `${field} field is required!`;
            }
        });

        // If errors exist, set them; otherwise, clear errors
        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return false;
        }
        setErrors({}); // Clear errors
        return true;
    };

    const formatExcelDate = value => {
        if (!value) return value;

        if (typeof value === 'number') {
            const excelDate = dayjs('1899-12-30').add(value, 'days');
            return excelDate.isValid() ? excelDate.format('DD-MM-YYYY') : value;
        }

        if (typeof value === 'string') {
            const dateFormats = [
                'DD/MM/YYYY',
                'D/MM/YYYY',
                'DD-MM-YYYY',
                'D-MM-YYYY',
                'DD MMM YYYY',
                'D MMM YYYY',
                'YYYY-MM-DD',
                'DD/M/YYYY',
                'D/M/YYYY',
                'MM/DD/YYYY',
                'M/DD/YYYY',
                'MM-DD-YYYY',
                'M-DD-YYYY',
                'YYYY-MM-DD',
                'MM/DD/YY',
                'M/DD/YY',
                'MM-DD-YY',
                'M-DD-YY',
                'D.MM.YYYY',
            ];

            for (const format of dateFormats) {
                const parsed = dayjs(value, format, true);
                if (parsed.isValid()) {
                    return parsed.format('DD-MM-YYYY');
                }
            }

            const fallbackDate = new Date(value);
            if (!isNaN(fallbackDate)) {
                return dayjs(fallbackDate).format('DD-MM-YYYY');
            }
        }

        return value;
    };

    const convertExcelTimeToHHMM = decimalTime => {
        if (typeof decimalTime === 'number' && decimalTime < 1) {
            const totalMinutes = Math.round(decimalTime * 24 * 60);
            const hours = Math.floor(totalMinutes / 60);
            const minutes = totalMinutes % 60;
            return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
        }
        if (decimalTime instanceof Date) {
            const hours = decimalTime.getHours();
            const minutes = decimalTime.getMinutes();
            return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
        }
        return decimalTime;
    };

    const fetchMachineList = async () => {
        try {
            const response = await API.apiGet('getMachineryListName');
            if (response.data && response.data.success === true) {
                let data = response?.data?.data;
                data = data?.map(item => ({
                    label: item.machineID,
                    value: item.id.toString(),
                    machine_hour_rate: item.machine_hour_rate,
                }));
                setMachinesList(data);
            }
        } catch (err) {
            handleErrorMessage(err);
        }
    };

    useEffect(() => {
        if (!showColumnMapperModal && module !== 'Machinery') return;
        fetchMachineList();
        dispatch(getUserNamesList({}));
        if (module === 'Employee') {
            dispatch(getDepartmentList({ limit: 50, offset: 0 }));
            dispatch(getRolesList({ limit: 50, offset: 0 }));
        }
    }, [showColumnMapperModal]);

    const handleShowUploadedColumns = () => {
        const data = fileJsonData?.map(row => {
            let filteredRow = {};

            moduleFields?.forEach(header => {
                if (
                    mapping?.[header?.value] &&
                    (mapping[header?.value] !== 'Select a column' || mapping[header?.value] == '')
                ) {
                    const mappedKey = mapping[header?.value];
                    if (row?.[mappedKey] !== undefined) {
                        filteredRow[header?.value] = row?.[mappedKey];
                    }
                }
            });

            return filteredRow;
        });

        if (!validateMappingFields(data)) {
            return;
        }

        const formattedJsonData = data?.map((row, index) => {
            return {
                ...row,
                id: index + 1,
            };
        });

        setFilterMappedData(formattedJsonData);
        setUploadedColumnsModal(true);
    };

    const handleFileHeaderMapping = (value, item) => {
        const updatedMapping = {
            ...mapping,
            [item]: value,
        };
        setMapping(updatedMapping);
        const filteredMapping = Object.fromEntries(
            Object.entries(updatedMapping).filter(([key, val]) => val !== 'Select a column')
        );
        const newSelectedValues = Object.values({
            ...updatedMapping,
            [item]: value,
        });
        setSelectedValues(newSelectedValues);
        const filteredErrorState = Object.entries(errors)?.reduce((acc, [key, value]) => {
            if (key !== item) {
                acc[key] = value;
            }
            return acc;
        }, {});
        setErrors(filteredErrorState);
    };

    const handleValidationErrorMsg = () => {
        const keys = Object?.keys(errors);
        const message = `${keys.slice(0, -1).join(', ')} ${keys?.length > 1 ? 'and' : ''} ${keys.slice(-1)} ${keys?.length > 1 ? 'fields are' : 'field is'} mandatory.`;
        return message;
    };

    return (
        <>
            {showColumnMapperModal && (
                <Sheet open={showColumnMapperModal} onOpenChange={closeBulkModal}>
                    <SheetContent side="right" padding="default" className="w-[65%] p-0">
                        <SheetHeader>
                            <SheetTitle className="mt-[14px] text-black">Map Columns</SheetTitle>
                        </SheetHeader>
                        <div className="h-[calc(100vh-120px)] overflow-y-auto px-8 py-2 pb-3">
                            <div
                                className={`flex w-full items-center justify-between ${styles.mapperTable_mainContainer}`}
                            >
                                <table className={`w-full ${styles.mapperTable}`}>
                                    <thead>
                                        <tr>
                                            <th
                                                className={`w-1/2 border-b border-gray-200 p-4 ${styles.templateFields}`}
                                            >
                                                Template fields
                                            </th>
                                            <th
                                                className={`w-1/2 border-b border-gray-200 p-4 ${styles.fileColumns}`}
                                            >
                                                Columns in your File
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {moduleFields?.map((item, index) => (
                                            <tr
                                                key={item?.value}
                                                className={`${moduleFields?.length - 1 === index ? styles.columnMapperLastRow : ''} border-b border-gray-200`}
                                            >
                                                <td
                                                    className={`p-4 text-sm ${
                                                        errorColumns?.includes(item?.value)
                                                            ? 'border-l-4 border-red-400 bg-red-50'
                                                            : mapping?.[item?.value] ===
                                                                'Select a column'
                                                              ? 'border-l-4 border-yellow-400 bg-yellow-50'
                                                              : ''
                                                    }`}
                                                >
                                                    {item?.value}
                                                </td>
                                                <td
                                                    className={`relative ${styles.mapperDropdown_container}`}
                                                >
                                                    <div className="relative mx-auto w-[95%]">
                                                        <SearchableDropdown
                                                            options={[
                                                                mapping?.[item?.value],
                                                                ...fileHeaders?.filter(
                                                                    header =>
                                                                        !selectedValues.includes(
                                                                            header
                                                                        ) ||
                                                                        header ===
                                                                            mapping?.[item?.value]
                                                                ),
                                                            ]
                                                                .filter(Boolean)
                                                                .filter(
                                                                    (v, i, arr) =>
                                                                        arr.indexOf(v) === i
                                                                )
                                                                .map(header => ({
                                                                    label: header,
                                                                    value: header,
                                                                }))}
                                                            value={mapping?.[item?.value]}
                                                            onChange={val =>
                                                                handleFileHeaderMapping(
                                                                    val,
                                                                    item?.value
                                                                )
                                                            }
                                                            placeholder="Select a column"
                                                            searchPlaceholder="Search column..."
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <SheetFooter className="flex items-end justify-between py-3 pr-8">
                            {Object?.keys(errors).length > 0 ? (
                                <div className="flex w-full justify-start pl-8">
                                    <span className="flex items-center text-xs text-red-500">
                                        {handleValidationErrorMsg()}
                                    </span>
                                </div>
                            ) : (
                                <div></div>
                            )}
                            <div className="flex items-center">
                                <Button
                                    variant="secondary"
                                    className="me-4 w-24 rounded-sm border border-gray-300 bg-white shadow-sm"
                                    onClick={closeBulkModal}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    className="w-24 rounded-sm"
                                    onClick={handleShowUploadedColumns}
                                >
                                    Submit
                                </Button>
                            </div>
                        </SheetFooter>
                    </SheetContent>
                </Sheet>
            )}
            {uploadedColumnsModal && (
                <UploadedBulkColumnModal
                    uploadedColumnsModal={uploadedColumnsModal}
                    setUploadedColumnsModal={setUploadedColumnsModal}
                    setShowColumnMapperModal={setShowColumnMapperModal}
                    styles={styles}
                    filterMappedData={filterMappedData}
                    setShowBulkUpload={setShowBulkUpload}
                    module={module}
                    setSelectedValues={setSelectedValues}
                    setBulkListPagination={setPagination}
                    handleCloseDrawer={handleCloseDrawer}
                    moduleFields={moduleFields}
                    showColumnMapperModal={showColumnMapperModal}
                    machinesList={machinesList}
                    setMachinesList={setMachinesList}
                    fetchMachineList={fetchMachineList}
                    bulkUploadType={bulkUploadType}
                    userNamesList={userNamesList}
                    departmentList={departmentList}
                    rolesList={rolesList}
                    tenantCode={tenantCode}
                />
            )}
        </>
    );
}
