// Machine Master Constants
const machine_type = [
    { value: 'CNC Lathe', label: 'CNC Lathe' },
    { value: 'CNC Turning Center', label: 'CNC Turning Center' },
    { value: 'Automatic Turning', label: 'Automatic Turning' },
    { value: 'Milling', label: 'Milling' },
    { value: 'Drilling', label: 'Drilling' },
    { value: 'Tapping', label: 'Tapping' },
    { value: 'Slotting', label: 'Slotting' },
    { value: 'Thread Rolling', label: 'Thread Rolling' },
    { value: 'Hydraulic Press', label: 'Hydraulic Press' },
    { value: 'Pneumatic Press', label: 'Pneumatic Press' },
    { value: 'Mechanical Press', label: 'Mechanical Press' },
    { value: 'Punching', label: 'Punching' },
    { value: 'Laser Cutting', label: 'Laser Cutting' },
    { value: 'Wire Drawing', label: 'Wire Drawing' },
    { value: 'Spring Coiling', label: 'Spring Coiling' },
    { value: 'Washer Making', label: 'Washer Making' },
    { value: 'Riveting', label: 'Riveting' },
    { value: 'Welding', label: 'Welding' },
    { value: 'Grinding', label: 'Grinding' },
    { value: 'Heat Treatment Furnace', label: 'Heat Treatment Furnace' },
    { value: 'Polishing & Buffing', label: 'Polishing & Buffing' },
    { value: 'Deburring', label: 'Deburring' },
    { value: 'Forging Hammer', label: 'Forging Hammer' },
    { value: 'Assembly', label: 'Assembly' },
    { value: 'Plating', label: 'Plating' },
    { value: 'Robotic Arm', label: 'Robotic Arm' },
    { value: 'Welding Machine', label: 'Welding Machine' },
    { value: 'CNC', label: 'CNC' },
    { value: 'Projection Welding', label: 'Projection Welding' },
    { value: 'Manual', label: 'Manual' },
    { value: 'Semi Auto', label: 'Semi Auto' },
    { value: 'Automatic', label: 'Automatic' },
];
const capacity_unit = [
    { value: 'KG', label: 'KG' },
    { value: 'GRAM', label: 'GRAM' },
    { value: 'TON', label: 'TON' },
    { value: 'LB', label: 'LB' },
    { value: 'NOS', label: 'NOS' },
    { value: 'DIA', label: 'DIA' },
    { value: 'AMPS', label: 'AMPS' },
    { value: 'HP', label: 'HP' },
    { value: 'KVA', label: 'KVA' },
    { value: 'KW', label: 'KW' },
    { value: 'MM', label: 'MM' },
];
const status = [
    { value: 'Active', label: 'Active' },
    { value: 'Inactive', label: 'Inactive' },
    { value: 'Available', label: 'Available' },
    { value: 'Under Maintanance', label: 'Under Maintanance' },
    { value: 'Out Of Order', label: 'Out Of Order' },
];
const days = [
    { value: 'Day', label: 'Day' },
    { value: 'Week', label: 'Week' },
    { value: 'Month', label: 'Month' },
    { value: 'Year', label: 'Year' },
];

