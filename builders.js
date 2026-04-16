import moment from 'moment';
import { getFullName } from '@/utils/common-functions';

const lower = value =>
    String(value ?? '')
        .trim()
        .toLowerCase();

const upper = value =>
    String(value ?? '')
        .trim()
        .toUpperCase();

const splitCsv = value => {
    if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
    if (typeof value === 'string') {
        return value
            .split(',')
            .map(item => String(item).trim())
            .filter(Boolean);
    }
    return [];
};

const findByKeys = (list, value, keys = []) =>
    list?.find(item => keys.some(key => lower(item?.[key]) === lower(value)));

const toNumberOrZero = value => parseFloat(value || 0);

const toIntegerOrZero = value => parseInt(value || 0, 10);

const getStorePayload = (item, storeList, storeColumn = 'Store', rackColumn = 'Rack') => {
    if (!item?.[storeColumn]) return null;

    const store = findByKeys(storeList, item?.[storeColumn], ['label', 'store_name']);
    const storeId = store?.id;

    return [
        {
            store_id: String(storeId),
            name: String(storeId),
            substore_name: item?.[rackColumn],
            min: item?.['Min Capacity'],
            max: item?.['Max Capacity'],
        },
    ];
};

const getApprovedVendorIds = (value, vendorList) =>
    splitCsv(value)
        .map(vendorName => {
            const foundVendor = vendorList?.find(
                vendor =>
                    vendor?.label?.trim() === vendorName ||
                    vendor?.vendor_name?.trim() === vendorName
            );
            return foundVendor ? parseInt(foundVendor.value, 10) : null;
        })
        .filter(Boolean);

const getHsnId = (value, hsnList) => {
    if (!value) return null;

    const foundHsn = findByKeys(hsnList, value, ['label', 'hsn_unit']);
    return foundHsn ? parseInt(foundHsn?.id, 10) : null;
};

const getGradeId = (value, qcGradeList) => {
    if (!value) return null;
    return qcGradeList?.find(grade => grade?.label === value)?.value || null;
};

export function parseExcelDate(value) {
    if (!value) return '';

    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? '' : moment(value).format('YYYY-MM-DD');
    }

    if (typeof value !== 'string') return '';

    const trimmedValue = value.trim();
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

    const patterns = [
        { re: /^(\d{1,2})(?:st|nd|rd|th)?\s+(\w+)\s+(\d{4})$/i, fmt: 'DMY' },
        { re: /^(\w+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i, fmt: 'MDY' },
    ];

    for (const { re, fmt } of patterns) {
        const match = trimmedValue.match(re);
        if (!match) continue;

        const [day, month, year] =
            fmt === 'DMY'
                ? [parseInt(match[1], 10), monthMap[match[2].toLowerCase()], parseInt(match[3], 10)]
                : [
                      parseInt(match[2], 10),
                      monthMap[match[1].toLowerCase()],
                      parseInt(match[3], 10),
                  ];

        if (!month) continue;

        const date = new Date(year, month - 1, day);
        if (
            date.getFullYear() === year &&
            date.getMonth() === month - 1 &&
            date.getDate() === day
        ) {
            return moment(date).format('YYYY-MM-DD');
        }
    }

    const separator = trimmedValue.includes('/')
        ? '/'
        : trimmedValue.includes('-')
          ? '-'
          : trimmedValue.includes('.')
            ? '.'
            : null;

    if (!separator) return '';

    const parts = trimmedValue.split(separator).map(part => part.trim());
    if (parts.length !== 3 || !parts.every(part => /^\d+$/.test(part))) return '';

    const [p1, p2, p3] = parts.map(Number);
    let day;
    let month;
    let year;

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
        return '';
    }

    const date = new Date(year, month - 1, day);
    if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
        return moment(date).format('YYYY-MM-DD');
    }

    return '';
}

export const buildMachineryPayload = ({ data, bulkUploadType, dependencies }) => {
    const { machinesList, fieldTypes } = dependencies;

    if (bulkUploadType === 'machine') {
        return {
            payload: {
                machines: data.map(item => ({
                    machineID: item?.['Machine ID'],
                    machine_name: item?.['Machine Name'],
                    machine_type: item?.['Machine Type'],
                    capacity: item?.['Capacity'],
                    capacity_unit: item?.['Unit'],
                    machine_hour_rate: item?.['Machine Hour Rate'],
                    stokes_per_minute: item?.['Strokes Per Minute'],
                    shop_category: item?.['Shop Category'],
                    purchase_date: parseExcelDate(item?.['Purchase Date']),
                    description: item?.['Description'],
                    status: item?.['Status'],
                    maintanance_interval: item?.['Maintenance Interval'],
                    maintanance_interval_unit: item?.['Interval Duration'],
                    documents: [],
                })),
            },
            endPoint: 'bulkCreateMachine',
        };
    }

    const checks = data.map(item => ({
        machineID: findByKeys(machinesList, item?.['Machine ID'], ['label'])?.value,
        ...(bulkUploadType === 'daily'
            ? {
                  machine_check: item?.['Check Name'],
                  check_type: fieldTypes?.CheckType?.find(
                      check => lower(check?.label) === lower(item?.['Check Type'])
                  )?.value,
              }
            : {
                  check_point: item?.['Check Point'],
                  duration: item?.['Duration (hrs)'],
              }),
        responsible_person: fieldTypes?.responsiblePerson?.find(
            person => lower(person?.label) === lower(item?.['Responsible Person'])
        )?.value,
        action_on_deviation: item?.['Action On Deviation'],
    }));

    return {
        payload: {
            checks,
            type: bulkUploadType,
        },
        endPoint: 'bulkChecksCreate',
    };
};

