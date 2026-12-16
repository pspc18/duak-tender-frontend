import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import {
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  Clock,
  RotateCcw,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Download,
  Trash2,
  Info,
  Search,
  CheckCheck,
  RefreshCw,
  Sparkles,
  ArrowRight,
  Database,
  Layers,
  Copy,
  Check,
  Building2,
  FileText
} from 'lucide-react';
import { api } from '../api/client';

export default function SyncPmPortalPage() {
  useEffect(() => {
    document.title = "Sync Leads with PM Portal | Duak Energy Pvt Ltd";
  }, []);

  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressText, setProgressText] = useState('');
  
  // Sheet parsing & column mapping state
  const [rawSheetRows, setRawSheetRows] = useState(null);
  const [sheetHeaders, setSheetHeaders] = useState([]);
  const [columnMapping, setColumnMapping] = useState({
    consumerNo: '',
    pmStatus: '',
    clientName: '',
    applicationNumber: '',
    phone: ''
  });
  const [isMappingConfirmed, setIsMappingConfirmed] = useState(false);

  // Results & Stats
  const [previewResults, setPreviewResults] = useState(null);
  const [stats, setStats] = useState(null);
  const [isApplying, setIsApplying] = useState(false);
  const [applyProgress, setApplyProgress] = useState(0);
  const [applyResult, setApplyResult] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [copiedText, setCopiedText] = useState(null);

  // Filters & Pagination
  const [filterTab, setFilterTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleCopy = (text) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(null), 1500);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileSelected(e.target.files[0]);
    }
  };

  // Auto-detect column headers
  const autoDetectColumns = (headers) => {
    const mapping = {
      consumerNo: '',
      pmStatus: '',
      clientName: '',
      applicationNumber: '',
      phone: ''
    };

    headers.forEach((h) => {
      const k = String(h).trim().toLowerCase().replace(/[\s_.-]/g, '');

      // 1. PM Portal Status
      if (
        !mapping.pmStatus && (
          k.includes('statusonpmportal') ||
          k.includes('pmportalstatus') ||
          k.includes('pmstatus') ||
          k.includes('portalstatus') ||
          k.includes('applicationstatus') ||
          k.includes('currentstatus') ||
          k === 'status' ||
          k.includes('stage')
        )
      ) {
        mapping.pmStatus = h;
      }

      // 2. Consumer Number
      if (
        !mapping.consumerNo && (
          k.includes('consumerno') ||
          k.includes('consumernumber') ||
          k.includes('knumber') ||
          k.includes('kno') ||
          k.includes('cano') ||
          k.includes('accountno') ||
          k === 'consumer' ||
          k === 'ca'
        )
      ) {
        mapping.consumerNo = h;
      }

      // 3. Application Number
      if (
        !mapping.applicationNumber && (
          k.includes('applicationno') ||
          k.includes('applicationnumber') ||
          k.includes('appno') ||
          k.includes('regno') ||
          k.includes('registrationno')
        )
      ) {
        mapping.applicationNumber = h;
      }

      // 4. Client Name
      if (
        !mapping.clientName && (
          k === 'consumername' ||
          k === 'clientname' ||
          k === 'customername' ||
          k === 'applicantname' ||
          k === 'beneficiaryname' ||
          k === 'name' ||
          (k.includes('name') && !k.includes('status') && !k.includes('state') && !k.includes('dist'))
        )
      ) {
        mapping.clientName = h;
      }

      // 5. Mobile / Phone
      if (
        !mapping.phone && (
          k.includes('mobile') ||
          k.includes('phone') ||
          k.includes('contact')
        )
      ) {
        mapping.phone = h;
      }
    });

    // Fallbacks if not detected
    if (!mapping.consumerNo && mapping.applicationNumber) {
      mapping.consumerNo = mapping.applicationNumber;
    }

    return mapping;
  };

  // Step 1: Read File & Extract Headers
  const handleFileSelected = async (uploadedFile) => {
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setIsProcessing(true);
    setProgress(20);
    setProgressText('Reading uploaded spreadsheet…');
    setApplyResult(null);
    setPreviewResults(null);
    setStats(null);

    try {
      const data = await uploadedFile.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (!rawRows || rawRows.length === 0) {
        alert('The uploaded Excel/CSV file is empty.');
        setIsProcessing(false);
        return;
      }

      const headerSet = new Set();
      rawRows.slice(0, 20).forEach(r => {
        Object.keys(r).forEach(k => headerSet.add(k));
      });
      const headers = Array.from(headerSet);

      const detected = autoDetectColumns(headers);
      setSheetHeaders(headers);
      setColumnMapping(detected);
      setRawSheetRows(rawRows);
      setProgress(40);
      setProgressText('Analyzing column mapping…');

      if (detected.consumerNo && detected.pmStatus) {
        setIsMappingConfirmed(true);
        await runBatchLookup(rawRows, detected);
      } else {
        setIsMappingConfirmed(false);
        setIsProcessing(false);
      }
    } catch (err) {
      console.error('Error reading file:', err);
      alert('Failed to read file: ' + (err.message || 'Unknown error'));
      setIsProcessing(false);
    }
  };

  // Step 2: Send extracted rows to backend for real-time comparison
  const runBatchLookup = async (rawRows, mapping) => {
    setIsProcessing(true);
    setProgress(50);
    setProgressText('Extracting and normalizing records…');

    try {
      const normalizedRows = [];

      rawRows.forEach((row, idx) => {
        const rawCons = mapping.consumerNo ? String(row[mapping.consumerNo] || '').trim() : '';
        const rawStatus = mapping.pmStatus ? String(row[mapping.pmStatus] || '').trim() : '';
        const rawName = mapping.clientName ? String(row[mapping.clientName] || '').trim() : '';
        const rawApp = mapping.applicationNumber ? String(row[mapping.applicationNumber] || '').trim() : '';
        const rawPhone = mapping.phone ? String(row[mapping.phone] || '').trim() : '';

        const consumerNo = rawCons.replace(/^['"]/, '').replace(/['"]$/, '').trim();
        const applicationNumber = rawApp.replace(/^['"]/, '').replace(/['"]$/, '').trim();

        if (consumerNo || applicationNumber || rawName) {
          normalizedRows.push({
            rowNumber: idx + 2,
            consumerNo: consumerNo || applicationNumber,
            applicationNumber: applicationNumber || consumerNo,
            clientName: rawName,
            statusOnPmPortal: rawStatus,
            phone: rawPhone
          });
        }
      });

      if (normalizedRows.length === 0) {
        alert('No valid consumer numbers or status records found using the selected column mapping.');
        setIsProcessing(false);
        return;
      }

      setProgress(65);
      setProgressText('Matching consumer numbers with database leads…');

      const batchSize = 1000;
      let allResults = [];
      let totalSummary = {
        total: 0,
        matched: 0,
        missing: 0,
        statusChanged: 0,
        unchanged: 0
      };

      for (let i = 0; i < normalizedRows.length; i += batchSize) {
        const chunk = normalizedRows.slice(i, i + batchSize);
        const res = await api('/leads/sync-pm-portal/preview', {
          method: 'POST',
          body: JSON.stringify({ rows: chunk })
        });

        const chunkResults = res?.results || [];
        allResults = allResults.concat(chunkResults);

        if (res?.summary) {
          totalSummary.total += res.summary.total || 0;
          totalSummary.matched += res.summary.matched || 0;
          totalSummary.missing += res.summary.missing || 0;
          totalSummary.statusChanged += res.summary.statusChanged || 0;
          totalSummary.unchanged += res.summary.unchanged || 0;
        }

        const pct = 65 + Math.round(((i + chunk.length) / normalizedRows.length) * 30);
        setProgress(Math.min(pct, 95));
      }

      setPreviewResults(allResults);
      setStats(totalSummary);
      setProgress(100);
      setProgressText('Sync analysis complete!');

      if (totalSummary.statusChanged > 0) {
        setFilterTab('statusChanged');
      } else {
        setFilterTab('all');
      }
      setCurrentPage(1);
    } catch (err) {
      console.error('Error during batch lookup:', err);
      alert('Failed to preview matches: ' + (err.message || 'Unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmMappingAndProcess = async () => {
    if (!columnMapping.consumerNo) {
      alert('Please select a column for Consumer Number / Application Number.');
      return;
    }
    if (!columnMapping.pmStatus) {
      alert('Please select a column for Status on PM Portal.');
      return;
    }
    setIsMappingConfirmed(true);
    await runBatchLookup(rawSheetRows, columnMapping);
  };

  const handleReset = () => {
    setFile(null);
    setRawSheetRows(null);
    setSheetHeaders([]);
    setColumnMapping({
      consumerNo: '',
      pmStatus: '',
      clientName: '',
      applicationNumber: '',
      phone: ''
    });
    setIsMappingConfirmed(false);
    setPreviewResults(null);
    setStats(null);
    setProgress(0);
    setProgressText('');
    setApplyResult(null);
    setSearchTerm('');
    setCurrentPage(1);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Step 3: Apply Sync Updates to Leads Table
  const handleApplySync = async () => {
    if (!previewResults || previewResults.length === 0) return;

    const updatesToApply = previewResults
      .filter(r => r.isMatched && r.newStatusOnPmPortal && r.newStatusOnPmPortal !== '—' && r.isStatusChanged)
      .map(r => ({
        leadId: r.leadId,
        consumerNo: r.consumerNo,
        statusOnPmPortal: r.newStatusOnPmPortal,
        oldStatusOnPmPortal: r.currentStatusOnPmPortal
      }));

    if (updatesToApply.length === 0) {
      const applyAllMatched = previewResults
        .filter(r => r.isMatched && r.newStatusOnPmPortal && r.newStatusOnPmPortal !== '—')
        .map(r => ({
          leadId: r.leadId,
          consumerNo: r.consumerNo,
          statusOnPmPortal: r.newStatusOnPmPortal,
          oldStatusOnPmPortal: r.currentStatusOnPmPortal
        }));

      if (applyAllMatched.length === 0) {
        alert('No matched records found with valid status values to sync.');
        return;
      }

      if (!window.confirm(`All ${applyAllMatched.length} matched leads already have the same status or are up to date. Do you want to re-apply the status to all ${applyAllMatched.length} records anyway?`)) {
        return;
      }

      await executeApply(applyAllMatched);
      return;
    }

    const confirmMsg = `Are you sure you want to update "Status on PM Portal" for ${updatesToApply.length} matched lead(s)?\n\nThis will update the database leads and record the action in the audit log.`;
    if (!window.confirm(confirmMsg)) return;

    await executeApply(updatesToApply);
  };

  const executeApply = async (recordsToUpdate) => {
    setIsApplying(true);
    setApplyProgress(10);

    try {
      const batchSize = 1000;
      let totalUpdated = 0;

      for (let i = 0; i < recordsToUpdate.length; i += batchSize) {
        const chunk = recordsToUpdate.slice(i, i + batchSize);
        const res = await api('/leads/sync-pm-portal/apply', {
          method: 'POST',
          body: JSON.stringify({ updates: chunk })
        });

        totalUpdated += res?.updatedCount || chunk.length;
        const pct = Math.round(((i + chunk.length) / recordsToUpdate.length) * 90);
        setApplyProgress(Math.min(pct, 95));
      }

      setApplyProgress(100);
      setApplyResult({
        success: true,
        count: totalUpdated,
        timestamp: new Date().toLocaleTimeString('en-IN')
      });

      setPreviewResults(prev => {
        if (!prev) return prev;
        return prev.map(r => {
          if (r.isMatched && r.newStatusOnPmPortal && r.newStatusOnPmPortal !== '—') {
            return {
              ...r,
              currentStatusOnPmPortal: r.newStatusOnPmPortal,
              isStatusChanged: false
            };
          }
          return r;
        });
      });

      setStats(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          statusChanged: 0,
          unchanged: prev.matched
        };
      });

    } catch (err) {
      console.error('Error applying sync updates:', err);
      alert('Failed to apply sync updates: ' + (err.message || 'Unknown error'));
    } finally {
      setIsApplying(false);
    }
  };

  // Filtering
  const filteredResults = useMemo(() => {
    if (!previewResults) return [];

    return previewResults.filter((r) => {
      if (filterTab === 'statusChanged' && (!r.isMatched || !r.isStatusChanged)) return false;
      if (filterTab === 'matched' && !r.isMatched) return false;
      if (filterTab === 'unchanged' && (!r.isMatched || r.isStatusChanged)) return false;
      if (filterTab === 'missing' && r.isMatched) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const consMatch = String(r.consumerNo || '').toLowerCase().includes(q);
        const appMatch = String(r.applicationNumber || '').toLowerCase().includes(q);
        const nameMatch = String(r.excelClientName || r.lead?.name || '').toLowerCase().includes(q);
        const curStatusMatch = String(r.currentStatusOnPmPortal || '').toLowerCase().includes(q);
        const newStatusMatch = String(r.newStatusOnPmPortal || '').toLowerCase().includes(q);
        const ownerMatch = String(r.lead?.ownerName || '').toLowerCase().includes(q);
        const stateMatch = String(r.lead?.state || '').toLowerCase().includes(q);
        const distMatch = String(r.lead?.district || '').toLowerCase().includes(q);

        return consMatch || appMatch || nameMatch || curStatusMatch || newStatusMatch || ownerMatch || stateMatch || distMatch;
      }

      return true;
    });
  }, [previewResults, filterTab, searchTerm]);

  // Pagination
  const paginatedResults = useMemo(() => {
    if (pageSize === 'all') return filteredResults;
    const size = Number(pageSize);
    const start = (currentPage - 1) * size;
    return filteredResults.slice(start, start + size);
  }, [filteredResults, currentPage, pageSize]);

  const totalPages = useMemo(() => {
    if (pageSize === 'all' || filteredResults.length === 0) return 1;
    return Math.ceil(filteredResults.length / Number(pageSize));
  }, [filteredResults, pageSize]);

  // Export to Excel using ExcelJS
  const handleExportExcel = async () => {
    if (!filteredResults || filteredResults.length === 0) {
      alert('No records to export in the current view.');
      return;
    }

    setIsExporting(true);
    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Duak Energy Private Limited';
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet('PM Portal Sync Report', {
        views: [{ showGridLines: true }]
      });

      worksheet.columns = [
        { key: 'rowNo', width: 8 },
        { key: 'consumerNo', width: 22 },
        { key: 'applicationNo', width: 22 },
        { key: 'clientName', width: 30 },
        { key: 'leadId', width: 14 },
        { key: 'leadOwner', width: 24 },
        { key: 'leadLocation', width: 20 },
        { key: 'currentStatus', width: 28 },
        { key: 'newStatus', width: 28 },
        { key: 'matchStatus', width: 18 },
        { key: 'syncStatus', width: 20 }
      ];

      const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };

      // Header Banner
      worksheet.mergeCells('A1:K1');
      const r1 = worksheet.getCell('A1');
      r1.value = 'DUAK ENERGY PRIVATE LIMITED';
      r1.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
      r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
      r1.alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getRow(1).height = 32;

      // Subheader
      worksheet.mergeCells('A2:K2');
      const r2 = worksheet.getCell('A2');
      r2.value = 'PM PORTAL LEADS STATUS SYNCHRONIZATION REPORT';
      r2.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2563EB' } };
      r2.alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getRow(2).height = 22;

      // Meta row
      worksheet.mergeCells('A4:C4');
      worksheet.getCell('A4').value = `Generated On: ${new Date().toLocaleString('en-IN')}`;
      worksheet.getCell('A4').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF475569' } };

      worksheet.mergeCells('D4:G4');
      worksheet.getCell('D4').value = `Scope: ${filterTab.toUpperCase()} (${filteredResults.length} records)`;
      worksheet.getCell('D4').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF1E40AF' } };

      // Table Header
      const headerRowIndex = 6;
      const headers = [
        '#',
        'Consumer No',
        'Application No',
        'Client Name',
        'Lead ID',
        'Lead Owner',
        'Section / Stage',
        'Current Status in DB',
        'Status on PM Portal',
        'Match Type',
        'Status Change'
      ];

      const headerRow = worksheet.getRow(headerRowIndex);
      headers.forEach((h, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.value = h;
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = thinBorder;
      });
      headerRow.height = 26;

      // Data Rows
      filteredResults.forEach((r, idx) => {
        const rowIdx = headerRowIndex + 1 + idx;
        const row = worksheet.getRow(rowIdx);

        row.getCell(1).value = idx + 1;
        row.getCell(2).value = r.consumerNo || '—';
        row.getCell(3).value = r.applicationNumber || '—';
        row.getCell(4).value = r.lead?.name || r.excelClientName || '—';
        row.getCell(5).value = r.lead?.id ? `#${r.lead.id}` : '—';
        row.getCell(6).value = r.lead?.ownerName || '—';
        row.getCell(7).value = r.lead?.pageLabel || r.locationLabel || '—';
        row.getCell(8).value = r.currentStatusOnPmPortal || '—';
        row.getCell(9).value = r.newStatusOnPmPortal || '—';
        row.getCell(10).value = r.isMatched ? 'Matched in DB' : 'Not in Database';
        row.getCell(11).value = !r.isMatched ? '—' : r.isStatusChanged ? 'Will Update' : 'Up to Date';

        for (let c = 1; c <= 11; c++) {
          const cell = row.getCell(c);
          cell.font = { name: 'Segoe UI', size: 9, color: { argb: 'FF0F172A' } };
          cell.border = thinBorder;
          cell.alignment = { vertical: 'middle', horizontal: c === 1 || c === 5 || c === 10 || c === 11 ? 'center' : 'left' };
          if (idx % 2 === 1) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
          }
        }
        row.height = 20;
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `PM_Portal_Sync_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
      anchor.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      alert('Failed to export Excel report: ' + (err.message || 'Unknown error'));
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <section className="page find-records-page">
      {/* Page Heading */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Lead Management</p>
          <h1>Sync Leads with PM Portal</h1>
          <p>
            Upload your PM Portal Excel sheet to match consumer numbers and update <code style={{ color: '#2563eb', background: '#eff6ff', padding: '2px 6px', borderRadius: '4px', fontSize: '12px' }}>status_on_pm_portal</code> across Duak leads in one click.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          {!file && (
            <Link
              to="/find-records"
              className="secondary-button"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', textDecoration: 'none' }}
            >
              <Search size={14} />
              <span>Find Records</span>
            </Link>
          )}

          {previewResults && stats && (
            <>
              <button
                type="button"
                onClick={handleApplySync}
                disabled={isApplying || !stats.statusChanged}
                className="primary-button"
                style={{
                  background: stats.statusChanged > 0 ? '#2563eb' : '#94a3b8',
                  borderColor: stats.statusChanged > 0 ? '#1d4ed8' : '#94a3b8',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  cursor: stats.statusChanged > 0 && !isApplying ? 'pointer' : 'not-allowed'
                }}
                title={stats.statusChanged > 0 ? `Update ${stats.statusChanged} leads with new status` : 'All leads are already up to date'}
              >
                <RefreshCw size={15} className={isApplying ? 'spin' : ''} />
                <span>{isApplying ? `Syncing (${applyProgress}%)…` : `Sync PM Portal Status (${stats.statusChanged})`}</span>
              </button>

              <button
                type="button"
                onClick={handleExportExcel}
                disabled={isExporting}
                className="primary-button"
                style={{ background: '#16a34a', borderColor: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                title="Download formatted Excel report"
              >
                <Download size={15} />
                <span>{isExporting ? "Exporting..." : "Export Report"}</span>
              </button>

              <button
                type="button"
                onClick={handleReset}
                className="secondary-button"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                title="Upload a new file"
              >
                <RotateCcw size={15} />
                <span>New File</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Visual Workflow Steps */}
      <div
        className="panel"
        style={{
          padding: '10px 20px',
          marginBottom: '12px',
          background: '#ffffff',
          borderRadius: '10px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
        }}
      >
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', alignItems: 'center' }}>
          {/* Step 1 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '50%',
                background: !file ? '#2563eb' : '#10b981',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '12px',
                flexShrink: 0
              }}
            >
              {file ? <Check size={14} /> : '1'}
            </div>
            <div>
              <strong style={{ fontSize: '11.5px', color: '#0f172a', display: 'block', lineHeight: 1.2 }}>Upload File</strong>
              <small style={{ color: '#64748b', fontSize: '10.5px' }}>Excel / CSV</small>
            </div>
          </div>

          {/* Step 2 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '50%',
                background: file && !isMappingConfirmed ? '#2563eb' : isMappingConfirmed ? '#10b981' : '#f1f5f9',
                color: file && !isMappingConfirmed ? '#ffffff' : isMappingConfirmed ? '#ffffff' : '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '12px',
                flexShrink: 0
              }}
            >
              {isMappingConfirmed ? <Check size={14} /> : '2'}
            </div>
            <div>
              <strong style={{ fontSize: '11.5px', color: isMappingConfirmed || (file && !isMappingConfirmed) ? '#0f172a' : '#94a3b8', display: 'block', lineHeight: 1.2 }}>Map Columns</strong>
              <small style={{ color: '#64748b', fontSize: '10.5px' }}>Consumer # & Status</small>
            </div>
          </div>

          {/* Step 3 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '50%',
                background: previewResults && !applyResult ? '#2563eb' : applyResult ? '#10b981' : '#f1f5f9',
                color: previewResults || applyResult ? '#ffffff' : '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '12px',
                flexShrink: 0
              }}
            >
              {applyResult ? <Check size={14} /> : '3'}
            </div>
            <div>
              <strong style={{ fontSize: '11.5px', color: previewResults || applyResult ? '#0f172a' : '#94a3b8', display: 'block', lineHeight: 1.2 }}>Diff Analysis</strong>
              <small style={{ color: '#64748b', fontSize: '10.5px' }}>Verify changes</small>
            </div>
          </div>

          {/* Step 4 */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: '26px',
                height: '26px',
                borderRadius: '50%',
                background: applyResult ? '#10b981' : '#f1f5f9',
                color: applyResult ? '#ffffff' : '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '12px',
                flexShrink: 0
              }}
            >
              {applyResult ? <Check size={14} /> : '4'}
            </div>
            <div>
              <strong style={{ fontSize: '11.5px', color: applyResult ? '#0f172a' : '#94a3b8', display: 'block', lineHeight: 1.2 }}>Sync to Leads</strong>
              <small style={{ color: '#64748b', fontSize: '10.5px' }}>1-Click DB update</small>
            </div>
          </div>
        </div>
      </div>

      {/* Success Notification after Apply */}
      {applyResult && (
        <div style={{ background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ color: '#059669', display: 'flex' }}><CheckCircle2 size={22} /></span>
            <div>
              <strong style={{ color: '#065f46', fontSize: '13.5px', display: 'block' }}>
                Successfully Synced {applyResult.count} Leads with PM Portal!
              </strong>
              <small style={{ color: '#047857', fontSize: '12px' }}>
                Updated status_on_pm_portal column across matched leads at {applyResult.timestamp}.
              </small>
            </div>
          </div>
          <button
            type="button"
            className="secondary-button"
            onClick={() => setApplyResult(null)}
            style={{ fontSize: '11px', padding: '4px 10px', height: 'auto' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Upload Box & Hero Section (When no file / re-uploading) */}
      {!file && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Main Dropzone Container */}
          <div
            className="panel"
            style={{
              padding: '20px 24px',
              textAlign: 'center',
              background: 'linear-gradient(180deg, #ffffff 0%, #f8faff 100%)',
              border: '1px solid #dce4f0',
              borderRadius: '12px',
              boxShadow: '0 2px 10px rgba(37, 99, 235, 0.04)'
            }}
          >
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !isProcessing && fileInputRef.current?.click()}
              style={{
                border: isDragging ? '2px dashed #2563eb' : '2px dashed #bfdbfe',
                background: isDragging ? '#eff6ff' : '#ffffff',
                borderRadius: '12px',
                padding: '24px 24px',
                cursor: 'pointer',
                maxWidth: '100%',
                margin: '0 auto',
                transition: 'all 0.25s ease',
                boxShadow: isDragging ? '0 0 0 4px rgba(37, 99, 235, 0.1)' : 'none'
              }}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileInputChange}
                accept=".xlsx, .xls, .csv"
                style={{ display: 'none' }}
              />

              {/* Icon + Content in row */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px', justifyContent: 'center', flexWrap: 'wrap' }}>
                {/* Glowing Icon */}
                <div
                  style={{
                    width: '52px',
                    height: '52px',
                    borderRadius: '14px',
                    background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                    color: '#2563eb',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    border: '1px solid #bfdbfe',
                    boxShadow: '0 6px 12px rgba(37, 99, 235, 0.1)'
                  }}
                >
                  <UploadCloud size={26} />
                </div>

                <div style={{ textAlign: 'left' }}>
                  <h2 style={{ fontSize: '16px', fontWeight: '800', marginBottom: '4px', color: '#0f172a', letterSpacing: '-0.01em' }}>
                    Drag & Drop PM Portal Excel or CSV File
                  </h2>
                  <p style={{ fontSize: '12.5px', color: '#64748b', margin: '0 0 10px', lineHeight: '1.5', maxWidth: '480px' }}>
                    Select or drop your status export file. <strong>Consumer Number</strong> and <strong>Portal Status</strong> columns are auto-detected.
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="primary-button"
                      style={{
                        background: '#2563eb',
                        borderColor: '#1d4ed8',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '7px 16px',
                        fontSize: '13px',
                        fontWeight: 600,
                        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.2)'
                      }}
                    >
                      <UploadCloud size={14} />
                      <span>Browse File</span>
                    </button>
                    {/* Feature Pills */}
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', fontSize: '11px', color: '#475569', fontWeight: 500 }}>
                      <Sparkles size={11} style={{ color: '#d97706' }} /> Auto-Detect
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', fontSize: '11px', color: '#475569', fontWeight: 500 }}>
                      <Database size={11} style={{ color: '#2563eb' }} /> Live DB Match
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', fontSize: '11px', color: '#475569', fontWeight: 500 }}>
                      <CheckCircle2 size={11} style={{ color: '#16a34a' }} /> Safe Update
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Feature Cards + How-To Guide in compact 2-row layout */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr) 1.4fr', gap: '10px' }}>
            {/* Card 1 */}
            <div className="panel" style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#eff6ff', color: '#2563eb', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Search size={16} />
              </div>
              <div>
                <h4 style={{ fontSize: '12.5px', fontWeight: 700, margin: '0 0 2px', color: '#0f172a' }}>Smart Matching</h4>
                <p style={{ fontSize: '11px', color: '#64748b', margin: 0, lineHeight: '1.4' }}>Matches by Consumer No (K-No / CA-No) or Application No in real-time.</p>
              </div>
            </div>

            {/* Card 2 */}
            <div className="panel" style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Sparkles size={16} />
              </div>
              <div>
                <h4 style={{ fontSize: '12.5px', fontWeight: 700, margin: '0 0 2px', color: '#0f172a' }}>Diff Engine</h4>
                <p style={{ fontSize: '11px', color: '#64748b', margin: 0, lineHeight: '1.4' }}>Categories: <strong>Status Changed</strong>, <strong>Up to Date</strong>, <strong>Missing</strong>.</p>
              </div>
            </div>

            {/* Card 3 */}
            <div className="panel" style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#ecfdf5', color: '#059669', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <CheckCheck size={16} />
              </div>
              <div>
                <h4 style={{ fontSize: '12.5px', fontWeight: 700, margin: '0 0 2px', color: '#0f172a' }}>Safe Sync</h4>
                <p style={{ fontSize: '11px', color: '#64748b', margin: 0, lineHeight: '1.4' }}>Only updates <code style={{ fontSize: '10px', color: '#059669', fontWeight: 600 }}>status_on_pm_portal</code> — no other fields touched.</p>
              </div>
            </div>

            {/* Quick Guide — spans last column */}
            <div className="panel" style={{ padding: '12px 14px', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                <Info size={13} style={{ color: '#2563eb' }} />
                <h4 style={{ fontSize: '12px', fontWeight: 700, margin: 0, color: '#1e293b' }}>How It Works</h4>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#2563eb', minWidth: '42px' }}>STEP 1</span>
                  <span style={{ fontSize: '11px', color: '#334155', lineHeight: '1.4' }}>Export consumer status report from PM Portal.</span>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#2563eb', minWidth: '42px' }}>STEP 2</span>
                  <span style={{ fontSize: '11px', color: '#334155', lineHeight: '1.4' }}>Drop the file here — columns are auto-mapped.</span>
                </div>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'flex-start' }}>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: '#2563eb', minWidth: '42px' }}>STEP 3</span>
                  <span style={{ fontSize: '11px', color: '#334155', lineHeight: '1.4' }}>Review diff table then click <strong>Sync PM Portal Status</strong>.</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* File Processing Progress Bar */}
      {isProcessing && (
        <div className="panel" style={{ padding: '24px', maxWidth: '680px', margin: '0 auto 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', fontWeight: '600', color: '#334155', marginBottom: '8px' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <RefreshCw size={14} className="spin" style={{ color: '#2563eb' }} />
              {progressText || 'Processing file…'}
            </span>
            <span style={{ color: '#2563eb', fontWeight: '700' }}>{progress}%</span>
          </div>
          <div style={{ height: '8px', background: '#eaf1ff', borderRadius: '4px', overflow: 'hidden' }}>
            <div style={{ width: `${progress}%`, height: '100%', background: '#2563eb', transition: 'width 0.3s' }} />
          </div>
        </div>
      )}

      {/* Column Mapping Selector (When auto-detection needs review) */}
      {file && !isProcessing && !isMappingConfirmed && sheetHeaders.length > 0 && (
        <div className="panel" style={{ padding: '24px', maxWidth: '780px', margin: '0 auto 16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <Layers size={18} style={{ color: '#2563eb' }} />
            <h3 style={{ fontSize: '15px', fontWeight: 700, margin: 0, color: '#0f172a' }}>Verify Column Mapping</h3>
          </div>
          <p style={{ fontSize: '12.5px', color: '#64748b', margin: '0 0 16px' }}>
            Please select the columns from your Excel sheet corresponding to Consumer Number and Status on PM Portal.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '20px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Consumer Number / CA No <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <select
                value={columnMapping.consumerNo}
                onChange={(e) => setColumnMapping(prev => ({ ...prev, consumerNo: e.target.value }))}
                style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}
              >
                <option value="">-- Select Column --</option>
                {sheetHeaders.map(h => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Status on PM Portal <span style={{ color: '#dc2626' }}>*</span>
              </label>
              <select
                value={columnMapping.pmStatus}
                onChange={(e) => setColumnMapping(prev => ({ ...prev, pmStatus: e.target.value }))}
                style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}
              >
                <option value="">-- Select Column --</option>
                {sheetHeaders.map(h => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Client Name (Optional)
              </label>
              <select
                value={columnMapping.clientName}
                onChange={(e) => setColumnMapping(prev => ({ ...prev, clientName: e.target.value }))}
                style={{ width: '100%', height: '38px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px' }}
              >
                <option value="">-- None / Auto --</option>
                {sheetHeaders.map(h => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="secondary-button" onClick={handleReset}>
              Cancel
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={handleConfirmMappingAndProcess}
              style={{ background: '#2563eb', borderColor: '#1d4ed8' }}
            >
              Confirm & Analyze Records
            </button>
          </div>
        </div>
      )}

      {/* Results View */}
      {previewResults && stats && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* KPI Stats in Single Horizontal Row matching Theme */}
          <div className="stats-row">
            {/* Total in File */}
            <div
              className="stat"
              onClick={() => { setFilterTab('all'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'all' ? '#2862d6' : undefined,
                boxShadow: filterTab === 'all' ? '0 0 0 2px rgba(40, 98, 214, 0.15)' : undefined
              }}
            >
              <span>
                <FileSpreadsheet size={20} />
              </span>
              <div>
                <strong>{stats.total}</strong>
                <small>Total in File</small>
              </div>
            </div>

            {/* Matched in Leads */}
            <div
              className="stat"
              onClick={() => { setFilterTab('matched'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'matched' ? '#2563eb' : undefined,
                boxShadow: filterTab === 'matched' ? '0 0 0 2px rgba(37, 99, 235, 0.15)' : undefined
              }}
            >
              <span style={{ background: '#eff6ff', color: '#2563eb' }}>
                <Building2 size={20} />
              </span>
              <div>
                <strong style={{ color: '#1d4ed8' }}>{stats.matched}</strong>
                <small>Matched in Leads</small>
              </div>
            </div>

            {/* Status Changed */}
            <div
              className="stat"
              onClick={() => { setFilterTab('statusChanged'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'statusChanged' ? '#d97706' : undefined,
                boxShadow: filterTab === 'statusChanged' ? '0 0 0 2px rgba(217, 119, 6, 0.15)' : undefined
              }}
            >
              <span style={{ background: '#fffbeb', color: '#d97706' }}>
                <Clock size={20} />
              </span>
              <div>
                <strong style={{ color: '#d97706' }}>{stats.statusChanged}</strong>
                <small>Status Changed</small>
              </div>
            </div>

            {/* Up to Date */}
            <div
              className="stat"
              onClick={() => { setFilterTab('unchanged'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'unchanged' ? '#159767' : undefined,
                boxShadow: filterTab === 'unchanged' ? '0 0 0 2px rgba(21, 151, 103, 0.15)' : undefined
              }}
            >
              <span className="green">
                <CheckCircle2 size={20} />
              </span>
              <div>
                <strong style={{ color: '#159767' }}>{stats.unchanged}</strong>
                <small>Already Up to Date</small>
              </div>
            </div>

            {/* Not in DB */}
            <div
              className="stat"
              onClick={() => { setFilterTab('missing'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'missing' ? '#dc2626' : undefined,
                boxShadow: filterTab === 'missing' ? '0 0 0 2px rgba(220, 38, 38, 0.15)' : undefined
              }}
            >
              <span style={{ background: '#fef2f2', color: '#dc2626' }}>
                <AlertCircle size={20} />
              </span>
              <div>
                <strong style={{ color: '#dc2626' }}>{stats.missing}</strong>
                <small style={{ color: '#b91c1c' }}>Not in Database</small>
              </div>
            </div>
          </div>

          {/* Main Table Panel */}
          <div className="panel">
            {/* Filter Toolbar matching Theme */}
            <div className="filters" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              {/* Filter Tabs */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className={filterTab === 'all' ? 'primary-button' : 'secondary-button'}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('all'); setCurrentPage(1); }}
                >
                  All Records ({stats.total})
                </button>

                <button
                  type="button"
                  className={filterTab === 'statusChanged' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'statusChanged' ? { background: '#d97706', borderColor: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('statusChanged'); setCurrentPage(1); }}
                >
                  <Sparkles size={14} />
                  Status Changed ({stats.statusChanged})
                </button>

                <button
                  type="button"
                  className={filterTab === 'matched' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'matched' ? { background: '#2563eb', borderColor: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('matched'); setCurrentPage(1); }}
                >
                  <CheckCircle2 size={14} />
                  Matched in DB ({stats.matched})
                </button>

                <button
                  type="button"
                  className={filterTab === 'unchanged' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'unchanged' ? { background: '#16a34a', borderColor: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('unchanged'); setCurrentPage(1); }}
                >
                  <CheckCheck size={14} />
                  Up to Date ({stats.unchanged})
                </button>

                <button
                  type="button"
                  className={filterTab === 'missing' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'missing' ? { background: '#dc2626', borderColor: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('missing'); setCurrentPage(1); }}
                >
                  <AlertCircle size={14} />
                  Not in DB ({stats.missing})
                </button>
              </div>

              {/* Search & Page Size */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div className="search">
                  <Search size={14} />
                  <input
                    placeholder="Search Consumer #, Name, Status..."
                    value={searchTerm}
                    onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  />
                </div>
                <select
                  value={pageSize}
                  onChange={(e) => { setPageSize(e.target.value); setCurrentPage(1); }}
                  style={{ height: '40px' }}
                >
                  <option value={25}>25 per page</option>
                  <option value={50}>50 per page</option>
                  <option value={100}>100 per page</option>
                  <option value={200}>200 per page</option>
                  <option value="all">All ({filteredResults.length})</option>
                </select>
              </div>
            </div>

            {/* Table Wrap */}
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '60px', textAlign: 'center' }}>SR.NO</th>
                    <th style={{ textAlign: 'center', width: '150px' }}>SYNC ACTION</th>
                    <th style={{ textAlign: 'center' }}>CONSUMER NUMBER</th>
                    <th style={{ textAlign: 'center' }}>APPLICATION NUMBER</th>
                    <th>CLIENT NAME</th>
                    <th>MATCHED LEAD</th>
                    <th>CURRENT STATUS IN DB</th>
                    <th>NEW STATUS ON PM PORTAL</th>
                    <th style={{ width: '80px', textAlign: 'center' }}>WORKFLOW</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedResults.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="table-empty" style={{ textAlign: 'center', padding: '40px 16px', color: '#7b8594' }}>
                        No matching records found.
                      </td>
                    </tr>
                  ) : (
                    paginatedResults.map((item, idx) => {
                      const rowIdx = pageSize === 'all' ? idx + 1 : (currentPage - 1) * Number(pageSize) + idx + 1;
                      return (
                        <tr key={idx}>
                          {/* 1. Sr. No. */}
                          <td style={{ textAlign: 'center', color: '#7b8594', fontSize: '11px', fontWeight: 600 }}>
                            {rowIdx}
                          </td>

                          {/* 2. Sync Action Badge */}
                          <td style={{ textAlign: 'center' }}>
                            {!item.isMatched ? (
                              <span className="role-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#fef2f2', color: '#dc2626' }}>
                                <AlertCircle size={11} /> Not in DB
                              </span>
                            ) : item.isStatusChanged ? (
                              <span className="role-badge rank-3" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <Sparkles size={11} /> Will Update
                              </span>
                            ) : (
                              <span className="role-badge rank-4" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <CheckCircle2 size={11} /> Up to Date
                              </span>
                            )}
                          </td>

                          {/* 3. Consumer Number */}
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                              <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#0f172a' }}>
                                {item.consumerNo || '—'}
                              </span>
                              {item.consumerNo && item.consumerNo !== '—' && (
                                <button
                                  type="button"
                                  className="icon-button"
                                  onClick={() => handleCopy(item.consumerNo)}
                                  title={copiedText === item.consumerNo ? "Copied!" : "Copy Consumer No"}
                                  style={{ width: '20px', height: '20px', padding: 0, color: copiedText === item.consumerNo ? '#10b981' : '#64748b' }}
                                >
                                  {copiedText === item.consumerNo ? <Check size={11} /> : <Copy size={11} />}
                                </button>
                              )}
                            </div>
                          </td>

                          {/* 4. Application Number */}
                          <td style={{ textAlign: 'center', fontFamily: 'monospace', color: '#475569' }}>
                            {item.applicationNumber || '—'}
                          </td>

                          {/* 5. Client Name */}
                          <td style={{ fontWeight: 600, color: '#1e293b' }}>
                            {item.lead?.name || item.excelClientName || '—'}
                            <small style={{ color: '#94a3b8', display: 'block', fontSize: '10.5px' }}>
                              Row #{item.rowNumber} in sheet
                            </small>
                          </td>

                          {/* 6. Matched Lead */}
                          <td>
                            {item.lead ? (
                              <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                  <Link
                                    to={item.lead.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ color: '#0284c7', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                                  >
                                    <span>Lead #{item.lead.id}</span>
                                    <ExternalLink size={11} />
                                  </Link>
                                  <span className="role-badge" style={{ fontSize: '10px', padding: '1px 5px' }}>
                                    {item.lead.pageLabel}
                                  </span>
                                </div>
                                <small style={{ color: '#64748b', display: 'block', marginTop: '2px', fontSize: '11px' }}>
                                  Owner: <strong>{item.lead.ownerName || '—'}</strong>
                                  {(item.lead.district || item.lead.state) && ` · ${[item.lead.district, item.lead.state].filter(Boolean).join(', ')}`}
                                </small>
                              </div>
                            ) : (
                              <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>—</span>
                            )}
                          </td>

                          {/* 7. Current DB Status */}
                          <td>
                            {item.lead ? (
                              item.currentStatusOnPmPortal && item.currentStatusOnPmPortal !== '—' ? (
                                <span style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '3px 8px', borderRadius: '4px', fontSize: '11.5px', fontWeight: 600, color: '#334155' }}>
                                  {item.currentStatusOnPmPortal}
                                </span>
                              ) : (
                                <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '11px' }}>Not set</span>
                              )
                            ) : (
                              <span style={{ color: '#cbd5e1' }}>—</span>
                            )}
                          </td>

                          {/* 8. New Status on PM Portal */}
                          <td>
                            {item.newStatusOnPmPortal && item.newStatusOnPmPortal !== '—' ? (
                              <span
                                style={{
                                  background: item.isStatusChanged ? '#fffbeb' : '#f0fdf4',
                                  border: `1px solid ${item.isStatusChanged ? '#fde68a' : '#bbf7d0'}`,
                                  color: item.isStatusChanged ? '#92400e' : '#166534',
                                  padding: '3px 8px',
                                  borderRadius: '4px',
                                  fontSize: '11.5px',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px'
                                }}
                              >
                                {item.isStatusChanged && <Sparkles size={12} color="#d97706" />}
                                {item.newStatusOnPmPortal}
                              </span>
                            ) : (
                              <span style={{ color: '#94a3b8', fontStyle: 'italic', fontSize: '11px' }}>Empty</span>
                            )}
                          </td>

                          {/* 9. Action Button */}
                          <td style={{ textAlign: 'center' }}>
                            {item.lead ? (
                              <Link
                                to={item.lead.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="secondary-button"
                                style={{ padding: '3px 8px', fontSize: '11px', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                              >
                                <span>View</span>
                                <ExternalLink size={10} />
                              </Link>
                            ) : (
                              <span style={{ color: '#cbd5e1' }}>—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            {pageSize !== 'all' && totalPages > 1 && (
              <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0', background: '#f8fafc' }}>
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Page <strong>{currentPage}</strong> of <strong>{totalPages}</strong> ({filteredResults.length} records)
                </span>
                <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    style={{ padding: '4px 8px', height: '32px' }}
                  >
                    <ChevronLeft size={14} />
                  </button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum = i + 1;
                    if (totalPages > 5 && currentPage > 3) {
                      pageNum = currentPage - 2 + i;
                      if (pageNum > totalPages) pageNum = totalPages - (4 - i);
                    }
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        className={currentPage === pageNum ? 'primary-button' : 'secondary-button'}
                        onClick={() => setCurrentPage(pageNum)}
                        style={{ padding: '4px 10px', height: '32px', minWidth: '32px' }}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    style={{ padding: '4px 8px', height: '32px' }}
                  >
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

