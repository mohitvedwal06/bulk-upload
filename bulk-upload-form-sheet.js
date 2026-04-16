import React, { useEffect, useState } from 'react';
import { Sheet, SheetFooter, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Sun } from 'lucide-react';
import { Upload } from '@/components/ui/upload';
import { encodeData } from '@/helpers/auth';
import * as XLSX from 'xlsx';
import ColumnMapperModal from '@/components/common/bulk-upload/bulk-upload-column-mapper';
import { IconDownload } from '@tabler/icons-react';
import { useBulkUploadSheet } from '../../../hooks/use-bulk-upload-sheet';
import { toast } from 'sonner';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { handleErrorMessage } from '@/utils/common-functions';
import { dispatch } from '@/stores';
import { getMachineryListName } from '@/stores/actions/machinery';
import { useSelector } from 'react-redux';
import { getToolNameList } from '@/stores/actions/tools';
import { getProductNameList } from '@/stores/actions/product';

function normalizeBulkUploadDate(cellValue) {
    if (cellValue === undefined || cellValue === null || cellValue === '') return cellValue;

    if (typeof cellValue === 'number') {
        const parsedDate = XLSX.SSF.parse_date_code(cellValue);
        if (parsedDate) {
            return `${parsedDate.d.toString().padStart(2, '0')}-${parsedDate.m
                .toString()
                .padStart(2, '0')}-${parsedDate.y}`;
        }
        return cellValue;
    }

    if (typeof cellValue === 'string') {
        const trimmed = cellValue.trim();
        const supportedPatterns = [
            /^(\d{4})-(\d{2})-(\d{2})$/,
            /^(\d{2})-(\d{2})-(\d{4})$/,
            /^(\d{4})\/(\d{2})\/(\d{2})$/,
            /^(\d{2})\/(\d{2})\/(\d{4})$/,
        ];

        for (const pattern of supportedPatterns) {
            const match = trimmed.match(pattern);
            if (!match) continue;

            if (pattern === supportedPatterns[0] || pattern === supportedPatterns[2]) {
                const [, year, month, day] = match;
                return `${day}-${month}-${year}`;
            }

            const [, day, month, year] = match;
            return `${day}-${month}-${year}`;
        }
    }

    return cellValue;
}