export const buildToolPayload = ({ data, bulkUploadType, dependencies }) => {
    const { machinesList, toolsList } = dependencies;

    if (bulkUploadType === 'tool') {
        const tools = data.map(item => {
            const associatedMachines = splitCsv(item?.['Associated Machines'])
                .map(machine => parseInt(findByKeys(machinesList, machine, ['label'])?.value, 10))
                .filter(Boolean);

            return {
                toolID: item?.['Tool ID'],
                tool_name: item?.['Tool Name'],
                tool_type: splitCsv(item?.['Tool Type']),
                dimensions: [
                    {
                        value: item?.['Tool Dimensions'],
                        unit: item?.['Tool Unit'],
                    },
                ],
                dimension_unit: item?.['Tool Unit'],
                associated_machines: associatedMachines,
                tool_material: splitCsv(item?.['Tool Item']),
                usage_frequency: item?.['Usage Frequency'],
                description: item?.['Description'],
                status: item?.['Status'],
                purchase_date: parseExcelDate(item?.['Purchase Date']),
                maintenance_cycle: item?.['Maintenance Cycle'],
                tool_quantity: item?.['Total Quantity'],
                shop_category: item?.['Shop Category'],
                maintenance_cycle_unit: item?.['Cycle Unit'],
                resharpening_cycle: item?.['Resharpening Cycle'],
                resharpening_cycle_unit: 'Strokes',
                documents: [],
            };
        });

        return {
            payload: { tools },
            endPoint: 'bulkCreateTool',
        };
    }

    return {
        payload: {
            tools: data.map(item => ({
                toolID: toolsList?.find(tool => lower(tool?.tool_id) === lower(item?.['Tool ID']))
                    ?.value,
                check_point: item?.['Check Point'],
                sequence_no: item?.['Sequence No.'],
            })),
        },
        endPoint: 'bulkCreateToolsChecks',
    };
};

export const buildProcessPayload = ({ data, dependencies }) => {
    const { machinesList, toolsList, qualityList } = dependencies;

    const convertToHours = (value, unit) => {
        switch (unit) {
            case 'Day':
                return value * 24;
            case 'Second':
                return value / 3600;
            case 'Minute':
                return value / 60;
            case 'Hour':
                return value;
            default:
                return 0;
        }
    };

    const calculateProcessingCost = (machineId, cycleTime, cycleUnit) => {
        const machine = machinesList?.find(item => item?.value === machineId);
        if (!machine?.machine_hour_rate || !cycleTime) return 0;
        const cycleTimeInHours = convertToHours(Number(cycleTime), cycleUnit);
        return Number((machine.machine_hour_rate * cycleTimeInHours).toFixed(2));
    };

    const process = data.map(item => {
        const machinesUsed = splitCsv(item?.['Machine Used'])
            .map(machine => {
                const foundMachine = findByKeys(machinesList, machine, ['label']);
                if (!foundMachine) return null;

                return {
                    machine: foundMachine.value.toString(),
                    processing_cost: calculateProcessingCost(
                        foundMachine.value,
                        item?.['Cycle Time'],
                        item?.['Cycle Unit']
                    ),
                };
            })
            .filter(Boolean);

        const tools = splitCsv(item?.['Tool Used'])
            .map(tool => parseInt(findByKeys(toolsList, tool, ['label'])?.value, 10))
            .filter(Boolean);

        const qualityCheckParams = splitCsv(item?.['Quality Check'])
            .map(quality => parseInt(findByKeys(qualityList, quality, ['label'])?.value, 10))
            .filter(Boolean);

        return {
            processID: item?.['Process ID'],
            process_name: item?.['Process Name'],
            machines_used: machinesUsed,
            tools,
            cycle_time: item?.['Cycle Time'],
            cycle_time_unit: item?.['Cycle Unit'],
            job_work: item?.['Job Work'] === 'Yes',
            quality_check_params: qualityCheckParams,
            description: item?.['Description'],
        };
    });

    return {
        payload: { process },
        endPoint: 'bulkCreateProcess',
    };
};