// Tools Master Constants
const toolTypeOptions = [
    { label: 'BLANKING', value: 'BLANKING' },
    { label: 'U-BENDING', value: 'U-BENDING' },
    { label: 'ROUNDING', value: 'ROUNDING' },
    { label: 'FLAIRING', value: 'FLAIRING' },
    { label: 'I.D SIZING', value: 'I.D SIZING' },
    { label: 'BROACHING', value: 'BROACHING' },
    { label: 'PUNCHING', value: 'PUNCHING' },
    { label: 'RE-STRIKING', value: 'RE-STRIKING' },
    { label: 'BENDING', value: 'BENDING' },
    { label: 'LEG OPENING', value: 'LEG OPENING' },
    { label: 'FORMING', value: 'FORMING' },
    { label: 'TRIMMING', value: 'TRIMMING' },
    { label: 'BLANK & PUNCHING', value: 'BLANK & PUNCHING' },
    { label: 'DRAWING', value: 'DRAWING' },
    { label: 'STAR PUNCHING', value: 'STAR PUNCHING' },
    { label: 'CUTTING', value: 'CUTTING' },
    { label: 'DRILLING', value: 'DRILLING' },
    { label: 'MILLING', value: 'MILLING' },
    { label: 'SHEARING TOOL', value: 'SHEARING TOOL' },
    { label: 'PROGRESSIVE', value: 'PROGRESSIVE' },
    { label: 'DRAW & TRIMMING', value: 'DRAW & TRIMMING' },
    { label: 'COMPOUND', value: 'COMPOUND' },
    { label: 'CHAMFERING', value: 'CHAMFERING' },
    { label: 'ID MAINTAIN', value: 'ID MAINTAIN' },
];
const toolItemOptions = [
    // { value: 'Steel', label: 'Steel' },
    // { value: 'Iron', label: 'Iron' },
    // { value: 'Aluminum', label: 'Aluminum' },
    // { value: 'Carbide', label: 'Carbide' },
    // { value: 'HSS', label: 'High Speed Steel (HSS)' },
    // { value: 'Ceramic', label: 'Ceramic' },
    // { value: 'Diamond', label: 'Diamond' },
    { value: 'D2', label: 'D2' },
    { value: 'D3', label: 'D3' },
    { value: 'MS', label: 'MS' },
    { value: 'EN31', label: 'EN31' },
];
const toolDimensionUnitOptions = [
    { value: 'mm', label: 'Millimeter (mm)' },
    { value: 'cm', label: 'Centimeter (cm)' },
    { value: 'inch', label: 'Inch' },
    { value: 'm', label: 'Meter (m)' },
];
const toolUsageFrequencyOptions = [
    { value: 'Daily', label: 'Daily' },
    { value: 'Weekly', label: 'Weekly' },
    { value: 'Monthly', label: 'Monthly' },
    { value: 'Yearly', label: 'Yearly' },
];
const toolMaintananceCycleUnit = [
    { value: 'hour', label: 'Hour' },
    { value: 'day', label: 'Day' },
    { value: 'month', label: 'Month' },
    { value: 'year', label: 'Year' },
];

// Process Master Constants
const processCycleUnitOptions = [
    { value: 'Second', label: 'Second' },
    { value: 'Minute', label: 'Minute' },
    { value: 'Hour', label: 'Hour' },
    { value: 'Day', label: 'Day' },
];
const processJobWorkOptions = [
    { value: 'Yes', label: 'Yes' },
    { value: 'No', label: 'No' },
];

const packagingTypeOptions = [
    { value: 'Box', label: 'Box' },
    { value: 'Carton', label: 'Carton' },
    { value: 'Pallet', label: 'Pallet' },
    { value: 'Crate', label: 'Crate' },
];

// Item Master Constants
const itemCategoryOptions = [
    { value: 'Raw Material', label: 'Raw Material' },
    { value: 'BOP', label: 'BOP' },
    { value: 'Consumables', label: 'Consumables' },
    { value: 'WIP', label: 'WIP' },
];
const itemUOMOptions = [
    { value: 'KG', label: 'KG' },
    { value: 'GRAM', label: 'GRAM' },
    { value: 'TON', label: 'TON' },
    { value: 'LB', label: 'LB' },
    { value: 'PIECE', label: 'PIECE' },
    { value: 'METER', label: 'METER' },
    { value: 'NOS', label: 'NOS' },
    { value: 'SET', label: 'SET' },
    { value: 'LTR', label: 'LTR' },
    { value: 'CANE', label: 'CANE' },
    { value: 'PAIR', label: 'PAIR' },
    { value: 'ACT', label: 'ACT' },
    { value: 'BOX', label: 'BOX' },
    { value: 'PKT', label: 'PKT' },
];
const itemFormOptions = [
    { value: 'Strip', label: 'Strip' },
    { value: 'Coil', label: 'Coil' },
    { value: 'Rod', label: 'Rod' },
    { value: 'Forging', label: 'Forging' },
    { value: 'Piece', label: 'Piece' },
    { value: 'Sheet', label: 'Sheet' },
    { value: 'Tube', label: 'Tube' },
];

