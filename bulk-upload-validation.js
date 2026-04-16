// bulkUploadValidation.js

import store from '../../../../pages/admin-setting/configuration/store';

/**
 * Validate a single row of data for bulk upload (Machinery or Tools)
 * @param {Object} row - Data row to check
 * @param {String} module - "Machinery" or other
 * @param {Object} FieldTypes - Field type metadata/options
 * @returns {Object|null} errors object or null if no errors
 */
export function validateRow(
    row,
    module,
    FieldTypes,
    machinesList,
    toolsList,
    qualityList,
    qcGradeList,
    vendorList,
    hsnList,
    storeList,
    processList,
    assemblyToolList = [],
    bulkUploadType,
    productNamesList,
    packagingList,
    itemMasterNamesList,
    itemMasterWIPList,
    workSkillConfigList,
    clientList,
    allRows = [],
    userNamesList = [],
    departmentList = [], // Add default
    rolesList = [], // Add default
    userData
) {
    const errors = {};
    const numberRegex = /^[0-9]+(\.[0-9]+)?$/;
    const MAX_DIMENSION = 999999;

    function validateItemSize(value = '') {
        if (value === null || value === undefined || value === '') return true;

        if (typeof value === 'number') {
            return value > 0 && value <= MAX_DIMENSION;
        }

        if (typeof value !== 'string' || value.trim() === '') return true;

        const formatValid =
            /^\d{1,4}(\.\d+)?\s*[x×X]\s*\d{1,4}(\.\d+)?\s*[x×X]\s*\d{1,4}(\.\d+)?$/.test(value);
        if (!formatValid) return false;

        const numbers = value.split('x').map(Number);
        return numbers.every(num => num > 0 && num <= MAX_DIMENSION);
    }

    const isValidDate = value => {
        if (!value) return false;
        if (value instanceof Date) return !isNaN(value.getTime());
        if (typeof value !== 'string') return false;

        value = value.trim();

        const monthMap = {
            january: 1,
            jan: 1,
            february: 2,
            feb: 2,
            march: 3,
            mar: 3,
            april: 4,
            apr: 4,
            may: 5,
            june: 6,
            jun: 6,
            july: 7,
            jul: 7,
            august: 8,
            aug: 8,
            september: 9,
            sep: 9,
            october: 10,
            oct: 10,
            november: 11,
            nov: 11,
            december: 12,
            dec: 12,
        };

        // Written format patterns
        const patterns = [
            { re: /^(\d{1,2})(?:st|nd|rd|th)?\s+(\w+)\s+(\d{4})$/i, fmt: 'DMY' },
            { re: /^(\w+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i, fmt: 'MDY' },
        ];

        for (const { re, fmt } of patterns) {
            const m = value.match(re);
            if (m) {
                const [day, month, year] =
                    fmt === 'DMY'
                        ? [parseInt(m[1]), monthMap[m[2].toLowerCase()], parseInt(m[3])]
                        : [parseInt(m[2]), monthMap[m[1].toLowerCase()], parseInt(m[3])];

                if (!month) continue;
                const d = new Date(year, month - 1, day);
                return (
                    d.getFullYear() === year && d.getMonth() === month - 1 && d.getDate() === day
                );
            }
        }

        // Numeric formats
        const sep = value.includes('/')
            ? '/'
            : value.includes('-')
              ? '-'
              : value.includes('.')
                ? '.'
                : null;
        if (!sep) return false;

        const parts = value.split(sep).map(x => x.trim());
        if (parts.length !== 3 || !parts.every(x => /^\d+$/.test(x))) return false;

        let [p1, p2, p3] = parts.map(Number);
        let day, month, year;

        if (parts[0].length === 4) {
            [year, month, day] = [p1, p2, p3];
        } else if (parts[0].length === 2 && parts[2].length === 2) {
            year = p1 >= 50 ? 1900 + p1 : 2000 + p1;
            [month, day] = [p2, p3];
        } else if (parts[2].length === 4) {
            year = p3;
            [day, month] = p1 > 12 ? [p1, p2] : p2 > 12 ? [p2, p1] : [p1, p2];
        } else if (parts[2].length === 2) {
            year = p3 >= 50 ? 1900 + p3 : 2000 + p3;
            [day, month] = p1 > 12 ? [p1, p2] : p2 > 12 ? [p2, p1] : [p1, p2];
        } else {
            return false;
        }

        const date = new Date(year, month - 1, day);
        return (
            date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
        );
    };

    const normalizeValue = value =>
        String(value ?? '')
            .trim()
            .toLowerCase();

    const findStoreByInput = (stores = [], input) => {
        const normalizedInput = normalizeValue(input);
        if (!normalizedInput) return null;

        return (
            stores.find(storeItem => {
                const storeLabel = normalizeValue(storeItem?.label || storeItem?.store_name);
                const storeValue = normalizeValue(storeItem?.value);
                const storeId = normalizeValue(storeItem?.id);

                return (
                    storeLabel === normalizedInput ||
                    storeValue === normalizedInput ||
                    storeId === normalizedInput
                );
            }) || null
        );
    };

    const findSubStoreByInput = (selectedStore, input) => {
        const normalizedInput = normalizeValue(input);
        if (!selectedStore || !normalizedInput) return null;

        return (
            selectedStore?.sub_store?.find(subStore => {
                const subStoreName = normalizeValue(subStore?.sub_Store_name);
                const subStoreValue = normalizeValue(subStore?.value);
                const subStoreId = normalizeValue(subStore?.id);

                return (
                    subStoreName === normalizedInput ||
                    subStoreValue === normalizedInput ||
                    subStoreId === normalizedInput
                );
            }) || null
        );
    };

    if (module === 'Machinery') {
        if (bulkUploadType == 'machine') {
            const validMachineTypes = FieldTypes?.machine_type?.map(type =>
                type?.value?.toLowerCase()
            );
            const validUnits = FieldTypes?.capacity_unit?.map(unit => unit?.value?.toLowerCase());
            const validStatus = FieldTypes?.status?.map(sts => sts?.value?.toLowerCase());
            const validIntervalUnits = FieldTypes?.days?.map(unit => unit?.value?.toLowerCase());
            const shopCategories = FieldTypes?.shopCategoryOptions?.map(item =>
                item?.value?.toLowerCase()
            );

            if (!row?.['Machine ID']) errors['Machine ID'] = 'Please enter Machine ID.';
            // if (/\s/.test(row?.['Machine ID'])) {
            //     errors['Machine ID'] = 'Machine ID should not contain space.';
            // }
            // if (row?.['Machine ID'] && /^\d+$/.test(row?.['Machine ID'])) {
            //     errors['Machine ID'] =
            //         'Machine ID cannot contain only numbers. Please include letters.';
            // }
            // if (row?.['Machine ID'] && !/^[A-Za-z0-9]+$/.test(row?.['Machine ID'])) {
            //     errors['Machine ID'] =
            //         'Machine ID should only contain alphanumeric characters (A-Z, a-z, 0-9).';
            // }
            if (!row?.['Machine Name']) errors['Machine Name'] = 'Please enter Machine Name.';
            if (!row?.['Machine Type']) errors['Machine Type'] = 'Please select Machine Type.';
            if (
                row?.['Machine Type'] &&
                !validMachineTypes?.includes(String(row?.['Machine Type'] || '')?.toLowerCase())
            )
                errors['Machine Type'] = 'Please select a valid Machine Type.';
            if (!row?.['Capacity']) errors['Capacity'] = 'Please enter a Capacity.';
            if (row?.['Capacity'] && !numberRegex.test(row?.['Capacity']))
                errors['Capacity'] = 'Please enter valid Capacity.';
            if (!row?.['Unit']) errors['Unit'] = 'Please select a Unit.';
            if (row?.['Unit'] && !validUnits?.includes(row?.['Unit']?.toLowerCase()))
                errors['Unit'] = 'Please select a valid Unit.';
            if (!row?.['Machine Hour Rate'])
                errors['Machine Hour Rate'] = 'Please enter Machine Hour Rate.';
            if (row?.['Machine Hour Rate']) {
                if (!numberRegex.test(row?.['Machine Hour Rate'])) {
                    errors['Machine Hour Rate'] = 'Please enter valid Machine Hour Rate.';
                } else if (Number(row?.['Machine Hour Rate']) > 1000) {
                    errors['Machine Hour Rate'] = "Machine Hour Rate can't be greater than 1000.";
                } else if (Number(row?.['Machine Hour Rate']) < 0) {
                    errors['Machine Hour Rate'] = "Machine Hour Rate can't be less than 0.";
                }
            }
            if (row?.['Strokes Per Minute'] && !numberRegex.test(row?.['Strokes Per Minute'])) {
                errors['Strokes Per Minute'] = 'Strokes Per Minute must be a positive number.';
            }
            if (!row?.['Purchase Date']) errors['Purchase Date'] = 'Please enter Purchase Date.';
            if (!row?.['Status']) errors['Status'] = 'Please select a Status.';
            if (row?.['Status'] && !validStatus?.includes(String(row?.['Status'])?.toLowerCase()))
                errors['Status'] = 'Please select a valid Status.';
            // if (!row?.['Maintenance Interval'])
            //     errors['Maintenance Interval'] = 'Please enter Maintenance Interval.';
            // if (row?.['Maintenance Interval'] && !numberRegex.test(row?.['Maintenance Interval']))
            //     errors['Maintenance Interval'] = 'Enter valid Maintenance Interval.';
            // if (!row?.['Interval Duration'])
            //     errors['Interval Duration'] = 'Select Interval Duration.';
            // if (
            //     row?.['Interval Duration'] &&
            //     !validIntervalUnits?.includes(row?.['Interval Duration']?.toLowerCase())
            // )
            //     errors['Interval Duration'] = 'Select a valid Interval Duration.';

            if (
                row?.['Shop Category'] &&
                !shopCategories?.includes(String(row?.['Shop Category'])?.toLowerCase())
            )
                errors['Shop Category'] = 'Select a valid Shop Category.';

            if (row?.['Description'] && String(row?.['Description'])?.trim()?.length > 500) {
                errors['Description'] = 'Description cannot exceed 500 characters.';
            }
        } else {
            const updatedMachinesList = machinesList?.map(item => item?.label?.toLowerCase());
            const updatedCheckTypeList = FieldTypes?.CheckType?.map(item =>
                item?.label?.toLowerCase()
            );
            const updatedResponsiblePersonList = FieldTypes?.responsiblePerson?.map(item =>
                item?.label?.toLowerCase()
            );

            if (!row?.['Machine ID']) errors['Machine ID'] = 'Please select Machine ID.';
            if (
                row?.['Machine ID'] &&
                !updatedMachinesList?.includes(String(row?.['Machine ID'])?.toLowerCase())
            ) {
                errors['Machine ID'] = 'Please select a valid Machine ID.';
            }

            if (bulkUploadType == 'daily') {
                if (!row?.['Check Name']) errors['Check Name'] = 'Please enter check name.';
                if (!row?.['Check Type']) errors['Check Type'] = 'Please select a check type.';
                if (
                    row?.['Check Type'] &&
                    !updatedCheckTypeList?.includes(String(row?.['Check Type'])?.toLowerCase())
                ) {
                    errors['Check Type'] = 'Please select a valid check type.';
                }
            } else {
                if (!row?.['Check Point']) errors['Check Point'] = 'Please enter check point.';
                if (!row?.['Duration (hrs)']) errors['Duration (hrs)'] = 'Please enter duration.';
                if (row?.['Duration (hrs)']) {
                    if (!numberRegex.test(row?.['Duration (hrs)'])) {
                        errors['Duration (hrs)'] = 'Please enter a valid duration.';
                    } else if (Number(row?.['Duration (hrs)']) < 0) {
                        errors['Duration (hrs)'] = "Duration can't be less than 0.";
                    }
                }
            }

            if (!row?.['Responsible Person'])
                errors['Responsible Person'] = 'Please select a responsible person.';
            if (
                row?.['Responsible Person'] &&
                !updatedResponsiblePersonList?.includes(
                    String(row?.['Responsible Person'])?.toLowerCase()
                )
            ) {
                errors['Responsible Person'] = 'Please select a valid responsible person.';
            }
        }
    } else if (module === 'Tool') {
        // Tools
        if (bulkUploadType == 'tool') {
            const presentToolItemsList =
                typeof row?.['Tool Item'] == 'string'
                    ? row?.['Tool Item']?.split(',')?.map(item => item?.trim())
                    : row?.['Tool Item'];
            const updatedToolItemsList = FieldTypes?.toolItemOptions?.map(item => item?.label);
            const containsTargetToolItem = presentToolItemsList?.every(item =>
                updatedToolItemsList?.includes(item)
            );
            const validateToolUnits = FieldTypes?.toolDimensionUnitOptions?.map(type =>
                type?.value?.toLowerCase()
            );
            const validateFrequencyUsage = FieldTypes?.toolUsageFrequencyOptions?.map(type =>
                type?.value?.toLowerCase()
            );
            const validStatus = FieldTypes?.status?.map(sts => sts?.value?.toLowerCase());
            const updatedMachinesList = machinesList?.map(item => item?.label);
            const presentMachineList =
                typeof row?.['Associated Machines'] == 'string'
                    ? row?.['Associated Machines']?.split(',')?.map(item => item?.trim())
                    : String(row?.['Associated Machines'])
                          ?.split(',')
                          ?.map(item => item?.trim());
            const containsTargetMachine = presentMachineList?.every(item =>
                updatedMachinesList?.includes(item)
            );
            const presentToolTypeList =
                typeof row?.['Tool Type'] == 'string'
                    ? row?.['Tool Type']?.split(',')?.map(item => item?.trim())
                    : row?.['Tool Type'];
            const updatedToolTypeList = FieldTypes?.toolTypeOptions?.map(item => item?.label);
            const containsTargetToolType = presentToolTypeList?.every(item =>
                updatedToolTypeList?.includes(item)
            );
            const shopCategories = FieldTypes?.shopCategoryOptions?.map(item =>
                item?.value?.toLowerCase()
            );

            if (!row?.['Tool ID']) errors['Tool ID'] = 'Please enter Tool ID.';
            // if (/\s/.test(row?.['Tool ID'])) {
            //     errors['Tool ID'] = 'Tool ID should not contain space.';
            // }
            if (!row?.['Tool Name']) errors['Tool Name'] = 'Please enter Tool Name.';
            if (row?.['Tool Type'] && !containsTargetToolType) {
                errors['Tool Type'] = 'Please select valid Tool Type';
                presentToolTypeList?.map(item => {
                    if (updatedToolTypeList?.length && !updatedToolTypeList?.includes(item)) {
                        if (errors['Invalid Tool Type']?.length) {
                            errors['Invalid Tool Type'].push(item);
                        } else {
                            errors['Invalid Tool Type'] = [item];
                        }
                    }
                });
            }
            if (row?.['Tool Item'] && !containsTargetToolItem) {
                errors['Tool Item'] = 'Please select a valid Tool Type.';
                presentToolItemsList?.map(item => {
                    if (updatedToolItemsList?.length && !updatedToolItemsList?.includes(item)) {
                        if (errors['Invalid Tool Items']?.length) {
                            errors['Invalid Tool Items'].push(item);
                        } else {
                            errors['Invalid Tool Items'] = [item];
                        }
                    }
                });
            }
            if (!row?.['Tool Dimensions'])
                errors['Tool Dimensions'] = 'Please enter valid Dimension.';
            if (
                !/^\d{1,4}(\.\d+)?\s*[x×X]\s*\d{1,4}(\.\d+)?\s*[x×X]\s*\d{1,4}(\.\d+)?$/.test(
                    row?.['Tool Dimensions']
                )
            ) {
                errors['Tool Dimensions'] =
                    'Dimensions must be in the format 10x20x40 (no spaces, lowercase x).';
            }
            // if (row?.['Tool Dimensions'] && !validateItemSize(row?.['Tool Dimensions'])) {
            //     errors['Tool Dimensions'] =
            //         `Enter positive numbers separated by 'x' (e.g., 100x200x50).`;
            // }
            if (!row?.['Tool Unit']) errors['Tool Unit'] = 'Please select a Unit.';
            if (
                row?.['Tool Unit'] &&
                !validateToolUnits?.includes(String(row?.['Tool Unit'])?.toLowerCase())
            )
                errors['Tool Unit'] = 'Please select a valid Unit.';
            // if (!row?.['Associated Machines'])
            //     errors['Associated Machines'] = 'Please enter assoicated machines date.';
            if (row?.['Associated Machines'] && !containsTargetMachine) {
                errors['Associated Machines'] = 'Please select valid Machine';
                presentMachineList?.map(item => {
                    if (updatedMachinesList?.length && !updatedMachinesList?.includes(item)) {
                        if (errors['Invalid Machine']?.length) {
                            errors['Invalid Machine'].push(item);
                        } else {
                            errors['Invalid Machine'] = [item];
                        }
                    }
                });
            }

            if (row?.['Description'] && String(row?.['Description'])?.trim()?.length > 500) {
                errors['Description'] = 'Description cannot exceed 500 characters.';
            }

            if (!row?.['Usage Frequency'])
                errors['Usage Frequency'] = 'Please select a Usage Frequency.';
            if (
                row?.['Usage Frequency'] &&
                !validateFrequencyUsage?.includes(String(row?.['Usage Frequency'])?.toLowerCase())
            )
                errors['Usage Frequency'] = 'Please select a valid Usage Frequency.';
            if (!row?.['Purchase Date']) errors['Purchase Date'] = 'Please enter Purchase Date.';
            if (row?.['Purchase Date'] && !isValidDate(row?.['Purchase Date'])) {
                errors['Purchase Date'] = 'Please select a valid Purchase Date.';
            }
            if (row?.['Maintenance Cycle'] && !numberRegex.test(row?.['Maintenance Cycle']))
                errors['Maintenance Cycle'] = 'Please enter a valid Maintenance Cycle';
            if (row?.['Resharpening Cycle'] && !numberRegex.test(row?.['Resharpening Cycle']))
                errors['Resharpening Cycle'] = 'Please enter a valid Resharpening Cycle';

            // Validate relation: Resharpening Cycle cannot be greater than Maintenance Cycle
            if (
                row?.['Maintenance Cycle'] &&
                row?.['Resharpening Cycle'] &&
                numberRegex.test(row?.['Maintenance Cycle']) &&
                numberRegex.test(row?.['Resharpening Cycle'])
            ) {
                const maintenance = Number(row['Maintenance Cycle']);
                const resharpening = Number(row['Resharpening Cycle']);

                if (resharpening > maintenance) {
                    errors['Resharpening Cycle'] =
                        'Resharpening Cycle cannot be greater than Maintenance Cycle';
                }
            }

            if (!row?.['Total Quantity'] && row?.['Total Quantity'] != '0')
                errors['Total Quantity'] = 'Please enter total quantity.';

            if (
                (row?.['Total Quantity'] || row?.['Total Quantity'] == '0') &&
                numberRegex.test(row?.['Total Quantity'])
            ) {
                const totalQuantity = Number(row['Total Quantity']);

                if (totalQuantity < 0) {
                    errors['Total Quantity'] = 'Total Quantity must be greater than or equal to 0.';
                }
            }

            if (!row?.['Status']) errors['Status'] = 'Please select a Status.';
            if (row?.['Status'] && !validStatus?.includes(String(row?.['Status'])?.toLowerCase()))
                errors['Status'] = 'Please select a valid Status.';
            if (
                row?.['Shop Category'] &&
                !shopCategories?.includes(String(row?.['Shop Category'])?.toLowerCase())
            )
                errors['Shop Category'] = 'Select a valid Shop Category.';
        } else {
            // Tool Maintenance
            const updatedToolsList = (toolsList || []).map(item =>
                String(item?.tool_id)?.toLowerCase()
            );

            if (!row?.['Tool ID']) errors['Tool ID'] = 'Please select Tool ID.';
            if (
                row?.['Tool ID'] &&
                !updatedToolsList?.includes(String(row?.['Tool ID'])?.toLowerCase())
            ) {
                errors['Tool ID'] = 'Please select a valid Tool ID.';
            }

            if (!row?.['Check Point']) errors['Check Point'] = 'Please enter Check Point.';
            if (!row?.['Sequence No.']) errors['Sequence No.'] = 'Please enter Sequence No.';
            if (row?.['Sequence No.']) {
                if (!numberRegex.test(row?.['Sequence No.'])) {
                    errors['Sequence No.'] = 'Please enter a valid sequence no.';
                } else if (Number(row?.['Sequence No.']) < 0) {
                    errors['Sequence No.'] = "Sequence No. can't be less than 0.";
                }
            }
        }
    } else if (module === 'Process') {
        const validCycleUnit = FieldTypes?.processCycleUnitOptions?.map(type =>
            type?.value?.toLowerCase()
        );
        const validJobWork = ['yes', 'no'];
        const updatedMachinesList = machinesList?.flatMap(item => [
            item?.label?.toLowerCase(),
            item?.machine_name?.toLowerCase?.(),
            String(item?.id),
            String(item?.value),
        ]);
        const presentMachineList =
            typeof row?.['Machine Used'] == 'string'
                ? row?.['Machine Used']?.split(',')?.map(item => item?.trim()?.toLowerCase?.())
                : row?.['Machine Used']?.map(v => String(v)?.toLowerCase?.());

        const containsTargetMachine = presentMachineList?.every(item =>
            updatedMachinesList?.includes(item)
        );

        const updatedToolsList = (toolsList || []).map(item => item?.label?.toLowerCase());
        const presentToolsList = Array.isArray(row?.['Tool Used'])
            ? row['Tool Used']
            : typeof row?.['Tool Used'] === 'string'
              ? row['Tool Used'].split(',').map(i => i.trim())
              : [];
        const containsTargetTool = presentToolsList?.every(item =>
            updatedToolsList.includes(item?.toLowerCase?.())
        );
        const updatedQualityList = qualityList?.map(item => item.label);
        const presentQualityList =
            typeof row?.['Quality Check'] == 'string'
                ? row?.['Quality Check']?.split(',')?.map(item => item?.trim())
                : row?.['Quality Check'];
        const containsTargetQuality = presentQualityList?.every(item =>
            updatedQualityList?.includes(item)
        );

        if (!row?.['Process ID']) errors['Process ID'] = 'Please enter process id.';
        if (!row?.['Process Name']) errors['Process Name'] = 'Please enter process name.';
        if (row?.['Tool Used'] && row?.['Tool Used']?.length && !containsTargetTool) {
            errors['Tool Used'] = 'Please select valid Tool';
            presentToolsList?.map(item => {
                if (updatedToolsList?.length && !updatedToolsList?.includes(item)) {
                    if (errors['Invalid Tools']?.length) {
                        errors['Invalid Tools'].push(item);
                    } else {
                        errors['Invalid Tools'] = [item];
                    }
                }
            });
        }
        if (!row?.['Cycle Time']) errors['Cycle Time'] = 'Please enter valid cycle time.';
        if (row?.['Cycle Time'] && !numberRegex.test(row?.['Cycle Time'])) {
            errors['Cycle Time'] = 'Cycle Time must be a positive number.';
        }
        if (!row?.['Cycle Unit']) errors['Cycle Unit'] = 'Please select a unit.';
        if (
            row?.['Cycle Unit'] &&
            !validCycleUnit?.includes(String(row?.['Cycle Unit'])?.toLowerCase())
        )
            errors['Cycle Unit'] = 'Please select a valid unit.';
        if (!row?.['Machine Used']) errors['Machine Used'] = 'Please select machine used.';
        if (row?.['Machine Used'] && !containsTargetMachine) {
            errors['Machine Used'] = 'Please select valid machine';
            presentMachineList?.map(item => {
                if (updatedMachinesList?.length && !updatedMachinesList?.includes(item)) {
                    if (errors['Invalid Machine']?.length) {
                        errors['Invalid Machine'].push(item);
                    } else {
                        errors['Invalid Machine'] = [item];
                    }
                }
            });
        }
        if (!row?.['Job Work']) errors['Job Work'] = 'Please select a Job Work.';
        if (row?.['Job Work'] && !validJobWork?.includes(String(row?.['Job Work'])?.toLowerCase()))
            errors['Job Work'] = 'Please select a valid Job Work.';
        if (row?.['Quality Check'] && row?.['Quality Check']?.length && !containsTargetQuality) {
            errors['Quality Check'] = 'Please select valid Quality';
            presentQualityList?.map(item => {
                if (updatedQualityList?.length && !updatedQualityList?.includes(item)) {
                    if (errors['Invalid QC']?.length) {
                        errors['Invalid QC'].push(item);
                    } else {
                        errors['Invalid QC'] = [item];
                    }
                }
            });
        }
    } else if (module === 'Raw Material' || module === 'Consumables') {
        const validCategories = FieldTypes?.itemCategoryOptions?.map(cat =>
            cat.value?.toLowerCase()
        );
        const validUOMs = FieldTypes?.itemUOMOptions?.map(uom => uom.value?.toLowerCase());
        const validForms = FieldTypes?.itemFormOptions?.map(form => form.value?.toLowerCase());
        const validAlternativeGrades =
            FieldTypes?.itemGradeOptions?.map(grade => grade.value?.toLowerCase()) || [];
        const validGrades = qcGradeList?.map(qc => qc.label?.toLowerCase()?.trim());
        const validLeadTimeUnits = FieldTypes?.itemLeadTimeUnitOptions?.map(unit =>
            unit.value?.toLowerCase()
        );
        const validHsnCodes = hsnList?.map(hsn => hsn?.hsn_unit?.toString()?.trim()?.toLowerCase());
        const updatedVendorsList = vendorList?.map(vendor => vendor?.label?.trim()?.toLowerCase());
        const presentVendorList =
            typeof row?.['Approved Vendors'] == 'string'
                ? row?.['Approved Vendors']?.split(',')?.map(item => item?.trim())
                : Array.isArray(row?.['Approved Vendors'])
                  ? row?.['Approved Vendors']
                  : [];
        const containsTargetVendor = presentVendorList?.every(item =>
            updatedVendorsList?.includes(item?.toLowerCase())
        );
        const filteredStoreList =
            storeList?.filter(
                item =>
                    item?.store_type?.toString()?.toLowerCase() == module?.toString()?.toLowerCase()
            ) || [];
        let selectedRackMaxCapacity = 0;

        // if (!row?.['Item ID']) errors['Item ID'] = 'Please enter Item ID.';
        if (!row?.['Item Name']) errors['Item Name'] = 'Please enter Item Name.';
        // if (!row?.['Item Category']) errors['Item Category'] = 'Please select Item Category.';
        // if (!row?.['HSN Code']) errors['HSN Code'] = 'Please enter HSN Code.';
        if (!row?.['Item UOM']) errors['Item UOM'] = 'Please select Item UOM.';
        if (!row?.['Minimum Order Quantity'])
            errors['Minimum Order Quantity'] = 'Please enter Minimum Order Quantity.';
        if (!row?.['Reorder Level'] && row?.['Reorder Level'] != 0)
            errors['Reorder Level'] = 'Please enter Reorder Level.';
        if (!row?.['Lead Time']) errors['Lead Time'] = 'Please enter Lead Time.';
        if (!row?.['Lead Time Unit']) errors['Lead Time Unit'] = 'Please select Lead Time Unit.';
        // if (!row?.['Quality Check']) errors['Quality Check'] = 'Please select Quality Check.';
        if (module === 'Raw Material') {
            if (!row?.['Item Size']) {
                errors['Item Size'] = `Please enter item size (e.g., 100x200x50).`;
            }

            if (
                row?.['Grade']?.toString()?.toLowerCase()?.trim() &&
                validGrades?.length > 0 &&
                !validGrades.includes(row?.['Grade']?.toString()?.toLowerCase()?.trim())
            ) {
                errors['Grade'] = 'Please select a valid Grade.';
            }
            if (
                row?.['Alternative Grade'] &&
                validAlternativeGrades?.length > 0 &&
                !validAlternativeGrades?.includes(String(row?.['Alternative Grade'])?.toLowerCase())
            ) {
                errors['Alternative Grade'] = 'Please select a valid Alternative Grade.';
            }

            if (!row?.['Form']) errors['Form'] = 'Please select form';
            else {
                if (!validForms?.includes(String(row?.['Form'])?.toLowerCase())) {
                    errors['Form'] = 'Please select a valid form.';
                }
            }
        }

        // Validate UOM options
        if (row?.['Item UOM'] && !validUOMs.includes(String(row?.['Item UOM'])?.toLowerCase())) {
            errors['Item UOM'] = 'Please select a valid UOM.';
        }

        if (
            row?.['Approved Vendors'] &&
            row?.['Approved Vendors']?.length &&
            !containsTargetVendor
        ) {
            errors['Approved Vendors'] = 'Please select valid Vendor';
            presentVendorList?.map(item => {
                if (updatedVendorsList?.length && !updatedVendorsList?.includes(item)) {
                    if (errors['Invalid Vendors']?.length) {
                        errors['Invalid Vendors'].push(item);
                    } else {
                        errors['Invalid Vendors'] = [item];
                    }
                }
            });
        }

        if (
            row?.['Lead Time Unit'] &&
            !validLeadTimeUnits?.includes(String(row?.['Lead Time Unit'])?.toLowerCase())
        ) {
            errors['Lead Time Unit'] = 'Please select a valid Lead Time Unit.';
        }

        // Validate numeric fields
        if (row?.['Minimum Order Quantity'] && isNaN(Number(row?.['Minimum Order Quantity']))) {
            errors['Minimum Order Quantity'] = 'Please enter a valid number.';
        }
        if (row?.['Reorder Level'] && isNaN(Number(row?.['Reorder Level']))) {
            errors['Reorder Level'] = 'Please enter a valid number.';
        }
        if (row?.['Lead Time'] && isNaN(Number(row?.['Lead Time']))) {
            errors['Lead Time'] = 'Please enter a valid number.';
        }

        if (row?.['Min Capacity']) {
            if (!numberRegex.test(row?.['Min Capacity'])) {
                errors['Min Capacity'] = 'Please enter a valid number.';
            } else if (row?.['Min Capacity'] < 0) {
                errors['Min Capacity'] = "Min Capacity can't be less than 0.";
            }
        }

        if (row?.['Max Capacity']) {
            if (!numberRegex.test(row?.['Max Capacity'])) {
                errors['Max Capacity'] = 'Please enter a valid number.';
            } else if (row?.['Max Capacity'] < 0) {
                errors['Max Capacity'] = "Max Capacity can't be less than 0.";
            }
        }

        if (
            row?.['HSN Code'] &&
            !validHsnCodes?.includes(row?.['HSN Code']?.toString()?.trim()?.toLowerCase())
        ) {
            errors['HSN Code'] = 'Please select a valid HSN Code.';
        }

        // // Validate Store Names (if provided)
        if (!row?.['Store']) errors['Store'] = 'Please select store.';
        if (row?.['Store'] && filteredStoreList && filteredStoreList.length > 0) {
            const validStores = filteredStoreList?.map(
                s => s?.label?.toLowerCase() || s?.store_name?.toLowerCase()
            );
            if (!validStores?.includes(row?.['Store']?.toLowerCase()))
                errors['Store'] = 'Please select a valid store.';
        }

        if (!row?.['Rack']) errors['Rack'] = 'Please select rack.';
        if (row?.['Rack']) {
            const selectedStore = findStoreByInput(filteredStoreList, row?.['Store']);

            if (!selectedStore) {
                errors['Rack'] = 'Please select store first.';
            } else {
                const subStore = findSubStoreByInput(selectedStore, row?.['Rack']);

                if (selectedStore?.sub_store?.length > 0 && !subStore) {
                    errors['Rack'] = 'Invalid rack for selected store.';
                }

                if (subStore) {
                    selectedRackMaxCapacity = Number(subStore?.sub_store_capacity) || 0;
                }
            }
        }

        // // Validate Min/Max Capacity relationship
        if (row?.['Min Capacity'] && row?.['Max Capacity']) {
            const minCap = Number(row?.['Min Capacity']);
            const maxCap = Number(row?.['Max Capacity']);

            if (!isNaN(minCap) && !isNaN(maxCap) && maxCap < minCap) {
                errors['Max Capacity'] = 'Max capacity cannot be less than min capacity.';
            }
        }

        if (row?.['Max Capacity'] && selectedRackMaxCapacity > 0) {
            const maxCap = Number(row?.['Max Capacity']);

            if (!isNaN(maxCap) && maxCap > selectedRackMaxCapacity) {
                errors['Max Capacity'] =
                    `Max Capacity cannot exceed Rack Capacity (${selectedRackMaxCapacity}).`;
            }
        }
        // Validate Quality Check (using quality list from API)

        // if (
        //     row?.['Quality Check'] &&
        //     !validQualityChecks.includes(row?.['Quality Check']?.toLowerCase())
        // ) {
        //     errors['Quality Check'] = 'Please select a valid Quality Check.';
        // }

        // Validate Approved Vendors (if provided)

        // const approvedVendors = row?.['Approved Vendors']?.split(',')?.map(v => v.trim());
        // const validVendors = vendorList.map(v => v.label || v.vendor_name);

        // const invalidVendors = approvedVendors?.filter(vendor => !validVendors.includes(vendor));
        // if (invalidVendors?.length > 0) {
        //     errors['Approved Vendors'] = `Invalid vendors: ${invalidVendors.join(', ')}`;
        // }
    } // Around line 382 in bulk-upload-validation.js
    else if (module === 'BOP') {
        const validUOMs = FieldTypes?.itemUOMOptions?.map(uom => uom.value?.toLowerCase());
        const validForms = FieldTypes?.itemFormOptions?.map(form => form.value?.toLowerCase());
        const validAlternativeGrades =
            FieldTypes?.itemGradeOptions?.map(grade => grade.value?.toLowerCase()) || [];
        const validGrades = qcGradeList?.map(qc => qc.label?.toString()?.toLowerCase()?.trim());
        let selectedRackMaxCapacity = 0;
        const validLeadTimeUnits = FieldTypes?.itemLeadTimeUnitOptions?.map(unit =>
            unit.value?.toLowerCase()
        );
        const filteredStoreList =
            storeList?.filter(
                item =>
                    item?.store_type?.toString()?.toLowerCase() == module?.toString()?.toLowerCase()
            ) || [];

        // Required fields for BOP
        if (!row?.['Item Name']) errors['Item Name'] = 'Please enter Item Name.';
        if (!row?.['Item UOM']) errors['Item UOM'] = 'Please select UOM.';
        if (!row?.['Minimum Order Quantity'])
            errors['Minimum Order Quantity'] = 'Please enter Minimum Order Quantity.';
        if (!row?.['Reorder Level']) errors['Reorder Level'] = 'Please enter Reorder Level.';
        if (!row?.['Lead Time']) errors['Lead Time'] = 'Please enter Lead Time.';
        if (!row?.['Lead Time Unit']) errors['Lead Time Unit'] = 'Please select Lead Time Unit.';

        // Validate dropdown options
        if (row?.['Item UOM'] && !validUOMs.includes(String(row?.['Item UOM'])?.toLowerCase())) {
            errors['Item UOM'] = 'Please select a valid UOM.';
        }

        // Validate Grade
        if (row?.['Grade']) {
            const gradeValue = row?.['Grade']?.toString()?.trim().toLowerCase();
            const isValidGrade = validGrades?.some(grade => grade == gradeValue);

            if (!isValidGrade) {
                errors['Grade'] = 'Please select a valid Grade.';
            }
        }

        // Validate Alternative Grade
        if (row?.['Alternative Grade']) {
            const altGradeValue = String(row?.['Alternative Grade']).trim().toLowerCase();
            const isValidAltGrade = validAlternativeGrades?.some(grade => grade == altGradeValue);

            if (!isValidAltGrade) {
                errors['Alternative Grade'] = 'Please select a valid Alternative Grade.';
            }
        }

        // Validate Lead Time Unit
        if (
            row?.['Lead Time Unit'] &&
            !validLeadTimeUnits.includes(String(row?.['Lead Time Unit'])?.toLowerCase())
        ) {
            errors['Lead Time Unit'] = 'Please select a valid Lead Time Unit.';
        }

        // Validate numeric fields
        if (row?.['Minimum Order Quantity'] && isNaN(Number(row?.['Minimum Order Quantity']))) {
            errors['Minimum Order Quantity'] = 'Please enter a valid number.';
        }
        if (row?.['Reorder Level'] && isNaN(Number(row?.['Reorder Level']))) {
            errors['Reorder Level'] = 'Please enter a valid number.';
        }
        if (row?.['Lead Time'] && isNaN(Number(row?.['Lead Time']))) {
            errors['Lead Time'] = 'Please enter a valid number.';
        }

        if (row?.['Min Capacity']) {
            if (!numberRegex.test(row?.['Min Capacity'])) {
                errors['Min Capacity'] = 'Please enter a valid number.';
            } else if (row?.['Min Capacity'] < 0) {
                errors['Min Capacity'] = "Min Capacity can't be less than 0.";
            }
        }

        if (row?.['Max Capacity']) {
            if (!numberRegex.test(row?.['Max Capacity'])) {
                errors['Max Capacity'] = 'Please enter a valid number.';
            } else if (row?.['Max Capacity'] < 0) {
                errors['Max Capacity'] = "Max Capacity can't be less than 0.";
            }
        }

        // Validate HSN Code
        if (row?.['HSN Code']) {
            const hsnValue = row?.['HSN Code']?.toString()?.toLowerCase()?.trim();

            const isValidHsn = hsnList?.some(hsn => {
                const hsnLabel = (hsn?.label || hsn?.hsn_unit || '')
                    ?.toLowerCase()
                    ?.trim()
                    ?.toLowerCase();
                const hsnValueStr = (hsn?.value || '')?.toString()?.toLowerCase()?.trim();
                const hsnId = (hsn?.id || '')?.toString()?.toLowerCase()?.trim();

                return hsnLabel == hsnValue || hsnValueStr == hsnValue || hsnId == hsnValue;
            });

            if (!isValidHsn) {
                errors['HSN Code'] = 'Please select a valid HSN Code.';
            }
        }

        // Validate Approved Vendors if provided
        if (row?.['Approved Vendors']) {
            const presentVendorList =
                typeof row?.['Approved Vendors'] == 'string'
                    ? row?.['Approved Vendors']?.split(',')?.map(item => item?.trim())
                    : Array.isArray(row?.['Approved Vendors'])
                      ? row?.['Approved Vendors']
                      : [];

            if (presentVendorList.length > 0) {
                const invalidVendors = [];

                presentVendorList.forEach(vendorInput => {
                    const vendorValue = String(vendorInput).trim().toLowerCase();

                    const isValid = vendorList?.some(vendor => {
                        const vendorLabel = String(vendor?.label || vendor?.vendor_name || '')
                            .trim()
                            .toLowerCase();
                        const vendorValueStr = String(vendor?.value || '').trim();
                        const vendorId = String(vendor?.id || '').trim();

                        return (
                            vendorLabel === vendorValue ||
                            vendorValueStr === vendorInput ||
                            vendorId === vendorInput
                        );
                    });

                    if (!isValid) {
                        invalidVendors.push(vendorInput);
                    }
                });

                if (invalidVendors.length > 0) {
                    errors['Approved Vendors'] = 'Please select valid Vendors';
                    errors['Invalid Vendors'] = invalidVendors;
                }
            }
        }

        // Validate Store
        if (!row?.['Store']) errors['Store'] = 'Please select store.';
        if (row?.['Store'] && filteredStoreList && filteredStoreList.length > 0) {
            const storeValue = String(row?.['Store']).trim().toLowerCase();

            const isValidStore = filteredStoreList?.some(store => {
                const storeLabel = String(store?.label || store?.store_name || '')
                    .trim()
                    .toLowerCase();
                const storeValueStr = String(store?.value || '').trim();
                const storeId = String(store?.id || '').trim();

                return (
                    storeLabel === storeValue ||
                    storeValueStr === row?.['Store'] ||
                    storeId === row?.['Store']
                );
            });

            if (!isValidStore) {
                errors['Store'] = 'Please select a valid store.';
            }
        }

        // Validate Rack
        if (!row?.['Rack']) errors['Rack'] = 'Please select rack.';
        if (row?.['Rack']) {
            const selectedStore = findStoreByInput(filteredStoreList, row?.['Store']);

            if (!selectedStore) {
                errors['Rack'] = 'Please select store first.';
            } else {
                const subStore = findSubStoreByInput(selectedStore, row?.['Rack']);

                if (selectedStore?.sub_store?.length > 0 && !subStore) {
                    errors['Rack'] = 'Invalid rack for selected store.';
                }

                if (subStore) {
                    selectedRackMaxCapacity = Number(subStore?.sub_store_capacity) || 0;
                }
            }
        }

        // Validate Min/Max Capacity relationship
        if (row?.['Min Capacity'] && row?.['Max Capacity']) {
            const minCap = Number(row?.['Min Capacity']);
            const maxCap = Number(row?.['Max Capacity']);

            if (!isNaN(minCap) && !isNaN(maxCap) && maxCap < minCap) {
                errors['Max Capacity'] = 'Max capacity cannot be less than min capacity.';
            }
        }

        if (row?.['Max Capacity'] && selectedRackMaxCapacity > 0) {
            const maxCap = Number(row?.['Max Capacity']);

            if (!isNaN(maxCap) && maxCap > selectedRackMaxCapacity) {
                errors['Max Capacity'] =
                    `Max Capacity cannot exceed Rack Capacity (${selectedRackMaxCapacity}).`;
            }
        }
    }

    // Consumables Module Validation
    else if (module === 'Consumables') {
        const validUOMs = FieldTypes?.itemUOMOptions?.map(uom => uom.value?.toLowerCase());
        const validForms = FieldTypes?.itemFormOptions?.map(form => form.value?.toLowerCase());
        const validGrades =
            FieldTypes?.itemGradeOptions?.map(grade => grade?.value?.toLowerCase()) || [];
        const validQualityChecks = qualityList?.map(qc => qc?.label?.toLowerCase());
        const updatedVendorsList = vendorList?.map(vendor => vendor?.label?.toLowerCase());
        const validLeadTimeUnits = FieldTypes?.itemLeadTimeUnitOptions?.map(unit =>
            unit.value?.toLowerCase()
        );
        const filteredStoreList =
            storeList?.filter(
                item =>
                    item?.store_type?.toString()?.toLowerCase() == module?.toString()?.toLowerCase()
            ) || [];
        let selectedRackMaxCapacity = 0;

        // Required fields for Consumables - FIXED COLUMN NAMES
        if (!row?.['Item ID']) errors['Item ID'] = 'Please enter Item ID.';
        if (!row?.['Item Name']) errors['Item Name'] = 'Please enter Item Name.';
        // if (!row?.['HSN Code']) errors['HSN Code'] = 'Please enter HSN Code.';
        if (!row?.['Item UOM']) errors['Item UOM'] = 'Please select UOM.';
        // if (!row?.['Quality Check']) errors['Quality Check'] = 'Please select Quality Check.';
        if (!row?.['Minimum Order Quantity'])
            errors['Minimum Order Quantity'] = 'Please enter Minimum Order Quantity.';
        if (!row?.['Reorder Level']) errors['Reorder Level'] = 'Please enter Reorder Level.';
        if (!row?.['Lead Time']) errors['Lead Time'] = 'Please enter Lead Time.';
        if (!row?.['Lead Time Unit']) errors['Lead Time Unit'] = 'Please select Lead Time Unit.';

        // Validate dropdown options
        if (row?.['Item UOM'] && !validUOMs.includes(String(row?.['Item UOM'])?.toLowerCase())) {
            errors['Item UOM'] = 'Please select a valid UOM.';
        }
        // if (
        //     row?.['Quality Check'] &&
        //     !validQualityChecks.includes(row?.['Quality Check']?.toLowerCase())
        // ) {
        //     errors['Quality Check'] = 'Please select a valid Quality Check.';
        // }
        if (
            row?.['Lead Time Unit'] &&
            !validLeadTimeUnits.includes(String(row?.['Lead Time Unit'])?.toLowerCase())
        ) {
            errors['Lead Time Unit'] = 'Please select a valid Lead Time Unit.';
        }

        // Validate numeric fields
        if (row?.['Minimum Order Quantity'] && isNaN(Number(row?.['Minimum Order Quantity']))) {
            errors['Minimum Order Quantity'] = 'Please enter a valid number.';
        }
        if (row?.['Reorder Level'] && isNaN(Number(row?.['Reorder Level']))) {
            errors['Reorder Level'] = 'Please enter a valid number.';
        }
        if (row?.['Lead Time'] && isNaN(Number(row?.['Lead Time']))) {
            errors['Lead Time'] = 'Please enter a valid number.';
        }
        if (row?.['Max Capacity']) {
            if (!numberRegex.test(row?.['Max Capacity'])) {
                errors['Max Capacity'] = 'Please enter a valid number.';
            } else if (row?.['Max Capacity'] < 0) {
                errors['Max Capacity'] = "Max Capacity can't be less than 0.";
            }
        }

        // Validate HSN Code
        let isValidHsn = false;
        if (typeof row?.['HSN Code'] == 'string' && !isNaN(row?.['HSN Code'])) {
            isValidHsn = hsnList.some(hsn => hsn.value == row?.['HSN Code']);
        } else {
            const validHsnCodes = hsnList?.map(
                hsn =>
                    hsn?.label?.toString()?.trim()?.toLowerCase() ||
                    hsn?.hsn_unit?.toString()?.trim()?.toLowerCase()
            );
            isValidHsn = validHsnCodes?.includes(
                row?.['HSN Code']?.toString()?.trim()?.toLowerCase()
            );
        }
        if (row?.['HSN Code'] && !isValidHsn) {
            errors['HSN Code'] = 'Please select a valid HSN Code.';
        }

        // Validate Approved Vendors if provided
        if (row?.['Approved Vendors']) {
            const presentVendorList =
                typeof row?.['Approved Vendors'] == 'string'
                    ? row?.['Approved Vendors']?.split(',')?.map(item => item?.trim())
                    : Array.isArray(row?.['Approved Vendors'])
                      ? row?.['Approved Vendors']
                      : [];
            const containsTargetVendor = presentVendorList?.every(item =>
                updatedVendorsList?.includes(item?.toLowerCase())
            );

            if (!containsTargetVendor) {
                errors['Approved Vendors'] = 'Please select valid Vendor';
                presentVendorList?.forEach(item => {
                    if (
                        updatedVendorsList?.length &&
                        !updatedVendorsList?.includes(item?.toLowerCase())
                    ) {
                        if (errors['Invalid Vendors']?.length) {
                            errors['Invalid Vendors'].push(item);
                        } else {
                            errors['Invalid Vendors'] = [item];
                        }
                    }
                });
            }
        }

        if (!row?.['Store']) errors['Store'] = 'Please select store.';
        if (row?.['Store'] && filteredStoreList && filteredStoreList?.length > 0) {
            if (!findStoreByInput(filteredStoreList, row?.['Store'])) {
                errors['Store'] = 'Please select a valid store.';
            }
        }

        if (!row?.['Rack']) errors['Rack'] = 'Please select rack.';
        if (row?.['Rack']) {
            const selectedStore = findStoreByInput(filteredStoreList, row?.['Store']);

            if (!selectedStore) {
                errors['Rack'] = 'Please select store first.';
            } else {
                const subStore = findSubStoreByInput(selectedStore, row?.['Rack']);

                if (selectedStore?.sub_store?.length > 0 && !subStore) {
                    errors['Rack'] = 'Invalid rack for selected store.';
                }

                if (subStore) {
                    selectedRackMaxCapacity = Number(subStore?.sub_store_capacity) || 0;
                }
            }
        }

        if (row?.['Max Capacity'] && selectedRackMaxCapacity > 0) {
            const maxCap = Number(row?.['Max Capacity']);

            if (!isNaN(maxCap) && maxCap > selectedRackMaxCapacity) {
                errors['Max Capacity'] =
                    `Max Capacity cannot exceed Rack Capacity (${selectedRackMaxCapacity}).`;
            }
        }
    } else if (module === 'WIP') {
        const validUOMs = FieldTypes?.itemUOMOptions?.map(uom => uom.value?.toLowerCase());
        const filteredStoreList =
            storeList?.filter(
                item =>
                    item?.store_type?.toString()?.toLowerCase() == module?.toString()?.toLowerCase()
            ) || [];
        let selectedRackMaxCapacity = 0;

        if (!row?.['Item Name']) {
            errors['Item Name'] = 'Please enter Item Name.';
        }

        if (!row?.['Item UOM']) {
            errors['Item UOM'] = 'Please select UOM.';
        }

        if (row?.['Item UOM'] && !validUOMs.includes(String(row?.['Item UOM'])?.toLowerCase())) {
            errors['Item UOM'] = 'Please select a valid UOM.';
        }

        if (!row?.['Price'] && row?.['Price'] != 0) {
            errors['Price'] = 'Please enter Price.';
        }
        if (row?.['Price']) {
            if (!numberRegex.test(row?.['Price'])) {
                errors['Price'] = 'Please enter a valid price.';
            } else if (Number(row?.['Price']) < 0) {
                errors['Price'] = "Price can't be less than 0.";
            }
        }

        if (!row?.['Store']) errors['Store'] = 'Please select store.';
        if (row?.['Store'] && filteredStoreList && filteredStoreList?.length > 0) {
            if (!findStoreByInput(filteredStoreList, row?.['Store'])) {
                errors['Store'] = 'Please select a valid store.';
            }
        }

        if (!row?.['Rack']) errors['Rack'] = 'Please select rack.';
        if (row?.['Rack']) {
            const selectedStore = findStoreByInput(filteredStoreList, row?.['Store']);

            if (!selectedStore) {
                errors['Rack'] = 'Please select store first.';
            } else {
                const subStore = findSubStoreByInput(selectedStore, row?.['Rack']);

                if (selectedStore?.sub_store?.length > 0 && !subStore) {
                    errors['Rack'] = 'Invalid rack for selected store.';
                }

                if (subStore) {
                    selectedRackMaxCapacity = Number(subStore?.sub_store_capacity) || 0;
                }
            }
        }

        if (row?.['Max Capacity'] && selectedRackMaxCapacity > 0) {
            const maxCap = Number(row?.['Max Capacity']);

            if (!isNaN(maxCap) && maxCap > selectedRackMaxCapacity) {
                errors['Max Capacity'] =
                    `Max Capacity cannot exceed Rack Capacity (${selectedRackMaxCapacity}).`;
            }
        }
    } else if (module === 'Assembly Line') {
        // return Object.keys(errors).length > 0 ? errors : null;
        const updatedMachinesList = machinesList?.map(item => item?.label);
        const updatedProcessList = processList?.map(item => item?.label);

        // Validate List Name (required)
        if (!row?.['List Name']) {
            errors['List Name'] = 'Please enter list name.';
        }

        // Validate Process (required)
        if (!row?.['Process']) {
            errors['Process'] = 'Please select a process.';
        } else {
            const presentProcessList =
                typeof row?.['Process'] == 'string'
                    ? row?.['Process']?.split(',')?.map(item => item?.trim())
                    : Array.isArray(row?.['Process'])
                      ? row?.['Process']
                      : [row?.['Process']];

            const containsTargetProcess = presentProcessList?.every(item =>
                updatedProcessList?.includes(item)
            );

            if (!containsTargetProcess) {
                errors['Process'] = 'Please select valid process';
                presentProcessList?.map(item => {
                    if (updatedProcessList?.length && !updatedProcessList?.includes(item)) {
                        if (errors['Invalid Process']?.length) {
                            errors['Invalid Process'].push(item);
                        } else {
                            errors['Invalid Process'] = [item];
                        }
                    }
                });
            }
        }

        // Validate Tool Used (required)
        if (!row?.['Tool Used']) {
            errors['Tool Used'] = 'Please select a tool.';
        } else {
            // Check if tool exists in assemblyToolList
            const toolValue = row?.['Tool Used'];
            const foundTool = assemblyToolList?.find(
                tool =>
                    tool.toolID === toolValue ||
                    tool.tool_name === toolValue ||
                    tool.id.toString() === toolValue
            );

            if (!foundTool) {
                errors['Tool Used'] = 'Please select valid tool';
                errors['Invalid Tools'] = [toolValue];
            }
        }

        // Validate Machine ID (required and must be associated with selected tool)
        if (!row?.['Machine ID']) {
            errors['Machine ID'] = 'Please select a machine.';
        } else if (row?.['Tool Used']) {
            // First check if machine exists in the system
            const machineValue = row?.['Machine ID'];
            const foundMachine = machinesList?.find(
                machine =>
                    machine.label === machineValue ||
                    machine.value === machineValue ||
                    machine.machine_name === machineValue ||
                    machine.machineID === machineValue
            );

            if (!foundMachine) {
                errors['Machine ID'] = 'Please select valid machine';
                errors['Invalid Machine'] = [machineValue];
            } else {
                // Check if selected machine is associated with selected tool
                const selectedToolValue = row?.['Tool Used'];
                const selectedTool = assemblyToolList?.find(
                    tool =>
                        tool.toolID === selectedToolValue ||
                        tool.tool_name === selectedToolValue ||
                        tool.id.toString() === selectedToolValue
                );

                if (selectedTool) {
                    const associatedMachineIds = selectedTool.associated_machines || [];
                    const machineId = parseInt(foundMachine.value || foundMachine.id);

                    if (!associatedMachineIds.includes(machineId)) {
                        errors['Machine ID'] =
                            'Selected machine is not associated with the selected tool';
                        errors['Non-Associated Machine'] = [machineValue];
                    }
                }
            }
        }
    } else if (module === 'Vendor') {
        // Regex patterns for conditional validations
        const postalCodeRegex = /^[1-9][0-9]{5}$/;
        const phoneRegex = /^\+?[1-9]\d{7,14}$/;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        const ratingOptions = FieldTypes?.ratingOptions?.map(item => item?.value);

        // ============================================
        // REQUIRED FIELDS VALIDATION
        // ============================================

        // 1. Vendor Name (Required)
        if (!row?.['Vendor Name']) errors['Vendor Name'] = 'Vendor name is required.';

        // 2. Vendor Code (Required)
        if (!row?.['Vendor Code']) errors['Vendor Code'] = 'Vendor code is required.';
        else if (!/^[a-zA-Z0-9]*$/.test(row?.['Vendor Code']))
            errors['Vendor Code'] = 'Vendor code must be alphanumeric.';

        // 3. Vendor Category (Required)
        if (!row?.['Vendor Category']) errors['Vendor Category'] = 'Vendor category is required.';
        else {
            const validCategories = FieldTypes?.vendorCategory?.map(v => v.label?.toLowerCase());
            if (!validCategories?.includes(String(row?.['Vendor Category'])?.toLowerCase()))
                errors['Vendor Category'] = 'Invalid vendor category.';
        }

        // 4. Vendor Sub Category (Required & Dependent on Category)
        if (!row?.['Vendor Sub Category'])
            errors['Vendor Sub Category'] = 'Vendor sub category is required.';
        else {
            const selectedCategory = FieldTypes?.vendorCategory?.find(
                v =>
                    v.label?.toLowerCase() === row?.['Vendor Category']?.toLowerCase() ||
                    v.code?.toLowerCase() === row?.['Vendor Category']?.toLowerCase()
            );

            // If no category selected, show error
            if (!selectedCategory) {
                errors['Vendor Sub Category'] = 'Please select vendor category first.';
            } else {
                // Get valid subcategories for the selected category
                const validSubs = selectedCategory?.subs?.map(s => s.label?.toLowerCase()) || [];

                // If subcategories exist but selection doesn't match
                if (validSubs.length > 0) {
                    const inputSubCategory = row?.['Vendor Sub Category']?.toLowerCase();

                    // Check if input matches by label or code
                    const isValidSubCategory = selectedCategory?.subs?.some(
                        sub =>
                            sub.label?.toLowerCase() === inputSubCategory ||
                            sub.code?.toLowerCase() === inputSubCategory
                    );

                    if (!isValidSubCategory) {
                        errors['Vendor Sub Category'] =
                            'Invalid vendor sub category for selected category.';
                    }
                }
            }
        }

        // 5. Primary Street Address (Required)
        if (!row?.['Primary Street Address'])
            errors['Primary Street Address'] = 'Primary street address is required.';

        // 6. Primary City (Required)
        if (!row?.['Primary City']) errors['Primary City'] = 'Primary city is required.';

        // 7. Primary State / Province (Required)
        if (!row?.['Primary State / Province'])
            errors['Primary State / Province'] = 'Primary state/province is required.';

        // 8. Primary Postal Code (Required)
        if (!row?.['Primary Postal Code'])
            errors['Primary Postal Code'] = 'Primary postal code is required.';
        else {
            if (!postalCodeRegex.test(row?.['Primary Postal Code']))
                errors['Primary Postal Code'] = 'Postal code must be numeric.';
            if (String(row?.['Primary Postal Code']).length > 10)
                errors['Primary Postal Code'] = 'Postal code must be at most 10 digits.';
        }

        // 9. Primary Country (Required)
        if (!row?.['Primary Country']) errors['Primary Country'] = 'Primary country is required.';

        // 10. Primary Contact Name (Required)
        if (!row?.['Primary Contact Name'])
            errors['Primary Contact Name'] = 'Primary contact name is required.';

        // 11. Primary Contact Phone (Required)
        if (!row?.['Primary Contact Phone'])
            errors['Primary Contact Phone'] = 'Primary contact phone is required.';
        else if (!phoneRegex.test(row?.['Primary Contact Phone']))
            errors['Primary Contact Phone'] = 'Invalid phone number format.';

        // 12. GST Number (Required)
        if (!row?.['GST Number']) errors['GST Number'] = 'GST Number is required.';
        else if (!gstRegex.test(row?.['GST Number']))
            errors['GST Number'] = 'Invalid GST number format.';

        // ============================================
        // CONDITIONAL VALIDATIONS (Only if entered)
        // ============================================

        // Primary Contact Email (Validate format if entered)
        if (
            row?.['Primary Contact Email'] &&
            String(row?.['Primary Contact Email'])?.trim() !== ''
        ) {
            if (!emailRegex.test(row?.['Primary Contact Email']))
                errors['Primary Contact Email'] = 'Invalid email format.';
        }

        // Billing Contact Email (Validate format if entered)
        if (
            row?.['Billing Contact Email'] &&
            String(row?.['Billing Contact Email'])?.trim() !== ''
        ) {
            if (!emailRegex.test(row?.['Billing Contact Email']))
                errors['Billing Contact Email'] = 'Invalid email format.';
        }

        // Billing Contact Phone (Validate format if entered)
        if (
            row?.['Billing Contact Phone'] &&
            row?.['Billing Contact Phone']?.toString()?.trim() !== ''
        ) {
            if (!phoneRegex.test(row?.['Billing Contact Phone']))
                errors['Billing Contact Phone'] = 'Invalid phone number format.';
        }

        // Billing Postal Code (Validate format if entered)
        if (
            row?.['Billing Postal Code'] &&
            row?.['Billing Postal Code']?.toString()?.trim() !== ''
        ) {
            if (!postalCodeRegex.test(row?.['Billing Postal Code']))
                errors['Billing Postal Code'] = 'Postal code must be numeric.';
            if (String(row?.['Billing Postal Code']).length > 10)
                errors['Billing Postal Code'] = 'Postal code must be at most 10 digits.';
        }

        // Distance (Validate if entered)
        if (row?.['Distance'] && row?.['Distance']?.toString()?.trim() !== '') {
            if (isNaN(row?.['Distance']) || Number(row?.['Distance']) < 0)
                errors['Distance'] = 'Distance must be a positive number.';

            // If distance is provided, distance unit should also be provided
            if (!row?.['Distance Unit'] || row?.['Distance Unit']?.trim() === '')
                errors['Distance Unit'] = 'Distance unit is required when distance is provided.';
        }

        // PAN validation (if entered)
        if (row?.['PAN Number'] && String(row?.['PAN Number'])?.trim() !== '') {
            const panRegex = /^[A-Z0-9]{10}$/;
            if (!panRegex.test(row?.['PAN Number']))
                errors['PAN Number'] =
                    'Invalid PAN number format (should be 10 alphanumeric characters).';
        }

        // IFSC Code validation (if entered)
        if (row?.['IFSC Code'] && String(row?.['IFSC Code'])?.trim() !== '') {
            const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
            if (!ifscRegex.test(row?.['IFSC Code']))
                errors['IFSC Code'] = 'Invalid IFSC code format.';
        }

        // Account Number validation (if entered)
        if (row?.['Account Number'] && row?.['Account Number']?.toString()?.trim() !== '') {
            const accountNumberRegex = /^\d{9,18}$/;
            if (!accountNumberRegex.test(row?.['Account Number']))
                errors['Account Number'] = 'Account number must be 9 to 18 digits.';
        }

        // Bank Name validation (if entered)
        if (row?.['Bank Name'] && String(row?.['Bank Name'])?.trim() !== '') {
            const bankNameRegex = /^[a-zA-Z\s]{3,50}$/;
            if (!bankNameRegex.test(row?.['Bank Name']))
                errors['Bank Name'] = 'Bank name must be 3–50 letters.';
        }

        // Branch validation (if entered)
        if (row?.['Branch'] && String(row?.['Branch'])?.trim() !== '') {
            const branchRegex = /^[a-zA-Z0-9\s]{3,50}$/;
            if (!branchRegex.test(row?.['Branch']))
                errors['Branch'] = 'Branch must consist of 3–50 alphanumeric characters.';
        }

        // Registration Number validation (if entered)
        if (row?.['Registration Number'] && String(row?.['Registration Number'])?.trim() !== '') {
            if (!/^[a-zA-Z0-9\-\/]{5,30}$/.test(row?.['Registration Number']))
                errors['Registration Number'] =
                    'Invalid registration number format (5-30 alphanumeric characters with - or /).';
        }

        if (row?.['Delivery Rating'] && !ratingOptions?.includes(row?.['Delivery Rating']))
            errors['Delivery Rating'] = 'Select a valid performance rating.';

        if (row?.['Quality Rating'] && !ratingOptions?.includes(row?.['Quality Rating']))
            errors['Quality Rating'] = 'Select a valid quality rating.';
    } else if (module === 'HSN') {
        const hsnCodeRegex = /^[A-Za-z0-9_-]+$/;

        const validateRate = (value, label, errors) => {
            if (!value && value != 0) {
                errors[label] = `Please enter ${label}.`;
                return;
            }

            if (!numberRegex.test(value)) {
                errors[label] = `Please enter valid ${label}.`;
                return;
            }

            const num = Number(value);
            if (num > 100) {
                errors[label] = `${label} can't be greater than 100.`;
            } else if (num < 0) {
                errors[label] = `${label} can't be less than 0.`;
            }
        };

        const HSN_RATE_FIELDS = [
            'Domestic IGST Rate (%)',
            'Domestic CGST Rate (%)',
            'Domestic SGST Rate (%)',
            'Domestic CESS Rate (%)',
            'Deemed IGST Rate (%)',
            'Deemed CGST Rate (%)',
            'Deemed SGST Rate (%)',
            'Deemed CESS Rate (%)',
        ];

        if (!row?.['HSN Code']) errors['HSN Code'] = 'Please enter HSN Code.';
        if (row?.['HSN Code'] && !hsnCodeRegex.test(row?.['HSN Code']))
            errors['HSN Code'] =
                'HSN Code can only contain letters, numbers, hyphen (-), and underscore (_).';

        if (row?.['Commodity'] && String(row?.['Commodity'])?.trim()?.length > 500) {
            errors['Commodity'] = 'Commodity cannot exceed 500 characters.';
        }

        HSN_RATE_FIELDS.forEach(field => {
            validateRate(row?.[field], field, errors);
        });
    } else if (module == 'Products') {
        if (bulkUploadType == 'product') {
            const validProductTypes = FieldTypes?.productType?.map(item =>
                item?.value?.toLowerCase()
            );
            const validUOM = FieldTypes?.itemUOMOptions?.map(item => item?.value?.toLowerCase());

            if (!row?.['Product Type']) {
                errors['Product Type'] = 'Please select product type.';
            } else {
                if (!validProductTypes?.includes(String(row?.['Product Type'])?.toLowerCase())) {
                    errors['Product Type'] = 'Please select a valid product type.';
                }
            }

            if (!row?.['Product Name']) {
                errors['Product Name'] = 'Please enter product name.';
            } else {
                const productNameLength = String(row?.['Product Name']).trim().length;
                if (productNameLength > 200) {
                    errors['Product Name'] = 'Product Name cannot exceed 200 characters.';
                }
            }

            if (!row?.['Product Code']) {
                errors['Product Code'] = 'Please enter product code.';
            }

            if (!row?.['UOM']) {
                errors['UOM'] = 'Please select uom.';
            } else {
                if (!validUOM?.includes(String(row?.['UOM'])?.toLowerCase())) {
                    errors['UOM'] = 'Please select a valid uom.';
                }
            }

            if (!row?.['Finished Weight'] && row?.['Finished Weight'] != 0) {
                errors['Finished Weight'] = 'Please enter finished weight.';
            } else {
                if (!numberRegex?.test(row?.['Finished Weight'])) {
                    errors['Finished Weight'] = 'Please enter a valid finished weight.';
                } else if (Number(row?.['Finished Weight']) < 0) {
                    errors['Finished Weight'] = 'Finished weight must be a positive number.';
                }
            }

            if (row?.['Description'] && String(row?.['Description'])?.trim()?.length > 500) {
                errors['Description'] = 'Description cannot exceed 500 characters.';
            }

            if (!row?.['Gross Weight'] && row?.['Gross Weight'] != 0) {
                errors['Gross Weight'] = 'Please enter gross weight.';
            } else {
                if (!numberRegex?.test(row?.['Gross Weight'])) {
                    errors['Gross Weight'] = 'Please enter a valid gross weight.';
                } else if (Number(row?.['Gross Weight']) < 0) {
                    errors['Gross Weight'] = 'Gross weight must be a positive number.';
                }
            }

            if (!row?.['Cost Price'] && row?.['Cost Price'] != 0) {
                errors['Cost Price'] = 'Please enter cost price.';
            } else {
                if (!numberRegex?.test(row?.['Cost Price'])) {
                    errors['Cost Price'] = 'Please enter a valid cost price.';
                } else if (Number(row?.['Cost Price']) < 0) {
                    errors['Cost Price'] = 'Cost price must be a positive number.';
                }
            }

            if (!row?.['Safety Stock Level'] && row?.['Safety Stock Level'] != 0) {
                errors['Safety Stock Level'] = 'Please enter safety stock level.';
            } else {
                if (!numberRegex?.test(row?.['Safety Stock Level'])) {
                    errors['Safety Stock Level'] = 'Please enter a valid safety stock level.';
                } else if (Number(row?.['Safety Stock Level']) < 0) {
                    errors['Safety Stock Level'] = 'Safety stock level must be a positive number.';
                }
            }

            if (row?.['Store Name'] && storeList && storeList.length > 0) {
                const validStores = storeList?.map(
                    s => s?.label?.toLowerCase() || s?.store_name?.toLowerCase()
                );
                if (!validStores?.includes(row?.['Store Name']?.toLowerCase()))
                    errors['Store Name'] = 'Please select a valid store.';
            }

            if (row?.['Rack Name']) {
                const selectedStore = storeList?.find(
                    store =>
                        store?.label?.toLowerCase() == row?.['Store Name']?.toLowerCase() ||
                        store?.store_name?.toLowerCase() == row?.['Store Name']?.toLowerCase()
                );

                if (!selectedStore) {
                    errors['Rack Name'] = 'Please select store first.';
                } else {
                    const validSubStore =
                        selectedStore?.sub_store?.map(sub => sub?.sub_Store_name?.toLowerCase()) ||
                        [];

                    if (validSubStore?.length > 0) {
                        const inputSubStore = row?.['Rack Name']?.toLowerCase();

                        const isValidSubStore = selectedStore?.sub_store?.some(
                            sub => sub?.sub_Store_name?.toLowerCase() == inputSubStore
                        );

                        if (!isValidSubStore) {
                            errors['Rack Name'] = 'Invalid rack for selected store.';
                        }
                    }
                }
            }

            if (row?.['Maximum Stock Level']) {
                if (!numberRegex?.test(row?.['Maximum Stock Level'])) {
                    errors['Maximum Stock Level'] = 'Please enter a valid maximum stock level.';
                } else if (Number(row?.['Maximum Stock Level']) < 0) {
                    errors['Maximum Stock Level'] =
                        'Maximum stock level must be a positive number.';
                }
            }
        } else if (bulkUploadType == 'customer') {
            const updatedProductIDs = productNamesList?.map(item =>
                String(item?.product_code)?.toLowerCase()
            );
            const updatedPackaging = packagingList?.map(item =>
                String(item?.package_name)?.toLowerCase()
            );
            const updatedCustomer = clientList?.map(item =>
                String(item?.customer_name)?.toLowerCase()
            );

            if (!row?.['Product Code']) {
                errors['Product Code'] = 'Please select product code.';
            } else {
                if (!updatedProductIDs?.includes(String(row?.['Product Code'])?.toLowerCase())) {
                    errors['Product Code'] = 'Please select a valid Product Code.';
                }
            }

            if (!row?.['Customer Name']) {
                errors['Customer Name'] = 'Please select customer.';
            } else {
                if (!updatedCustomer?.includes(String(row?.['Customer Name'])?.toLowerCase())) {
                    errors['Customer Name'] = 'Please select a valid customer.';
                }
            }

            if (!row?.['Customer Product Code']) {
                errors['Customer Product Code'] = 'Please enter customer product code.';
            }

            if (
                row?.['Packaging Standard'] &&
                !updatedPackaging?.includes(String(row?.['Packaging Standard'])?.toLowerCase())
            ) {
                errors['Packaging Standard'] = 'Please select a valid packaging standard.';
            }

            if (row?.['Selling Price'] && row?.['Selling Price'] != 0) {
                if (!numberRegex?.test(row?.['Selling Price'])) {
                    errors['Selling Price'] = 'Please enter a valid selling price.';
                } else if (Number(row?.['Selling Price']) < 0) {
                    errors['Selling Price'] = 'Selling price must be a positive number.';
                }
            }
        } else if (bulkUploadType == 'component') {
            const updatedProductIDs = productNamesList?.map(item =>
                String(item?.product_code)?.toLowerCase()
            );
            const validSequenceType = FieldTypes?.sequenceType?.map(item =>
                item?.value?.toLowerCase()
            );
            const validProcessType = FieldTypes?.processTypeOptions?.map(item =>
                item?.value?.toLowerCase()
            );
            const validAssociatedMachineBool = FieldTypes?.associateMachineBool?.map(item =>
                item?.value?.toLowerCase()
            );
            const validQualityInspection = FieldTypes?.qualityInspectionOptions?.map(item =>
                item?.value?.toLowerCase()
            );
            const shopCategories = FieldTypes?.shopCategoryOptions?.map(item =>
                item?.value?.toLowerCase()
            );
            const updatedToolsList = (toolsList || [])?.map(item =>
                item?.tool_id?.toString()?.toLowerCase()?.trim()
            );
            const updatedWorkSkill = workSkillConfigList?.map(item =>
                item?.work_skill_name?.toLowerCase()
            );
            const updatedSkillLevel = workSkillConfigList
                ?.find(
                    item =>
                        item?.work_skill_name?.toLowerCase() ==
                        String(row?.['Work Skill'])?.toLowerCase()
                )
                ?.skill_levels?.map(item => item?.toLowerCase());
            const validCategory = FieldTypes?.itemCategoryOptions?.map(item =>
                item?.value?.toLowerCase()
            );
            const updatedItemNames = itemMasterNamesList?.map(item =>
                item?.item_name?.toLowerCase()
            );
            const updatedItemSizes = itemMasterNamesList?.map(item =>
                String(item?.item_size || '')
                    .trim()
                    .toLowerCase()
            );
            const updatedWIPItemNames = itemMasterWIPList?.map(item =>
                item?.item_name?.toLowerCase()?.trim()
            );
            const updatedProductNamesList = productNamesList?.map(item =>
                item?.product_name?.toLowerCase()?.trim()
            );
            const validUOMs = FieldTypes?.itemUOMOptions?.map(uom => uom.value?.toLowerCase());
            const validStores = storeList?.map(
                s => s?.label?.toLowerCase() || s?.store_name?.toLowerCase()
            );
            const validOutputCategories = FieldTypes?.outputCategory?.map(item =>
                item?.value?.toLowerCase()
            );
            if (!row?.['Product Code']) {
                errors['Product Code'] = 'Please select product id.';
            } else {
                if (!updatedProductIDs?.includes(String(row?.['Product Code'])?.toLowerCase())) {
                    errors['Product Code'] = 'Please select a valid Product Code.';
                }
            }

            if (!row?.['Component Name']) {
                errors['Component Name'] = 'Please enter component name.';
            }

            const sequenceIdRegex = /^SID-\d+$/i;

            if (!row?.['Sequence ID']) {
                errors['Sequence ID'] = 'Please enter Sequence ID.';
            } else {
                const sequenceIdStr = String(row?.['Sequence ID']).trim();

                if (!sequenceIdRegex.test(sequenceIdStr)) {
                    errors['Sequence ID'] =
                        'Sequence ID must start with "SID-" followed by numbers only (e.g., SID-001, SID-123).';
                } else {
                    const parts = sequenceIdStr.toUpperCase().split('-');
                    if (parts.length === 2) {
                        const numberPart = parts[1];
                        if (!/^\d+$/.test(numberPart)) {
                            errors['Sequence ID'] =
                                'The part after SID- must contain only numbers.';
                        }
                    } else if (parts.length > 2) {
                        errors['Sequence ID'] =
                            'Sequence ID must contain only one hyphen after SID.';
                    }
                }
            }

            if (!row?.['Sequence Type']) errors['Sequence Type'] = 'Please select sequnence type.';
            else {
                if (!validSequenceType?.includes(String(row?.['Sequence Type'])?.toLowerCase())) {
                    errors['Sequence Type'] = 'Please select valid sequence type';
                }
            }

            if (!row?.['Process Type']) errors['Process Type'] = 'Please select process type.';
            else {
                if (!validProcessType?.includes(String(row?.['Process Type'])?.toLowerCase())) {
                    errors['Process Type'] = 'Please select valid process type.';
                }
            }

            if (!row?.['Process Name']) errors['Process Name'] = 'Please enter process name.';

            if (!row?.['Shop Category']) errors['Shop Category'] = 'Please select shop category.';
            else {
                if (!shopCategories?.includes(String(row?.['Shop Category'])?.toLowerCase())) {
                    errors['Shop Category'] = 'Please select valid shop category.';
                }
            }

            if (
                row?.['Sequence Type']?.toString()?.toLowerCase()?.trim() !== 'job work' &&
                row?.['Process Type']?.toString()?.toLowerCase()?.trim() !== 'jobwork'
            ) {
                if (!row?.['Process Cycle Time'] && row?.['Process Cycle Time'] != 0) {
                    errors['Process Cycle Time'] = 'Please enter process cycle time.';
                } else {
                    if (!numberRegex?.test(row?.['Process Cycle Time'])) {
                        errors['Process Cycle Time'] = 'Please enter a valid process cycle time.';
                    } else if (Number(row?.['Process Cycle Time']) < 0) {
                        errors['Process Cycle Time'] =
                            'Process cycle time must be a positive number.';
                    }
                }

                if (row?.['Tool ID']) {
                    if (
                        !updatedToolsList?.includes(
                            row?.['Tool ID']?.toString()?.toLowerCase()?.trim()
                        )
                    ) {
                        errors['Tool ID'] = 'Please select valid tool.';
                    }
                }

                if (row?.['Machine (Yes or No)']) {
                    if (
                        !validAssociatedMachineBool?.includes(
                            String(row?.['Machine (Yes or No)'])?.toLowerCase()
                        )
                    ) {
                        errors['Machine (Yes or No)'] =
                            'Please select valid machine (yes or no) option.';
                    }
                }

                if (row?.['Work Skill']) {
                    if (!updatedWorkSkill?.includes(String(row?.['Work Skill'])?.toLowerCase())) {
                        errors['Work Skill'] = 'Please select valid work skill.';
                    }
                }

                if (row?.['Skill Level']) {
                    if (!row?.['Work Skill'])
                        errors['Skill Level'] = 'Please select work skill first.';
                    else {
                        if (
                            !updatedSkillLevel?.includes(
                                String(row?.['Skill Level'])?.toLowerCase()
                            )
                        ) {
                            errors['Skill Level'] = 'Please select valid skill level';
                        }
                    }
                }

                if (!row?.['No. of Workers'] && row?.['No. of Workers'] != 0) {
                    errors['No. of Workers'] = 'Please enter no. of workers.';
                } else {
                    if (!numberRegex?.test(row?.['No. of Workers'])) {
                        errors['No. of Workers'] = 'Please enter valid no. of workers.';
                    } else if (Number(row?.['No. of Workers']) < 0) {
                        errors['No. of Workers'] = 'No. of workers must be a positive number.';
                    }
                }
            }

            if (!row?.['Input Item Category'])
                errors['Input Item Category'] = 'Please select input item category';
            else {
                if (!validCategory?.includes(String(row?.['Input Item Category'])?.toLowerCase())) {
                    errors['Input Item Category'] = 'Please select a valid input item category.';
                }
            }

            if (!row?.['Item']) errors['Item'] = 'Please select item.';
            else {
                const itemValue = String(row?.['Item'])?.trim()?.toLowerCase();
                const categoryValue = String(row?.['Input Item Category'] || '')
                    ?.trim()
                    ?.toLowerCase();

                if (categoryValue === 'raw material') {
                    if (
                        !updatedItemNames?.includes(itemValue) &&
                        !updatedItemSizes?.includes(itemValue)
                    ) {
                        errors['Item'] = 'Please select valid item.';
                    }
                } else {
                    if (categoryValue === 'wip') {
                        if (!updatedWIPItemNames?.includes(itemValue)) {
                            errors['Item'] = 'Please select valid item.';
                        }
                    } else {
                        if (!updatedItemNames?.includes(itemValue)) {
                            errors['Item'] = 'Please select valid item.';
                        }
                    }
                }
            }

            if (!row?.['Quantity'] && row?.['Quantity'] != 0) {
                errors['Quantity'] = 'Please enter quantity.';
            } else {
                if (!numberRegex?.test(row?.['Quantity'])) {
                    errors['Quantity'] = 'Please enter valid quantity.';
                } else if (Number(row?.['Quantity']) < 0) {
                    errors['Quantity'] = 'Quantity must be a positive number.';
                }
            }

            if (!row?.['Output Category']) {
                errors['Output Category'] = 'Please select output category';
            } else {
                if (
                    !validOutputCategories?.includes(
                        row?.['Output Category']?.toString()?.trim()?.toLowerCase()
                    )
                ) {
                    errors['Output Category'] = 'Please select valid output category.';
                }
            }

            if (!row?.['Output Name']) errors['Output Name'] = 'Please select output name.';
            else {
                const categoryValue = row?.['Output Category']?.toString()?.trim()?.toLowerCase();

                const optionsList =
                    categoryValue == 'wip'
                        ? updatedWIPItemNames
                        : categoryValue == 'finished goods'
                          ? updatedProductNamesList
                          : [];

                if (
                    !optionsList?.includes(row?.['Output Name']?.toString()?.trim()?.toLowerCase())
                ) {
                    errors['Output Name'] = 'Please select valid output name.';
                }
            }

            if (!row?.['Output Quantity'] && row?.['Output Quantity'] != 0) {
                errors['Output Quantity'] = 'Please enter output quantity.';
            } else {
                if (!numberRegex?.test(row?.['Output Quantity'])) {
                    errors['Output Quantity'] = 'Please enter valid output quantity.';
                } else if (Number(row?.['Output Quantity']) < 0) {
                    errors['Output Quantity'] = 'Output quantity must be a positive number.';
                }
            }

            if (row?.['Scrap Quantity']) {
                if (!numberRegex?.test(row?.['Scrap Quantity'])) {
                    errors['Scrap Quantity'] = 'Please enter valid scrap quantity.';
                } else if (Number(row?.['Scrap Quantity']) < 0) {
                    errors['Scrap Quantity'] = 'Scrap quantity must be a positive number.';
                }
            }

            if (row?.['Scrap UOM'] && String(row?.['Scrap UOM'])?.trim() !== '') {
                if (!validUOMs?.includes(String(row?.['Scrap UOM'])?.toLowerCase())) {
                    errors['Scrap UOM'] = 'Please select valid scrap uom.';
                }
            }

            if (row?.['Scrap Store']) {
                if (!validStores?.includes(row?.['Scrap Store']?.toLowerCase())) {
                    errors['Scrap Store'] = 'Please select a valid store.';
                }
            }

            if (row?.['Scrap Rack']) {
                const selectedStore = storeList?.find(
                    store =>
                        store?.label?.toLowerCase() === row?.['Scrap Store']?.toLowerCase() ||
                        store?.store_name?.toLowerCase() === row?.['Scrap Store']?.toLowerCase()
                );

                if (!selectedStore) {
                    errors['Scrap Rack'] = 'Please select scrap store first.';
                } else {
                    const validSubStore =
                        selectedStore?.sub_store?.map(sub => sub?.sub_Store_name?.toLowerCase()) ||
                        [];

                    if (validSubStore?.length > 0) {
                        const inputSubStore = row?.['Scrap Rack']?.toLowerCase();

                        const isValidSubStore = selectedStore?.sub_store?.some(
                            sub => sub?.sub_Store_name?.toLowerCase() === inputSubStore
                        );

                        if (!isValidSubStore) {
                            errors['Scrap Rack'] = 'Invalid scrap rack for selected scrap store.';
                        }
                    }
                }
            }

            if (row?.['Quality Inspection']) {
                if (
                    !validQualityInspection?.includes(
                        String(row?.['Quality Inspection'])?.toLowerCase()
                    )
                ) {
                    errors['Quality Inspection'] = 'Please select a valid quality inspection.';
                }
            }
        }
    } else if (module == 'Customer') {
        const industryTypesUpdatedOpts = FieldTypes?.industryTypesOptions?.map(item =>
            item?.value?.toLowerCase()
        );
        const postalCodeRegex = /^[0-9]+$/;
        const phoneRegex = /^\+?[1-9]\d{7,14}$/;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const gstRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        const panRegex = /^[A-Z0-9]{10}$/;
        const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
        const accountNumberRegex = /^\d{9,18}$/;
        const bankNameRegex = /^[a-zA-Z\s]{3,50}$/;
        const branchRegex = /^[a-zA-Z0-9\s]{3,50}$/;
        const registrationNoRegex = /^[a-zA-Z0-9\-\/]{5,30}$/;

        if (!row?.['Customer Name']) errors['Customer Name'] = 'Customer name is required.';

        if (!row?.['Customer Code']) errors['Customer Code'] = 'Customer code is required.';
        else if (!/^[a-zA-Z0-9]*$/.test(row?.['Customer Code']))
            errors['Customer Code'] = 'Customer code must be alphanumeric.';

        if (!row?.['Industry Type']) errors['Industry Type'] = 'Industry type is required.';
        else if (!industryTypesUpdatedOpts?.includes(String(row?.['Industry Type'])?.toLowerCase()))
            errors['Industry Type'] = 'Select a valid industry type.';

        if (!row?.['Primary Street Address'])
            errors['Primary Street Address'] = 'Primary street address is required.';

        if (!row?.['Primary City']) errors['Primary City'] = 'Primary city is required.';

        if (!row?.['Primary State/Province'])
            errors['Primary State/Province'] = 'Primary state/province is required.';

        if (!row?.['Primary Postal Code'])
            errors['Primary Postal Code'] = 'Primary postal code is required.';
        else {
            if (!postalCodeRegex.test(row?.['Primary Postal Code']))
                errors['Primary Postal Code'] = 'Postal code must be numeric.';
            if (String(row?.['Primary Postal Code']).length > 10)
                errors['Primary Postal Code'] = 'Postal code must be at most 10 digits.';
        }

        if (!row?.['Billing Street Address'])
            errors['Billing Street Address'] = 'Billing street address is required.';

        if (!row?.['Billing City']) errors['Billing City'] = 'Billing city is required.';

        if (!row?.['Billing State/Province'])
            errors['Billing State/Province'] = 'Billing state/province is required.';

        if (!row?.['Billing Postal Code'])
            errors['Billing Postal Code'] = 'Billing postal code is required.';
        else {
            if (!postalCodeRegex.test(row?.['Billing Postal Code']))
                errors['Billing Postal Code'] = 'Postal code must be numeric.';
            if (String(row?.['Billing Postal Code']).length > 10)
                errors['Billing Postal Code'] = 'Postal code must be at most 10 digits.';
        }

        if (!row?.['Primary Contact Name'])
            errors['Primary Contact Name'] = 'Primary contact name is required.';

        if (
            row?.['Primary Contact Email'] &&
            String(row?.['Primary Contact Email'])?.trim() !== ''
        ) {
            if (!emailRegex.test(row?.['Primary Contact Email']))
                errors['Primary Contact Email'] = 'Invalid email format.';
        }

        if (!row?.['Primary Contact Phone'])
            errors['Primary Contact Phone'] = 'Primary contact phone is required.';
        else if (!phoneRegex.test(row?.['Primary Contact Phone']))
            errors['Primary Contact Phone'] = 'Invalid phone number format.';

        if (!row?.['Primary Contact Position'])
            errors['Primary Contact Position'] = 'Primary Contact Position is required.';

        if (
            row?.['Billing Contact Email'] &&
            String(row?.['Billing Contact Email'])?.trim() !== ''
        ) {
            if (!emailRegex.test(row?.['Billing Contact Email']))
                errors['Billing Contact Email'] = 'Invalid email format.';
        }

        if (
            row?.['Billing Contact Phone'] &&
            row?.['Billing Contact Phone']?.toString()?.trim() !== ''
        ) {
            if (!phoneRegex.test(row?.['Billing Contact Phone']))
                errors['Billing Contact Phone'] = 'Invalid phone number format.';
        }

        if (
            row?.['Billing Postal Code'] &&
            row?.['Billing Postal Code']?.toString()?.trim() !== ''
        ) {
            if (!postalCodeRegex.test(row?.['Billing Postal Code']))
                errors['Billing Postal Code'] = 'Postal code must be numeric.';
            if (String(row?.['Billing Postal Code']).length > 10)
                errors['Billing Postal Code'] = 'Postal code must be at most 10 digits.';
        }

        if (row?.['PAN Number'] && String(row?.['PAN Number'])?.trim() !== '') {
            if (!panRegex.test(row?.['PAN Number']))
                errors['PAN Number'] =
                    'Invalid PAN number format (should be 10 alphanumeric characters).';
        }

        // IFSC Code validation (if entered)
        if (row?.['IFSC Code'] && String(row?.['IFSC Code'])?.trim() !== '') {
            if (!ifscRegex.test(row?.['IFSC Code']))
                errors['IFSC Code'] = 'Invalid IFSC code format.';
        }

        // Account Number validation (if entered)
        if (row?.['Account Number'] && row?.['Account Number']?.toString()?.trim() !== '') {
            if (!accountNumberRegex.test(row?.['Account Number']))
                errors['Account Number'] = 'Account number must be 9 to 18 digits.';
        }

        // Bank Name validation (if entered)
        if (row?.['Bank Name'] && String(row?.['Bank Name'])?.trim() !== '') {
            if (!bankNameRegex.test(row?.['Bank Name']))
                errors['Bank Name'] = 'Bank name must be 3–50 letters.';
        }

        // Branch validation (if entered)
        if (row?.['Branch'] && String(row?.['Branch'])?.trim() !== '') {
            if (!branchRegex.test(row?.['Branch']))
                errors['Branch'] = 'Branch must consist of 3–50 alphanumeric characters.';
        }

        // Registration Number validation (if entered)
        if (row?.['Registration Number'] && String(row?.['Registration Number'])?.trim() !== '') {
            if (!registrationNoRegex.test(row?.['Registration Number']))
                errors['Registration Number'] =
                    'Invalid registration number format (5-30 alphanumeric characters with - or /).';
        }

        if (row?.['GST Number'] && String(row?.['GST Number'])?.trim() !== '') {
            if (!gstRegex.test(row?.['GST Number']))
                errors['GST Number'] = 'Invalid GST number format.';
        }
    } else if (module === 'Grade') {
        if (!row?.['Grade Name'] || String(row?.['Grade Name'])?.trim() === '') {
            errors['Grade Name'] = 'Please enter grade name.';
        }

        if (!row?.['Category'] || String(row?.['Category'])?.trim() === '') {
            errors['Category'] = 'Please enter category.';
        } else {
            const validCategories = FieldTypes?.gradeCategoryList?.map(cat =>
                cat?.value?.toLowerCase()
            );
            if (validCategories && validCategories.length > 0) {
                if (!validCategories.includes(String(row?.['Category'])?.toLowerCase())) {
                    errors['Category'] = 'Please select a valid category.';
                }
            }
        }

        if (!row?.['Parameter Type'] || String(row?.['Parameter Type'])?.trim() === '') {
            errors['Parameter Type'] = 'Please enter parameter type.';
        }

        if (!row?.['Parameter Name'] || String(row?.['Parameter Name'])?.trim() === '') {
            errors['Parameter Name'] = 'Please enter parameter name.';
        }

        if (!row?.['Unit'] || String(row?.['Unit'])?.trim() === '') {
            errors['Unit'] = 'Please enter unit.';
        } else {
            const validUnits = FieldTypes?.gradeUnitList?.map(unit => unit?.label?.toLowerCase());
            if (validUnits && validUnits.length > 0) {
                if (!validUnits.includes(String(row?.['Unit'])?.toLowerCase())) {
                    errors['Unit'] = 'Please select a valid unit from Unit Master.';
                }
            }
        }

        if (
            row?.['Min Value'] &&
            row?.['Min Value'] !== null &&
            row?.['Min Value'] !== undefined &&
            row?.['Min Value'] !== ''
        ) {
            if (!numberRegex.test(row?.['Min Value'])) {
                errors['Min Value'] = 'Please enter a valid numeric value.';
            }
        }

        if (
            row?.['Max Value'] &&
            row?.['Max Value'] !== null &&
            row?.['Max Value'] !== undefined &&
            row?.['Max Value'] !== ''
        ) {
            if (!numberRegex.test(row?.['Max Value'])) {
                errors['Max Value'] = 'Please enter a valid numeric value.';
            }
        }

        if (row?.['Min Value'] && row?.['Max Value']) {
            const minCap = Number(row?.['Min Value']);
            const maxCap = Number(row?.['Max Value']);

            if (!isNaN(minCap) && !isNaN(maxCap) && minCap > maxCap) {
                errors['Min Value'] = 'Min value cannot be greater than max value.';
            }
        }

        if (row?.['Grade Name'] && String(row?.['Grade Name'])?.trim() !== '') {
            const gradeName = String(row?.['Grade Name'])?.trim();

            const sameGradeRows =
                allRows?.filter(
                    r =>
                        String(r?.['Grade Name'])?.trim()?.toLowerCase() ===
                        gradeName?.toLowerCase()
                ) || [];

            if (sameGradeRows.length > 1) {
                const orders = sameGradeRows
                    .map(r => r?.['Parameter Order'])
                    .filter(order => order !== null && order !== undefined && order !== '')
                    .map(order => Number(order))
                    .sort((a, b) => a - b);

                if (orders.length > 0) {
                    let hasGaps = false;
                    for (let i = 0; i < orders.length - 1; i++) {
                        if (orders[i + 1] - orders[i] !== 1) {
                            hasGaps = true;
                            break;
                        }
                    }

                    if (hasGaps || orders[0] !== 1) {
                        errors['Parameter Order'] =
                            `Parameter order for grade "${gradeName}" must be sequential (1, 2, 3, ...). Current orders: ${orders.join(', ')}`;
                    }
                }
            }
        }
    } else if (module === 'Employee') {
        // Regex patterns
        const alphabetsRegex = /^[A-Za-z\s]+$/;
        const alphanumericRegex = /^[A-Za-z0-9-]+$/;
        const numericRegex = /^\d+$/;
        // Employee ID format: TenantCode-Numbers (e.g., NSI-001, ABC-123)
        const employeeIdRegex = /^[A-Z]+-\d+$/;
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const phoneRegex = /^\d{10}$/;
        const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
        const aadhaarRegex = /^\d{12}$/;

        // Helper function to check if field is empty
        const isEmpty = value => {
            return value === null || value === undefined || String(value).trim() === '';
        };

        // Get valid options from actual data lists with safety checks
        const validGenders = ['male', 'female', 'other'];
        const validMaritalStatuses = (FieldTypes?.maritalStatusOptions || []).map(item =>
            item?.value?.toLowerCase()
        );
        const validEmploymentTypes = (FieldTypes?.employmentTypeOptions || []).map(item =>
            item?.value?.toLowerCase()
        );
        const validLocations = (FieldTypes?.locationOptions || []).map(item =>
            item?.value?.toLowerCase()
        );
        const validEmploymentStatuses =
            FieldTypes?.employmentStatusOptions?.map(item => item?.value?.toLowerCase()) || [];

        // Department validation - check against actual departmentList (passed as parameter)
        const validDepartmentNames = (departmentList || []).map(dept =>
            dept?.department_name?.toLowerCase()
        );
        const validDepartmentIds = (departmentList || []).map(dept => String(dept?.id));

        // Role validation - check against actual rolesList (passed as parameter)
        const validRoleNames = (rolesList || []).map(role => role?.role_name?.toLowerCase());
        const validRoleIds = (rolesList || []).map(role => String(role?.id));

        // Reporting Manager validation - check against actual employeeList
        const validManagerIds = (userNamesList || []).map(emp => String(emp?.id));
        const validManagerNames = (userNamesList || []).map(emp =>
            `${emp?.first_name || ''} ${emp?.last_name || ''}`.trim().toLowerCase()
        );
        const validManagerEmployeeIds = (userNamesList || []).map(emp =>
            String(emp?.employee_id || '')?.toLowerCase()
        );

        // Function to check if department exists (by name OR id)
        const isDepartmentValid = value => {
            if (isEmpty(value)) return false;
            const valStr = String(value).trim();
            const valLower = valStr.toLowerCase();
            return validDepartmentNames.includes(valLower) || validDepartmentIds.includes(valStr);
        };

        // Function to get valid designations for a department
        const getValidDesignationsForDepartment = departmentValue => {
            if (isEmpty(departmentValue)) return [];
            if (!departmentList || departmentList.length === 0) return [];

            const valStr = String(departmentValue).trim();
            const valLower = valStr.toLowerCase();

            // Find department by name or ID
            const dept = departmentList.find(
                d => d?.department_name?.toLowerCase() === valLower || String(d?.id) === valStr
            );

            if (!dept || !dept.designation) return [];

            return (dept.designation || [])
                .filter(desig => desig?.name && String(desig.name).trim() !== '')
                .map(desig => desig?.name?.toLowerCase());
        };

        // Function to check if designation is valid for given department
        const isDesignationValid = (departmentValue, designationValue) => {
            if (isEmpty(departmentValue) || isEmpty(designationValue)) return false;

            const validDesignations = getValidDesignationsForDepartment(departmentValue);
            if (validDesignations.length === 0) return true; // No designations defined for dept

            const desigLower = String(designationValue).trim().toLowerCase();
            return validDesignations.includes(desigLower);
        };

        // Function to check if role exists (by name OR id)
        const isRoleValid = value => {
            if (isEmpty(value)) return false;
            const valStr = String(value).trim();
            const valLower = valStr.toLowerCase();
            return validRoleNames.includes(valLower) || validRoleIds.includes(valStr);
        };

        // Function to check if reporting manager exists (by ID OR full name OR employee_id)
        const isReportingManagerValid = value => {
            if (isEmpty(value)) return false;
            const valStr = String(value).trim();
            const valLower = valStr.toLowerCase();
            return (
                validManagerIds.includes(valStr) ||
                validManagerNames.includes(valLower) ||
                validManagerEmployeeIds.includes(valLower)
            );
        };

        // ===== MANDATORY FIELD VALIDATIONS =====

        // Employee ID - Format: TENANTCODE-NUMBERS (e.g., NSI-001)
        // Employee ID - Format: TENANTCODE-NUMBERS (e.g., NSI-001)
        if (isEmpty(row?.['Employee ID'])) {
            errors['Employee ID'] = 'Please enter Employee ID.';
        } else {
            const employeeIdStr = String(row?.['Employee ID']).trim().toUpperCase();
            const tenantCode = userData?.Tenant?.tenant_code?.trim().toUpperCase(); // Replace with your actual tenant code variable

            // Check if format starts with tenant code and has hyphen
            if (!employeeIdStr.startsWith(tenantCode + '-')) {
                errors['Employee ID'] =
                    `Employee ID must start with ${tenantCode}- (e.g., ${tenantCode}-001).`;
            } else {
                // Extract the number part after the hyphen
                const parts = employeeIdStr.split('-');

                if (parts.length !== 2) {
                    errors['Employee ID'] =
                        `Employee ID must be in format: ${tenantCode}-XXX (e.g., ${tenantCode}-001).`;
                } else {
                    const numberPart = parts[1];

                    // Check if number part contains only digits
                    if (!/^\d+$/.test(numberPart)) {
                        errors['Employee ID'] = 'The part after hyphen must contain only numbers.';
                    }
                    // Check if number part has 3-6 digits
                    else if (numberPart.length < 3 || numberPart.length > 6) {
                        errors['Employee ID'] =
                            'Employee ID must have 3-6 digits after the hyphen.';
                    }
                }
            }
        }

        // First Name
        if (isEmpty(row?.['First Name'])) {
            errors['First Name'] = 'Please enter First Name.';
        } else {
            if (!alphabetsRegex.test(row?.['First Name'])) {
                errors['First Name'] = 'First Name must contain alphabets only.';
            } else if (row?.['First Name'].trim().length < 2) {
                errors['First Name'] = 'First Name must be at least 2 characters.';
            }
        }

        // Last Name
        if (isEmpty(row?.['Last Name'])) {
            errors['Last Name'] = 'Please enter Last Name.';
        } else {
            if (!alphabetsRegex.test(row?.['Last Name'])) {
                errors['Last Name'] = 'Last Name must contain alphabets only.';
            }
        }

        // Gender
        if (isEmpty(row?.['Gender'])) {
            errors['Gender'] = 'Please select Gender.';
        } else {
            if (!validGenders.includes(String(row?.['Gender'])?.toLowerCase())) {
                errors['Gender'] = 'Gender must be Male, Female, or Other.';
            }
        }

        // Date of Birth
        if (isEmpty(row?.['Date of Birth'])) {
            errors['Date of Birth'] = 'Please enter Date of Birth.';
        } else {
            if (!isValidDate(row?.['Date of Birth'])) {
                errors['Date of Birth'] = 'Please enter a valid Date of Birth.';
            } else {
                const dob = new Date(row?.['Date of Birth']);
                const today = new Date();
                if (dob > today) {
                    errors['Date of Birth'] = 'Date of Birth cannot be a future date.';
                }
            }
        }

        // Marital Status
        if (isEmpty(row?.['Marital Status'])) {
            errors['Marital Status'] = 'Please select Marital Status.';
        } else {
            if (
                validMaritalStatuses.length > 0 &&
                !validMaritalStatuses.includes(String(row?.['Marital Status'])?.toLowerCase())
            ) {
                errors['Marital Status'] = 'Please select a valid Marital Status from the options.';
            }
        }

        // Work Email
        if (isEmpty(row?.['Work Email']) && isEmpty(row?.['Work Email'])) {
            errors['Work Email'] = 'Please enter Work Email.';
        } else {
            const emailToValidate = row?.['Work Email'] || row?.['Work Email'];
            if (!emailRegex.test(emailToValidate)) {
                errors['Work Email'] = 'Please enter a valid email format.';
            }
        }

        // Employment Type
        if (isEmpty(row?.['Employment Type'])) {
            errors['Employment Type'] = 'Please select Employment Type.';
        } else {
            if (
                validEmploymentTypes.length > 0 &&
                !validEmploymentTypes.includes(String(row?.['Employment Type'])?.toLowerCase())
            ) {
                errors['Employment Type'] =
                    'Please select a valid Employment Type from the options.';
            }
        }

        // Department - IMPROVED VALIDATION WITH LIST CHECK
        if (isEmpty(row?.['Department'])) {
            errors['Department'] = 'Please select Department.';
        } else {
            // Check if list is provided and has data
            if (!departmentList || departmentList.length === 0) {
                // If no department list is available, skip validation
                console.warn('Department list not available for validation');
            } else {
                // Validate against available department list
                if (!isDepartmentValid(row?.['Department'])) {
                    errors['Department'] =
                        `Department "${row?.['Department']}" does not exist in Department Master. Please select from available options.`;
                }
            }
        }

        // Designation - IMPROVED VALIDATION WITH LIST CHECK (depends on Department)
        if (isEmpty(row?.['Designation'])) {
            errors['Designation'] = 'Please select Designation.';
        } else {
            if (isEmpty(row?.['Department'])) {
                errors['Designation'] = 'Please select Department first.';
            } else {
                // Check if list is provided and has data
                if (!departmentList || departmentList.length === 0) {
                    // If no department list is available, skip validation
                    console.warn('Department list not available for designation validation');
                } else {
                    const validDesignations = getValidDesignationsForDepartment(
                        row?.['Department']
                    );
                    if (
                        validDesignations.length > 0 &&
                        !isDesignationValid(row?.['Department'], row?.['Designation'])
                    ) {
                        errors['Designation'] =
                            `Designation "${row?.['Designation']}" does not exist for selected Department. Please select from available options.`;
                    }
                }
            }
        }

        // Location
        if (isEmpty(row?.['Location'])) {
            errors['Location'] = 'Please select Location.';
        } else {
            if (
                validLocations.length > 0 &&
                !validLocations.includes(String(row?.['Location'])?.toLowerCase())
            ) {
                errors['Location'] = 'Please select a valid Location from the options.';
            }
        }

        // Reporting Manager - IMPROVED VALIDATION WITH LIST CHECK
        if (isEmpty(row?.['Reporting Manager'])) {
            errors['Reporting Manager'] = 'Please select Reporting Manager.';
        } else {
            // Check if list is provided and has data
            if (!userNamesList || userNamesList.length === 0) {
                // If no user list is available, skip validation
                console.warn('User list not available for Reporting Manager validation');
            } else {
                // Validate against available user list
                if (!isReportingManagerValid(row?.['Reporting Manager'])) {
                    errors['Reporting Manager'] =
                        `Reporting Manager "${row?.['Reporting Manager']}" does not exist in system. Please select from available employees.`;
                }
            }
        }

        // Date of Joining
        if (isEmpty(row?.['Date of Joining'])) {
            errors['Date of Joining'] = 'Please enter Date of Joining.';
        } else {
            if (!isValidDate(row?.['Date of Joining'])) {
                errors['Date of Joining'] = 'Please enter a valid Date of Joining.';
            } else {
                if (row?.['Date of Birth'] && isValidDate(row?.['Date of Birth'])) {
                    const dob = new Date(row?.['Date of Birth']);
                    const doj = new Date(row?.['Date of Joining']);
                    if (doj < dob) {
                        errors['Date of Joining'] =
                            'Date of Joining cannot be before Date of Birth.';
                    }
                }
            }
        }

        // Employment Status
        if (isEmpty(row?.['Employment Status'])) {
            errors['Employment Status'] = 'Please select Employment Status.';
        } else {
            if (
                row?.['Employment Status'] &&
                !validEmploymentStatuses.includes(String(row?.['Employment Status'])?.toLowerCase())
            ) {
                errors['Employment Status'] = 'Please select a valid Employment Status.';
            }
        }

        // Role - IMPROVED VALIDATION
        if (isEmpty(row?.['Role'])) {
            errors['Role'] = 'Please select Role.';
        } else {
            if (rolesList && rolesList.length > 0) {
                if (!isRoleValid(row?.['Role'])) {
                    errors['Role'] =
                        `Role "${row?.['Role']}" does not exist in Role Master. Please select from available roles.`;
                }
            }
        }

        // PAN Number
        if (isEmpty(row?.['PAN Number'])) {
            errors['PAN Number'] = 'Please enter PAN Number.';
        } else {
            if (!panRegex.test(row?.['PAN Number'])) {
                errors['PAN Number'] = 'PAN Number must be in valid format (e.g., ABCDE1234F).';
            }
        }

        // Aadhaar Number
        if (isEmpty(row?.['Aadhaar Number'])) {
            errors['Aadhaar Number'] = 'Please enter Aadhaar Number.';
        } else {
            const aadhaarStr = String(row?.['Aadhaar Number']).trim();
            if (!aadhaarRegex.test(aadhaarStr)) {
                errors['Aadhaar Number'] = 'Aadhaar Number must be 12 digits.';
            }
        }

        // Relevant Experience
        if (isEmpty(row?.['Relevant Experience']) && row?.['Relevant Experience'] !== 0) {
            errors['Relevant Experience'] = 'Please enter Relevant Experience.';
        } else {
            if (!numberRegex.test(row?.['Relevant Experience'])) {
                errors['Relevant Experience'] = 'Relevant Experience must be numeric and >= 0.';
            } else if (Number(row?.['Relevant Experience']) < 0) {
                errors['Relevant Experience'] = 'Relevant Experience cannot be negative.';
            }
        }

        // ===== OPTIONAL FIELD VALIDATIONS =====

        if (!isEmpty(row?.['Phone'])) {
            const phoneStr = String(row?.['Phone']).trim();
            if (!phoneRegex.test(phoneStr)) {
                errors['Phone'] = 'Phone must be 10 digits.';
            }
        }

        if (!isEmpty(row?.['Emergency Contact Number'])) {
            const emergencyStr = String(row?.['Emergency Contact Number']).trim();
            if (!phoneRegex.test(emergencyStr)) {
                errors['Emergency Contact Number'] = 'Emergency Contact Number must be 10 digits.';
            }
        }

        if (!isEmpty(row?.["Father's Name"])) {
            if (!alphabetsRegex.test(row?.["Father's Name"])) {
                errors["Father's Name"] = "Father's Name must contain alphabets only.";
            }
        }
    } else if (module === 'Work Skill') {
        if (!row?.['Work Skill Name'] || String(row?.['Work Skill Name']).trim() === '') {
            errors['Work Skill Name'] = 'Please enter Work Skill name.';
        }

        const skillLevelFields = [
            'Applicable Skill Level 1',
            'Applicable Skill Level 2',
            'Applicable Skill Level 3',
            'Applicable Skill Level 4',
            'Applicable Skill Level 5',
        ];

        const hasAnySkillLevel = skillLevelFields.some(
            field => row?.[field] && String(row?.[field]).trim() !== ''
        );

        if (!hasAnySkillLevel) {
            errors['Applicable Skill Level 1'] = 'At least one skill level is required.';
        }
    } else if (module === 'Store') {
        const storeName = row?.['Store Name']?.toString()?.trim();
        const storeType = row?.['Store Type']?.toString()?.trim();
        const headNameInput = row?.['Store Head Name']?.toString()?.trim();
        const location = row?.['Location']?.toString()?.trim();
        const rackName = row?.['Rack Name']?.toString()?.trim();
        const uom = row?.['Unit of Measurement']?.toString()?.trim();
        const totalCapacity = row?.['Total Capacity']?.toString()?.trim();

        if (!storeName) errors['Store Name'] = 'Please enter Store Name.';

        if (!storeType) {
            errors['Store Type'] = 'Please select Store Type.';
        } else {
            const validTypes = (FieldTypes?.storeTypeOptions || []).map(t =>
                t.value.toString().trim().toLowerCase()
            );
            if (!validTypes.includes(storeType.toLowerCase())) {
                errors['Store Type'] = 'Please select a valid Store Type.';
            }
        }

        if (!headNameInput) {
            errors['Store Head Name'] = 'Please enter Store Head Name.';
        } else {
            const headLower = headNameInput.toLowerCase();

            const validFullNames = (userNamesList || []).map(u => {
                const fn = (u.first_name || '').trim();
                const ln = (u.last_name || '').trim();
                return [fn, ln].filter(Boolean).join(' ').toLowerCase();
            });

            const validFullNamesWithId = (userNamesList || []).map(u => {
                const fn = (u.first_name || '').trim();
                const ln = (u.last_name || '').trim();
                const empId = (u.employee_id || '').toString().trim();
                const fullName = [fn, ln].filter(Boolean).join(' ');
                return empId ? `${fullName} (${empId})`.toLowerCase() : fullName.toLowerCase();
            });

            const validEmpIds = (userNamesList || [])
                .map(u => (u.employee_id || '').toString().trim().toLowerCase())
                .filter(Boolean);

            const isValid =
                validFullNames.includes(headLower) ||
                validFullNamesWithId.includes(headLower) ||
                validEmpIds.includes(headLower);

            if (!isValid) errors['Store Head Name'] = 'Please select a valid Store Head Name.';
        }

        if (!location) errors['Location'] = 'Please enter Location.';
        if (!rackName) errors['Rack Name'] = 'Please enter Rack Name.';

        if (!uom) {
            errors['Unit of Measurement'] = 'Please select Unit of Measurement.';
        } else {
            const validUOMs = (FieldTypes?.storeUOMOptions || []).map(u =>
                u.value.toString().trim().toLowerCase()
            );
            if (!validUOMs.includes(uom.toLowerCase())) {
                errors['Unit of Measurement'] = 'Please select a valid Unit of Measurement.';
            }
        }

        if (totalCapacity === undefined || totalCapacity === null || totalCapacity === '') {
            errors['Total Capacity'] = 'Please enter Total Capacity.';
        } else if (!numberRegex.test(totalCapacity) || Number(totalCapacity) < 0) {
            errors['Total Capacity'] = 'Total Capacity must be a non-negative number.';
        }

        if (row?.['Description'] && String(row?.['Description']).trim().length > 500) {
            errors['Description'] = 'Description cannot exceed 500 characters.';
        }

        if (storeName && allRows?.length > 0) {
            const storeNameLower = storeName.toLowerCase();

            if (rackName) {
                const isRackDuplicate = allRows.some(
                    r =>
                        r !== row &&
                        String(r?.['Store Name'] || '')
                            .trim()
                            .toLowerCase() === storeNameLower &&
                        String(r?.['Rack Name'] || '')
                            .trim()
                            .toLowerCase() === rackName.toLowerCase()
                );
                if (isRackDuplicate) {
                    errors['Rack Name'] = 'Rack Name must be different for the same Store Name.';
                }
            }

            const otherRow = allRows.find(
                r =>
                    r !== row &&
                    String(r?.['Store Name'] || '')
                        .trim()
                        .toLowerCase() === storeNameLower
            );

            if (otherRow) {
                // 2. Consistency check (Same Store Name must have same Store Type, Head, Location, and Description)
                const otherType = String(otherRow['Store Type'] || '')
                    .trim()
                    .toLowerCase();
                if (storeType && otherType && storeType.toLowerCase() !== otherType)
                    errors['Store Type'] = 'Same Store Name must have the same Store Type.';

                const otherLoc = String(otherRow['Location'] || '')
                    .trim()
                    .toLowerCase();
                if (location && otherLoc && location.toLowerCase() !== otherLoc)
                    errors['Location'] = 'Same Store Name must have the same Location.';

                const otherHead = String(otherRow['Store Head Name'] || '')
                    .trim()
                    .toLowerCase();
                if (headNameInput && otherHead && headNameInput.toLowerCase() !== otherHead)
                    errors['Store Head Name'] =
                        'Same Store Name must have the same Store Head Name.';

                const otherDesc = String(otherRow['Description'] || '')
                    .trim()
                    .toLowerCase();
                const currentDesc = String(row?.['Description'] || '')
                    .trim()
                    .toLowerCase();
                if (currentDesc !== otherDesc) {
                    errors['Description'] = 'Same Store Name must have the same Description.';
                }
            }
        }
    } else if (module === 'Department') {
        const deptName = row?.['Department Name']?.toString()?.trim();
        const designation = row?.['Designation']?.toString()?.trim();
        const headNameInput = row?.['Department Head']?.toString()?.trim();

        if (!deptName) errors['Department Name'] = 'Please enter Department Name.';
        if (!designation) errors['Designation'] = 'Please enter Designation.';

        // Cross-row validations
        if (deptName && allRows?.length > 0) {
            const deptNameLower = deptName.toLowerCase();
            const designationLower = designation?.toLowerCase();

            // 1. Duplicate check (same Name + same Designation)
            if (designation) {
                const isDuplicate = allRows.some(
                    r =>
                        r !== row &&
                        String(r?.['Department Name'])?.trim()?.toLowerCase() === deptNameLower &&
                        String(r?.['Designation'])?.trim()?.toLowerCase() === designationLower
                );
                if (isDuplicate) {
                    errors['Designation'] =
                        'Same Department Name cannot have duplicate Designation.';
                }
            }

            // 2. Consistency check (same Name must have same Head)
            const otherRowWithSameDept = allRows.find(
                r =>
                    r !== row &&
                    String(r?.['Department Name'])?.trim()?.toLowerCase() === deptNameLower &&
                    String(r?.['Department Head'] || '')?.trim() !== ''
            );

            if (otherRowWithSameDept) {
                const otherHead = String(otherRowWithSameDept['Department Head'] || '')?.trim();
                const currentHead = headNameInput || '';

                if (
                    currentHead &&
                    otherHead &&
                    currentHead.toLowerCase() !== otherHead.toLowerCase()
                ) {
                    errors['Department Head'] =
                        'Same Department Name must have the same Department Head.';
                }
            }
        }

        const headName = headNameInput?.toLowerCase();
        if (headName) {
            const validUsers = userNamesList?.map(u =>
                `${u.first_name || ''} ${u.last_name || ''}`.trim().toLowerCase()
            );
            const validUsersWithId = userNamesList?.map(u =>
                `${u.first_name || ''} ${u.last_name || ''} (${u.employee_id})`.trim().toLowerCase()
            );

            if (!validUsers?.includes(headName) && !validUsersWithId?.includes(headName)) {
                errors['Department Head'] = 'Please select a valid user.';
            }
        }

        const reportsToName = row?.['Reports To']?.toString()?.trim()?.toLowerCase();
        if (reportsToName) {
            const validUsers = userNamesList?.map(u =>
                `${u.first_name || ''} ${u.last_name || ''}`.trim().toLowerCase()
            );
            const validUsersWithId = userNamesList?.map(u =>
                `${u.first_name || ''} ${u.last_name || ''} (${u.employee_id})`.trim().toLowerCase()
            );

            if (
                !validUsers?.includes(reportsToName) &&
                !validUsersWithId?.includes(reportsToName)
            ) {
                errors['Reports To'] = 'Please select a valid user.';
            }
        }
    } else if (module === 'Packaging') {
        const validPackagingTypes = FieldTypes?.packagingTypeOptions?.map(item =>
            item?.value?.toLowerCase()
        );
        const validUOMs = FieldTypes?.itemUOMOptions?.map(uom => uom.value?.toLowerCase());

        if (!row?.['Packaging Name']) errors['Packaging Name'] = 'Please enter packaging name.';
        if (!row?.['Packaging Type']) errors['Packaging Type'] = 'Please select packaging type.';
        else if (!validPackagingTypes?.includes(String(row?.['Packaging Type'])?.toLowerCase()))
            errors['Packaging Type'] = 'Please select a valid packaging type.';

        if (!row?.['Empty Package Weight'] && row?.['Empty Package Weight'] != 0)
            errors['Empty Package Weight'] = 'Please enter package weight.';
        else if (!numberRegex.test(row?.['Empty Package Weight']))
            errors['Empty Package Weight'] = 'Please enter a valid weight.';

        if (!row?.['Empty Package Weight UOM'])
            errors['Empty Package Weight UOM'] = 'Please select weight unit.';
        else if (!validUOMs?.includes(String(row?.['Empty Package Weight UOM'])?.toLowerCase()))
            errors['Empty Package Weight UOM'] = 'Please select a valid weight unit.';

        if (!row?.['Package Length'] && row?.['Package Length'] != 0)
            errors['Package Length'] = 'Please enter length.';
        else if (!numberRegex.test(row?.['Package Length']))
            errors['Package Length'] = 'Please enter a valid length.';

        if (!row?.['Package Width'] && row?.['Package Width'] != 0)
            errors['Package Width'] = 'Please enter width.';
        else if (!numberRegex.test(row?.['Package Width']))
            errors['Package Width'] = 'Please enter a valid width.';

        if (!row?.['Package Height'] && row?.['Package Height'] != 0)
            errors['Package Height'] = 'Please enter height.';
        else if (!numberRegex.test(row?.['Package Height']))
            errors['Package Height'] = 'Please enter a valid height.';

        if (!row?.['Store Name']) {
            errors['Store Name'] = 'Please select store.';
        } else if (storeList && storeList.length > 0) {
            const isValidStore = storeList.some(
                s => normalizeValue(s.label || s.store_name) === normalizeValue(row?.['Store Name'])
            );
            if (!isValidStore) errors['Store Name'] = 'Please select a valid store.';
        }

        if (!row?.['Rack']) {
            errors['Rack'] = 'Please select rack.';
        } else if (row?.['Store Name']) {
            const selectedStore = findStoreByInput(storeList, row?.['Store Name']);
            if (!selectedStore) {
                errors['Rack'] = 'Please select store first.';
            } else {
                const subStore = findSubStoreByInput(selectedStore, row?.['Rack']);
                if (selectedStore?.sub_store?.length > 0 && !subStore) {
                    errors['Rack'] = 'Invalid rack for selected store.';
                }
            }
        }
    }

    return Object.keys(errors).length > 0 ? errors : null;
}
/**
 * Annotate each row of data with validation errors and flag for invalid rows.
 * @param {Array} data - Array of rows
 * @param {String} module - "Machinery" or other
 * @param {Object} FieldTypes - Field type metadata/options
 * @returns {Array} Array of rows with `isInvalid` and `validationErrors` keys added
 */
export function filterInvalidRows(
    data,
    module,
    FieldTypes,
    machinesList = [],
    toolsList = [],
    qualityList = [],
    qcGradeList,
    vendorList = [],
    hsnList = [],
    storeList = [],
    processList = [],
    assemblyToolList = [],
    bulkUploadType,
    productNamesList = [],
    packagingList = [],
    itemMasterNamesList = [],
    itemMasterWIPList = [],
    workSkillConfigList = [],
    clientList = [],
    allRows = [],
    userNamesList = [],
    departmentList = [],
    rolesList = [],
    userData
) {
    return data?.map(row => {
        const validationErrors = validateRow(
            row,
            module,
            FieldTypes,
            machinesList,
            toolsList,
            qualityList,
            qcGradeList,
            vendorList,
            hsnList,
            storeList,
            processList,
            assemblyToolList,
            bulkUploadType,
            productNamesList,
            packagingList,
            itemMasterNamesList,
            itemMasterWIPList,
            workSkillConfigList,
            clientList,
            data,
            userNamesList,
            departmentList,
            rolesList,
            userData
        );
        return {
            ...row,
            isInvalid: !!validationErrors,
            validationErrors: validationErrors || {},
        };
    });
}