export const buildRawMaterialPayload = ({ data, dependencies }) => {
    const { vendorList, hsnList, qcGradeList, storeList } = dependencies;

    return {
        payload: {
            item: data.map(item => {
                const gradeId = getGradeId(item?.['Grade'], qcGradeList);
                return {
                    qc_master_id: null,
                    hsn_id: getHsnId(item?.['HSN Code'], hsnList),
                    item_name: item?.['Item Name'],
                    item_category: 'Raw Material',
                    grade: gradeId || '',
                    grade_id: gradeId != null && gradeId !== '' ? Number(gradeId) : undefined,
                    alternative_grade: item?.['Alternative Grade'] || '',
                    form: item?.['Form'] || '',
                    uom: item?.['Item UOM'],
                    description: item?.['Description'] || '',
                    dimensions: item?.['Item Size'] || '',
                    chemical_composition: [],
                    mechanical_composition: [],
                    specification: {},
                    approved_vendors: getApprovedVendorIds(item?.['Approved Vendors'], vendorList),
                    stores: getStorePayload(item, storeList) || [],
                    min_order_quantity: toNumberOrZero(item?.['Minimum Order Quantity']),
                    safety_stock_level: toNumberOrZero(item?.['Reorder Level']),
                    lead_days: toIntegerOrZero(item?.['Lead Time']),
                    lead_time_unit: item?.['Lead Time Unit'] || '',
                    status: 'Active',
                };
            }),
        },
        endPoint: 'bulkCreateItemMaster',
    };
};

export const buildItemPayload = ({ data, dependencies, module }) => {
    const { vendorList, hsnList, qcGradeList, storeList } = dependencies;

    return {
        payload: {
            item: data.map(item => {
                const gradeId = getGradeId(item?.['Grade'], qcGradeList);
                return {
                    qc_master_id: null,
                    hsn_id: getHsnId(item?.['HSN Code'], hsnList),
                    itemID: item?.['Item ID'] || '',
                    item_name: item?.['Item Name'],
                    item_category: module,
                    grade: gradeId || '',
                    grade_id: gradeId != null && gradeId !== '' ? Number(gradeId) : undefined,
                    alternative_grade: item?.['Alternative Grade'] || '',
                    form: item?.['Form'] || '',
                    uom: item?.['Item UOM'],
                    description: item?.['Description'] || '',
                    dimensions: '',
                    chemical_composition: [],
                    mechanical_composition: [],
                    specification: {},
                    stores: getStorePayload(item, storeList) || [],
                    approved_vendors: getApprovedVendorIds(item?.['Approved Vendors'], vendorList),
                    min_order_quantity: toNumberOrZero(item?.['Minimum Order Quantity']),
                    safety_stock_level: toNumberOrZero(item?.['Reorder Level']),
                    lead_days: toIntegerOrZero(item?.['Lead Time']),
                    lead_time_unit: item?.['Lead Time Unit'] || 'day',
                    status: 'Active',
                };
            }),
        },
        endPoint: 'bulkCreateItemMaster',
    };
};

export const buildWIPPayload = ({ data, dependencies }) => {
    const { storeList } = dependencies;

    return {
        payload: data.map(item => ({
            item_name: item?.['Item Name'],
            item_category: 'WIP',
            uom: item?.['Item UOM'],
            description: item?.['Description'] || '',
            stores: getStorePayload(item, storeList) || [],
            price: toNumberOrZero(item?.['Price']),
            status: 'Active',
        })),
        endPoint: 'bulkItemMasterWIP',
    };
};