const itemGradeOptions = [
    { value: 'SPCC (IS513 EDD)', label: 'SPCC (IS513 EDD)' },
    { value: 'SPHC', label: 'SPHC' },
    { value: 'SPCC', label: 'SPCC' },
    { value: 'CRC-D (IS513)', label: 'CRC-D (IS513)' },
    { value: 'CR-2', label: 'CR-2' },
    { value: 'SP', label: 'SP' },
    { value: 'IS 10748 GR-1', label: 'IS 10748 GR-1' },
    { value: 'CRCS', label: 'CRCS' },
    { value: 'CRCS-EDD IS513', label: 'CRCS-EDD IS513' },
    { value: 'IS 1079 HR-1', label: 'IS 1079 HR-1' },
    { value: 'IS 1079 HR-2', label: 'IS 1079 HR-2' },
    { value: 'HR-1 (IS1079)', label: 'HR-1 (IS1079)' },
    { value: 'HR-2', label: 'HR-2' },
    { value: 'CR-3', label: 'CR-3' },
];
const itemLeadTimeUnitOptions = [
    { value: 'hour', label: 'Hour' },
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
    { value: 'year', label: 'Year' },
];
const vendorCategory = [
    {
        code: 'SUPPLIER',
        label: 'Supplier',
        subs: [
            { code: 'Raw Material', label: 'Raw Material' },
            { code: 'BOP', label: 'BOP' },
            { code: 'CONS', label: 'Consumables' },
            { code: 'MRO', label: 'MRO' },
            { code: 'PACK', label: 'Packaging' },
        ],
    },
    {
        code: 'JOBWORK',
        label: 'Job-Work',
        subs: [
            { code: 'FAB', label: 'Fabrication/Forming' },
            { code: 'CNC', label: 'Machining/CNC' },
            { code: 'FIN', label: 'Surface Finish (Plating/Anodize/Powder)' },
            { code: 'HT', label: 'Heat-Treat' },
            { code: 'MOLD', label: 'Molding/Casting/3D' },
            { code: 'Job Work', label: 'Job Work' },
        ],
    },
    {
        code: 'MANPOWER',
        label: 'Manpower',
        subs: [
            { code: 'GEN', label: 'General Labour' },
            { code: 'TECH', label: 'Technical Trades' },
            { code: 'SUPV', label: 'Supervisory' },
        ],
    },
    {
        code: 'FREIGHT',
        label: 'Freight & Transport',
        subs: [
            { code: 'FTL', label: 'FTL (Per-trip)' },
            { code: 'LTL', label: 'LTL/Courier (Per-kg)' },
            { code: 'LASTMILE', label: 'Last-mile/Intra-city' },
            { code: 'HIRE', label: 'Dedicated Hire' },
        ],
    },
    {
        code: 'WARE',
        label: '3PL / Warehousing',
        subs: [
            { code: 'STO', label: 'Storage' },
            { code: 'HAND', label: 'In/Out Handling' },
            { code: 'VAS', label: 'VAS (Kitting/Label)' },
        ],
    },
    {
        code: 'CHA_FF',
        label: 'Customs/CHA & Forwarder',
        subs: [
            { code: 'CHA', label: 'CHA Docs' },
            { code: 'FWD', label: 'Freight Forwarding' },
            { code: 'EXIM', label: 'EXIM Compliance' },
        ],
    },
    {
        code: 'RENT',
        label: 'Rentals & Leasing',
        subs: [
            { code: 'DRY', label: 'Machinery – Dry' },
            { code: 'WET', label: 'Machinery – Wet' },
            { code: 'VEH', label: 'Vehicle Hire' },
            { code: 'TOOL', label: 'Tools/Fixtures' },
        ],
    },
    {
        code: 'MAINT',
        label: 'Maintenance & AMC',
        subs: [
            { code: 'MECH', label: 'Mechanical/Electrical' },
            { code: 'UTIL', label: 'Utilities/HVAC/Compressors' },
            { code: 'EOT', label: 'Lifting/EOT' },
            { code: 'ITAMC', label: 'IT/Network AMC' },
        ],
    },
    {
        code: 'CALIB',
        label: 'Calibration & Metrology',
        subs: [
            { code: 'CAL', label: 'Calibration' },
            { code: 'VER', label: 'Verification/Adjustment' },
            { code: 'REP', label: 'Repair & Certs' },
        ],
    },
    {
        code: 'QA_CERT',
        label: 'QA/Testing & Certification',
        subs: [
            { code: 'LAB', label: 'Lab Testing' },
            { code: 'TPI', label: 'Third-Party Inspection' },
            { code: 'CERT', label: 'Certification Body' },
        ],
    },
    {
        code: 'FAC',
        label: 'Facility Management',
        subs: [
            { code: 'HK', label: 'Housekeeping' },
            { code: 'PEST', label: 'Pest Control' },
            { code: 'LAND', label: 'Landscaping' },
        ],
    },
    {
        code: 'SEC',
        label: 'Security Services',
        subs: [
            { code: 'GUARD', label: 'Guarding' },
            { code: 'ACCESS', label: 'Patrol/Access Control' },
            { code: 'MON', label: 'Monitoring (CCTV)' },
        ],
    },
    {
        code: 'UTIL',
        label: 'Utilities & Energy',
        subs: [
            { code: 'POWER', label: 'Power/Genset' },
            { code: 'AIR', label: 'Compressed Air' },
            { code: 'GAS', label: 'Industrial Gases' },
            { code: 'SOLAR', label: 'Solar O&M' },
        ],
    },
    {
        code: 'WASTE',
        label: 'Waste & EHS',
        subs: [
            { code: 'HAZ', label: 'Hazardous Disposal' },
            { code: 'GENW', label: 'General/Non-hazard Waste' },
            { code: 'ENV', label: 'Environmental Monitoring' },
            { code: 'SAF', label: 'Safety Audits' },
        ],
    },
    {
        code: 'PROF',
        label: 'Professional & Advisory',
        subs: [
            { code: 'AUD', label: 'Audit' },
            { code: 'LEG', label: 'Legal' },
            { code: 'CONS', label: 'Consulting/Technical' },
            { code: 'TAX', label: 'Tax & Accounting' },
        ],
    },
    {
        code: 'IT',
        label: 'IT / Software & Licenses',
        subs: [
            { code: 'SAAS', label: 'SaaS Subscriptions' },
            { code: 'AMC', label: 'On-Prem Support/AMC' },
            { code: 'IMPL', label: 'Implementation/Integration' },
            { code: 'HARD', label: 'Hardware/Peripherals' },
        ],
    },
    {
        code: 'TEL',
        label: 'Telecom & Internet',
        subs: [
            { code: 'NET', label: 'Internet/Leased Line' },
            { code: 'VOICE', label: 'Voice (PRI/SIP)' },
            { code: 'MPLS', label: 'MPLS/VPN' },
            { code: 'MOB', label: 'Mobility/SIM' },
        ],
    },
    {
        code: 'PACK_PRINT',
        label: 'Packaging & Printing',
        subs: [
            { code: 'CART', label: 'Cartons/Corrugation' },
            { code: 'LABEL', label: 'Labels/Barcodes' },
            { code: 'ART', label: 'Artwork/Design' },
            { code: 'POLY', label: 'Shrink/Poly/Accessories' },
        ],
    },
    {
        code: 'TRAIN',
        label: 'Training & L&D',
        subs: [
            { code: 'SKILL', label: 'Skill Training' },
            { code: 'SAFETY', label: 'Safety/Compliance' },
            { code: 'CERT', label: 'Certification/Exams' },
        ],
    },
    {
        code: 'TRAVEL',
        label: 'Travel & Hospitality',
        subs: [
            { code: 'TKT', label: 'Air/Rail/Bus' },
            { code: 'HOTEL', label: 'Hotel/Stay' },
            { code: 'CAB', label: 'Local Transport/Cabs' },
        ],
    },
    {
        code: 'FIN_INS',
        label: 'Financial & Insurance',
        subs: [
            { code: 'BROK', label: 'Insurance Brokerage' },
            { code: 'PREM', label: 'Premium Management' },
            { code: 'CLAIM', label: 'Claims/Endorsements' },
        ],
    },
    {
        code: 'LEASE',
        label: 'Real Estate / Premises Lease',
        subs: [
            { code: 'OFF', label: 'Office/Factory Lease' },
            { code: 'LAND', label: 'Land Lease' },
            { code: 'AMEN', label: 'Amenities/Services' },
        ],
    },
    {
        code: 'TOOL',
        label: 'Tooling & Die Makers',
        subs: [
            { code: 'NEW', label: 'New Tools' },
            { code: 'MOD', label: 'Modification/Repair' },
            { code: 'TRY', label: 'Tryout/PPAP' },
        ],
    },
    {
        code: 'RND',
        label: 'R&D / Prototyping',
        subs: [
            { code: 'PROTO', label: 'Prototypes/Samples' },
            { code: 'PILOT', label: 'Pilot Runs' },
            { code: 'ENG', label: 'Engineering Services' },
        ],
    },
    {
        code: 'MKTG',
        label: 'Marketing & Design',
        subs: [
            { code: 'CREA', label: 'Creative/Design' },
            { code: 'PHOTO', label: 'Photo/Video' },
            { code: 'PRINT', label: 'Printing/Promos' },
        ],
    },
];
const vendorDistanceUnit = [
    { label: 'KM', value: 'km' },
    // { label: 'Meters', value: 'meters' }, // Removed 'Meters' option as per the requirement
];

