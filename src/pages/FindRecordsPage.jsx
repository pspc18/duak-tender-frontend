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
  CheckCheck,
  Search,
  RotateCcw,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Download,
  Trash2,
  Info,
  PlusCircle
} from 'lucide-react';
import { api } from '../api/client';

export default function FindRecordsPage() {
  useEffect(() => {
    document.title = "Find Records & Verification | Duak Energy Pvt Ltd";
  }, []);

  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [records, setRecords] = useState(null);
  const [stats, setStats] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  // Filters & Pagination
  const [filterTab, setFilterTab] = useState('missing');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const fileInputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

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
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      processFile(e.target.files[0]);
    }
  };

  const extractRowFields = (row, index) => {
    let appNo = '';
    let consumerNo = '';
    let regNo = '';
    let clientName = '';
    let phone = '';
    let address = '';
    let district = '';
    let state = '';
    let discom = '';
    let scheme = '';

    for (const [origKey, rawVal] of Object.entries(row)) {
      if (rawVal === undefined || rawVal === null) continue;
      let cleanVal = String(rawVal).trim();
      if (!cleanVal || cleanVal.toLowerCase() === 'null') continue;

      const k = origKey.trim().toLowerCase().replace(/[\s_.-]/g, '');

      // 1. State check
      if (k.includes('state') || k === 'st') {
        state = cleanVal;
      }
      // 2. District check
      else if (k.includes('district') || k.includes('dist')) {
        district = cleanVal;
      }
      // 3. Discom check
      else if (k.includes('discom')) {
        discom = cleanVal;
      }
      // 4. Consumer Registration Number (must check before generic registration or consumer)
      else if (k.includes('consumerregistration') || k.includes('regno') || k.includes('registrationno') || k.includes('consumerregno')) {
        regNo = cleanVal;
      }
      // 5. Application Number
      else if (k.includes('applicationnumber') || k.includes('appno') || k.includes('applicationno') || k === 'application') {
        appNo = cleanVal;
      }
      // 6. Consumer Number / K Number / CA Number / Account Number
      else if (k.includes('consumerno') || k.includes('consumernumber') || k.includes('knumber') || k.includes('kno') || k.includes('cano') || k.includes('accountno') || k === 'consumer' || k === 'ca') {
        consumerNo = cleanVal.replace(/^'+/, '').trim();
      }
      // 7. Mobile / Phone
      else if (k.includes('mobile') || k.includes('phone') || k.includes('contact')) {
        phone = cleanVal;
      }
      // 8. Address
      else if (k.includes('address') || k.includes('addr')) {
        address = cleanVal;
      }
      // 9. Scheme
      else if (k.includes('scheme')) {
        scheme = cleanVal;
      }
      // 10. Client / Consumer Name (Exclude columns with state, district, discom, division, circle, category, scheme)
      else if (
        k === 'consumername' ||
        k === 'clientname' ||
        k === 'customername' ||
        k === 'applicantname' ||
        k === 'beneficiaryname' ||
        k === 'consumer' ||
        k === 'name' ||
        (k.includes('name') && !k.includes('state') && !k.includes('dist') && !k.includes('discom') && !k.includes('div') && !k.includes('cir') && !k.includes('cat') && !k.includes('scheme'))
      ) {
        clientName = cleanVal;
      }
    }

    // Fallbacks
    if (!appNo && regNo) appNo = regNo;
    if (!consumerNo && appNo) consumerNo = appNo;

    return {
      rowNumber: index + 2,
      applicationNumber: appNo,
      consumerNumber: consumerNo,
      consumerRegistrationNumber: regNo,
      clientName,
      phone,
      mobile: phone,
      address,
      district,
      state,
      discom,
      scheme,
      rawRow: row
    };
  };

  const processFile = async (uploadedFile) => {
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setIsProcessing(true);
    setProgress(10);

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

      setProgress(30);

      // Clean & extract accurate fields
      const cleanedRows = rawRows.map((row, index) => extractRowFields(row, index));

      // Filter out completely blank rows
      const validRows = cleanedRows.filter(r => r.consumerNumber || r.applicationNumber || r.clientName);

      if (validRows.length === 0) {
        alert('No valid consumer numbers or application numbers found in the sheet.');
        setIsProcessing(false);
        return;
      }

      setProgress(50);

      // Send to backend in batches of 500
      const batchSize = 500;
      let allProcessed = [];

      for (let i = 0; i < validRows.length; i += batchSize) {
        const batch = validRows.slice(i, i + batchSize);
        const res = await api('/leads/find-records', {
          method: 'POST',
          body: JSON.stringify({ rows: batch })
        });
        const batchResults = res?.records || res?.results || [];
        allProcessed = allProcessed.concat(batchResults);
        const currentProgress = 50 + Math.round(((i + batch.length) / validRows.length) * 45);
        setProgress(Math.min(currentProgress, 95));
      }

      // Compute combined stats
      let mCount = 0, missCount = 0, appCount = 0, listCount = 0, cloCount = 0, trCount = 0;
      allProcessed.forEach(r => {
        if (r.isFound || r.isMatched) {
          mCount++;
          const loc = r.matchType || r.location;
          if (loc === 'approval') appCount++;
          else if (loc === 'list') listCount++;
          else if (loc === 'closure') cloCount++;
          else if (loc === 'trashed') trCount++;
        } else {
          missCount++;
        }
      });

      const finalStats = {
        total: allProcessed.length,
        matched: mCount,
        missing: missCount,
        approval: appCount,
        list: listCount,
        closure: cloCount,
        trashed: trCount
      };

      setRecords(allProcessed);
      setStats(finalStats);
      setProgress(100);

      // Default to missing tab if missing records exist
      if (finalStats.missing > 0) {
        setFilterTab('missing');
      } else {
        setFilterTab('all');
      }
      setCurrentPage(1);
    } catch (err) {
      console.error('Error processing file:', err);
      alert('Failed to process file: ' + (err.message || 'Unknown error'));
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setFile(null);
    setRecords(null);
    setStats(null);
    setProgress(0);
    setSearchTerm('');
    setCurrentPage(1);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Filtered Records
  const filteredRecords = useMemo(() => {
    if (!records) return [];

    return records.filter((r) => {
      const isMatched = r.isFound || r.isMatched;
      const loc = r.matchType || r.location;

      // 1. Tab filter
      if (filterTab === 'missing' && isMatched) return false;
      if (filterTab === 'approval' && loc !== 'approval') return false;
      if (filterTab === 'list' && loc !== 'list') return false;
      if (filterTab === 'closure' && loc !== 'closure') return false;

      // 2. Search keyword filter
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const appMatch = (r.application_number || r.applicationNumber || '').toLowerCase().includes(q);
        const consMatch = (r.consumer_no || r.consumerNumber || '').toLowerCase().includes(q);
        const regMatch = (r.consumer_registration_no || r.consumerRegistrationNumber || '').toLowerCase().includes(q);
        const nameMatch = (r.client_name || r.clientName || '').toLowerCase().includes(q);
        const phoneMatch = (r.phone || r.mobile || '').toLowerCase().includes(q);
        const distMatch = (r.district_name || r.district || '').toLowerCase().includes(q);
        const stateMatch = (r.state_name || r.state || '').toLowerCase().includes(q);
        return appMatch || consMatch || regMatch || nameMatch || phoneMatch || distMatch || stateMatch;
      }

      return true;
    });
  }, [records, filterTab, searchTerm]);

  // Paginated records
  const paginatedRecords = useMemo(() => {
    if (pageSize === 'all') return filteredRecords;
    const size = Number(pageSize);
    const start = (currentPage - 1) * size;
    return filteredRecords.slice(start, start + size);
  }, [filteredRecords, currentPage, pageSize]);

  const totalPages = useMemo(() => {
    if (pageSize === 'all' || filteredRecords.length === 0) return 1;
    return Math.ceil(filteredRecords.length / Number(pageSize));
  }, [filteredRecords, pageSize]);

  // Professional Native .xlsx Excel Export using ExcelJS
  const handleExportExcel = async () => {
    if (!records || records.length === 0) return;
    setIsExporting(true);
    try {
      const listToExport = filteredRecords;
      if (listToExport.length === 0) {
        alert("No records to export in the current view.");
        setIsExporting(false);
        return;
      }

      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'Duak Energy Private Limited';
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet('Reconciliation Report', {
        views: [{ showGridLines: true }]
      });

      // Set Precise Column Widths
      worksheet.columns = [
        { key: 'srNo', width: 10 },
        { key: 'status', width: 24 },
        { key: 'consumerNo', width: 22 },
        { key: 'regNo', width: 30 },
        { key: 'clientName', width: 38 },
        { key: 'state', width: 22 },
        { key: 'district', width: 22 },
      ];

      const thinBorder = {
        top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      };

      // Row 1: Company Header Banner
      worksheet.mergeCells('A1:G1');
      const r1 = worksheet.getCell('A1');
      r1.value = 'DUAK ENERGY PRIVATE LIMITED';
      r1.font = { name: 'Segoe UI', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
      r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
      r1.alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getRow(1).height = 36;

      // Row 2: Subtitle / Report Subject
      worksheet.mergeCells('A2:G2');
      const r2 = worksheet.getCell('A2');
      r2.value = 'CONSUMER RECONCILIATION & DATABASE VERIFICATION REPORT';
      r2.font = { name: 'Segoe UI', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
      r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };
      r2.alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getRow(2).height = 24;

      // Row 3: Spacer
      worksheet.getRow(3).height = 10;

      // Row 4: Metadata Row 1
      worksheet.mergeCells('A4:B4');
      worksheet.getCell('A4').value = 'Generated On:';
      worksheet.getCell('A4').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF475569' } };
      worksheet.getCell('A4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      worksheet.getCell('A4').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      worksheet.getCell('A4').border = thinBorder;
      worksheet.getCell('B4').border = thinBorder;

      worksheet.mergeCells('C4:D4');
      worksheet.getCell('C4').value = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
      worksheet.getCell('C4').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF0F172A' } };
      worksheet.getCell('C4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
      worksheet.getCell('C4').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      worksheet.getCell('C4').border = thinBorder;
      worksheet.getCell('D4').border = thinBorder;

      worksheet.mergeCells('E4:F4');
      worksheet.getCell('E4').value = 'Report Scope:';
      worksheet.getCell('E4').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF475569' } };
      worksheet.getCell('E4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      worksheet.getCell('E4').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      worksheet.getCell('E4').border = thinBorder;
      worksheet.getCell('F4').border = thinBorder;

      const activeViewLabel = filterTab === 'missing' ? 'Missing in Database' : filterTab === 'approval' ? 'Leads for Approval' : filterTab === 'list' ? 'Active Lead List' : filterTab === 'closure' ? 'Lead Closure' : 'All Uploaded Records';
      worksheet.getCell('G4').value = activeViewLabel;
      worksheet.getCell('G4').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF1D4ED8' } };
      worksheet.getCell('G4').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
      worksheet.getCell('G4').alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getCell('G4').border = thinBorder;
      worksheet.getRow(4).height = 20;

      // Row 5: Metadata Row 2 (Summary Metrics)
      worksheet.getCell('A5').value = 'Total File Rows:';
      worksheet.getCell('A5').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF475569' } };
      worksheet.getCell('A5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      worksheet.getCell('A5').alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      worksheet.getCell('A5').border = thinBorder;

      worksheet.getCell('B5').value = stats?.total || 0;
      worksheet.getCell('B5').font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
      worksheet.getCell('B5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFFFF' } };
      worksheet.getCell('B5').alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getCell('B5').border = thinBorder;

      worksheet.getCell('C5').value = 'Matched in DB:';
      worksheet.getCell('C5').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF15803D' } };
      worksheet.getCell('C5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
      worksheet.getCell('C5').alignment = { vertical: 'middle', horizontal: 'right' };
      worksheet.getCell('C5').border = thinBorder;

      worksheet.getCell('D5').value = stats?.matched || 0;
      worksheet.getCell('D5').font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF15803D' } };
      worksheet.getCell('D5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0FDF4' } };
      worksheet.getCell('D5').alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getCell('D5').border = thinBorder;

      worksheet.mergeCells('E5:F5');
      worksheet.getCell('E5').value = 'Missing in DB:';
      worksheet.getCell('E5').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FFB91C1C' } };
      worksheet.getCell('E5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
      worksheet.getCell('E5').alignment = { vertical: 'middle', horizontal: 'right' };
      worksheet.getCell('E5').border = thinBorder;
      worksheet.getCell('F5').border = thinBorder;

      worksheet.getCell('G5').value = stats?.missing || 0;
      worksheet.getCell('G5').font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FFB91C1C' } };
      worksheet.getCell('G5').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
      worksheet.getCell('G5').alignment = { vertical: 'middle', horizontal: 'center' };
      worksheet.getCell('G5').border = thinBorder;
      worksheet.getRow(5).height = 20;

      // Row 6: Spacer
      worksheet.getRow(6).height = 10;

      // Row 7: Table Header
      const headerRow = worksheet.getRow(7);
      headerRow.height = 28;
      const headers = [
        'Sr. No.',
        'Database Status',
        'Consumer Number',
        'Consumer Registration Number',
        'Client Name',
        'State Name',
        'District Name'
      ];

      headers.forEach((h, idx) => {
        const cell = headerRow.getCell(idx + 1);
        cell.value = h;
        cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = {
          top: { style: 'medium', color: { argb: 'FF1E3A8A' } },
          left: { style: 'thin', color: { argb: 'FF3B82F6' } },
          bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
          right: { style: 'thin', color: { argb: 'FF3B82F6' } },
        };
      });

      const statusBadgeStyles = {
        missing: { bg: 'FFFEF2F2', fg: 'FFB91C1C', text: 'Not in Database' },
        approval: { bg: 'FFFEF3C7', fg: 'FF92400E', text: 'In Lead Approval' },
        list: { bg: 'FFF0FDF4', fg: 'FF166534', text: 'In Lead List' },
        closure: { bg: 'FFF5F3FF', fg: 'FF5B21B6', text: 'In Lead Closure' },
        trashed: { bg: 'FFF3F4F6', fg: 'FF374151', text: 'Trashed Lead' },
      };

      listToExport.forEach((r, i) => {
        const dataRow = worksheet.getRow(8 + i);
        dataRow.height = 22;
        const isEven = i % 2 === 0;
        const rowBg = isEven ? 'FFFFFFFF' : 'FFF8FAFC';

        const isFound = r.isFound || r.isMatched;
        const loc = r.matchType || r.location || 'missing';

        // 1. Sr. No.
        const c1 = dataRow.getCell(1);
        c1.value = r.excelRowNumber || r.rowNumber || (i + 1);
        c1.alignment = { vertical: 'middle', horizontal: 'center' };

        // 2. Status
        const c2 = dataRow.getCell(2);
        const st = statusBadgeStyles[loc] || statusBadgeStyles.missing;
        c2.value = isFound ? st.text : 'Not in Database';
        c2.alignment = { vertical: 'middle', horizontal: 'center' };
        c2.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: st.fg } };
        c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: st.bg } };

        // 3. Consumer Number
        const c3 = dataRow.getCell(3);
        c3.value = String(r.consumer_no || r.consumerNumber || r.application_number || r.applicationNumber || '-');
        c3.numFmt = '@';
        c3.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF0F172A' } };
        c3.alignment = { vertical: 'middle', horizontal: 'center' };

        // 4. Consumer Registration Number
        const c4 = dataRow.getCell(4);
        c4.value = String(r.consumer_registration_no || r.consumerRegistrationNumber || '-');
        c4.numFmt = '@';
        c4.alignment = { vertical: 'middle', horizontal: 'center' };

        // 5. Client Name
        const c5 = dataRow.getCell(5);
        c5.value = String(r.client_name || r.clientName || '-');
        c5.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

        // 6. State Name
        const c6 = dataRow.getCell(6);
        c6.value = String(r.state_name || r.state || '-');
        c6.alignment = { vertical: 'middle', horizontal: 'center' };

        // 7. District Name
        const c7 = dataRow.getCell(7);
        c7.value = String(r.district_name || r.district || '-');
        c7.alignment = { vertical: 'middle', horizontal: 'center' };

        // Fonts & background
        [1, 3, 4, 5, 6, 7].forEach(colIdx => {
          const cell = dataRow.getCell(colIdx);
          if (colIdx !== 3) cell.font = { name: 'Segoe UI', size: 9.5, color: { argb: 'FF1E293B' } };
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
        });

        // Borders
        [1, 2, 3, 4, 5, 6, 7].forEach(colIdx => {
          dataRow.getCell(colIdx).border = thinBorder;
        });
      });

      // Summary footer row
      const footerRowIdx = 8 + listToExport.length;
      worksheet.mergeCells('A' + footerRowIdx + ':D' + footerRowIdx);
      const footLeft = worksheet.getCell('A' + footerRowIdx);
      footLeft.value = 'Total Records Exported: ' + listToExport.length;
      footLeft.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF334155' } };
      footLeft.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      footLeft.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

      worksheet.mergeCells('E' + footerRowIdx + ':G' + footerRowIdx);
      const footRight = worksheet.getCell('E' + footerRowIdx);
      footRight.value = 'Report Generated by Duak Energy ERP';
      footRight.font = { name: 'Segoe UI', size: 8.5, italic: true, color: { argb: 'FF64748B' } };
      footRight.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
      footRight.alignment = { vertical: 'middle', horizontal: 'right' };

      worksheet.getRow(footerRowIdx).height = 24;
      ['A', 'B', 'C', 'D', 'E', 'F', 'G'].forEach(col => {
        worksheet.getCell(col + footerRowIdx).border = {
          top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
          left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
          right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
        };
      });

      // Write buffer and trigger browser download
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const viewName = filterTab === 'all' ? 'All_Records' : filterTab === 'missing' ? 'Missing_in_DB' : filterTab;
      link.download = 'Duak_Consumer_Reconciliation_' + viewName + '_' + new Date().toISOString().split('T')[0] + '.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Export error:", err);
      alert("Export failed: " + err.message);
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
          <h1>Find Records & Consumer Verification</h1>
          <p>Upload Excel or CSV file to match consumer numbers with the lead database in real-time.</p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <Link
            to="/create-missing-records"
            className="primary-button"
            style={{ background: '#2563eb', borderColor: '#1d4ed8', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <PlusCircle size={15} />
            <span>Create Missing Records</span>
          </Link>
          {records && (
            <>
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={isExporting}
                className="primary-button"
                style={{ background: '#16a34a', borderColor: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                title="Download formatted Excel report"
              >
                <Download size={15} />
                {isExporting ? "Exporting..." : "Export to Excel"}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="secondary-button"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                title="Upload a new file"
              >
                <RotateCcw size={15} />
                New File
              </button>
            </>
          )}
        </div>
      </div>

      {/* Upload Box (When no records uploaded) */}
      {!records && (
        <div className="panel" style={{ padding: '48px 24px', textAlign: 'center' }}>
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => !isProcessing && fileInputRef.current?.click()}
            style={{
              border: isDragging ? '2px dashed #2862d6' : '2px dashed #ccd3df',
              background: isDragging ? '#eaf1ff' : '#fafbfc',
              borderRadius: '14px',
              padding: '52px 24px',
              cursor: 'pointer',
              maxWidth: '680px',
              margin: '0 auto',
              transition: 'all 0.2s ease'
            }}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".xlsx, .xls, .csv"
              style={{ display: 'none' }}
            />

            <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: '#eaf1ff', color: '#2862d6', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <UploadCloud size={30} />
            </div>

            <h3 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '6px', color: '#253047' }}>
              {file ? file.name : 'Choose Excel / CSV file or drag & drop'}
            </h3>
            <p style={{ fontSize: '13px', color: '#7b8594', maxWidth: '480px', margin: '0 auto 16px', lineHeight: '1.5' }}>
              Supports .xlsx, .xls, and .csv files. Rows will be matched against consumer number (or application number) in the database.
            </p>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 14px', background: 'white', border: '1px solid #dce1e9', borderRadius: '20px', fontSize: '12px', color: '#505b6d' }}>
              <FileSpreadsheet size={15} color="#159767" />
              <span>Recognizes Consumer No, Application Number, Client Name, State & District</span>
            </div>

            {isProcessing && (
              <div style={{ maxWidth: '420px', margin: '24px auto 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '600', color: '#505b6d', marginBottom: '6px' }}>
                  <span>Matching records with database...</span>
                  <span>{progress}%</span>
                </div>
                <div style={{ height: '7px', background: '#eaf1ff', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: `${progress}%`, height: '100%', background: '#2862d6', transition: 'width 0.3s' }} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Results View */}
      {records && stats && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* KPI Stats in Single Horizontal Row matching Theme */}
          <div className="stats-row">
            {/* Total */}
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

            {/* Missing */}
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
                <small style={{ color: '#b91c1c' }}>Missing in DB</small>
              </div>
            </div>

            {/* Approval */}
            <div
              className="stat"
              onClick={() => { setFilterTab('approval'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'approval' ? '#d97706' : undefined,
                boxShadow: filterTab === 'approval' ? '0 0 0 2px rgba(217, 119, 6, 0.15)' : undefined
              }}
            >
              <span style={{ background: '#fffbeb', color: '#d97706' }}>
                <Clock size={20} />
              </span>
              <div>
                <strong style={{ color: '#d97706' }}>{stats.approval}</strong>
                <small>In Lead Approval</small>
              </div>
            </div>

            {/* List */}
            <div
              className="stat"
              onClick={() => { setFilterTab('list'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'list' ? '#159767' : undefined,
                boxShadow: filterTab === 'list' ? '0 0 0 2px rgba(21, 151, 103, 0.15)' : undefined
              }}
            >
              <span className="green">
                <CheckCircle2 size={20} />
              </span>
              <div>
                <strong style={{ color: '#159767' }}>{stats.list}</strong>
                <small>In Lead List</small>
              </div>
            </div>

            {/* Closure */}
            <div
              className="stat"
              onClick={() => { setFilterTab('closure'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'closure' ? '#7c3aed' : undefined,
                boxShadow: filterTab === 'closure' ? '0 0 0 2px rgba(124, 58, 237, 0.15)' : undefined
              }}
            >
              <span style={{ background: '#f5f3ff', color: '#7c3aed' }}>
                <CheckCheck size={20} />
              </span>
              <div>
                <strong style={{ color: '#7c3aed' }}>{stats.closure}</strong>
                <small>In Lead Closure</small>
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
                  className={filterTab === 'missing' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'missing' ? { background: '#dc2626', borderColor: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('missing'); setCurrentPage(1); }}
                >
                  <AlertCircle size={14} />
                  Missing in DB ({stats.missing})
                </button>

                <button
                  type="button"
                  className={filterTab === 'approval' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'approval' ? { background: '#d97706', borderColor: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('approval'); setCurrentPage(1); }}
                >
                  <Clock size={14} />
                  In Approval ({stats.approval})
                </button>

                <button
                  type="button"
                  className={filterTab === 'list' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'list' ? { background: '#16a34a', borderColor: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('list'); setCurrentPage(1); }}
                >
                  <CheckCircle2 size={14} />
                  In Lead List ({stats.list})
                </button>

                <button
                  type="button"
                  className={filterTab === 'closure' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'closure' ? { background: '#7c3aed', borderColor: '#6d28d9', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('closure'); setCurrentPage(1); }}
                >
                  <CheckCheck size={14} />
                  In Closure ({stats.closure})
                </button>

                <button
                  type="button"
                  className={filterTab === 'all' ? 'primary-button' : 'secondary-button'}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('all'); setCurrentPage(1); }}
                >
                  All Records ({stats.total})
                </button>
              </div>

              {/* Search & Page Size */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div className="search">
                  <Search size={14} />
                  <input
                    placeholder="Search consumer #, reg #, name..."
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
                  <option value="all">All ({filteredRecords.length})</option>
                </select>
              </div>
            </div>

            {/* Table Wrap */}
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '60px', textAlign: 'center' }}>SR.NO</th>
                    <th style={{ textAlign: 'center', width: '160px' }}>DATABASE STATUS</th>
                    <th style={{ textAlign: 'center' }}>CONSUMER NUMBER</th>
                    <th style={{ textAlign: 'center' }}>CONSUMER REGISTRATION NUMBER</th>
                    <th>CLIENT NAME</th>
                    <th style={{ textAlign: 'center' }}>STATE NAME</th>
                    <th style={{ textAlign: 'center' }}>DISTRICT NAME</th>
                    <th style={{ width: '80px', textAlign: 'center' }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRecords.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="table-empty" style={{ textAlign: 'center', padding: '40px 16px', color: '#7b8594' }}>
                        No matching records found.
                      </td>
                    </tr>
                  ) : (
                    paginatedRecords.map((row, idx) => {
                      const isMatched = row.isFound || row.isMatched;
                      const loc = row.matchType || row.location || 'missing';
                      return (
                        <tr key={idx}>
                          {/* 1. Sr. No. */}
                          <td style={{ textAlign: 'center', color: '#7b8594', fontSize: '11px', fontWeight: 600 }}>
                            {row.excelRowNumber || row.rowNumber || idx + 1}
                          </td>

                          {/* 2. Database Status */}
                          <td style={{ textAlign: 'center' }}>
                            {isMatched ? (
                              loc === 'approval' ? (
                                <span className="role-badge rank-3" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <Clock size={11} /> In Lead Approval
                                </span>
                              ) : loc === 'list' ? (
                                <span className="role-badge rank-4" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <CheckCircle2 size={11} /> In Lead List
                                </span>
                              ) : loc === 'closure' ? (
                                <span className="role-badge rank-0" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                  <CheckCheck size={11} /> In Lead Closure
                                </span>
                              ) : (
                                <span className="role-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#f1f5f9', color: '#475569' }}>
                                  <Trash2 size={11} /> Trashed Lead
                                </span>
                              )
                            ) : (
                              <span className="role-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#fef2f2', color: '#dc2626' }}>
                                <AlertCircle size={11} /> Not in Database
                              </span>
                            )}
                          </td>

                          {/* 3. Consumer Number */}
                          <td style={{ textAlign: 'center', fontFamily: 'monospace', fontWeight: 700, color: '#1e293b' }}>
                            {row.consumer_no || row.consumerNumber || '—'}
                          </td>

                          {/* 4. Consumer Registration Number */}
                          <td style={{ textAlign: 'center', fontFamily: 'monospace', color: '#475569' }}>
                            {row.consumer_registration_no || row.consumerRegistrationNumber || '—'}
                          </td>

                          {/* 5. Client Name */}
                          <td style={{ fontWeight: 600, color: '#1e293b' }}>
                            {row.client_name || row.clientName || '—'}
                          </td>

                          {/* 6. State Name */}
                          <td style={{ textAlign: 'center', color: '#475569' }}>
                            {row.state_name || row.state || '—'}
                          </td>

                          {/* 7. District Name */}
                          <td style={{ textAlign: 'center', color: '#475569' }}>
                            {row.district_name || row.district || '—'}
                          </td>

                          {/* 8. Action */}
                          <td style={{ textAlign: 'center' }}>
                            {isMatched && (row.lead_id || row.lead?.id) ? (
                              <a
                                href={`/leads/${row.lead_id || row.lead?.id}/workflow`}
                                target="_blank"
                                rel="noreferrer"
                                className="role-badge"
                                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                title="Open lead workflow in new tab"
                              >
                                <span>View</span>
                                <ExternalLink size={11} />
                              </a>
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

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="pagination">
                <div style={{ color: 'var(--muted)', fontSize: '12px' }}>
                  Showing <strong>{pageSize === 'all' ? 1 : (currentPage - 1) * Number(pageSize) + 1}</strong> to <strong>{pageSize === 'all' ? filteredRecords.length : Math.min(currentPage * Number(pageSize), filteredRecords.length)}</strong> of <strong>{filteredRecords.length}</strong> entries
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    className="secondary-button"
                    style={{ padding: '6px 10px', height: '32px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft size={14} /> Previous
                  </button>
                  <span style={{ fontSize: '12px', fontWeight: 600, padding: '0 4px', color: '#334057' }}>
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    className="secondary-button"
                    style={{ padding: '6px 10px', height: '32px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                  >
                    Next <ChevronRight size={14} />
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