export const buildAssemblyPayload = ({ data, dependencies }) => {
    const { processList, machinesList, toolsList } = dependencies;
    const groupedByListName = {};

    data.forEach(item => {
        const listName = item?.['List Name'];
        if (!groupedByListName[listName]) {
            groupedByListName[listName] = [];
        }
        groupedByListName[listName].push(item);
    });

    const lines = Object.keys(groupedByListName).map(listName => {
        const processGroups = {};

        groupedByListName[listName].forEach(item => {
            const processValue = item?.['Process'];
            const foundProcess = processList?.find(
                process =>
                    process?.label == processValue ||
                    process?.value == processValue ||
                    process?.process_name == processValue ||
                    process?.processID == processValue
            );
            const processId = foundProcess?.value?.toString() || foundProcess?.id?.toString();
            const processLabel =
                foundProcess?.label || foundProcess?.processID || foundProcess?.process_name;

            if (!processId && !processValue) return;

            const processKey = processId || processValue;
            if (!processGroups[processKey]) {
                processGroups[processKey] = {
                    process_name: processId || processValue,
                    process_name_label: processLabel || processValue,
                    machines: [],
                };
            }

            const machineValue = item?.['Machine ID'];
            const foundMachine = machinesList?.find(
                machine =>
                    machine?.label == machineValue ||
                    machine?.value == machineValue ||
                    machine?.machine_name == machineValue ||
                    machine?.machineID == machineValue
            );
            const machineId = foundMachine?.value?.toString() || foundMachine?.id?.toString();
            const machineLabel =
                foundMachine?.label || foundMachine?.machineID || foundMachine?.machine_name;

            const toolValue = item?.['Tool Used'];
            const foundTool = toolsList?.find(
                tool =>
                    tool?.label == toolValue ||
                    tool?.value == toolValue ||
                    tool?.tool_name == toolValue ||
                    tool?.toolID == toolValue
            );
            const toolId = foundTool?.value?.toString() || foundTool?.id?.toString();
            const toolLabel = foundTool?.label || foundTool?.toolID || foundTool?.tool_name;

            if ((machineId || machineValue) && (toolId || toolValue)) {
                processGroups[processKey].machines.push({
                    machine_type: machineId || machineValue,
                    machine_type_label: machineLabel || machineValue,
                    tool_used: toolId || toolValue,
                    tool_used_label: toolLabel || toolValue,
                });
            }
        });

        return {
            name: listName,
            status: 'Active',
            details: Object.values(processGroups),
        };
    });

    return {
        payload: { lines },
        endPoint: 'bulkCreateAssemblyLine',
    };
};

export const buildVendorPayload = ({ data, dependencies }) => {
    const { fieldTypes } = dependencies;

    const vendors = data
        .map(item => ({
            clientInfo: {
                name: item?.['Vendor Name'] ? String(item?.['Vendor Name']).trim() : '',
                industry: item?.['Vendor Category'] ? String(item?.['Vendor Category']).trim() : '',
                vendor_subcategory: item?.['Vendor Sub Category']
                    ? String(item?.['Vendor Sub Category']).trim()
                    : '',
                website: item?.['Website'] ? String(item?.['Website']).trim() : '',
                pan_no: item?.['PAN Number'] ? String(item?.['PAN Number']).trim() : '',
                distance: item?.['Distance'] ? Number(item?.['Distance']) : null,
                distance_unit: item?.['Distance Unit'] || '',
                about: item?.['About'] ? String(item?.['About']).trim() : '',
                customer_code: item?.['Vendor Code'] ? String(item?.['Vendor Code']).trim() : '',
            },
            Address: {
                primaryAddress: {
                    street: item?.['Primary Street Address'] || '',
                    city: item?.['Primary City'] || '',
                    state: item?.['Primary State / Province'] || '',
                    zip: item?.['Primary Postal Code']?.toString() || '',
                    country: item?.['Primary Country'] || '',
                },
                billingAddress: {
                    street: item?.['Billing Street Address'] || '',
                    city: item?.['Billing City'] || '',
                    state: item?.['Billing State / Province'] || '',
                    zip: item?.['Billing Postal Code']?.toString() || '',
                    country: item?.['Billing Country'] || '',
                    saveAsPrimary: false,
                },
            },
            Contacts: {
                primary_contact: {
                    name: item?.['Primary Contact Name'] || '',
                    email: item?.['Primary Contact Email']?.toString().trim() || '',
                    phone: item?.['Primary Contact Phone']?.toString().trim() || '',
                    position: item?.['Primary Contact Position'] || '',
                },
                billing_contact: {
                    name: item?.['Billing Contact Name'] || '',
                    email: item?.['Billing Contact Email']?.toString().trim() || '',
                    phone: item?.['Billing Contact Phone']?.toString().trim() || '',
                    position: item?.['Billing Contact Position'] || '',
                },
            },
            Financial: {
                account_number: item?.['Account Number']?.toString() || '',
                bank_name: item?.['Bank Name'] || '',
                branch: item?.['Branch'] || '',
                IFSC_code: item?.['IFSC Code'] || '',
                registration_number: item?.['Registration Number'] || '',
                GST_number: item?.['GST Number'] || '',
            },
            Configuration: {
                domain_name: item?.['Domain Name'] ? String(item?.['Domain Name']).trim() : '',
                vendor_performance_rating: item?.['Delivery Rating']
                    ? String(item?.['Delivery Rating']).trim()
                    : '',
                quality_rating: item?.['Quality Rating']
                    ? String(item?.['Quality Rating']).trim()
                    : '',
                term_condition: '',
            },
        }))
        .map(item => {
            const vendorCategory = fieldTypes?.vendorCategory?.find(
                vendor => lower(vendor?.label) === lower(item?.clientInfo?.industry)
            );

            if (!vendorCategory) return item;

            return {
                ...item,
                clientInfo: {
                    ...item.clientInfo,
                    industry: vendorCategory?.code,
                },
            };
        });

    return {
        payload: { vendors },
        endPoint: 'vendorBulkUpload',
    };
};