const ratingOptions = [
    { label: '90-100%', value: '90-100%' },
    { label: '80-89%', value: '80-89%' },
    { label: '70-79%', value: '70-79%' },
    { label: '60-69%', value: '60-69%' },
    { label: '<60%', value: '<60%' },
];

const shopCategoryOptions = [
    { value: 'Press Shop', label: 'Press Shop' },
    { value: 'Weld Shop', label: 'Weld Shop' },
    { value: 'Machine Shop', label: 'Machine Shop' },
    { value: 'Paint Shop', label: 'Paint Shop' },
    { value: 'Plating Shop', label: 'Plating Shop' },
    { value: 'Grinding Area', label: 'Grinding Area' },
    { value: 'CNC Shop', label: 'CNC Shop' },
    { value: 'Polishing Shop', label: 'Polishing Shop' },
    { value: 'Job Work', label: 'Job Work' },
    { value: 'Incoming Quality Check', label: 'Incoming Quality Check' },
    { value: 'Final Inspection', label: 'Final Inspection' },
    { value: 'Packing', label: 'Packing' },
];

const CheckType = [
    { value: 'Manual', label: 'Manual' },
    { value: 'Feel', label: 'Feel' },
];

const responsiblePerson = [
    { value: 'Operator', label: 'Operator' },
    { value: 'Maintenance Person', label: 'Maintenance Person' },
];

