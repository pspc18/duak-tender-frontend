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

const snake = (key) => key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const detailValue = (details, key) => details?.[key] ?? details?.[snake(key)];
const pick = (obj, ...keys) => {
  for (const k of keys) {
    const val = obj?.[k] ?? obj?.[snake(k)];
    if (val !== undefined && val !== null && val !== '') return val;
  }
  return '—';
};

const geographyNames = (list, ids) => {
  if (!ids || !Array.isArray(ids) || ids.length === 0) return '—';
  const map = new Map((list || []).map((x) => [x.id, x.name]));
  const names = ids.map((id) => map.get(Number(id))).filter(Boolean);
  return names.length > 0 ? names.join(', ') : ids.join(', ');
};

function getCellValue(u, colId, helpers) {
  const { states, districts, lookup } = helpers;

  switch (colId) {
    case 'clientName':
      return u.name || 'Unnamed client';
    case 'leadOwner':
      return u.leadOwner?.firmName ? `${u.leadOwner.name} (${u.leadOwner.firmName})` : (u.leadOwner?.name || '—');
    case 'username':
      return u.username || '—';
    case 'password':
      return u.passwordShow || '—';
    case 'consumerNo':
      return u.consumerNo || '—';
    case 'applicationNumber':
      return u.applicationNumber || '—';
    case 'sanctionedLoad':
      return u.sanctionedLoad != null ? String(u.sanctionedLoad) : '—';
    case 'appliedCapacity':
      return u.appliedCapacity != null ? String(u.appliedCapacity) : '—';
    case 'installationDate':
      return formatDate(u.installationDate);
    case 'projectCost':
      return u.projectCost != null ? String(u.projectCost) : '—';
    case 'clientStatus':
      return u.conversionStatus === 'client' ? 'Converted' : 'Pending';
    case 'alternateMobile':
      return show(detailValue(u.personalDetails, 'alternateMobile'));
    case 'email':
      return u.email || '—';
    case 'state':
      return u.stateName || geographyNames(states, u.geography?.stateIds) || '—';
    case 'district':
      return u.districtName || geographyNames(districts, u.geography?.districtIds) || '—';
    case 'distributorName':
      return u.leadOwner?.firmName || u.leadOwner?.name || '—';
    case 'address':
      return show(detailValue(u.personalDetails, 'address'));
    case 'aadharNumber':
      return show(detailValue(u.personalDetails, 'aadhar'));
    case 'loginStatus':
      return u.status === 'active' ? 'Active' : 'Inactive';

    // Standard User Fields
    case 'user':
      return u.name || 'Unnamed user';
    case 'reportsTo':
      return u.parent?.name
        ? `${u.parent.name}${u.parent.roleName ? ` (${u.parent.roleName})` : ''}`
        : '—';
    case 'role':
      return u.role?.name || '—';
    case 'uniqueId':
      return u.phone || '—';
    case 'mobile':
      return u.phone || '—';
    case 'dealerFirmName':
      return show(pick(u.businessDetails, 'dealerFirmName', 'firmName'));
    case 'gst':
      return show(pick(u.businessDetails, 'gst'));
    case 'pan':
      return show(pick(u.personalDetails, 'pan'));
    case 'bankAccount':
      return show(pick(u.businessDetails, 'bankAccount') || pick(u.employmentDetails, 'bankAccount'));
    case 'ifscCode':
      return show(pick(u.businessDetails, 'ifscCode') || pick(u.employmentDetails, 'ifscCode'));
    case 'branchName':
      return show(pick(u.businessDetails, 'branchName') || pick(u.employmentDetails, 'branchName'));
    case 'website':
      return show(pick(u.businessDetails, 'website'));
    case 'productDealt':
      return show(pick(u.businessDetails, 'productDealt'));
    case 'salesTurnover':
      return show(pick(u.businessDetails, 'salesTurnover'));
    case 'creditLimit':
      return show(pick(u.businessDetails, 'creditLimit'));
    case 'paymentTerms':
      return show(pick(u.businessDetails, 'paymentTerms'));
    case 'dob':
      return formatDate(pick(u.personalDetails, 'dob'));
    case 'gender':
      return lookup ? (lookup('gender', pick(u.personalDetails, 'gender')) || '—') : show(pick(u.personalDetails, 'gender'));
    case 'aadhar':
      return show(pick(u.personalDetails, 'aadhar'));
    case 'officialEmail':
      return show(detailValue(u.personalDetails, 'officialEmail'));
    case 'fatherName':
      return show(detailValue(u.personalDetails, 'fatherName'));
    case 'motherName':
      return show(detailValue(u.personalDetails, 'motherName'));
    case 'maritalStatus':
      return lookup ? (lookup('marital_status', detailValue(u.personalDetails, 'maritalStatus')) || '—') : show(detailValue(u.personalDetails, 'maritalStatus'));
    case 'marriageDate':
      return formatDate(detailValue(u.personalDetails, 'marriageDate'));
    case 'bloodGroup':
      return lookup ? (lookup('blood_group', detailValue(u.personalDetails, 'bloodGroup')) || '—') : show(detailValue(u.personalDetails, 'bloodGroup'));
    case 'employeeRole':
      return lookup ? (lookup('employee_role', detailValue(u.employmentDetails, 'employeeRole')) || '—') : show(detailValue(u.employmentDetails, 'employeeRole'));
    case 'department':
      return lookup ? (lookup('department', pick(u.employmentDetails, 'department')) || '—') : show(pick(u.employmentDetails, 'department'));
    case 'designation':
      return lookup ? (lookup('designation', pick(u.employmentDetails, 'designation')) || '—') : show(pick(u.employmentDetails, 'designation'));
    case 'joiningDate':
      return formatDate(pick(u.employmentDetails, 'joiningDate'));
    case 'resignationDate':
      return formatDate(pick(u.employmentDetails, 'resignationDate'));
    case 'salaryCtc':
      return show(pick(u.employmentDetails, 'salaryCtc'));
    case 'emergencyContactPerson':
      return show(detailValue(u.employmentDetails, 'emergencyContactPerson'));
    case 'emergencyContactNumber':
      return show(detailValue(u.employmentDetails, 'emergencyContactNumber'));
    case 'pfEsiNumber':
      return show(detailValue(u.employmentDetails, 'pfEsiNumber'));
    case 'target':
      return show(pick(u.employmentDetails, 'target'));
    case 'states':
      return geographyNames(states, u.geography?.stateIds) || show(u.geography?.stateIds?.join(', '));
    case 'districts':
      return geographyNames(districts, u.geography?.districtIds) || show(u.geography?.districtIds?.join(', '));
    case 'cities':
      return show(u.geography?.cityIds?.join(', '));
    case 'photo':
      return u.hasPhoto ? 'Yes' : 'No';
    case 'documents':
      return String(u.documentCount || 0);
    case 'status':
      return u.status === 'active' ? 'Active' : 'Inactive';
    case 'lastLogin':
      return u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never';
    default:
      return '—';
  }
}