export const buildHSNPayload = ({ data }) => ({
    payload: {
        hsn_data: data.map(item => ({
            hsn_unit: item?.['HSN Code'],
            description: item?.['Commodity'],
            domestic_igst_rate: item?.['Domestic IGST Rate (%)'],
            domestic_cgst_rate: item?.['Domestic CGST Rate (%)'],
            domestic_sgst_rate: item?.['Domestic SGST Rate (%)'],
            domestic_cess_rate: item?.['Domestic CESS Rate (%)'],
            deemed_igst_rate: item?.['Deemed IGST Rate (%)'],
            deemed_cgst_rate: item?.['Deemed IGST Rate (%)'],
            deemed_sgst_rate: item?.['Deemed IGST Rate (%)'],
            deemed_cess_rate: item?.['Deemed IGST Rate (%)'],
        })),
    },
    endPoint: 'bulkCreateHSN',
});

const buildProductListPayload = ({ data, dependencies }) => {
    const { storeList } = dependencies;

    return {
        payload: {
            productList: data.map(item => {
                const grossWeight = item?.['Gross Weight'] ? Number(item?.['Gross Weight']) : 0;
                const finishedWeight = item?.['Finished Weight']
                    ? Number(item?.['Finished Weight'])
                    : 0;
                const scrapWeight = grossWeight - finishedWeight;
                const scrapRecovery =
                    grossWeight > 0 ? Math.round((scrapWeight / grossWeight) * 100) : 0;
                const store = storeList?.find(
                    currentStore => lower(currentStore?.store_name) === lower(item?.['Store Name'])
                );

                return {
                    product_name: item?.['Product Name'],
                    product_code: item?.['Product Code'],
                    unit_of_measurement: item?.['UOM'],
                    description: item?.['Description'] || '',
                    client_details: [],
                    stores: [
                        {
                            name: store?.id || '',
                            store_name: item?.['Store Name'] || '',
                            substore_name: item?.['Rack Name'] || '',
                            max: item?.['Maximum Stock Level'] || '',
                        },
                    ],
                    finished_weight: finishedWeight,
                    finished_weight_uom: item?.['UOM'] || '',
                    gross_weight: grossWeight,
                    gross_weight_uom: item?.['UOM'] || '',
                    scrap_weight: scrapWeight > 0 ? scrapWeight : 0,
                    scrap_recovery: scrapRecovery > 0 ? scrapRecovery : 0,
                    cost_price: item?.['Cost Price'] || 0,
                    product_type: item?.['Product Type'],
                    safety_stock_level: item?.['Safety Stock Level'] || 0,
                };
            }),
        },
        endPoint: 'bulkCreateProduct',
    };
};

const buildProductCustomerPayload = ({ data, dependencies }) => {
    const { clientList, packagingList } = dependencies;

    return {
        payload: {
            client_details: data.map(item => ({
                product_code: item?.['Product Code'],
                customer_id:
                    clientList?.find(
                        client => lower(client?.customer_name) === lower(item?.['Customer Name'])
                    )?.id || null,
                customer_name: item?.['Customer Name'],
                customer_product_code: item?.['Customer Product Code'],
                customer_product_name: item?.['Customer Product Name'],
                customer_packing_standard: item?.['Packaging Standard'] || '',
                packaging_standard_id:
                    packagingList?.find(
                        pack => lower(pack?.package_name) === lower(item?.['Packaging Standard'])
                    )?.id || null,
                customer_selling_price: item?.['Selling Price'] || 0,
            })),
        },
        endPoint: 'bulkCreateProductCustomers',
    };
};