const productType = [
    { value: 'Single', label: 'Single' },
    { value: 'Assembly', label: 'Assembly' },
];

const sequenceType = [
    { value: 'Line', label: 'Line' },
    { value: 'Batch', label: 'Batch' },
    { value: 'Job Work', label: 'Job Work' },
    // { value: 'Inspection', label: 'Inspection' },
];

const processTypeOptions = [
    { value: 'Blanking', label: 'Blanking' },
    { value: 'Bending', label: 'Bending' },
    { value: 'Welding', label: 'Welding' },
    { value: 'ROUNDING', label: 'ROUNDING' },
    { value: 'FLARING', label: 'FLARING' },
    { value: 'ID SIZING', label: 'ID SIZING' },
    { value: 'JOBWORK', label: 'JOBWORK' },
    { value: 'BROACHING', label: 'BROACHING' },
    { value: 'GRINDING', label: 'GRINDING' },
    { value: 'INSPECTION', label: 'INSPECTION' },
    { value: 'PACKING', label: 'PACKING' },
    { value: 'CNC', label: 'CNC' },
    { value: 'BARREL', label: 'BARREL' },
    { value: 'CHAMFER', label: 'CHAMFER' },
    { value: 'TAPPING', label: 'TAPPING' },
    { value: 'BLANK AND PUNCHING', label: 'BLANK AND PUNCHING' },
    { value: 'DRAW', label: 'DRAW' },
    { value: 'PUNCHING', label: 'PUNCHING' },
    { value: 'DEBURRING', label: 'DEBURRING' },
    { value: 'RESTRIKE', label: 'RESTRIKE' },
];

const associateMachineBool = [
    { value: 'No', label: 'No' },
    { value: 'Yes', label: 'Yes' },
];

const qualityInspectionOptions = [
    // { value: 'Incoming', label: 'Incoming' },
    { value: 'In-process', label: 'In-process' },
    { value: 'Final Inspection', label: 'Final Inspection' },
];

const industryTypesOptions = [
    { label: 'Manufacturing', value: 'Manufacturing' },
    { label: 'Information Technology', value: 'Information Technology' },
    { label: 'Healthcare', value: 'Healthcare' },
    { label: 'Finance', value: 'Finance' },
    { label: 'Education', value: 'Education' },
    { label: 'Retail', value: 'Retail' },
    { label: 'Construction', value: 'Construction' },
    { label: 'Transportation', value: 'Transportation' },
    { label: 'Hospitality', value: 'Hospitality' },
    { label: 'Real Estate', value: 'Real Estate' },
    { label: 'Energy', value: 'Energy' },
    { label: 'Telecommunications', value: 'Telecommunications' },
    { label: 'Agriculture', value: 'Agriculture' },
    { label: 'Media and Entertainment', value: 'Media and Entertainment' },
    { label: 'Legal Services', value: 'Legal Services' },
    { label: 'Consulting', value: 'Consulting' },
];

