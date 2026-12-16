import ExcelJS from 'exceljs';

const formatDate = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(value);
};

const show = (value) => {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
};

function getLeadCellValue(lead, colId, mode) {
  switch (colId) {
    case 'owner':
      return lead.owner?.name
        ? `${lead.owner.name}${lead.owner.roleName ? ` (${lead.owner.roleName})` : ''}`
        : '—';
    case 'paymentAmount':
      return lead.paymentAmount > 0 ? Number(lead.paymentAmount) : 0;
    case 'statusOnPmPortal':
      return lead.statusOnPmPortal || '—';
    case 'addedBy':
      return lead.addedBy || '—';
    case 'name':
      if (mode === 'closure' && lead.closureOutcome) {
        const outcome = lead.closureOutcome === 'closed_won' ? 'Closed Won' : 'Closed Lost';
        return `${lead.name || 'Unnamed lead'} [${outcome}]`;
      }
      return lead.name || 'Unnamed lead';
    case 'fatherName':
      return lead.fatherName || '—';
    case 'phone':
      return lead.phone || '—';
    case 'address':
      return lead.address || '—';
    case 'state':
      return lead.state || '—';
    case 'district':
      return lead.district || '—';
    case 'city':
      return lead.city || '—';
    case 'joinAs':
      return lead.joinAs || '—';
    case 'createdAt':
      return formatDate(lead.createdAt);
    case 'leadLostReason':
      return lead.lossReason || '—';
    case 'closureOutcome':
      return lead.closureOutcome === 'closed_won' ? 'Closed Won' : (lead.closureOutcome === 'closed_lost' ? 'Closed Lost' : '—');
    case 'consumerNo':
      return lead.consumerNo || '—';
    case 'newMeterNo':
      return lead.newMeterNo || '—';
    case 'feederName':
      return lead.feederName || '—';
    case 'applicationNumber':
      return lead.applicationNumber || '—';
    case 'sanctionedLoad':
      return lead.sanctionedLoad != null ? String(lead.sanctionedLoad) : '—';
    case 'appliedCapacity':
      return lead.appliedCapacity != null ? String(lead.appliedCapacity) : '—';
    case 'installationDate':
      return formatDate(lead.installationDate);
    case 'projectCost':
      return lead.projectCost != null ? String(lead.projectCost) : '—';
    case 'assignedTo':
      return lead.assignedTo || '—';
    case 'divisionMember':
      return lead.divisionMember || '—';
    case 'subDivisionMember':
      return lead.subDivisionMember || '—';
    case 'supervisor':
      return lead.supervisorName || lead.feederMember || '—';
    case 'adminMessage':
      return lead.adminMessage || '—';
    case 'janSamarthId':
      return lead.janSamarthId || '—';
    case 'janSamarthIfsc':
      return lead.janSamarthIfsc || '—';
    case 'janSamarthBranch':
      return lead.janSamarthBranch || '—';
    case 'janSamarthBank':
      return lead.janSamarthBank || '—';
    case 'subsidyAccountHolder':
      return lead.subsidyAccountHolder || '—';
    case 'subsidyAccountNo':
      return lead.subsidyAccountNo || '—';
    case 'subsidyIfsc':
      return lead.subsidyIfsc || '—';
    case 'subsidyBranch':
      return lead.subsidyBranch || '—';
    case 'subsidyBank':
      return lead.subsidyBank || '—';
    case 'loanAccountHolder':
      return lead.loanAccountHolder || '—';
    case 'loanAccountNo':
      return lead.loanAccountNo || '—';
    case 'loanIfsc':
      return lead.loanIfsc || '—';
    case 'loanBranch':
      return lead.loanBranch || '—';
    case 'loanBank':
      return lead.loanBank || '—';
    default:
      return show(lead[colId]);
  }
}

function getColLetter(colIndex) {
  let temp;
  let letter = '';
  let idx = colIndex;
  while (idx > 0) {
    temp = (idx - 1) % 26;
    letter = String.fromCharCode(65 + temp) + letter;
    idx = Math.floor((idx - temp - 1) / 26);
  }
  return letter;
}