const buildProductComponentPayload = ({ data, dependencies }) => {
    const {
        toolsList,
        workSkillConfigList,
        itemMasterNamesList,
        itemMasterWIPList,
        productNamesList,
        storeList,
    } = dependencies;
    const groupedByProduct = {};

    data.forEach(item => {
        const productCode = item?.['Product Code'];
        const componentName = item?.['Component Name'];
        const sequenceID = item?.['Sequence ID'];

        if (!groupedByProduct[productCode]) groupedByProduct[productCode] = {};
        if (!groupedByProduct[productCode][componentName])
            groupedByProduct[productCode][componentName] = {};
        if (!groupedByProduct[productCode][componentName][sequenceID]) {
            groupedByProduct[productCode][componentName][sequenceID] = [];
        }

        groupedByProduct[productCode][componentName][sequenceID].push(item);
    });

    const componentList = [];

    Object.keys(groupedByProduct).forEach(productCode => {
        Object.keys(groupedByProduct[productCode]).forEach(componentName => {
            const sequences = groupedByProduct[productCode][componentName];

            Object.keys(sequences).forEach(sequenceID => {
                const sequenceData = sequences[sequenceID];
                const firstItem = sequenceData[0];
                const processByName = {};

                sequenceData.forEach(item => {
                    const processName = item?.['Process Name'];
                    if (!processByName[processName]) processByName[processName] = [];
                    processByName[processName].push(item);
                });

                Object.keys(processByName).forEach(processName => {
                    const processData = processByName[processName][0];
                    const toolDetail =
                        toolsList?.find(
                            tool => lower(tool?.tool_id) === lower(processData?.['Tool ID'])
                        ) || null;

                    const selectedWorkSkill = workSkillConfigList?.find(
                        work => lower(work?.work_skill_name) === lower(processData?.['Work Skill'])
                    );
                    const workSkillId = selectedWorkSkill?.id || null;
                    const skillLevel =
                        selectedWorkSkill && processData?.['Skill Level']
                            ? selectedWorkSkill?.skill_levels?.find(
                                  skill => lower(skill) === lower(processData?.['Skill Level'])
                              ) || ''
                            : '';

                    const inputCategory = processData?.['Input Item Category'];
                    let selectedItem = null;

                    if (inputCategory === 'WIP') {
                        selectedItem =
                            itemMasterWIPList?.find(
                                item =>
                                    lower(item?.item_name) ===
                                    lower(processData?.['Item Name'] || processData?.['Item'])
                            ) || null;
                    } else {
                        selectedItem =
                            itemMasterNamesList?.find(item => {
                                const targetName = lower(
                                    processData?.['Item Name'] || processData?.['Item']
                                );
                                const category = lower(inputCategory);

                                if (category === 'raw material') {
                                    return (
                                        lower(item?.item_size) === targetName ||
                                        lower(item?.item_name) === targetName
                                    );
                                }

                                return lower(item?.item_name) === targetName;
                            }) || null;
                    }

                    const outputCategory = lower(processData?.['Output Category']);
                    const outputItem =
                        outputCategory === 'finished goods'
                            ? productNamesList?.find(
                                  item =>
                                      lower(item?.product_name) ===
                                      lower(processData?.['Output Name'])
                              )
                            : itemMasterWIPList?.find(
                                  item =>
                                      lower(item?.item_name) === lower(processData?.['Output Name'])
                              );

                    const selectedStore = storeList?.find(
                        store => lower(store?.store_name) === lower(processData?.['Scrap Store'])
                    );
                    const selectedSubStore =
                        selectedStore?.sub_store?.find(
                            sub => lower(sub?.sub_Store_name) === lower(processData?.['Scrap Rack'])
                        )?.sub_Store_name || '';

                    componentList.push({
                        product_code: productCode,
                        component_name: componentName,
                        sequenceID,
                        sequence_type: firstItem?.['Sequence Type'],
                        process_name: processData?.['Process Name'],
                        shop_category: processData?.['Shop Category'],
                        process_type: processData?.['Process Type'],
                        cycle_time: parseFloat(processData?.['Process Cycle Time']) || 0,
                        tool_id: toolDetail?.value || '',
                        tool_name: toolDetail?.label || '',
                        is_machine_enable: lower(processData?.['Machine (Yes or No)']) === 'yes',
                        work_skill: workSkillId,
                        skill_level: skillLevel,
                        workers: parseInt(processData?.['No. of Workers'], 10) || 0,
                        item_category: processData?.['Input Item Category'],
                        item: selectedItem?.id,
                        item_name: processData?.['Item Name'] || processData?.['Item'],
                        item_size:
                            processData?.['Input Item Category'] === 'Raw Material'
                                ? selectedItem?.item_size
                                : null,
                        item_quantity: parseFloat(processData?.['Quantity']) || 0,
                        item_uom: selectedItem?.uom || '',
                        wip_item_name: processData?.['Output Name'],
                        output_category: processData?.['Output Category'],
                        output_item: outputItem?.id,
                        output_quantity: processData?.['Output Quantity'],
                        output_item_unit: outputItem?.uom || outputItem?.unit_of_measurement,
                        scrap_quantity: parseFloat(processData?.['Scrap Quantity']) || 0,
                        uom: processData?.['Scrap UOM'],
                        scrap_store: selectedStore ? selectedStore?.id : null,
                        scrap_sub_store: selectedSubStore,
                        quality_inspection: processData?.['Quality Inspection'] || 'No',
                    });
                });
            });
        });
    });

    return {
        payload: { componentList },
        endPoint: 'bulkCreateProductComponents',
    };
};

export const buildProductPayload = ({ data, bulkUploadType, dependencies }) => {
    if (bulkUploadType === 'product') {
        return buildProductListPayload({ data, dependencies });
    }

    if (bulkUploadType === 'customer') {
        return buildProductCustomerPayload({ data, dependencies });
    }

    return buildProductComponentPayload({ data, dependencies });
};

