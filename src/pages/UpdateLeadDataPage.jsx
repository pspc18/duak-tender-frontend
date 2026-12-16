import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import {
  CheckSquare,
  Download,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  Search,
  Square,
  CheckCircle2,
  Layers,
  Info,
  ChevronDown,
  UploadCloud,
  AlertCircle,
  ArrowRight,
  PlusCircle,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api/client';

const FIXED_COLUMNS = [
  { key: 'sr_no', label: 'Sr. No.', sample: '1', width: 10 },
  { key: 'consumer_no', label: 'K. No.', sample: '210832018946', width: 20 },
];

const COLUMN_GROUPS = [
  {
    id: 'lead_details',
    title: 'Lead Details (Basic, Geography & Utility)',
    badge: 'Core Lead',
    columns: [
      { key: 'name', label: 'Name', sample: 'NURDEEN', width: 24 },
      { key: 'father_name', label: "Father's Name", sample: 'AMAMDHIN TELI', width: 24 },
      { key: 'phone', label: 'Mobile No.', sample: '8107000318', width: 16 },
      { key: 'email', label: 'Email', sample: 'consumer@example.com', width: 26 },
      { key: 'gender', label: 'Gender', sample: 'male / female / other', width: 18 },
      { key: 'address', label: 'Address', sample: 'SARSOP, SAWAI MADHOPUR', width: 32 },
      { key: 'state', label: 'State', sample: 'Rajasthan', width: 18 },
      { key: 'district', label: 'District', sample: 'Sawai Madhopur', width: 20 },
      { key: 'city', label: 'City', sample: 'Chauth Ka Barwara', width: 20 },
      { key: 'sub_district', label: 'Sub-District / Sub-Division', sample: 'CKB', width: 22 },
      { key: 'zip_code', label: 'PIN / ZIP Code', sample: '322702', width: 15 },
      { key: 'zone', label: 'Zone', sample: 'BHARATPUR', width: 16 },
      { key: 'circle', label: 'Circle', sample: 'SWM', width: 14 },
      { key: 'division', label: 'Division', sample: 'KDR', width: 14 },
      { key: 'feeder_name', label: 'Feeder Name', sample: 'SARSOP', width: 20 },
      { key: 'new_meter_no', label: 'New Meter No.', sample: 'H1197922', width: 20 },
      { key: 'latitude', label: 'Site Latitude', sample: '26.01730000', width: 18 },
      { key: 'longitude', label: 'Site Longitude', sample: '76.34260000', width: 18 },
      { key: 'roof_area_sqft', label: 'Approximate Area of Roof available (Sq. Ft.)', sample: '500', width: 34 },
      { key: 'roof_ownership', label: 'Ownership of premises and Roof', sample: 'Owned', width: 28 },
      { key: 'registered_under_mrc', label: 'Registered under MRC (Yes / No)', sample: 'YES', width: 26 },
      { key: 'discom_name', label: 'DISCOM', sample: 'JVVNL', width: 16 },
      { key: 'support_capacity', label: 'Support Capacity (kW)', sample: '1.1', width: 20 },
      { key: 'bank_loan_required', label: 'Bank Loan Required (yes / no)', sample: 'no', width: 24 },
      { key: 'status_on_pm_portal', label: 'Status on PM Portal', sample: 'Application Submitted', width: 24 },
      { key: 'next_follow_up', label: 'Next Follow-Up Date', sample: '2026-12-15', width: 20 },
      { key: 'admin_message', label: 'Admin Message / Remarks', sample: 'Verified consumer details', width: 28 },
    ],
  },
  {
    id: 'stage_lead',
    title: 'Stage 1: Lead',
    badge: 'Stage 1',
    columns: [
      { key: 'stage_lead_status', label: 'Lead Stage Status', sample: 'completed', width: 20 },
      { key: 'stage_lead_note', label: 'Lead Stage Note', sample: 'Initial lead verified', width: 26 },
    ],
  },
  {
    id: 'stage_document',
    title: 'Stage 2: Document',
    badge: 'Stage 2',
    columns: [
      { key: 'aadhaar_number', label: 'Aadhaar Number', sample: '123456789012', width: 18 },
      { key: 'pan_number', label: 'PAN Number', sample: 'ABCDE1234F', width: 16 },
      { key: 'electricity_number', label: 'Electricity Number', sample: '210832018946', width: 20 },
      { key: 'doc_account_no', label: 'Document Bank Account No.', sample: '12345678901234', width: 24 },
      { key: 'doc_ifsc_code', label: 'Document IFSC Code', sample: 'SBIN0001234', width: 18 },
      { key: 'doc_bank_name', label: 'Document Bank Name', sample: 'State Bank of India', width: 22 },
      { key: 'doc_branch_name', label: 'Document Branch Name', sample: 'Sawai Madhopur', width: 22 },
      { key: 'stage_document_status', label: 'Document Stage Status', sample: 'completed', width: 22 },
      { key: 'stage_document_note', label: 'Document Stage Note', sample: 'KYC & electricity bill uploaded', width: 26 },
    ],
  },
  {
    id: 'stage_qualified',
    title: 'Stage 3: Qualified',
    badge: 'Stage 3',
    columns: [
      { key: 'document_verified', label: 'Document Verified (Yes / No)', sample: 'YES', width: 24 },
      { key: 'document_updated_pm', label: 'Document Updated on PM Portal (Yes / No)', sample: 'YES', width: 32 },
      { key: 'document_updated_cm', label: 'Document Updated on CM Portal (Yes / No)', sample: 'NO', width: 32 },
      { key: 'bank_loan_processed', label: 'Bank Loan Processed (Yes / No)', sample: 'NO', width: 26 },
      { key: 'feasibility_approval_date', label: 'Feasibility Approval Date', sample: '2026-12-01', width: 22 },
      { key: 'sanctioned_load', label: 'Sanctioned Load (In kW)', sample: '1.1', width: 22 },
      { key: 'qualified_sub_division', label: 'Qualified Sub-Division', sample: 'CKB', width: 22 },
      { key: 'approved_capacity', label: 'Approved Capacity (kW)', sample: '1.1', width: 22 },
      { key: 'application_number', label: 'Application / Consent Registration No.', sample: 'RJ-SWM-2026-0001', width: 30 },
      { key: 'discom_user_id', label: 'DISCOM User ID', sample: 'DISCOM12345', width: 20 },
      { key: 'project_cost', label: 'Project Cost (INR)', sample: '65000', width: 18 },
      { key: 'pm_subsidy_amount', label: 'PM Subsidy Amount (INR)', sample: '33000', width: 22 },
      { key: 'cm_subsidy_amount', label: 'CM Subsidy Amount (INR)', sample: '17000', width: 22 },
      { key: 'stage_qualified_status', label: 'Qualified Stage Status', sample: 'completed', width: 22 },
      { key: 'stage_qualified_note', label: 'Qualified Stage Note', sample: 'Feasibility approved', width: 26 },
    ],
  },
  {
    id: 'stage_bank_documents',
    title: 'Stage 4: Bank Documents',
    badge: 'Stage 4',
    columns: [
      { key: 'stage_bank_documents_status', label: 'Bank Documents Stage Status', sample: 'completed', width: 26 },
      { key: 'stage_bank_documents_note', label: 'Bank Documents Stage Note', sample: 'Agreement & undertaking uploaded', width: 28 },
    ],
  },
  {
    id: 'stage_bank_loan_process',
    title: 'Stage 5: Bank Loan Process',
    badge: 'Stage 5',
    columns: [
      { key: 'banker_name', label: 'Banker Name / ID', sample: 'SBI Officer', width: 22 },
      { key: 'jan_samarth_id', label: 'Jan Samarth ID', sample: 'JS-2026-00123', width: 20 },
      { key: 'jan_samarth_bank', label: 'Jan Samarth Bank', sample: 'State Bank of India', width: 22 },
      { key: 'jan_samarth_branch', label: 'Jan Samarth Branch', sample: 'Main Branch SWM', width: 22 },
      { key: 'jan_samarth_ifsc', label: 'Jan Samarth IFSC', sample: 'SBIN0001234', width: 18 },
      { key: 'subsidy_account_holder', label: 'Subsidy Account Holder', sample: 'NURDEEN', width: 24 },
      { key: 'subsidy_account_no', label: 'Subsidy Account No.', sample: '12345678901234', width: 22 },
      { key: 'subsidy_ifsc', label: 'Subsidy IFSC', sample: 'SBIN0001234', width: 16 },
      { key: 'subsidy_branch', label: 'Subsidy Branch', sample: 'SWM', width: 20 },
      { key: 'subsidy_bank', label: 'Subsidy Bank', sample: 'SBI', width: 20 },
      { key: 'loan_account_holder', label: 'Loan Account Holder', sample: 'NURDEEN', width: 22 },
      { key: 'loan_account_no', label: 'Loan Account No.', sample: '987654321098', width: 22 },
      { key: 'loan_ifsc', label: 'Loan IFSC', sample: 'SBIN0001234', width: 16 },
      { key: 'loan_branch', label: 'Loan Branch', sample: 'SWM', width: 20 },
      { key: 'loan_bank', label: 'Loan Bank', sample: 'SBI', width: 20 },
      { key: 'stage_bank_loan_process_status', label: 'Bank Loan Process Stage Status', sample: 'completed', width: 28 },
      { key: 'stage_bank_loan_process_note', label: 'Bank Loan Process Stage Note', sample: 'Loan sanctioned / Not required', width: 28 },
    ],
  },
  {
    id: 'stage_payment',
    title: 'Stage 6: Payment',
    badge: 'Stage 6',
    columns: [
      { key: 'payment_mode', label: 'Payment Mode', sample: 'UPI / NEFT / Cash', width: 20 },
      { key: 'payment_amount', label: 'Payment Amount (INR)', sample: '15000', width: 20 },
      { key: 'payment_transaction_id', label: 'Payment Transaction ID', sample: 'TXN123456789', width: 24 },
      { key: 'payment_date', label: 'Payment Date', sample: '2026-12-05', width: 16 },
      { key: 'payment_description', label: 'Payment Description', sample: 'Advance payment received', width: 28 },
      { key: 'stage_payment_status', label: 'Payment Stage Status', sample: 'completed', width: 22 },
      { key: 'stage_payment_note', label: 'Payment Stage Note', sample: 'Full payment received', width: 26 },
    ],
  },
  {
    id: 'stage_discom',
    title: 'Stage 7: Discom',
    badge: 'Stage 7',
    columns: [
      { key: 'stage_discom_status', label: 'Discom Stage Status', sample: 'completed', width: 22 },
      { key: 'stage_discom_note', label: 'Discom Stage Note', sample: 'DISCOM documents verified', width: 26 },
    ],
  },
  {
    id: 'stage_installation',
    title: 'Stage 8: Installation',
    badge: 'Stage 8',
    columns: [
      { key: 'installer_name', label: 'Installer Name / ID', sample: 'Duak Installer Team', width: 24 },
      { key: 'installation_date', label: 'Installation Date', sample: '2026-12-10', width: 18 },
      { key: 'existing_installed_capacity', label: 'Existing Installed Capacity (kW)', sample: '0', width: 28 },
      { key: 'inverter_manufacturer', label: 'Inverter Manufacturer', sample: 'Growatt / Luminous', width: 22 },
      { key: 'inverter_capacity', label: 'Inverter Capacity (kW)', sample: '1.1', width: 20 },
      { key: 'inverter_quantity', label: 'Inverter Quantity', sample: '1', width: 18 },
      { key: 'inverter_total_capacity', label: 'Inverter Total Capacity (kW)', sample: '1.1', width: 24 },
      { key: 'inverter_serial_numbers', label: 'Inverter Serial Numbers', sample: 'INV-SN-001', width: 24 },
      { key: 'pv_manufacturer', label: 'PV Module Manufacturer', sample: 'Waaree / Adani', width: 22 },
      { key: 'pv_capacity', label: 'PV Module Capacity (kW / Wp)', sample: '0.55', width: 24 },
      { key: 'pv_quantity', label: 'PV Module Quantity', sample: '2', width: 18 },
      { key: 'pv_total_capacity', label: 'PV Total Capacity (kW)', sample: '1.1', width: 22 },
      { key: 'pv_serial_numbers', label: 'PV Panel Serial Numbers', sample: 'PV-SN-001, PV-SN-002', width: 26 },
      { key: 'installation_latitude', label: 'Installation Latitude', sample: '26.01730000', width: 20 },
      { key: 'installation_longitude', label: 'Installation Longitude', sample: '76.34260000', width: 20 },
      { key: 'stage_installation_status', label: 'Installation Stage Status', sample: 'completed', width: 24 },
      { key: 'stage_installation_note', label: 'Installation Stage Note', sample: 'Structure & panels installed', width: 26 },
    ],
  },
  {
    id: 'stage_project_commissioning',
    title: 'Stage 9: Project Commissioning',
    badge: 'Stage 9',
    columns: [
      { key: 'net_meter_no', label: 'Net Meter No.', sample: 'NM-123456', width: 18 },
      { key: 'solar_meter_no', label: 'Solar Meter No.', sample: 'SM-654321', width: 18 },
      { key: 'net_phase', label: 'Net Meter Phase', sample: 'Single Phase / Three Phase', width: 22 },
      { key: 'solar_phase', label: 'Solar Meter Phase', sample: 'Single Phase / Three Phase', width: 22 },
      { key: 'net_make_of', label: 'Net Meter Make', sample: 'L&T / Genus', width: 18 },
      { key: 'solar_make_of', label: 'Solar Meter Make', sample: 'L&T / Genus', width: 18 },
      { key: 'stage_project_commissioning_status', label: 'Project Commissioning Stage Status', sample: 'completed', width: 30 },
      { key: 'stage_project_commissioning_note', label: 'Project Commissioning Stage Note', sample: 'Meter tested & commissioned', width: 30 },
    ],
  },
  {
    id: 'stage_subsidy',
    title: 'Stage 10: Subsidy',
    badge: 'Stage 10',
    columns: [
      { key: 'pm_subsidy_eligible', label: 'PM Subsidy Eligible (Yes / No)', sample: 'YES', width: 26 },
      { key: 'cm_subsidy_eligible', label: 'CM Subsidy Eligible (Yes / No)', sample: 'NO', width: 26 },
      { key: 'pm_subsidy_verified', label: 'PM Subsidy Verified (Yes / No)', sample: 'YES', width: 26 },
      { key: 'cm_subsidy_verified', label: 'CM Subsidy Verified (Yes / No)', sample: 'NO', width: 26 },
      { key: 'stage_subsidy_status', label: 'Subsidy Stage Status', sample: 'completed', width: 22 },
      { key: 'stage_subsidy_note', label: 'Subsidy Stage Note', sample: 'Subsidy claim submitted', width: 26 },
    ],
  },
  {
    id: 'stage_disbursed',
    title: 'Stage 11: Disbursed',
    badge: 'Stage 11',
    columns: [
      { key: 'pm_subsidy_approval_date', label: 'PM Subsidy Approval / Disbursed Date', sample: '2026-12-20', width: 30 },
      { key: 'cm_subsidy_approval_date', label: 'CM Subsidy Approval / Disbursed Date', sample: '2026-12-25', width: 30 },
      { key: 'subsidy_approval_date', label: 'Subsidy Approval Date', sample: '2026-12-20', width: 22 },
      { key: 'stage_disbursed_status', label: 'Disbursed Stage Status', sample: 'completed', width: 24 },
      { key: 'stage_disbursed_note', label: 'Disbursed Stage Note', sample: 'Subsidy credited to consumer account', width: 28 },
    ],
  },
];

const STATIC_DROPDOWN_LISTS = {
  gender: ['male', 'female', 'other'],
  yesNoUpper: ['YES', 'NO'],
  yesNoLower: ['yes', 'no'],
  meterPhase: ['Single Phase', 'Three Phase'],
  stageStatus: ['pending', 'in_progress', 'completed', 'rejected'],
  bankLoanStatus: ['new', 'pending', 'in_progress', 'completed', 'rejected'],
};

const COLUMN_DROPDOWN_MAP = {
  gender: 'gender',
  state: 'states',
  district: 'districts',
  city: 'cities',
  discom_name: 'discoms',
  registered_under_mrc: 'yesNoUpper',
  bank_loan_required: 'yesNoLower',
  stage_lead_status: 'stageStatus',
  stage_document_status: 'stageStatus',
  document_verified: 'yesNoUpper',
  document_updated_pm: 'yesNoUpper',
  document_updated_cm: 'yesNoUpper',
  bank_loan_processed: 'yesNoUpper',
  stage_qualified_status: 'stageStatus',
  stage_bank_documents_status: 'stageStatus',
  banker_name: 'bankers',
  stage_bank_loan_process_status: 'bankLoanStatus',
  payment_mode: 'paymentModes',
  stage_payment_status: 'stageStatus',
  stage_discom_status: 'stageStatus',
  installer_name: 'installers',
  stage_installation_status: 'stageStatus',
  net_phase: 'meterPhase',
  solar_phase: 'meterPhase',
  stage_project_commissioning_status: 'stageStatus',
  pm_subsidy_eligible: 'yesNoUpper',
  cm_subsidy_eligible: 'yesNoUpper',
  pm_subsidy_verified: 'yesNoUpper',
  cm_subsidy_verified: 'yesNoUpper',
  stage_subsidy_status: 'stageStatus',
  stage_disbursed_status: 'stageStatus',
};

const getExcelColName = (colIndex) => {
  let name = '';
  let n = colIndex;
  while (n > 0) {
    const rem = (n - 1) % 26;
    name = String.fromCharCode(65 + rem) + name;
    n = Math.floor((n - 1) / 26);
  }
  return name;
};

const ALL_SELECTABLE_COLUMNS = COLUMN_GROUPS.flatMap((g) => g.columns);
const COLUMN_BY_KEY = new Map(ALL_SELECTABLE_COLUMNS.map((c) => [c.key, c]));

const HEADER_TO_KEY = (() => {
  const map = new Map();
  [...FIXED_COLUMNS, ...ALL_SELECTABLE_COLUMNS].forEach((c) => {
    map.set(c.label.trim().toLowerCase(), c.key);
    map.set(c.key.trim().toLowerCase(), c.key);
  });
  // Common Excel header aliases
  const aliases = {
    'k no': 'consumer_no',
    'k no.': 'consumer_no',
    'k. no': 'consumer_no',
    'k.no': 'consumer_no',
    'k.no.': 'consumer_no',
    'consumer no': 'consumer_no',
    'consumer no.': 'consumer_no',
    'consumer number': 'consumer_no',
    'mobile': 'phone',
    'mobile no': 'phone',
    'mobile no.': 'phone',
    'phone number': 'phone',
    'sub-division': 'sub_district',
    'sub division': 'sub_district',
    'discom': 'discom_name',
    'pin code': 'zip_code',
    'pincode': 'zip_code',
    'zip code': 'zip_code',
  };
  Object.entries(aliases).forEach(([alias, key]) => map.set(alias, key));
  return map;
})();

export default function UpdateLeadDataPage() {
  const [dropdownOptions, setDropdownOptions] = useState({
    ...STATIC_DROPDOWN_LISTS,
    states: [],
    districts: [],
    cities: [],
    discoms: [],
    paymentModes: [],
    bankers: [],
    installers: [],
  });

  useEffect(() => {
    document.title = 'Update Data | Duak Energy Pvt Ltd';
    api('/leads/sample-options')
      .then((res) => {
        if (!res) return;
        setDropdownOptions((prev) => ({
          ...prev,
          states: Array.isArray(res.states) ? res.states : [],
          districts: Array.isArray(res.districts) ? res.districts : [],
          cities: Array.isArray(res.cities) ? res.cities : [],
          discoms: Array.isArray(res.discoms) ? res.discoms : [],
          paymentModes: Array.isArray(res.paymentModes) ? res.paymentModes : [],
          bankers: Array.isArray(res.bankers) ? res.bankers : [],
          installers: Array.isArray(res.installers) ? res.installers : [],
        }));
      })
      .catch(() => {});
  }, []);

  const [selectedKeys, setSelectedKeys] = useState([
    'name',
    'father_name',
    'phone',
    'zone',
    'circle',
    'division',
    'feeder_name',
    'roof_area_sqft',
    'roof_ownership',
    'registered_under_mrc',
    'payment_amount',
    'payment_date',
    'installation_date',
  ]);
  const [activeTab, setActiveTab] = useState('export');
  const [searchTerm, setSearchTerm] = useState('');
  const [withData, setWithData] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState('');
  const [downloadError, setDownloadError] = useState('');

  // Upload & Sync state
  const uploadInputRef = useRef(null);
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadParsing, setUploadParsing] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [previewData, setPreviewData] = useState(null);
  const [previewFilter, setPreviewFilter] = useState('all');
  const [applyingUpload, setApplyingUpload] = useState(false);
  const [applyResult, setApplyResult] = useState(null);

  const selectedSet = useMemo(() => new Set(selectedKeys), [selectedKeys]);

  const filteredGroups = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return COLUMN_GROUPS;
    return COLUMN_GROUPS.map((group) => ({
      ...group,
      columns: group.columns.filter(
        (col) =>
          col.label.toLowerCase().includes(q) ||
          col.key.toLowerCase().includes(q) ||
          group.title.toLowerCase().includes(q),
      ),
    })).filter((group) => group.columns.length > 0);
  }, [searchTerm]);

  const toggleColumn = (key) => {
    setSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const toggleGroup = (group) => {
    const groupKeys = group.columns.map((c) => c.key);
    const allSelected = groupKeys.every((k) => selectedSet.has(k));
    if (allSelected) {
      const groupSet = new Set(groupKeys);
      setSelectedKeys((prev) => prev.filter((k) => !groupSet.has(k)));
    } else {
      setSelectedKeys((prev) => {
        const next = new Set(prev);
        groupKeys.forEach((k) => next.add(k));
        return Array.from(next);
      });
    }
  };

  const selectAll = () => {
    setSelectedKeys(ALL_SELECTABLE_COLUMNS.map((c) => c.key));
  };

  const clearAll = () => {
    setSelectedKeys([]);
  };

  const orderedSelectedColumns = useMemo(
    () => selectedKeys.map((k) => COLUMN_BY_KEY.get(k)).filter(Boolean),
    [selectedKeys],
  );

  const exportColumns = useMemo(
    () => [...FIXED_COLUMNS, ...orderedSelectedColumns],
    [orderedSelectedColumns],
  );

  const handleGenerateSample = async () => {
    setGenerating(true);
    setDownloadSuccess('');
    setDownloadError('');
    try {
      let exportedLeads = [];
      if (withData) {
        const res = await api('/leads/update-data-export');
        exportedLeads = Array.isArray(res?.items) ? res.items : [];
      }

      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Duak Energy CRM';
      workbook.created = new Date();

      const sheet = workbook.addWorksheet(withData ? 'Leads Data' : 'Update Lead Data Sample', {
        views: [{ state: 'frozen', ySplit: 1 }],
      });

      sheet.columns = exportColumns.map((col) => ({
        header: col.label,
        key: col.key,
        width: col.width || Math.max(col.label.length + 6, 18),
      }));

      // Style header row
      const headerRow = sheet.getRow(1);
      headerRow.height = 28;
      headerRow.eachCell((cell, colNumber) => {
        const isFixed = colNumber <= FIXED_COLUMNS.length;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: isFixed ? 'FF0F4C81' : 'FF1E293B' },
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        };
      });

      if (withData) {
        exportedLeads.forEach((lead, idx) => {
          const rowValues = {};
          exportColumns.forEach((col) => {
            if (col.key === 'sr_no') rowValues[col.key] = idx + 1;
            else rowValues[col.key] = lead[col.key] !== undefined && lead[col.key] !== null ? lead[col.key] : '';
          });
          const dataRow = sheet.addRow(rowValues);
          dataRow.height = 20;
          dataRow.eachCell((cell) => {
            cell.font = { color: { argb: 'FF0F172A' }, size: 10.5 };
            cell.alignment = { vertical: 'middle', horizontal: 'left' };
            cell.border = {
              top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
              right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
            };
          });
        });
      }

      // Build hidden MasterLists sheet for Excel Data Validation dropdowns
      const usedListKeys = Array.from(
        new Set(
          exportColumns
            .map((col) => COLUMN_DROPDOWN_MAP[col.key])
            .filter((listKey) => listKey && Array.isArray(dropdownOptions[listKey]) && dropdownOptions[listKey].length > 0),
        ),
      );

      if (usedListKeys.length > 0) {
        const masterSheet = workbook.addWorksheet('MasterLists', { state: 'hidden' });
        const listRangeByKey = new Map();

        usedListKeys.forEach((listKey, idx) => {
          const colIdx = idx + 1;
          const colLetter = getExcelColName(colIdx);
          const values = dropdownOptions[listKey];

          masterSheet.getCell(1, colIdx).value = listKey;
          values.forEach((val, valIdx) => {
            masterSheet.getCell(valIdx + 2, colIdx).value = String(val);
          });

          const endRow = values.length + 1;
          listRangeByKey.set(listKey, `MasterLists!$${colLetter}$2:$${colLetter}$${endRow}`);
        });

        const validationStartRow = 2;
        const validationEndRow = withData ? Math.max(500, exportedLeads.length + 100) : 500;

        exportColumns.forEach((col, colIdx) => {
          const listKey = COLUMN_DROPDOWN_MAP[col.key];
          const rangeFormula = listKey ? listRangeByKey.get(listKey) : null;
          if (!rangeFormula) return;

          const excelColIdx = colIdx + 1;
          for (let r = validationStartRow; r <= validationEndRow; r++) {
            sheet.getCell(r, excelColIdx).dataValidation = {
              type: 'list',
              allowBlank: true,
              formulae: [rangeFormula],
              showErrorMessage: true,
              errorStyle: 'information',
              errorTitle: 'Select from dropdown',
              error: `Please select a valid value for "${col.label}" from the dropdown list.`,
            };
          }
        });
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const today = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = withData
        ? `Duak_Leads_Data_${today}.xlsx`
        : `Duak_Update_Data_Sample_${today}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setDownloadSuccess(
        withData
          ? `Excel exported with ${exportedLeads.length} leads across ${exportColumns.length} columns.`
          : `Sample Excel downloaded with ${exportColumns.length} columns (2 fixed + ${orderedSelectedColumns.length} selected).`,
      );
    } catch (err) {
      setDownloadError(err?.message || 'Failed to generate Excel file.');
    } finally {
      setGenerating(false);
    }
  };

  const handleUploadFile = async (selectedFile) => {
    if (!selectedFile) return;
    setUploadFileName(selectedFile.name);
    setUploadParsing(true);
    setUploadError('');
    setPreviewData(null);
    setApplyResult(null);

    try {
      const buffer = await selectedFile.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array' });
      const sheetName = wb.SheetNames[0];
      if (!sheetName) throw new Error('Excel file has no worksheets.');
      const ws = wb.Sheets[sheetName];
      const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
      if (matrix.length < 2) throw new Error('Excel file must contain a header row and at least one data row.');

      const rawHeaders = matrix[0].map((h) => String(h || '').trim());
      const colKeys = rawHeaders.map((h) => HEADER_TO_KEY.get(h.toLowerCase()) || null);

      if (!colKeys.includes('consumer_no')) {
        throw new Error('Could not find "K. No." (or "Consumer No.") column in the uploaded Excel.');
      }

      const parsedRows = [];
      for (let rIdx = 1; rIdx < matrix.length; rIdx++) {
        const rowArr = matrix[rIdx];
        if (!rowArr || rowArr.every((cell) => String(cell ?? '').trim() === '')) continue;

        let consumerNo = '';
        const dataObj = {};
        colKeys.forEach((key, cIdx) => {
          if (!key || key === 'sr_no') return;
          const cellVal = rowArr[cIdx];
          if (key === 'consumer_no') {
            consumerNo = String(cellVal ?? '').trim().replace(/^['"]+|['"]+$/g, '');
          } else if (cellVal !== undefined && cellVal !== null && String(cellVal).trim() !== '') {
            dataObj[key] = cellVal;
          }
        });

        parsedRows.push({
          rowNumber: rIdx + 1,
          consumerNo,
          data: dataObj,
        });
      }

      if (!parsedRows.length) throw new Error('No non-empty data rows found in the uploaded Excel.');

      const previewRes = await api('/leads/update-data/preview', {
        method: 'POST',
        body: JSON.stringify({ rows: parsedRows }),
      });
      setPreviewData(previewRes);
      setPreviewFilter('all');
    } catch (err) {
      setUploadError(err?.message || 'Failed to parse or preview uploaded Excel.');
    } finally {
      setUploadParsing(false);
      if (uploadInputRef.current) uploadInputRef.current.value = '';
    }
  };

  const handleApplyUpload = async () => {
    if (!previewData?.items?.length) return;
    const actionableRows = previewData.items.filter((item) => item.action === 'update' || item.action === 'create');
    if (!actionableRows.length) {
      setUploadError('No valid rows to update or create.');
      return;
    }

    setApplyingUpload(true);
    setUploadError('');
    setApplyResult(null);
    try {
      const res = await api('/leads/update-data/apply', {
        method: 'POST',
        body: JSON.stringify({
          rows: actionableRows.map((item) => ({
            rowNumber: item.rowNumber,
            consumerNo: item.consumerNo,
            data: item.data,
          })),
        }),
      });
      setApplyResult(res);
    } catch (err) {
      setUploadError(err?.message || 'Failed to apply Excel updates.');
    } finally {
      setApplyingUpload(false);
    }
  };

  const filteredPreviewItems = useMemo(() => {
    const list = previewData?.items || [];
    if (previewFilter === 'all') return list;
    return list.filter((item) => item.action === previewFilter);
  }, [previewData, previewFilter]);

  return (
    <section className="page find-records-page">
      {/* Page Heading matching Duak CRM theme */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Lead Management</p>
          <h1>Update Data</h1>
          <p>
            Export customizable Excel samples (with or without existing leads data) and upload filled sheets to update existing leads or create new pending-approval leads by <strong>K. No.</strong>
          </p>
        </div>

        {/* Clean Section Switcher */}
        <div
          style={{
            display: 'inline-flex',
            background: '#f1f5f9',
            padding: '4px',
            borderRadius: '8px',
            border: '1px solid #e2e8f0',
            gap: '4px',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('export')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '6px',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
              border: 'none',
              background: activeTab === 'export' ? '#ffffff' : 'transparent',
              color: activeTab === 'export' ? '#0f172a' : '#64748b',
              boxShadow: activeTab === 'export' ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
            }}
          >
            <FileSpreadsheet size={14} />
            <span>Excel Sample / Export</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '6px',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
              border: 'none',
              background: activeTab === 'upload' ? '#ffffff' : 'transparent',
              color: activeTab === 'upload' ? '#0f172a' : '#64748b',
              boxShadow: activeTab === 'upload' ? '0 1px 2px rgba(15,23,42,0.08)' : 'none',
            }}
          >
            <UploadCloud size={14} />
            <span>Upload &amp; Sync Excel</span>
          </button>
        </div>
      </div>

      {activeTab === 'export' && (
        <>
          {/* Single Export Action Bar */}
          <div
            className="panel"
            style={{
              padding: '14px 18px',
              marginBottom: '16px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div style={{ fontSize: '13px', color: '#475569' }}>
              Select columns below to customize your Excel format. <strong>Sr. No.</strong> and <strong>K. No.</strong> are always included.
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: withData ? '#1d4ed8' : '#334155',
                  background: withData ? '#eff6ff' : '#f8fafc',
                  border: `1px solid ${withData ? '#93c5fd' : '#cbd5e1'}`,
                  padding: '7px 12px',
                  borderRadius: '7px',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={withData}
                  onChange={(e) => setWithData(e.target.checked)}
                />
                With Data (Export Leads)
              </label>

              <button
                type="button"
                className="primary-button"
                onClick={handleGenerateSample}
                disabled={generating}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  height: '38px',
                  padding: '0 18px',
                  fontWeight: 600,
                }}
              >
                <Download size={16} />
                {generating
                  ? (withData ? 'Exporting Leads...' : 'Generating...')
                  : (withData ? `Export With Data (${exportColumns.length} Columns)` : `Generate Sample (${exportColumns.length} Columns)`)}
              </button>
            </div>
          </div>

      {downloadError && (
        <div
          style={{
            marginBottom: '16px',
            padding: '11px 16px',
            borderRadius: '8px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: '13px',
            fontWeight: 500,
          }}
        >
          {downloadError}
        </div>
      )}

      {downloadSuccess && (
        <div
          style={{
            marginBottom: '16px',
            padding: '11px 16px',
            borderRadius: '8px',
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#065f46',
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 500,
          }}
        >
          <CheckCircle2 size={16} />
          {downloadSuccess}
        </div>
      )}

      {/* Fixed Columns & Selected Preview */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          padding: '16px 20px',
          marginBottom: '18px',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            marginBottom: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers size={16} color="#1d4ed8" />
            <strong style={{ fontSize: '14px', color: '#0f172a' }}>
              Excel Column Preview ({exportColumns.length} Columns)
            </strong>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              • Sr. No. &amp; K. No. are fixed and always included
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="secondary-button"
              onClick={selectAll}
              style={{ fontSize: '12px', height: '30px', padding: '0 10px' }}
            >
              Select All ({ALL_SELECTABLE_COLUMNS.length})
            </button>
            <button
              type="button"
              className="secondary-button"
              onClick={clearAll}
              style={{ fontSize: '12px', height: '30px', padding: '0 10px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
            >
              <RotateCcw size={12} /> Clear Optional
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '7px' }}>
          {FIXED_COLUMNS.map((col) => (
            <span
              key={col.key}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 600,
                background: '#0f4c81',
                color: '#ffffff',
              }}
              title="Fixed column (required)"
            >
              <Lock size={11} />
              {col.label}
            </span>
          ))}
          {orderedSelectedColumns.map((col) => (
            <button
              key={col.key}
              type="button"
              onClick={() => toggleColumn(col.key)}
              title="Click to remove from sample"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                borderRadius: '6px',
                fontSize: '12px',
                fontWeight: 500,
                background: '#eff6ff',
                color: '#1e40af',
                border: '1px solid #bfdbfe',
                cursor: 'pointer',
              }}
            >
              {col.label}
              <span style={{ opacity: 0.7, fontWeight: 700 }}>×</span>
            </button>
          ))}
        </div>
      </div>

      {/* Search Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          marginBottom: '16px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ position: 'relative', flex: '1 1 320px', maxWidth: '460px' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#64748b',
            }}
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search column name or stage (e.g. payment, installation, zone, feeder)..."
            style={{
              width: '100%',
              height: '38px',
              padding: '0 12px 0 36px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              fontSize: '13px',
              background: '#ffffff',
            }}
          />
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '12px',
            color: '#475569',
          }}
        >
          <Info size={14} color="#64748b" />
          <span>
            Showing {filteredGroups.length} sections ({orderedSelectedColumns.length} of{' '}
            {ALL_SELECTABLE_COLUMNS.length} optional columns selected)
          </span>
        </div>
      </div>

      {/* Column Groups Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(380px, 1fr))',
          gap: '16px',
        }}
      >
        {filteredGroups.map((group) => {
          const groupSelectedCount = group.columns.filter((c) => selectedSet.has(c.key)).length;
          const allGroupSelected =
            group.columns.length > 0 && groupSelectedCount === group.columns.length;

          return (
            <div
              key={group.id}
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  padding: '12px 15px',
                  background: '#f8fafc',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: group.id === 'lead_details' ? '#dbeafe' : '#e2e8f0',
                        color: group.id === 'lead_details' ? '#1d4ed8' : '#334155',
                      }}
                    >
                      {group.badge}
                    </span>
                    <strong
                      style={{
                        fontSize: '13.5px',
                        color: '#0f172a',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                      title={group.title}
                    >
                      {group.title}
                    </strong>
                  </div>
                  <div style={{ fontSize: '11.5px', color: '#64748b', marginTop: '2px' }}>
                    {groupSelectedCount} / {group.columns.length} selected
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => toggleGroup(group)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    padding: '4px 9px',
                    borderRadius: '6px',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    background: allGroupSelected ? '#dbeafe' : '#ffffff',
                    color: allGroupSelected ? '#1d4ed8' : '#334155',
                    border: '1px solid #cbd5e1',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {allGroupSelected ? <CheckSquare size={13} /> : <Square size={13} />}
                  {allGroupSelected ? 'Unselect All' : 'Select All'}
                </button>
              </div>

              <div
                style={{
                  padding: '10px 14px',
                  display: 'grid',
                  gridTemplateColumns: '1fr',
                  gap: '6px',
                  maxHeight: '320px',
                  overflowY: 'auto',
                }}
              >
                {group.columns.map((col) => {
                  const checked = selectedSet.has(col.key);
                  return (
                    <label
                      key={col.key}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '6px 9px',
                        borderRadius: '6px',
                        background: checked ? '#eff6ff' : '#ffffff',
                        border: `1px solid ${checked ? '#bfdbfe' : '#f1f5f9'}`,
                        cursor: 'pointer',
                        fontSize: '12.5px',
                        color: '#1e293b',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleColumn(col.key)}
                          style={{ cursor: 'pointer', flexShrink: 0 }}
                        />
                        <span style={{ fontWeight: checked ? 600 : 400 }}>{col.label}</span>
                        {COLUMN_DROPDOWN_MAP[col.key] && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '2px',
                              fontSize: '10px',
                              fontWeight: 600,
                              padding: '1px 6px',
                              borderRadius: '4px',
                              background: '#fef3c7',
                              color: '#92400e',
                              flexShrink: 0,
                            }}
                            title="Includes Excel dropdown list"
                          >
                            <ChevronDown size={10} /> Dropdown
                          </span>
                        )}
                      </span>
                      <span
                        style={{
                          fontSize: '10.5px',
                          color: '#94a3b8',
                          whiteSpace: 'nowrap',
                          maxWidth: '120px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={`Sample: ${col.sample}`}
                      >
                        e.g. {col.sample}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
        </>
      )}

      {activeTab === 'upload' && (
        <div>
          {/* Upload Box */}
          <div
            style={{
              background: '#ffffff',
              border: '2px dashed #cbd5e1',
              borderRadius: '10px',
              padding: '28px 24px',
              textAlign: 'center',
              marginBottom: '18px',
            }}
          >
            <input
              ref={uploadInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              style={{ display: 'none' }}
              onChange={(e) => handleUploadFile(e.target.files?.[0])}
            />
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                background: '#eff6ff',
                color: '#1d4ed8',
                display: 'grid',
                placeItems: 'center',
                margin: '0 auto 12px',
              }}
            >
              <UploadCloud size={24} />
            </div>
            <h3 style={{ margin: '0 0 6px', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
              Upload Filled Sample Excel (.xlsx / .xls / .csv)
            </h3>
            <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#64748b' }}>
              Existing <strong>K. No.</strong> rows will update their matching leads (no duplicates). New <strong>K. No.</strong> rows will be created with <strong>Pending Approval</strong> status.
            </p>
            <button
              type="button"
              className="primary-button"
              onClick={() => uploadInputRef.current?.click()}
              disabled={uploadParsing || applyingUpload}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', height: '38px', padding: '0 18px' }}
            >
              <FileSpreadsheet size={16} />
              {uploadParsing ? 'Reading & Matching K. No...' : (uploadFileName ? `Choose Another File (${uploadFileName})` : 'Select Excel File')}
            </button>
          </div>

          {uploadError && (
            <div
              style={{
                marginBottom: '16px',
                padding: '12px 16px',
                borderRadius: '8px',
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#b91c1c',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontWeight: 500,
              }}
            >
              <AlertCircle size={16} />
              {uploadError}
            </div>
          )}

          {applyResult && (
            <div
              style={{
                marginBottom: '18px',
                padding: '14px 18px',
                borderRadius: '10px',
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                color: '#065f46',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13.5px', fontWeight: 600 }}>
                <CheckCircle2 size={18} />
                <span>
                  {applyResult.message} (Updated: {applyResult.updatedCount}, New Pending Approval: {applyResult.createdCount}
                  {applyResult.skippedCount > 0 ? `, Skipped: ${applyResult.skippedCount}` : ''})
                </span>
              </div>
              {applyResult.createdCount > 0 && (
                <Link
                  to="/leads/approval"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 14px',
                    borderRadius: '7px',
                    background: '#065f46',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    textDecoration: 'none',
                  }}
                >
                  Open Leads for Approval <ArrowRight size={14} />
                </Link>
              )}
            </div>
          )}

          {previewData && (
            <div
              style={{
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                borderRadius: '10px',
                overflow: 'hidden',
              }}
            >
              {/* Summary Bar */}
              <div
                style={{
                  padding: '16px 20px',
                  borderBottom: '1px solid #e2e8f0',
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  background: '#f8fafc',
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setPreviewFilter('all')}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: `1px solid ${previewFilter === 'all' ? '#0f172a' : '#cbd5e1'}`,
                      background: previewFilter === 'all' ? '#0f172a' : '#ffffff',
                      color: previewFilter === 'all' ? '#ffffff' : '#334155',
                    }}
                  >
                    All ({previewData.summary.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFilter('update')}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: `1px solid ${previewFilter === 'update' ? '#1d4ed8' : '#bfdbfe'}`,
                      background: previewFilter === 'update' ? '#1d4ed8' : '#eff6ff',
                      color: previewFilter === 'update' ? '#ffffff' : '#1d4ed8',
                    }}
                  >
                    Will Update Existing ({previewData.summary.toUpdate})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewFilter('create')}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      border: `1px solid ${previewFilter === 'create' ? '#b45309' : '#fde68a'}`,
                      background: previewFilter === 'create' ? '#b45309' : '#fffbeb',
                      color: previewFilter === 'create' ? '#ffffff' : '#b45309',
                    }}
                  >
                    New — Pending Approval ({previewData.summary.toCreate})
                  </button>
                  {previewData.summary.invalid > 0 && (
                    <button
                      type="button"
                      onClick={() => setPreviewFilter('invalid')}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '6px',
                        fontSize: '12.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        border: `1px solid ${previewFilter === 'invalid' ? '#b91c1c' : '#fecaca'}`,
                        background: previewFilter === 'invalid' ? '#b91c1c' : '#fef2f2',
                        color: previewFilter === 'invalid' ? '#ffffff' : '#b91c1c',
                      }}
                    >
                      Invalid / Skipped ({previewData.summary.invalid})
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className="primary-button"
                  onClick={handleApplyUpload}
                  disabled={applyingUpload || (previewData.summary.toUpdate + previewData.summary.toCreate === 0)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', height: '36px', padding: '0 16px' }}
                >
                  <RefreshCw size={15} />
                  {applyingUpload
                    ? 'Applying Changes...'
                    : `Apply (${previewData.summary.toUpdate} Update, ${previewData.summary.toCreate} New)`}
                </button>
              </div>

              {/* Preview Table */}
              <div style={{ overflowX: 'auto', maxHeight: '460px' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                      <th style={{ padding: '10px 14px', fontWeight: 700, color: '#334155' }}>Excel Row</th>
                      <th style={{ padding: '10px 14px', fontWeight: 700, color: '#334155' }}>K. No.</th>
                      <th style={{ padding: '10px 14px', fontWeight: 700, color: '#334155' }}>Action</th>
                      <th style={{ padding: '10px 14px', fontWeight: 700, color: '#334155' }}>Consumer Name</th>
                      <th style={{ padding: '10px 14px', fontWeight: 700, color: '#334155' }}>Mobile</th>
                      <th style={{ padding: '10px 14px', fontWeight: 700, color: '#334155' }}>Fields in Excel</th>
                      <th style={{ padding: '10px 14px', fontWeight: 700, color: '#334155' }}>Details / Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPreviewItems.slice(0, 300).map((item, idx) => (
                      <tr key={`${item.rowNumber}-${idx}`} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '9px 14px', color: '#64748b' }}>Row {item.rowNumber}</td>
                        <td style={{ padding: '9px 14px', fontWeight: 600, color: '#0f172a' }}>
                          {item.consumerNo || '—'}
                        </td>
                        <td style={{ padding: '9px 14px' }}>
                          {item.action === 'update' && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: '#dbeafe', color: '#1d4ed8' }}>
                              <RefreshCw size={10} /> Update Existing (#{item.leadId})
                            </span>
                          )}
                          {item.action === 'create' && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: '#fef3c7', color: '#b45309' }}>
                              <PlusCircle size={10} /> New (Pending Approval)
                            </span>
                          )}
                          {item.action === 'invalid' && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '2px 8px', borderRadius: '999px', fontSize: '11px', fontWeight: 700, background: '#fee2e2', color: '#b91c1c' }}>
                              <AlertCircle size={10} /> Skipped
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '9px 14px', color: '#1e293b' }}>
                          {item.existingName || item.name || '—'}
                        </td>
                        <td style={{ padding: '9px 14px', color: '#475569' }}>
                          {item.existingPhone || item.phone || '—'}
                        </td>
                        <td style={{ padding: '9px 14px', color: '#475569' }}>
                          {item.fieldsCount} field(s)
                        </td>
                        <td style={{ padding: '9px 14px', color: '#64748b' }}>
                          {item.reason || item.location || (item.action === 'create' ? 'Will appear in Leads for Approval' : 'Matched in database')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredPreviewItems.length > 300 && (
                  <div style={{ padding: '10px 14px', fontSize: '12px', color: '#64748b', background: '#f8fafc', textAlign: 'center' }}>
                    Showing first 300 of {filteredPreviewItems.length} rows in preview (all {filteredPreviewItems.length} rows will be processed on Apply).
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