export default function BulkUploadFormSheet({
    modules,
    formFields,
    requiredFields,
    bulkUploadType = undefined,
    setBulkUploadType = () => {},
}) {
    const bulkSheet = useBulkUploadSheet();
    const { machineryListName } = useSelector(state => state.machinery);
    const { toolNameList } = useSelector(state => state.tools);
    const { productNamesList } = useSelector(state => state.product);
    const [fileList, setFileList] = useState([]);
    const [fileListBulkUpload, setFileListBulkUpload] = useState([]);
    const [showColumnMapperModal, setShowColumnMapperModal] = useState(false);
    const [fileHeaders, setFileHeaders] = useState([]);
    const [fileJsonData, setFileJsonData] = useState([]);
    const [showBulkUpload, setShowBulkUpload] = useState(false);

    const handleCloseBulkModal = () => {
        bulkSheet.onClose();
        setFileListBulkUpload([]);
        setFileList([]);

        if (modules === 'Tool') {
            setBulkUploadType('tool');
        } else if (modules === 'Machinery') {
            setBulkUploadType('machine');
        } else if (modules === 'Products') {
            setBulkUploadType('product');
        }
    };

    const handleFileUplaod = async (files = [], type) => {
        try {
            if (!files?.length) return;

            const file = files[0];
            const reader = new FileReader();

            reader.onload = async e => {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });
                    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
                    const sheetData = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });

                    if (
                        !sheetData ||
                        sheetData.length === 0 ||
                        sheetData.every(row => row?.length === 0)
                    ) {
                        toast.error('The uploaded file is empty. Please upload a valid file.');
                        return;
                    }

                    const headers = sheetData[0];
                    const rows = sheetData.slice(1);

                    const jsonData = rows
                        .filter(row => row?.length > 0)
                        .map(row => {
                            const obj = {};
                            headers.forEach((header, index) => {
                                let cellValue = row[index] !== undefined ? row[index] : '';

                                if (header?.toLowerCase().includes('date')) {
                                    cellValue = normalizeBulkUploadDate(cellValue);
                                }

                                obj[header] = cellValue;
                            });
                            return obj;
                        });

                    const convertExcelTimeToHHMMSS = fraction => {
                        if (typeof fraction === 'number') {
                            const totalSeconds = Math.round(fraction * 24 * 60 * 60);
                            const hours = Math.floor(totalSeconds / 3600);
                            const minutes = Math.floor((totalSeconds % 3600) / 60);
                            const seconds = totalSeconds % 60;

                            return `${hours.toString().padStart(2, '0')}:${minutes
                                .toString()
                                .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
                        }
                        return fraction;
                    };

                    const processedData = jsonData.map(entry => ({
                        ...entry,
                        punch_in: convertExcelTimeToHHMMSS(entry.punch_in),
                        punch_out: convertExcelTimeToHHMMSS(entry.punch_out),
                    }));

                    // ✅ Set processed data and file states
                    setFileHeaders(headers);
                    setFileJsonData(processedData);
                    setFileListBulkUpload([file]);

                    // ✅ Optionally upload file to server
                    const payload = {
                        module_name: 'Agency',
                    };

                    const formData = new FormData();
                    formData.append('files', file);
                    formData.append('payload', encodeData(payload));
                } catch (error) {
                    console.error('Failed to process the file.');
                    handleErrorMessage(error);
                }
            };

            reader.onerror = () => {
                message.error('Failed to read the file.');
                handleErrorMessage(new Error('File read error'));
            };

            reader.readAsArrayBuffer(file);
        } catch (error) {
            handleErrorMessage(error);
        }
    };

    const handleRemoveFile = (file, index, updateFiles, type) => {
        try {
            updateFiles(prev => {
                const filtered = prev.filter((_, i) => i !== index);
                setFileList(filtered);
                setFileListBulkUpload([]);
                return filtered;
            });
            // if (currentAgency && file?.id) {
            //     const payload = {
            //         agency_id: currentAgency?.Agency?.id,
            //         file_id: file?.id,
            //         type
            //     }
            //     API.apiPost('deleteAgencyFile', { payload: encodeData(payload) })
            //         .catch(error => {
            //             handleErrorMessage(error)
            //         })
            // }
        } catch (error) {
            handleErrorMessage(error);
        }
    };

    const generateCSV = requiredFields => {
        const csvContent = [requiredFields.join(',')].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', 'sample.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const downloadExcel = event => {
        event.stopPropagation();
        generateCSV(fieldMap[module] || []);
    };

    const handleBulkUpload = () => {
        if (!fileListBulkUpload?.length) {
            toast.error('Please upload a file to proceed with bulk upload.');
            return;
        }
        const formData = new FormData();
        formData.append('files', fileListBulkUpload[0]?.originFileObj);
        setShowColumnMapperModal(true);
        setShowBulkUpload(false);
    };

    const generateChecklistExcel = list => {
        let rows = [];
        let headers = [];

        if (bulkUploadType == 'daily') {
            headers = [
                'Machine ID',
                'Check Name',
                'Check Type',
                'Responsible Person',
                'Action On Deviation',
            ];
            rows =
                list?.length > 0
                    ? list.map(machine => [machine?.machineID || '', '', '', '', ''])
                    : [];
        } else if (bulkUploadType == 'preventive') {
            headers = [
                'Machine ID',
                'Check Point',
                'Duration (hrs)',
                'Responsible Person',
                'Action On Deviation',
            ];
            rows =
                list?.length > 0
                    ? list.map(machine => [machine?.machineID || '', '', '', '', ''])
                    : [];
        } else if (bulkUploadType == 'customer') {
            headers = [
                'Product Code',
                'Customer Name',
                'Customer Product Code',
                'Customer Product Name',
                'Packaging Standard',
                'Selling Price',
            ];
            rows =
                list?.length > 0
                    ? list.map(product => [product?.product_code || '', '', '', '', '', ''])
                    : [];
        } else if (bulkUploadType == 'component') {
            headers = [
                'Product Code',
                'Component Name',
                'Sequence ID',
                'Sequence Type',
                'Process Type',
                'Process Name',
                'Shop Category',
                'Process Cycle Time',
                'Tool Name',
                'Machine (Yes or No)',
                'Work Skill',
                'Skill Level',
                'No. of Workers',
                'Input Item Category',
                'Item',
                'Quantity',
                'Output Category',
                'Output Name',
                'Output Quantity',
                'Scrap Quantity',
                'Scrap UOM',
                'Scrap Store',
                'Scrap Rack',
                'Quality Inspection',
            ];
            rows =
                list?.length > 0
                    ? list.map(product => [
                          product?.product_code || '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                          '',
                      ])
                    : [];
        } else {
            headers = ['Tool ID', 'Sequence No.', 'Check Point'];
            rows = list?.length > 0 ? list.map(tool => [tool?.toolID || '', '', '']) : [];
        }

        const worksheet =
            rows.length > 0
                ? XLSX.utils.aoa_to_sheet([headers, ...rows])
                : XLSX.utils.aoa_to_sheet([headers]);

        // 3. Optional: set column widths (nice UX)
        if (modules == 'Machinery') {
            worksheet['!cols'] = [
                { wch: 20 }, // Machine ID
                { wch: 25 }, // Check Name
                { wch: 20 }, // Check Type
                { wch: 25 }, // Responsible Person
                { wch: 30 }, // Action On Deviation
            ];
        } else {
            worksheet['!cols'] = [{ wch: 20 }, { wch: 20 }, { wch: 40 }];
        }

        // 4. Create workbook
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            modules == 'Machinery' ? 'Machine Checks' : 'Tool Maintenance Checks'
        );

        // 5. Download file
        XLSX.writeFile(
            workbook,
            bulkUploadType == 'daily'
                ? 'Daily_Check_Sample.xlsx'
                : bulkUploadType == 'preventive'
                  ? 'Preventive_Check_Sample.xlsx'
                  : bulkUploadType == 'tool'
                    ? 'Tool_Check_Sample.xlsx'
                    : bulkUploadType == 'customer'
                      ? 'Product_Customer_Sample.xlsx'
                      : bulkUploadType == 'component'
                        ? 'Product_Component_Sample.xlsx'
                        : 'Maintenance_Check_Sample.xlsx'
        );
    };

    const handleDownloadSampleFile = e => {
        e.preventDefault();

        const filePathMap = {
            'Raw Material': '/files/Item_Sample.xlsx',
            BOP: '/files/BOP_Sample.xlsx',
            Consumables: '/files/Consumable_Sample.xlsx',
            'Assembly Line': '/files/AssemblyLine_Sample.xlsx',
            Vendor: '/files/Vendor_Sample.xlsx',
            HSN: '/files/HSN_Sample.xlsx',
            WIP: '/files/WIP_Sample.xlsx',
            Grade: '/files/Grade_Sample.xlsx',
            Employee: '/files/Employees_Sample.xlsx',
            Customer: '/files/Customer_Sample.xlsx',
            'Work Skill': '/files/workSkill_sample.xlsx',
            Department: '/files/Department_Sample.xlsx',
            Store: '/files/Store_Sample.xlsx',
            Packaging: '/files/Packaging_Sample.xlsx',
        };

        let filePath;

        switch (modules) {
            case 'Machinery':
                if (bulkUploadType === 'machine') {
                    filePath = '/files/Machine_Sample.xlsx';
                } else {
                    generateChecklistExcel(machineryListName);
                    return;
                }
                break;

            case 'Tool':
                if (bulkUploadType === 'tool') {
                    filePath = '/files/Tool_Sample.xlsx';
                } else {
                    generateChecklistExcel(toolNameList);
                    return;
                }
                break;

            case 'Products':
                if (bulkUploadType === 'product') {
                    filePath = '/files/Product_Sample.xlsx';
                } else {
                    generateChecklistExcel(productNamesList);
                    return;
                }
                break;

            default:
                filePath = filePathMap[modules] ?? '/files/Process_Sample.xlsx';
                break;
        }

        window.open(filePath, '_self');
    };

    const handleChangeBulkUploadType = value => {
        setBulkUploadType(value);
        setFileList([]);
    };

    useEffect(() => {
        if (bulkSheet.isOpen) {
            if (bulkUploadType == 'daily' || bulkUploadType == 'preventive') {
                dispatch(getMachineryListName());
            } else if (bulkUploadType == 'maintenance') {
                dispatch(getToolNameList());
            } else if (bulkUploadType == 'component' || bulkUploadType == 'customer') {
                dispatch(getProductNameList());
            }
        }
    }, [bulkSheet.isOpen, bulkUploadType]);

    return (
        <>
            {showColumnMapperModal && (
                <ColumnMapperModal
                    showColumnMapperModal={showColumnMapperModal}
                    setShowColumnMapperModal={setShowColumnMapperModal}
                    fileListBulkUpload={fileListBulkUpload}
                    fileHeaders={fileHeaders}
                    fileJsonData={fileJsonData}
                    setFileJsonData={setFileJsonData}
                    setShowBulkUpload={setShowBulkUpload}
                    moduleFields={formFields}
                    departmentNameList={[]}
                    roleNameList={[]}
                    employeePolicyList={[]}
                    module={modules}
                    user_list={[]}
                    handleCloseDrawer={handleCloseBulkModal}
                    requiredFields={requiredFields}
                    bulkUploadType={bulkUploadType}
                />
            )}
            <Sheet open={bulkSheet.isOpen} onOpenChange={handleCloseBulkModal}>
                <SheetContent side="right" padding="default" className="w-[65%] p-0">
                    <SheetHeader>
                        <SheetTitle className="mt-[14px]">Bulk Upload for {modules}</SheetTitle>
                    </SheetHeader>
                    <div className="px-5 py-4">
                        {modules == 'Machinery' && (
                            <div className="mb-6 mt-2 space-y-2">
                                <span className="text-sm font-medium text-gray-600">Select</span>

                                <RadioGroup
                                    defaultValue="machine"
                                    className="flex items-center gap-6"
                                    onValueChange={value => handleChangeBulkUploadType(value)}
                                    value={bulkUploadType}
                                >
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="machine" id="machine" />
                                        <span
                                            htmlFor="machine"
                                            className="text-sm font-medium text-gray-600"
                                        >
                                            Machine Details
                                        </span>
                                    </div>

                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="daily" id="daily" />
                                        <span
                                            htmlFor="daily"
                                            className="text-sm font-medium text-gray-600"
                                        >
                                            Daily Checks
                                        </span>
                                    </div>

                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="preventive" id="preventive" />
                                        <span
                                            htmlFor="preventive"
                                            className="text-sm font-medium text-gray-600"
                                        >
                                            Preventive Checks
                                        </span>
                                    </div>
                                </RadioGroup>
                            </div>
                        )}

                        {modules == 'Tool' && (
                            <div className="mb-6 mt-2 space-y-2">
                                <span className="text-sm font-medium text-gray-600">Select</span>

                                <RadioGroup
                                    defaultValue="tool"
                                    className="flex items-center gap-6"
                                    onValueChange={value => handleChangeBulkUploadType(value)}
                                    value={bulkUploadType}
                                >
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="tool" id="tool" />
                                        <span
                                            htmlFor="tool"
                                            className="text-sm font-medium text-gray-600"
                                        >
                                            Tool Details
                                        </span>
                                    </div>

                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="maintenance" id="maintenance" />
                                        <span
                                            htmlFor="maintenance"
                                            className="text-sm font-medium text-gray-600"
                                        >
                                            Maintenance Check Sheet
                                        </span>
                                    </div>
                                </RadioGroup>
                            </div>
                        )}

                        {modules == 'Products' && (
                            <div className="mb-6 mt-2 space-y-2">
                                <span className="text-sm font-medium text-gray-600">Select</span>

                                <RadioGroup
                                    defaultValue="product"
                                    className="flex items-center gap-6"
                                    onValueChange={value => handleChangeBulkUploadType(value)}
                                    value={bulkUploadType}
                                >
                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="product" id="product" />
                                        <span
                                            htmlFor="product"
                                            className="text-sm font-medium text-gray-600"
                                        >
                                            Product Details
                                        </span>
                                    </div>

                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="customer" id="customer" />
                                        <span
                                            htmlFor="customer"
                                            className="text-sm font-medium text-gray-600"
                                        >
                                            Customer Details
                                        </span>
                                    </div>

                                    <div className="flex items-center space-x-2">
                                        <RadioGroupItem value="component" id="component" />
                                        <span
                                            htmlFor="component"
                                            className="text-sm font-medium text-gray-600"
                                        >
                                            Component Details
                                        </span>
                                    </div>
                                </RadioGroup>
                            </div>
                        )}
                        <div className="flex rounded border border-[#0e79b6] bg-[#ecf8fe] p-3 text-sm font-semibold text-[#0e79b6]">
                            <Sun className="mr-2" size={20} /> Only the columns that match the
                            headers in the sample Excel file will be imported. Any other information
                            won't be included.
                        </div>
                        <div className="my-5">
                            <Upload
                                key={`${bulkUploadType}-${fileList?.length}`}
                                multiple={false}
                                allowedTypes={[
                                    'application/vnd.ms-excel',
                                    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                                    'application/xls',
                                    'text/csv',
                                ]}
                                allowedSize={15}
                                initialFiles={fileList}
                                onFilesChange={(files, opts) => {
                                    handleFileUplaod(files);
                                }}
                                onRemoveFile={(file, index, updateFiles) =>
                                    handleRemoveFile(file, index, updateFiles, 'logo')
                                }
                                description="Click or drag a file to this area to upload"
                                className={`h-[180px] w-full border-[#0e79b6]`}
                                customFileIcon={'/images/excelSheet.svg'}
                                showFile={true}
                                customFileType=".csv, .xlsx and .xls"
                            />
                            <span
                                className={`mt-2 flex cursor-pointer items-center text-sm font-semibold text-[#0e79b6]`}
                                onClick={handleDownloadSampleFile}
                            >
                                <IconDownload size={16} stroke={2} className="me-1" />
                                Click here to download the sample excel file to add{' '}
                                {bulkUploadType == 'machine'
                                    ? 'Machines'
                                    : bulkUploadType == 'daily'
                                      ? 'Daily Checks'
                                      : bulkUploadType == 'preventive'
                                        ? 'Preventive Checks'
                                        : bulkUploadType == 'tool'
                                          ? 'Tools'
                                          : bulkUploadType == 'maintenance'
                                            ? 'Maintenance Checks'
                                            : bulkUploadType == 'product'
                                              ? 'Products'
                                              : bulkUploadType == 'component'
                                                ? 'Components'
                                                : bulkUploadType == 'customer'
                                                  ? 'Customers'
                                                  : modules}
                            </span>
                        </div>
                    </div>
                    {/* <SheetFooter className="py-3 pr-5 items-end">
                        <Button variant="secondary" className=" bg-white rounded-sm border border-gray-300 shadow-none w-24 me-4" onClick={handleCloseBulkModal}>Cancel</Button>
                        <Button type="submit" className="rounded-sm w-24" onClick={handleBulkUpload}>Upload</Button>
                    </SheetFooter> */}
                    <SheetFooter className="fixed bottom-0 left-0 right-0 pb-2">
                        <div className="flex justify-end gap-4 px-4 pt-4">
                            <Button type="button" variant="outline" onClick={handleCloseBulkModal}>
                                Cancel
                            </Button>
                            <Button type="submit" onClick={handleBulkUpload}>
                                Upload
                            </Button>
                        </div>
                    </SheetFooter>
                </SheetContent>
            </Sheet>
        </>
    );
}