/**
 * Export filtered users to professional, styled Excel sheet
 */
export async function exportUsersToExcel({
  groupTitle = 'Users',
  group = '',
  items = [],
  visibleKeys = [],
  allColumns = [],
  states = [],
  districts = [],
  lookup = null,
}) {
  if (!items || items.length === 0) {
    alert('No data available to export.');
    return;
  }

  // Filter out the 'actions' column from Excel export
  const exportColumns = allColumns.filter(
    (col) => col.id !== 'actions' && (!visibleKeys || visibleKeys.includes(col.id))
  );

  if (exportColumns.length === 0) {
    alert('Please enable at least one column to export.');
    return;
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Duak Energy Pvt Ltd';
  workbook.created = new Date();

  const sheetName = (groupTitle || 'Users').replace(/[\\/?*:[\]]/g, '').slice(0, 31);
  const worksheet = workbook.addWorksheet(sheetName, {
    views: [{ showGridLines: true }],
  });

  const totalCols = exportColumns.length + 1; // +1 for Sr. No.

  // Helper for column letters (1 -> A, 2 -> B, ..., 27 -> AA)
  const getColLetter = (colIdx) => {
    let letter = '';
    let temp = colIdx;
    while (temp > 0) {
      const rem = (temp - 1) % 26;
      letter = String.fromCharCode(65 + rem) + letter;
      temp = Math.floor((temp - 1) / 26);
    }
    return letter;
  };

  const lastColLetter = getColLetter(totalCols);

  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  // Row 1: Company Header Banner
  worksheet.mergeCells(`A1:${lastColLetter}1`);
  const r1 = worksheet.getCell('A1');
  r1.value = 'DUAK ENERGY PRIVATE LIMITED';
  r1.font = { name: 'Segoe UI', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
  r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
  r1.alignment = { vertical: 'middle', horizontal: 'center' };
  worksheet.getRow(1).height = 34;

  // Row 2: Subtitle / Report Subject
  worksheet.mergeCells(`A2:${lastColLetter}2`);
  const r2 = worksheet.getCell('A2');
  r2.value = `${groupTitle.toUpperCase()} DIRECTORY — USER MANAGEMENT REPORT`;
  r2.font = { name: 'Segoe UI', size: 10.5, bold: true, color: { argb: 'FFFFFFFF' } };
  r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0284C7' } };
  r2.alignment = { vertical: 'middle', horizontal: 'center' };
  worksheet.getRow(2).height = 24;

  // Row 3: Spacer
  worksheet.getRow(3).height = 8;

  // Row 4: Metadata Bar
  const dateStr = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  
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

  const helpers = { states, districts, lookup };

  // Data Rows
  items.forEach((user, rowIdx) => {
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
      const val = getCellValue(user, col.id, helpers);
      cell.value = val;

      // Styling based on column type
      const isCenter = ['status', 'loginStatus', 'gender', 'photo', 'dob', 'marriageDate', 'joiningDate', 'resignationDate', 'installationDate'].includes(col.id);
      const isRight = ['salaryCtc', 'projectCost', 'sanctionedLoad', 'appliedCapacity', 'salesTurnover', 'creditLimit', 'target'].includes(col.id);

      cell.alignment = {
        vertical: 'middle',
        horizontal: isCenter ? 'center' : (isRight ? 'right' : 'left'),
        indent: isCenter || isRight ? 0 : 1,
      };

      // Status badges coloring
      if (col.id === 'status' || col.id === 'loginStatus') {
        const isActive = String(val).toLowerCase() === 'active';
        cell.font = { name: 'Segoe UI', size: 9.5, bold: true, color: { argb: isActive ? 'FF047857' : 'FFB91C1C' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isActive ? 'FFECFDF5' : 'FFFEF2F2' } };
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
    // Sample first 50 rows for performance
    const sample = items.slice(0, 50);
    sample.forEach((u) => {
      const val = getCellValue(u, col.id, helpers);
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
  const cleanTitle = (groupTitle || 'Users').replace(/\s+/g, '_');
  const dateStamp = new Date().toISOString().split('T')[0];
  link.download = `Duak_${cleanTitle}_${dateStamp}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