export const buildCustomerPayload = ({ data }) => ({
    payload: {
        customers: data.map(item => ({
            customer_name: item?.['Customer Name'],
            customer_code: item?.['Customer Code'],
            industry_type: item?.['Industry Type'],
            website: item?.['Website'],
            about: item?.['About'],
            primary_address: {
                line1: item?.['Primary Street Address'],
                line2: '',
                city: item?.['Primary City'],
                state: item?.['Primary State/Province'],
                postel_code: item?.['Primary Postal Code'],
                country: item?.['Primary Country'],
            },
            billing_address: {
                line1: item?.['Billing Street Address'],
                line2: '',
                city: item?.['Billing City'],
                state: item?.['Billing State/Province'],
                postel_code: item?.['Billing Postal Code'],
                country: item?.['Billing Country'],
            },
            primary_contact: {
                name: item?.['Primary Contact Name'],
                email: item?.['Primary Contact Email'],
                phone: item?.['Primary Contact Phone']?.toString(),
                position: item?.['Primary Contact Position'],
            },
            billing_contact: {
                name: item?.['Billing Contact Name'],
                email: item?.['Billing Contact Email'],
                phone: item?.['Billing Contact Phone']?.toString(),
                position: item?.['Billing Contact Position'],
            },
            financial_details: {
                account_number: item?.['Account Number'],
                bank_name: item?.['Bank Name'],
                branch: item?.['Branch'],
                IFSC_code: item?.['IFSC Code'],
                registration_number: item?.['Registration Number'],
                GST_number: item?.['GST Number'],
                pan_number: item?.['PAN Number'],
            },
            configuration_details: {
                domain_name: item?.['Domain Name'],
                term_condition: item?.['Terms & Conditions'],
            },
        })),
    },
    endPoint: 'customerBulkCreate',
});

export const buildGradePayload = ({ data, dependencies }) => {
    const { fieldTypes } = dependencies;

    return {
        payload: data.map(item => ({
            check_name: item?.['Parameter Name'] || '',
            check_type: item?.['Parameter Type'] || '',
            applicable_for: item?.['Category'] || '',
            grade_name: item?.['Grade Name'] || '',
            unit: item?.['Unit']
                ? fieldTypes?.gradeUnitList?.find(
                      gradeUnit => lower(gradeUnit?.label) === lower(item?.['Unit'])
                  )?.value || ''
                : '',
            min_value: item?.['Min Value'] ? Number(item?.['Min Value']) : 0,
            max_value: item?.['Max Value'] ? Number(item?.['Max Value']) : '',
            parameter_order: item?.['Parameter Order'] ? Number(item?.['Parameter Order']) : null,
            status: item?.['Status'] || 'Active',
        })),
        endPoint: 'bulkQCGradeCreate',
    };
};

export const buildEmployeePayload = ({ data, dependencies }) => {
    const { departmentList, rolesList, userNamesList } = dependencies;

    return {
        payload: data.map(item => ({
            employee_id:
                typeof item?.['Employee ID'] === 'number'
                    ? String(item?.['Employee ID'])
                    : item?.['Employee ID'],
            first_name: item?.['First Name'],
            last_name: item?.['Last Name'],
            gender: item?.['Gender'],
            dob: item?.['Date of Birth'] ? parseExcelDate(item?.['Date of Birth']) : undefined,
            marital_status: item?.['Marital Status'],
            father_name: item?.["Father's Name"],
            blood_group: item?.['Blood Group'],
            personal_phone: item?.['Phone'],
            personal_email: item?.['Work Email'],
            department_id:
                departmentList?.find(
                    department => lower(department?.department_name) === lower(item?.['Department'])
                )?.id || null,
            designation: item?.['Designation'],
            worker_category: item?.['Employment Type'],
            reporting_manager:
                userNamesList?.find(
                    user =>
                        lower(`${user?.first_name || ''} ${user?.last_name || ''}`) ===
                        lower(item?.['Reporting Manager'])
                )?.id || null,
            date_of_joining: item?.['Date of Joining']
                ? parseExcelDate(item?.['Date of Joining'])
                : undefined,
            employment_status: item?.['Employment Status'],
            role_id:
                rolesList?.find(role => lower(role?.role_name) === lower(item?.['Role']))?.id ||
                null,
            location: item?.['Location'],
            pan_no: item?.['PAN Number'],
            aadhaar_no: item?.['Aadhaar Number'],
            relevant_experience: item?.['Relevant Experience']
                ? Number(item?.['Relevant Experience'])
                : null,
        })),
        endPoint: 'UserBulkCreate',
    };
};