const gradeCategoryList = [
    { value: 'Steel', label: 'Steel' },
    { value: 'Aluminum', label: 'Aluminum' },
    { value: 'Copper', label: 'Copper' },
    { value: 'Plastic', label: 'Plastic' },
];

const gradeUnitList = [
    { label: 'Percent (%)', value: 'PERCENT' },
    { label: 'N/mm² (MPa)', value: 'MPA' },
    { label: 'kg/mm²', value: 'KGM2' },
    { label: 'Parts per million (ppm)', value: 'PPM' },
    { label: 'Grams per cubic centimeter', value: 'GCM3' },
    { label: 'Millimetres (mm)', value: 'MILLIMETERS' },
    { label: 'Microns (µm)', value: 'MICRONS' },
    { label: 'Meters (m)', value: 'METERS' },
    { label: 'Centimetres (cm)', value: 'CENTIMETERS' },
    { label: 'Inches (in)', value: 'INCHES' },
];

const genderOptions = [
    { value: 'Male', label: 'Male' },
    { value: 'Female', label: 'Female' },
    { value: 'Other', label: 'Other' },
];

const maritalStatusOptions = [
    { value: 'Married', label: 'Married' },
    { value: 'Unmarried', label: 'Unmarried' },
    { value: 'Divorced', label: 'Divorced' },
    { value: 'Widowed', label: 'Widowed' },
];

const employmentTypeOptions = [
    { label: 'Full-Time', value: 'Full-Time' },
    { label: 'Part-Time', value: 'Part-Time' },
    { label: 'Contractor', value: 'Contractor' },
    { label: 'Intern', value: 'Intern' },
    { label: 'Apprentice', value: 'Apprentice' },
];

const employmentStatusOptions = [
    { label: 'Probation', value: 'Probation' },
    { label: 'Confirmed', value: 'Confirmed' },
    { label: 'Resigned', value: 'Resigned' },
    { label: 'Terminated', value: 'Terminated' },
    { label: 'Retired', value: 'Retired' },
    { label: 'Leave of Absence', value: 'Leave of Absence' },
];

const locationOptions = [
    { label: 'Gurgaon', value: 'Gurgaon' },
    { label: 'Manesar', value: 'Manesar' },
];

const outputCategory = [
    { value: 'WIP', label: 'WIP' },
    { value: 'Finished Goods', label: 'Finished Goods' },
];

// const workModeOptions = [
//     { label: 'Work from Office', value: 'Work from Office' },
//     { label: 'Work from Home', value: 'Work from Home' },
//     { label: 'Hybrid', value: 'Hybrid' },
// ];

const storeTypeOptions = [
    { label: 'Raw Material', value: 'Raw Material' },
    { label: 'Finished Goods', value: 'Finished Goods' },
    { label: 'BOP', value: 'BOP' },
    { label: 'Consumables', value: 'Consumables' },
    { label: 'WIP', value: 'WIP' },
];

const storeUOMOptions = [
    { value: 'Kg', label: 'Kg' },
    { value: 'Gram', label: 'Gram' },
    { value: 'Ton', label: 'Ton' },
    { value: 'Pcs', label: 'Pcs' },
    { value: 'Mtr', label: 'Mtr' },
    { value: 'Pack', label: 'Pack' },
    { value: 'Box', label: 'Box' },
    { value: 'Dozen', label: 'Dozen' },
    { value: 'Nos', label: 'Nos' },
];

const FieldTypes = {
    machine_type,
    capacity_unit,
    status,
    days,
    toolTypeOptions,
    toolItemOptions,
    toolDimensionUnitOptions,
    toolUsageFrequencyOptions,
    toolMaintananceCycleUnit,
    processCycleUnitOptions,
    processJobWorkOptions,
    itemCategoryOptions,
    itemUOMOptions,
    itemFormOptions,
    itemGradeOptions,
    itemLeadTimeUnitOptions,
    vendorCategory,
    vendorDistanceUnit,
    ratingOptions,
    shopCategoryOptions,
    CheckType,
    responsiblePerson,
    productType,
    sequenceType,
    processTypeOptions,
    associateMachineBool,
    qualityInspectionOptions,
    industryTypesOptions,
    gradeCategoryList,
    gradeUnitList,
    genderOptions,
    maritalStatusOptions,
    employmentTypeOptions,
    employmentStatusOptions,
    locationOptions,
    outputCategory,
    storeTypeOptions,
    storeUOMOptions,
    packagingTypeOptions,
};

export default FieldTypes;