export async function exportLeadsToExcel({
  mode = 'list',
  reportTitle = 'Leads Pipeline Report',
  items = [],
  visibleKeys = [],
  allColumns = [],
}) {
  if (!items || items.length === 0) {
    throw new Error('No lead records available to export.');
  }

  // Filter columns to only visible ones, excluding 'actions' and 'checkbox'
  const exportColumns = allColumns.filter(
    (col) =>
      col.id !== 'actions' &&
      col.id !== 'checkbox' &&
      (!visibleKeys || visibleKeys.length === 0 || visibleKeys.includes(col.id))
  );

  if (exportColumns.length === 0) {
    throw new Error('Please select at least one column to export.');
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Duak Energy CRM';
  workbook.lastModifiedBy = 'Duak Energy System';
  workbook.created = new Date();
  workbook.modified = new Date();

  const sheetName = (reportTitle || 'Leads').slice(0, 31).replace(/[:\\\/\?\*\[\]]/g, '');
  const worksheet = workbook.addWorksheet(sheetName, {
    views: [{ showGridLines: true, state: 'frozen', ySplit: 6 }],
  });

  const totalCols = exportColumns.length + 1; // +1 for Sr. No.
  const lastColLetter = getColLetter(totalCols);

  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
  };

  // Row 1: Company Title Banner
  worksheet.mergeCells(`A1:${lastColLetter}1`);
  const r1 = worksheet.getCell('A1');
  r1.value = 'DUAK ENERGY PRIVATE LIMITED';
  r1.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  r1.alignment = { vertical: 'middle', horizontal: 'center' };
  worksheet.getRow(1).height = 36;

  // Row 2: Subtitle Banner
  worksheet.mergeCells(`A2:${lastColLetter}2`);
  const r2 = worksheet.getCell('A2');
  r2.value = (reportTitle || 'Leads Report').toUpperCase();
  r2.font = { name: 'Segoe UI', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
  r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0284C7' } };
  r2.alignment = { vertical: 'middle', horizontal: 'center' };
  worksheet.getRow(2).height = 24;

  // Row 3: Spacer
  worksheet.getRow(3).height = 8;

  // Row 4: Metadata Bar
  const dateStr = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  if (totalCols >= 4) {
    const half = Math.floor(totalCols / 2);
    const midLetter1 = getColLetter(half);
    const midLetter2 = getColLetter(half + 1);

    worksheet.mergeCells(`A4:${midLetter1}4`);
    const mLeft = worksheet.getCell('A4');
    mLeft.value = `Report Generated: ${dateStr}`;
    mLeft.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF475569' } };
    mLeft.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
    mLeft.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    mLeft.border = thinBorder;

    worksheet.mergeCells(`${midLetter2}4:${lastColLetter}4`);
    const mRight = worksheet.getCell(midLetter2 + '4');
    mRight.value = `Total Records Exported: ${items.length}  |  Active Columns: ${exportColumns.length}`;
    mRight.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF0369A1' } };
    mRight.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F9FF' } };
    mRight.alignment = { vertical: 'middle', horizontal: 'right' };
    mRight.border = thinBorder;
  } else {
    worksheet.getCell('A4').value = `Generated: ${dateStr} | Total: ${items.length}`;
    worksheet.getCell('A4').font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF475569' } };
  }
  worksheet.getRow(4).height = 20;

  // Row 5: Spacer
  worksheet.getRow(5).height = 8;

  // Row 6: Table Headers
  const headerRow = worksheet.getRow(6);
  headerRow.height = 28;

  // 1. Sr. No. Header
  const c0 = headerRow.getCell(1);
  c0.value = 'Sr. No.';
  c0.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
  c0.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } };
  c0.alignment = { vertical: 'middle', horizontal: 'center' };
  c0.border = {
    top: { style: 'medium', color: { argb: 'FF1E3A8A' } },
    left: { style: 'thin', color: { argb: 'FF3B82F6' } },
    bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
    right: { style: 'thin', color: { argb: 'FF3B82F6' } },
  };

  // Other column headers
  exportColumns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 2);
    cell.value = col.label;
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

  // Data Rows
  items.forEach((lead, rowIdx) => {
    const dataRow = worksheet.getRow(7 + rowIdx);
    dataRow.height = 22;
    const isEven = rowIdx % 2 === 0;
    const rowBg = isEven ? 'FFFFFFFF' : 'FFF8FAFC';

    // Sr. No. Cell
    const cellSr = dataRow.getCell(1);
    cellSr.value = rowIdx + 1;
    cellSr.alignment = { vertical: 'middle', horizontal: 'center' };
    cellSr.font = { name: 'Segoe UI', size: 9.5, color: { argb: 'FF475569' } };
    cellSr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
    cellSr.border = thinBorder;

    // Data Cells
    exportColumns.forEach((col, colIdx) => {
      const cell = dataRow.getCell(colIdx + 2);
      const val = getLeadCellValue(lead, col.id, mode);
      cell.value = val;

      const isCenter = ['createdAt', 'installationDate', 'phone', 'sanctionedLoad', 'appliedCapacity', 'closureOutcome'].includes(col.id);
      const isRight = ['projectCost'].includes(col.id);

      cell.alignment = {
        vertical: 'middle',
        horizontal: isCenter ? 'center' : (isRight ? 'right' : 'left'),
        indent: isCenter || isRight ? 0 : 1,
      };

      if (col.id === 'statusOnPmPortal' && val && val !== '—') {
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: 'FF1E3A8A' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF0F9FF' } };
      } else if (col.id === 'closureOutcome') {
        const isWon = val === 'Closed Won';
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: isWon ? 'FF047857' : 'FFB91C1C' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isWon ? 'FFECFDF5' : 'FFFEF2F2' } };
      } else {
        cell.font = { name: 'Segoe UI', size: 9.5, color: { argb: 'FF1E293B' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: rowBg } };
      }

      cell.border = thinBorder;
    });
  });

  // Summary Footer Row
  const footerRowIdx = 7 + items.length;
  const fRow = worksheet.getRow(footerRowIdx);
  fRow.height = 24;

  if (totalCols >= 3) {
    const fMid = getColLetter(Math.max(2, Math.floor(totalCols / 2)));
    worksheet.mergeCells(`A${footerRowIdx}:${fMid}${footerRowIdx}`);
    const footLeft = worksheet.getCell(`A${footerRowIdx}`);
    footLeft.value = `Total Records Exported: ${items.length}`;
    footLeft.font = { name: 'Segoe UI', size: 9, bold: true, color: { argb: 'FF334155' } };
    footLeft.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    footLeft.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    const fNext = getColLetter(Math.max(2, Math.floor(totalCols / 2)) + 1);
    worksheet.mergeCells(`${fNext}${footerRowIdx}:${lastColLetter}${footerRowIdx}`);
    const footRight = worksheet.getCell(`${fNext}${footerRowIdx}`);
    footRight.value = 'Report Generated by Duak Energy CRM';
    footRight.font = { name: 'Segoe UI', size: 8.5, italic: true, color: { argb: 'FF64748B' } };
    footRight.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    footRight.alignment = { vertical: 'middle', horizontal: 'right' };
  }

  for (let c = 1; c <= totalCols; c++) {
    const colLet = getColLetter(c);
    worksheet.getCell(`${colLet}${footerRowIdx}`).border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  }

  // Calculate Auto-Fit Column Widths
  worksheet.getColumn(1).width = 9; // Sr. No.
  exportColumns.forEach((col, idx) => {
    let maxLen = col.label.length;
    const sample = items.slice(0, 50);
    sample.forEach((lead) => {
      const val = getLeadCellValue(lead, col.id, mode);
      if (val) maxLen = Math.max(maxLen, String(val).length);
    });
    worksheet.getColumn(idx + 2).width = Math.max(14, Math.min(45, maxLen + 4));
  });

  // Write Buffer and Trigger Download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const cleanTitle = (reportTitle || 'Leads').replace(/\s+/g, '_');
  const dateStamp = new Date().toISOString().split('T')[0];
  link.download = `Duak_${cleanTitle}_${dateStamp}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportMissingConsentLeadsToExcel(missingLeads = []) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Duak Energy CRM';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Missing Consent Forms');
  sheet.columns = [
    { header: 'Sr. No.', key: 'sr', width: 10 },
    { header: 'Consumer No.', key: 'consumerNo', width: 22 },
    { header: 'Lead Name', key: 'name', width: 30 },
    { header: 'Father Name', key: 'fatherName', width: 30 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Segoe UI', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  missingLeads.forEach((lead, idx) => {
    const row = sheet.addRow({
      sr: idx + 1,
      consumerNo: lead.consumerNo || '—',
      name: lead.name || '—',
      fatherName: lead.fatherName || '—',
    });
    row.eachCell((cell, colNumber) => {
      cell.font = { name: 'Segoe UI', size: 10, color: { argb: 'FF1E293B' } };
      cell.alignment = { vertical: 'middle', horizontal: colNumber === 1 ? 'center' : 'left' };
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const dateStamp = new Date().toISOString().split('T')[0];
  link.download = `Missing_Consent_Forms_${dateStamp}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