export const buildWorkSkillPayload = ({ data }) => ({
    payload: {
        data: data.map(item => {
            const skill_level_ids = [];
            for (let index = 1; index <= 5; index += 1) {
                const levelName = item[`Applicable Skill Level ${index}`]?.toString().trim();
                if (levelName) {
                    skill_level_ids.push(levelName);
                }
            }

            return {
                work_skill_name: item?.['Work Skill Name'],
                skill_level_ids,
                status: 'Active',
            };
        }),
    },
    endPoint: 'createWorkSkillBulk',
});

export const buildDepartmentPayload = ({ data, dependencies }) => {
    const { userNamesList } = dependencies;
    const groupedByDept = {};

    data.forEach(item => {
        const deptName = item?.['Department Name']?.toString()?.trim();
        if (!deptName) return;

        if (!groupedByDept[deptName]) {
            const headName = item?.['Department Head']?.toString()?.trim();
            const foundHead = userNamesList?.find(
                u =>
                    `${u.first_name} ${u.last_name}`.toLowerCase() === headName?.toLowerCase() ||
                    `${u.first_name} ${u.last_name} (${u.employee_id})`.toLowerCase() ===
                        headName?.toLowerCase()
            );

            groupedByDept[deptName] = {
                department_name: deptName,
                department_head: foundHead ? parseInt(foundHead.id) : null,
                description: '',
                status: 'Active',
                designation: [],
            };
        }

        const designationName = item?.['Designation']?.toString()?.trim();
        const reportsTo = item?.['Reports To']?.toString()?.trim();

        if (designationName) {
            const foundReporter = userNamesList?.find(
                u =>
                    `${u.first_name} ${u.last_name}`.toLowerCase() === reportsTo?.toLowerCase() ||
                    `${u.first_name} ${u.last_name} (${u.employee_id})`.toLowerCase() ===
                        reportsTo?.toLowerCase()
            );

            groupedByDept[deptName].designation.push({
                name: designationName,
                reports_to: foundReporter ? getFullName(foundReporter) : reportsTo || '',
            });
        }
    });

    return {
        payload: { departments: Object.values(groupedByDept) },
        endPoint: 'departmentBulkCreate',
    };
};

export const buildStoreBulkPayload = ({ data, dependencies }) => {
    const { userNamesList } = dependencies;
    const groupedStores = {};

    data.forEach(row => {
        const storeName = row['Store Name']?.toString()?.trim();
        const storeType = row['Store Type']?.toString()?.trim();
        const location = row['Location']?.toString()?.trim();

        if (!storeName) return;

        const storeKey = `${storeName}|${storeType}|${location}`;

        if (!groupedStores[storeKey]) {
            const headNameInput = row['Store Head Name']?.toString()?.trim()?.toLowerCase();
            const foundUser = userNamesList?.find(u => {
                const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim().toLowerCase();
                const fullNameWithId = `${fullName} (${u.employee_id})`.toLowerCase();
                return fullName === headNameInput || fullNameWithId === headNameInput;
            });

            groupedStores[storeKey] = {
                store_name: storeName,
                store_type: storeType,
                store_head_id: foundUser ? parseInt(foundUser.id) : null,
                location: location,
                description: row['Description'] || '',
                sub_store: [],
            };
        }

        const rackName = row['Rack Name']?.toString()?.trim();
        if (rackName) {
            groupedStores[storeKey].sub_store.push({
                sub_Store_name: rackName,
                sub_store_units: row['Unit of Measurement'],
                sub_store_capacity: String(row['Total Capacity'] || '0'),
            });
        }
    });

    return {
        payload: {
            stores: Object.values(groupedStores),
        },
        endPoint: 'storeBulkCreate',
    };
};
export const buildPackagingBulkPayload = ({ data, dependencies }) => {
    const { storeList } = dependencies || {};

    const packagingList = data.map(row => {
        const storeName = row?.['Store Name']?.toString()?.trim();
        const foundStore = storeList?.find(
            s => (s.label || s.store_name)?.toString()?.toLowerCase() === storeName?.toLowerCase()
        );

        return {
            packaging_name: row?.['Packaging Name'] || '',
            packaging_type: row?.['Packaging Type'] || '',
            empty_weight: row?.['Empty Package Weight'] || null,
            weight_uom: row?.['Empty Package Weight UOM']
                ? upper(row?.['Empty Package Weight UOM'])
                : 'KG',
            length: row?.['Package Length'] || null,
            width: row?.['Package Width'] || null,
            height: row?.['Package Height'] || null,
            store: foundStore ? foundStore.id : '',
            sub_store: row?.['Rack'] || '',
            dimension_uom: 'Inch',
            status: 'Active',
        };
    });

    return {
        payload: {
            packagingList,
        },
        endPoint: 'packagingBulkCreate',
    };
};
