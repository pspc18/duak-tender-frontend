import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import * as XLSX from 'xlsx';
import {
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  Copy,
  CheckCircle2,
  Clock,
  RotateCcw,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Trash2,
  UserCheck,
  Search,
  ArrowLeft,
  Phone,
  PhoneCall,
  ShieldCheck,
  XCircle,
  HelpCircle,
  Sparkles,
  AlertTriangle,
  X,
  Eye,
  Mail,
  Building2,
  MapPin,
  Calendar,
  User,
  UserPlus,
  Key,
  Lock
} from 'lucide-react';
import { api } from '../api/client';

export default function CreateMissingRecordsPage() {
  const [states, setStates] = useState([]);
  const [allDistricts, setAllDistricts] = useState([]);

  useEffect(() => {
    document.title = "Create Missing Records | Duak Energy Pvt Ltd";
    const loadGeoOptions = async () => {
      try {
        const res = await api('/form-options');
        if (res?.states) setStates(res.states);
        if (res?.allDistricts) setAllDistricts(res.allDistricts);
      } catch (err) {
        console.error('Failed to load form options:', err);
      }
    };
    loadGeoOptions();
  }, []);

  // Map districts by State ID
  const districtsByState = useMemo(() => {
    const map = {};
    allDistricts.forEach((d) => {
      const sId = String(d.state_id);
      if (!map[sId]) map[sId] = [];
      map[sId].push(d);
    });
    return map;
  }, [allDistricts]);

  const normalizeGeoStr = (str) => {
    if (!str) return '';
    return String(str).toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  };

  const resolveGeoIds = (stateStr, districtStr, statesList = states, allDistrictsList = allDistricts) => {
    const normState = normalizeGeoStr(stateStr);
    const normDist = normalizeGeoStr(districtStr);

    let matchedState = null;
    let matchedDistrict = null;

    const abbrevs = {
      'rj': 'rajasthan',
      'up': 'uttarpradesh',
      'mp': 'madhyapradesh',
      'mh': 'maharashtra',
      'gj': 'gujarat',
      'dl': 'delhi',
      'hr': 'haryana',
      'pb': 'punjab',
      'uk': 'uttarakhand',
      'hp': 'himachalpradesh',
      'ka': 'karnataka',
      'tn': 'tamilnadu',
      'ap': 'andhrapradesh',
      'tg': 'telangana',
      'ts': 'telangana',
      'wb': 'westbengal',
      'br': 'bihar',
      'jh': 'jharkhand',
      'cg': 'chhattisgarh',
      'ch': 'chandigarh',
      'or': 'odisha',
      'ga': 'goa',
      'as': 'assam',
      'kl': 'kerala'
    };

    if (normState) {
      matchedState = statesList.find(s => normalizeGeoStr(s.name) === normState);
      if (!matchedState && abbrevs[normState]) {
        const full = abbrevs[normState];
        matchedState = statesList.find(s => normalizeGeoStr(s.name) === full || normalizeGeoStr(s.name).includes(full));
      }
      if (!matchedState) {
        matchedState = statesList.find(s => normalizeGeoStr(s.name).includes(normState) || normState.includes(normalizeGeoStr(s.name)));
      }
    }

    if (normDist) {
      if (matchedState) {
        const stateDistricts = allDistrictsList.filter(d => Number(d.state_id) === Number(matchedState.id));
        matchedDistrict = stateDistricts.find(d => normalizeGeoStr(d.name) === normDist);
        if (!matchedDistrict) {
          matchedDistrict = stateDistricts.find(d => normalizeGeoStr(d.name).includes(normDist) || normDist.includes(normalizeGeoStr(d.name)));
        }
      }

      if (!matchedDistrict) {
        matchedDistrict = allDistrictsList.find(d => normalizeGeoStr(d.name) === normDist);
        if (!matchedDistrict) {
          matchedDistrict = allDistrictsList.find(d => normalizeGeoStr(d.name).includes(normDist) || (normDist.length > 4 && normDist.includes(normalizeGeoStr(d.name))));
        }
        if (matchedDistrict && !matchedState) {
          matchedState = statesList.find(s => Number(s.id) === Number(matchedDistrict.state_id));
        }
      }
    }

    return {
      stateId: matchedState ? matchedState.id : '',
      stateName: matchedState ? matchedState.name : (stateStr || ''),
      districtId: matchedDistrict ? matchedDistrict.id : '',
      districtName: matchedDistrict ? matchedDistrict.name : (districtStr || '')
    };
  };

  const getRowMissingFields = (row) => {
    if (!row) return [];
    const missing = [];
    if (!String(row.consumerNumber || '').trim()) missing.push('Consumer #');
    if (!String(row.consumerRegistrationNumber || '').trim()) missing.push('Registration #');
    if (!row.stateId && !String(row.state || '').trim()) missing.push('State');
    if (!row.districtId && !String(row.district || '').trim()) missing.push('District');
    return missing;
  };

  const handleUpdateRowField = (uid, field, value) => {
    setRecords((prevRecords) => {
      if (!prevRecords) return prevRecords;
      return prevRecords.map((r) => {
        if (r._uid !== uid) return r;

        const updated = { ...r };

        if (field === 'stateId') {
          const sId = value ? Number(value) : '';
          updated.stateId = sId;
          const matchedState = states.find(s => Number(s.id) === Number(sId));
          updated.state = matchedState ? matchedState.name : '';

          // If current district is not in new state, reset district
          if (updated.districtId) {
            const validInState = allDistricts.some(d => Number(d.id) === Number(updated.districtId) && Number(d.state_id) === Number(sId));
            if (!validInState) {
              updated.districtId = '';
              updated.district = '';
            }
          }
        } else if (field === 'districtId') {
          const dId = value ? Number(value) : '';
          updated.districtId = dId;
          const matchedDist = allDistricts.find(d => Number(d.id) === Number(dId));
          updated.district = matchedDist ? matchedDist.name : '';

          // If no state was chosen, auto-select state from district
          if (matchedDist && !updated.stateId) {
            updated.stateId = matchedDist.state_id;
            const matchedState = states.find(s => Number(s.id) === Number(matchedDist.state_id));
            updated.state = matchedState ? matchedState.name : '';
          }
        } else {
          updated[field] = value;
        }

        return updated;
      });
    });
  };

  const [file, setFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [records, setRecords] = useState(null);
  const [stats, setStats] = useState(null);

  // Compute live counts for Unique rows that are Ready vs Incomplete
  const { readyCount, incompleteCount } = useMemo(() => {
    if (!records) return { readyCount: 0, incompleteCount: 0 };
    let ready = 0;
    let incomplete = 0;
    records.forEach((r) => {
      if (r.status === 'unique') {
        const missing = getRowMissingFields(r);
        if (missing.length === 0) {
          ready++;
        } else {
          incomplete++;
        }
      }
    });
    return { readyCount: ready, incompleteCount: incomplete };
  }, [records]);

  // Filters & Pagination
  const [filterTab, setFilterTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Action / Permanent Delete State
  const [actionSuccessMessage, setActionSuccessMessage] = useState('');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [pendingDeleteRows, setPendingDeleteRows] = useState([]);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Create Missing Leads Modal State
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [isCreatingLeads, setIsCreatingLeads] = useState(false);
  const [createError, setCreateError] = useState('');

  // Ready records to create
  const readyRecordsToCreate = useMemo(() => {
    if (!records) return [];
    return records.filter((r) => r.status === 'unique' && getRowMissingFields(r).length === 0);
  }, [records]);

  // User Profile Modal State
  const [viewingUser, setViewingUser] = useState(null);
  const [userLoading, setUserLoading] = useState(false);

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

  const cleanPhoneNumber = (val) => {
    if (val === undefined || val === null) return '';
    let str = String(val).trim();
    if (!str) return '';

    // Handle scientific notation (e.g. 9.87654e+09)
    if (/^[0-9.]+[eE][+-]?[0-9]+$/.test(str)) {
      try {
        str = Number(str).toFixed(0);
      } catch (e) {}
    }
    // Remove trailing .0 from number parsing
    str = str.replace(/\.0+$/, '');

    // Remove non-digit characters
    const digits = str.replace(/\D/g, '');
    if (digits.length === 10) return digits;
    if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
    if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
    return digits.length > 10 ? digits.slice(-10) : digits;
  };

  const findHeaderRowIndex = (rows2D) => {
    const keywords = [
      'mobile', 'phone', 'contact',
      'consumer', 'registration', 'regno',
      'client', 'customer', 'name',
      'state', 'district', 'application', 'appno',
      'srno', 'status'
    ];

    let bestIdx = 0;
    let bestScore = 0;

    for (let r = 0; r < Math.min(rows2D.length, 30); r++) {
      const row = rows2D[r];
      if (!Array.isArray(row) || row.length === 0) continue;
      let score = 0;
      for (const cell of row) {
        if (cell === null || cell === undefined) continue;
        const clean = String(cell).trim().toLowerCase().replace(/[\s_.-]/g, '');
        if (keywords.some(kw => clean.includes(kw))) {
          score++;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = r;
      }
    }

    return bestIdx;
  };

  const extractRowFields = ({ obj: row, excelRowNumber }, index) => {
    let appNo = '';
    let consumerNo = '';
    let regNo = '';
    let clientName = '';
    let mobile = '';
    let state = '';
    let district = '';

    for (const [origKey, rawVal] of Object.entries(row)) {
      if (rawVal === undefined || rawVal === null) continue;
      let cleanVal = String(rawVal).trim();
      if (!cleanVal || cleanVal.toLowerCase() === 'null') continue;

      const k = origKey.trim().toLowerCase().replace(/[\s_.-]/g, '');

      // Mobile / Phone
      if (
        k.includes('mobile') ||
        k.includes('phone') ||
        k.includes('contact') ||
        k === 'mobileno' ||
        k === 'mobilenumber' ||
        k === 'mob' ||
        k === 'cell'
      ) {
        mobile = cleanPhoneNumber(cleanVal);
      }
      // State
      else if (k.includes('state') || k === 'st' || k === 'statename') {
        state = cleanVal;
      }
      // District
      else if (k.includes('district') || k.includes('dist') || k === 'districtname') {
        district = cleanVal;
      }
      // Consumer Registration Number
      else if (
        k.includes('consumerregistration') ||
        k.includes('regno') ||
        k.includes('registrationno') ||
        k.includes('consumerregno') ||
        k.includes('registrationnumber')
      ) {
        regNo = cleanVal.replace(/^'+/, '').trim();
      }
      // Application Number
      else if (
        k.includes('applicationnumber') ||
        k.includes('appno') ||
        k.includes('applicationno') ||
        k === 'application'
      ) {
        appNo = cleanVal.replace(/^'+/, '').trim();
      }
      // Consumer Number
      else if (
        k.includes('consumerno') ||
        k.includes('consumernumber') ||
        k.includes('knumber') ||
        k.includes('kno') ||
        k.includes('cano') ||
        k.includes('accountno') ||
        k === 'consumer' ||
        k === 'ca' ||
        k === 'consumerid'
      ) {
        consumerNo = cleanVal.replace(/^'+/, '').trim();
      }
      // Client Name
      else if (
        k === 'consumername' ||
        k === 'clientname' ||
        k === 'customername' ||
        k === 'applicantname' ||
        k === 'name' ||
        (k.includes('name') &&
          !k.includes('state') &&
          !k.includes('dist') &&
          !k.includes('discom') &&
          !k.includes('div') &&
          !k.includes('cir') &&
          !k.includes('cat') &&
          !k.includes('scheme') &&
          !k.includes('file'))
      ) {
        clientName = cleanVal;
      }
    }

    if (!appNo && regNo) appNo = regNo;
    if (!consumerNo && appNo) consumerNo = appNo;

    // Check if this row is an Excel export footer/summary metadata row
    const allRowText = Object.values(row).map(v => String(v || '').trim()).join(' ').toLowerCase();
    const isReportFooter = 
      allRowText.includes('report generated') ||
      allRowText.includes('duak energy erp') ||
      allRowText.includes('printed on') ||
      allRowText.includes('exported on') ||
      allRowText.includes('exported by') ||
      allRowText.includes('page 1 of') ||
      (allRowText.startsWith('total') && !consumerNo && !mobile);

    if (isReportFooter || (!consumerNo && !appNo && !regNo && !mobile && (!clientName || clientName.toLowerCase().includes('report') || clientName.toLowerCase().includes('generated')))) {
      return null;
    }

    return {
      rowNumber: excelRowNumber || (index + 2),
      mobile,
      consumerNumber: consumerNo,
      consumerRegistrationNumber: regNo,
      applicationNumber: appNo,
      clientName,
      state,
      district,
      rawRow: row
    };
  };

  const processFile = async (uploadedFile) => {
    if (!uploadedFile) return;
    setFile(uploadedFile);
    setIsProcessing(true);
    setProgress(10);
    setActionSuccessMessage('');

    try {
      const data = await uploadedFile.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawRows2D = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

      if (!rawRows2D || rawRows2D.length === 0) {
        alert('The uploaded Excel/CSV file is empty.');
        setIsProcessing(false);
        return;
      }

      setProgress(25);

      // Dynamically locate the table header row (e.g. Row 7 or Row 1)
      const headerRowIndex = findHeaderRowIndex(rawRows2D);
      const headers = (rawRows2D[headerRowIndex] || []).map(h => String(h || '').trim());

      const dataObjects = [];
      for (let r = headerRowIndex + 1; r < rawRows2D.length; r++) {
        const row = rawRows2D[r];
        if (!Array.isArray(row) || row.length === 0) continue;
        const isAllEmpty = row.every(c => c === '' || c === null || c === undefined);
        if (isAllEmpty) continue;

        const obj = {};
        headers.forEach((h, colIdx) => {
          if (h) {
            obj[h] = row[colIdx] !== undefined ? row[colIdx] : '';
          } else {
            obj[`col_${colIdx}`] = row[colIdx] !== undefined ? row[colIdx] : '';
          }
        });
        dataObjects.push({ obj, excelRowNumber: r + 1 });
      }

      if (dataObjects.length === 0) {
        alert('No data rows found below the table header in the sheet.');
        setIsProcessing(false);
        return;
      }

      setProgress(40);

      // Ensure geo options (states and districts) are loaded
      let currentStates = states;
      let currentAllDistricts = allDistricts;
      if (!currentStates.length || !currentAllDistricts.length) {
        try {
          const optRes = await api('/form-options');
          if (optRes?.states) {
            currentStates = optRes.states;
            setStates(optRes.states);
          }
          if (optRes?.allDistricts) {
            currentAllDistricts = optRes.allDistricts;
            setAllDistricts(optRes.allDistricts);
          }
        } catch (e) {
          console.warn('Could not load geo options:', e);
        }
      }

      // Clean & extract accurate fields (ignoring null footer/metadata rows) with geo ID auto-matching
      const cleanedRows = dataObjects.map((item, index) => {
        const raw = extractRowFields(item, index);
        if (!raw) return null;
        const geo = resolveGeoIds(raw.state, raw.district, currentStates, currentAllDistricts);
        return {
          ...raw,
          _uid: `rec_${Date.now()}_${index}_${Math.random().toString(36).slice(2, 7)}`,
          stateId: geo.stateId,
          state: geo.stateName,
          districtId: geo.districtId,
          district: geo.districtName
        };
      });
      const validRows = cleanedRows.filter(r => r !== null && (r.consumerNumber || r.mobile || r.clientName || r.applicationNumber));

      if (validRows.length === 0) {
        alert('No valid consumer or mobile data found in the sheet. Please verify columns (Consumer Number, Mobile No, etc.)');
        setIsProcessing(false);
        return;
      }

      setProgress(50);

      // 1. Build sheet-wide phone occurrence map across ALL validRows
      const sheetPhoneOccurrences = new Map();
      validRows.forEach((r, idx) => {
        const p = cleanPhoneNumber(r.mobile);
        if (p && p.length === 10) {
          if (!sheetPhoneOccurrences.has(p)) {
            sheetPhoneOccurrences.set(p, []);
          }
          sheetPhoneOccurrences.get(p).push(r.rowNumber || idx + 1);
        }
      });

      // Send to backend in batches of 500
      const batchSize = 500;
      let allProcessed = [];
      let totalMatchedActive = 0;
      let totalMatchedDeleted = 0;
      let totalMatchedUser = 0;
      let totalInvalid = 0;

      for (let i = 0; i < validRows.length; i += batchSize) {
        const batch = validRows.slice(i, i + batchSize);
        const res = await api('/leads/check-missing-records', {
          method: 'POST',
          body: JSON.stringify({ rows: batch })
        });

        const batchResults = res?.records || [];
        const enrichedBatch = batchResults.map((r, bIdx) => {
          const orig = batch[bIdx] || {};
          return {
            ...r,
            _uid: orig._uid || `rec_${i + bIdx}_${Math.random().toString(36).slice(2, 7)}`,
            stateId: r.stateId || orig.stateId || '',
            state: r.state || orig.state || '',
            districtId: r.districtId || orig.districtId || '',
            district: r.district || orig.district || '',
            consumerNumber: r.consumerNumber || orig.consumerNumber || '',
            consumerRegistrationNumber: r.consumerRegistrationNumber || orig.consumerRegistrationNumber || '',
            applicationNumber: r.applicationNumber || orig.applicationNumber || '',
            clientName: r.clientName || orig.clientName || ''
          };
        });
        allProcessed = allProcessed.concat(enrichedBatch);

        const s = res?.summary || {};
        totalMatchedActive += Number(s.matchedActiveCount || 0);
        totalMatchedDeleted += Number(s.matchedDeletedCount || 0);
        totalMatchedUser += Number(s.matchedUserCount || 0);
        totalInvalid += Number(s.invalidPhoneCount || 0);

        const currentProgress = 50 + Math.round(((i + batch.length) / validRows.length) * 45);
        setProgress(Math.min(currentProgress, 95));
      }

      // 2. Post-process across all batches to ensure sheet-wide duplicacy is 100% applied
      let finalUnique = 0;
      let finalDuplicateSheet = 0;

      const finalRecords = allProcessed.map((r) => {
        const dupRows = r.phone ? (sheetPhoneOccurrences.get(r.phone) || []) : [];
        if (dupRows.length > 1 && (r.status === 'unique' || r.status === 'duplicate_sheet')) {
          finalDuplicateSheet++;
          return {
            ...r,
            status: 'duplicate_sheet',
            statusLabel: 'Duplicate Mobile in Sheet',
            badgeColor: 'rose',
            isUnique: false,
            duplicateRows: dupRows,
            matchDetails: `Duplicate in uploaded sheet: Appears in Rows ${dupRows.join(', ')}`
          };
        }
        if (r.status === 'unique') {
          finalUnique++;
        }
        return r;
      });

      const finalStats = {
        total: finalRecords.length,
        unique: finalUnique,
        matchedActive: totalMatchedActive,
        matchedDeleted: totalMatchedDeleted,
        matchedUser: totalMatchedUser,
        invalid: totalInvalid,
        duplicateSheet: finalDuplicateSheet
      };

      setRecords(finalRecords);
      setStats(finalStats);
      setProgress(100);

      // Default to unique tab if unique records exist, otherwise duplicate tab if exists
      if (finalStats.unique > 0) {
        setFilterTab('unique');
      } else if (finalStats.duplicateSheet > 0) {
        setFilterTab('duplicate_sheet');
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
    setActionSuccessMessage('');
    setViewingUser(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // User Profile Modal Open Handler
  const handleOpenUserProfile = async (uId, fallbackUser) => {
    setUserLoading(true);
    setViewingUser(fallbackUser || { id: uId });
    try {
      if (uId) {
        const res = await api(`/users/${uId}`);
        if (res?.user) {
          setViewingUser(res.user);
        }
      }
    } catch (err) {
      console.error('Failed to load user details:', err);
    } finally {
      setUserLoading(false);
    }
  };

  // Permanent Delete Confirmation Handlers
  const handleConfirmPermanentDelete = (rows) => {
    if (!rows || !rows.length) return;
    setPendingDeleteRows(rows);
    setDeleteError('');
    setDeleteModalOpen(true);
  };

  const executePermanentDelete = async () => {
    if (!pendingDeleteRows.length) return;
    setIsDeleting(true);
    setDeleteError('');

    try {
      const phones = pendingDeleteRows.map(r => r.phone).filter(Boolean);
      const leadIds = pendingDeleteRows.map(r => r.leadId || r.matchedLead?.id).filter(Boolean);
      const userIds = pendingDeleteRows.map(r => r.userId || r.matchedUser?.id).filter(Boolean);

      const res = await api('/leads/permanent-delete', {
        method: 'POST',
        body: JSON.stringify({ leadIds, phones, userIds })
      });

      const freedPhonesSet = new Set(phones);
      const freedLeadIdsSet = new Set(leadIds);

      // Update records in local state
      let purgedCount = 0;
      const updatedRecords = records.map(r => {
        const isMatched = (r.phone && freedPhonesSet.has(r.phone)) || (r.leadId && freedLeadIdsSet.has(r.leadId));
        if (isMatched && r.status === 'matched_deleted') {
          purgedCount++;
          return {
            ...r,
            status: 'unique',
            statusLabel: 'Unique (Ready to Create)',
            badgeColor: 'green',
            isUnique: true,
            matchDetails: 'Ready for Lead Creation (Previously Trashed Record Purged)',
            matchedLead: null,
            matchedUser: null
          };
        }
        return r;
      });

      // Recalculate stats
      const newStats = {
        ...stats,
        matchedDeleted: Math.max(0, stats.matchedDeleted - purgedCount),
        unique: stats.unique + purgedCount
      };

      setRecords(updatedRecords);
      setStats(newStats);
      setDeleteModalOpen(false);
      setPendingDeleteRows([]);
      setActionSuccessMessage(
        res?.message || `${purgedCount} trashed record(s) permanently deleted. Mobile numbers are now Unique & ready!`
      );
    } catch (err) {
      console.error('Failed to permanently delete:', err);
      setDeleteError(err.message || 'Failed to permanently delete records');
    } finally {
      setIsDeleting(false);
    }
  };

  // Create Ready Missing Leads in Database
  const executeCreateLeads = async () => {
    if (!readyRecordsToCreate.length) return;
    setIsCreatingLeads(true);
    setCreateError('');

    try {
      const res = await api('/leads/create-missing-leads', {
        method: 'POST',
        body: JSON.stringify({ rows: readyRecordsToCreate })
      });

      const createdLeadsList = res?.createdLeads || [];
      const createdPhonesSet = new Set(createdLeadsList.map(l => l.phone));
      const createdMap = new Map(createdLeadsList.map(l => [l.phone, l]));

      // Update records in local state
      let successCount = 0;
      const updatedRecords = records.map((r) => {
        if (r.status === 'unique' && (createdPhonesSet.has(r.phone) || (r.phone && createdMap.has(r.phone)))) {
          const createdItem = createdMap.get(r.phone);
          successCount++;
          return {
            ...r,
            status: 'matched_active',
            statusLabel: 'Matched Active Leads',
            badgeColor: 'amber',
            isUnique: false,
            leadId: createdItem ? createdItem.id : r.leadId,
            matchedLead: {
              id: createdItem ? createdItem.id : r.leadId,
              public_id: createdItem?.public_id || '',
              name: createdItem?.clientName || r.clientName || 'Lead',
              phone: r.phone,
              consumer_no: r.consumerNumber,
              application_number: r.consumerRegistrationNumber,
              approval_status: 'pending',
              lifecycle_status: 'open'
            },
            matchDetails: `Created Active Lead #${createdItem ? createdItem.id : ''} (Pending Approval)`
          };
        }
        return r;
      });

      // Recalculate stats
      const newStats = {
        ...stats,
        unique: Math.max(0, stats.unique - successCount),
        matchedActive: stats.matchedActive + successCount
      };

      setRecords(updatedRecords);
      setStats(newStats);
      setCreateModalOpen(false);
      setActionSuccessMessage(
        res?.message || `Successfully created ${res?.createdCount || successCount} Lead(s) and Client Login Accounts (Default Password: ${res?.defaultPassword || '12345678'})`
      );
    } catch (err) {
      console.error('Failed to create leads:', err);
      setCreateError(err.message || 'Failed to create leads');
    } finally {
      setIsCreatingLeads(false);
    }
  };

  // Filtered Records
  const filteredRecords = useMemo(() => {
    if (!records) return [];

    return records.filter((r) => {
      // 1. Tab filter
      if (filterTab === 'ready') {
        if (r.status !== 'unique') return false;
        const missing = getRowMissingFields(r);
        if (missing.length > 0) return false;
      }
      if (filterTab === 'incomplete') {
        if (r.status !== 'unique') return false;
        const missing = getRowMissingFields(r);
        if (missing.length === 0) return false;
      }
      if (filterTab === 'unique' && r.status !== 'unique') return false;
      if (filterTab === 'duplicate_sheet' && r.status !== 'duplicate_sheet') return false;
      if (filterTab === 'matched_active' && r.status !== 'matched_active') return false;
      if (filterTab === 'matched_deleted' && r.status !== 'matched_deleted') return false;
      if (filterTab === 'matched_user' && r.status !== 'matched_user') return false;
      if (filterTab === 'invalid' && r.status !== 'invalid') return false;

      // 2. Search keyword filter
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const phoneMatch = (r.phone || r.rawMobile || '').toLowerCase().includes(q);
        const consMatch = (r.consumerNumber || '').toLowerCase().includes(q);
        const regMatch = (r.consumerRegistrationNumber || '').toLowerCase().includes(q);
        const nameMatch = (r.clientName || '').toLowerCase().includes(q);
        const distMatch = (r.district || '').toLowerCase().includes(q);
        const stateMatch = (r.state || '').toLowerCase().includes(q);
        const matchDet = (r.matchDetails || '').toLowerCase().includes(q);
        return phoneMatch || consMatch || regMatch || nameMatch || distMatch || stateMatch || matchDet;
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

  return (
    <section className="page create-missing-records-page">
      {/* Page Heading */}
      <div className="page-heading">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <Link to="/find-records" style={{ fontSize: '11px', color: '#64748b', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 600 }}>
              <ArrowLeft size={13} />
              <span>Back to Find/Create Records</span>
            </Link>
          </div>
          <p className="eyebrow">Lead Management & Import</p>
          <h1>Create Missing Records & Mobile Verification</h1>
          <p>Upload the exported missing excel sheet with added mobile numbers to verify existing duplicates and prepare new records.</p>
        </div>

        {records && (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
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
          </div>
        )}
      </div>

      {/* Success Notification Banner */}
      {actionSuccessMessage && (
        <div style={{ padding: '12px 18px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', color: '#166534', fontSize: '13.5px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CheckCircle2 size={18} color="#16a34a" />
            <span style={{ fontWeight: 600 }}>{actionSuccessMessage}</span>
          </div>
          <button type="button" onClick={() => setActionSuccessMessage('')} style={{ background: 'none', border: 'none', color: '#166534', cursor: 'pointer', fontSize: '18px', lineHeight: 1, fontWeight: 'bold' }}>×</button>
        </div>
      )}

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
              {file ? file.name : 'Choose Excel / CSV file with Mobile Numbers or drag & drop'}
            </h3>
            <p style={{ fontSize: '13px', color: '#7b8594', maxWidth: '480px', margin: '0 auto 16px', lineHeight: '1.5' }}>
              Upload the exported missing records file with the added <strong>MOBILE NO</strong> column. The system will auto-detect the table headers and verify each mobile number with the database.
            </p>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '6px 14px', background: 'white', border: '1px solid #dce1e9', borderRadius: '20px', fontSize: '12px', color: '#505b6d' }}>
              <PhoneCall size={15} color="#2563eb" />
              <span>Recognizes: MOBILE NO, Consumer Number, Registration Number, Client Name, State & District</span>
            </div>

            {isProcessing && (
              <div style={{ maxWidth: '420px', margin: '24px auto 0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '600', color: '#505b6d', marginBottom: '6px' }}>
                  <span>Verifying mobile numbers with database...</span>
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
          {/* KPI Stats in Single Horizontal Row */}
          <div className="stats-row" style={{ display: 'grid', gridTemplateColumns: stats.duplicateSheet > 0 ? 'repeat(6, minmax(0, 1fr))' : 'repeat(5, minmax(0, 1fr))', gap: '12px', margin: 0 }}>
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
                <small>Total in Sheet</small>
              </div>
            </div>

            {/* Unique (Ready vs Incomplete) */}
            <div
              className="stat"
              onClick={() => { setFilterTab('unique'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'unique' || filterTab === 'ready' || filterTab === 'incomplete' ? '#159767' : undefined,
                boxShadow: filterTab === 'unique' || filterTab === 'ready' || filterTab === 'incomplete' ? '0 0 0 2px rgba(21, 151, 103, 0.15)' : undefined
              }}
            >
              <span className="green">
                <CheckCircle2 size={20} />
              </span>
              <div>
                <strong style={{ color: '#159767' }}>{stats.unique}</strong>
                <small style={{ color: incompleteCount > 0 ? '#b45309' : '#159767' }}>
                  {readyCount} Ready · {incompleteCount} Missing
                </small>
              </div>
            </div>

            {/* Duplicate in Sheet */}
            {stats.duplicateSheet > 0 && (
              <div
                className="stat"
                onClick={() => { setFilterTab('duplicate_sheet'); setCurrentPage(1); }}
                style={{
                  cursor: 'pointer',
                  borderColor: filterTab === 'duplicate_sheet' ? '#e11d48' : undefined,
                  boxShadow: filterTab === 'duplicate_sheet' ? '0 0 0 2px rgba(225, 29, 72, 0.15)' : undefined
                }}
              >
                <span style={{ background: '#fff1f2', color: '#e11d48' }}>
                  <Copy size={20} />
                </span>
                <div>
                  <strong style={{ color: '#e11d48' }}>{stats.duplicateSheet}</strong>
                  <small style={{ color: '#be123c' }}>Duplicate in Sheet</small>
                </div>
              </div>
            )}

            {/* Matched Active Leads */}
            <div
              className="stat"
              onClick={() => { setFilterTab('matched_active'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'matched_active' ? '#d97706' : undefined,
                boxShadow: filterTab === 'matched_active' ? '0 0 0 2px rgba(217, 119, 6, 0.15)' : undefined
              }}
            >
              <span style={{ background: '#fffbeb', color: '#d97706' }}>
                <Clock size={20} />
              </span>
              <div>
                <strong style={{ color: '#d97706' }}>{stats.matchedActive}</strong>
                <small>Matched Active Leads</small>
              </div>
            </div>

            {/* Matched Deleted Leads */}
            <div
              className="stat"
              onClick={() => { setFilterTab('matched_deleted'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'matched_deleted' ? '#dc2626' : undefined,
                boxShadow: filterTab === 'matched_deleted' ? '0 0 0 2px rgba(220, 38, 38, 0.15)' : undefined
              }}
            >
              <span style={{ background: '#fef2f2', color: '#dc2626' }}>
                <Trash2 size={20} />
              </span>
              <div>
                <strong style={{ color: '#dc2626' }}>{stats.matchedDeleted}</strong>
                <small style={{ color: '#b91c1c' }}>Matched Trashed Leads</small>
              </div>
            </div>

            {/* Matched Users / Invalid */}
            <div
              className="stat"
              onClick={() => { setFilterTab(stats.invalid > 0 ? 'invalid' : 'matched_user'); setCurrentPage(1); }}
              style={{
                cursor: 'pointer',
                borderColor: filterTab === 'matched_user' || filterTab === 'invalid' ? '#7c3aed' : undefined,
                boxShadow: filterTab === 'matched_user' || filterTab === 'invalid' ? '0 0 0 2px rgba(124, 58, 237, 0.15)' : undefined
              }}
            >
              <span style={{ background: '#f5f3ff', color: '#7c3aed' }}>
                <UserCheck size={20} />
              </span>
              <div>
                <strong style={{ color: '#7c3aed' }}>{stats.matchedUser + stats.invalid}</strong>
                <small>{stats.matchedUser} Users · {stats.invalid} Invalid</small>
              </div>
            </div>
          </div>

          {/* Main Table Panel */}
          <div className="panel">
            {/* Matched Trashed Lead Action Banner */}
            {filterTab === 'matched_deleted' && filteredRecords.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', padding: '14px 18px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#991b1b', fontSize: '13px' }}>
                  <AlertTriangle size={20} color="#dc2626" style={{ flexShrink: 0 }} />
                  <div>
                    <strong>{filteredRecords.length} Soft-Deleted Trashed Record(s) Found in Database</strong>
                    <div style={{ fontSize: '12px', color: '#b91c1c', marginTop: '2px' }}>
                      Permanently wiping these records will remove old trashed data and immediately free up the mobile numbers as <strong>Unique (New Leads)</strong>.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="primary-button"
                  style={{ background: '#dc2626', borderColor: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap', padding: '8px 16px' }}
                  onClick={() => handleConfirmPermanentDelete(filteredRecords)}
                >
                  <Trash2 size={15} />
                  <span>Permanent Delete All ({filteredRecords.length})</span>
                </button>
              </div>
            )}

            {/* Filter Toolbar */}
            <div className="filters" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              {/* Filter Tabs */}
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className={filterTab === 'unique' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'unique' ? { background: '#16a34a', borderColor: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('unique'); setCurrentPage(1); }}
                >
                  <Sparkles size={14} />
                  All Unique ({stats.unique})
                </button>

                {incompleteCount > 0 && (
                  <button
                    type="button"
                    className={filterTab === 'incomplete' ? 'primary-button' : 'secondary-button'}
                    style={filterTab === 'incomplete' ? { background: '#d97706', borderColor: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#d97706' }}
                    onClick={() => { setFilterTab('incomplete'); setCurrentPage(1); }}
                  >
                    <AlertTriangle size={14} color={filterTab === 'incomplete' ? '#fff' : '#d97706'} />
                    Missing Details ({incompleteCount})
                  </button>
                )}

                {stats.duplicateSheet > 0 && (
                  <button
                    type="button"
                    className={filterTab === 'duplicate_sheet' ? 'primary-button' : 'secondary-button'}
                    style={filterTab === 'duplicate_sheet' ? { background: '#e11d48', borderColor: '#be123c', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#e11d48' }}
                    onClick={() => { setFilterTab('duplicate_sheet'); setCurrentPage(1); }}
                  >
                    <Copy size={14} color={filterTab === 'duplicate_sheet' ? '#fff' : '#e11d48'} />
                    Duplicate in Sheet ({stats.duplicateSheet})
                  </button>
                )}

                <button
                  type="button"
                  className={filterTab === 'matched_active' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'matched_active' ? { background: '#d97706', borderColor: '#b45309', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('matched_active'); setCurrentPage(1); }}
                >
                  <Clock size={14} />
                  Matched Active ({stats.matchedActive})
                </button>

                <button
                  type="button"
                  className={filterTab === 'matched_deleted' ? 'primary-button' : 'secondary-button'}
                  style={filterTab === 'matched_deleted' ? { background: '#dc2626', borderColor: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('matched_deleted'); setCurrentPage(1); }}
                >
                  <Trash2 size={14} />
                  Matched Trashed ({stats.matchedDeleted})
                </button>

                {stats.matchedUser > 0 && (
                  <button
                    type="button"
                    className={filterTab === 'matched_user' ? 'primary-button' : 'secondary-button'}
                    style={filterTab === 'matched_user' ? { background: '#7c3aed', borderColor: '#6d28d9', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    onClick={() => { setFilterTab('matched_user'); setCurrentPage(1); }}
                  >
                    <UserCheck size={14} />
                    Matched Users ({stats.matchedUser})
                  </button>
                )}

                {stats.invalid > 0 && (
                  <button
                    type="button"
                    className={filterTab === 'invalid' ? 'primary-button' : 'secondary-button'}
                    style={filterTab === 'invalid' ? { background: '#64748b', borderColor: '#475569', display: 'inline-flex', alignItems: 'center', gap: '6px' } : { display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    onClick={() => { setFilterTab('invalid'); setCurrentPage(1); }}
                  >
                    <XCircle size={14} />
                    Invalid Phone ({stats.invalid})
                  </button>
                )}

                <button
                  type="button"
                  className={filterTab === 'all' ? 'primary-button' : 'secondary-button'}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  onClick={() => { setFilterTab('all'); setCurrentPage(1); }}
                >
                  All ({stats.total})
                </button>
              </div>

              {/* Search, Page Size & Bulk Actions */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                {readyCount > 0 && (
                  <button
                    type="button"
                    className="primary-button"
                    style={{ background: '#16a34a', borderColor: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '6px', height: '40px', fontWeight: 600 }}
                    onClick={() => {
                      setCreateError('');
                      setCreateModalOpen(true);
                    }}
                    title={`Create ${readyCount} Ready Leads in Database`}
                  >
                    <UserPlus size={15} />
                    <span>Create Leads ({readyCount})</span>
                  </button>
                )}

                {filterTab === 'matched_deleted' && stats.matchedDeleted > 0 && (
                  <button
                    type="button"
                    className="primary-button"
                    style={{ background: '#dc2626', borderColor: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '6px', height: '40px' }}
                    onClick={() => handleConfirmPermanentDelete(records.filter(r => r.status === 'matched_deleted'))}
                    title="Permanently Delete All Matched Trashed Records"
                  >
                    <Trash2 size={14} />
                    <span>Delete All Trashed ({stats.matchedDeleted})</span>
                  </button>
                )}
                <div className="search">
                  <Search size={14} />
                  <input
                    placeholder="Search mobile, consumer #, name..."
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
                    <th style={{ width: '40px', textAlign: 'center', padding: '8px 4px' }}>SR.NO</th>
                    <th style={{ textAlign: 'center', width: '120px', padding: '8px 4px' }}>MOBILE STATUS</th>
                    <th style={{ textAlign: 'center', width: '115px' }}>MOBILE NO</th>
                    <th style={{ textAlign: 'center', minWidth: '140px' }}>CONSUMER NUMBER</th>
                    <th style={{ textAlign: 'center', minWidth: '230px' }}>CONSUMER REGISTRATION NUMBER</th>
                    <th style={{ minWidth: '150px' }}>CLIENT / USER NAME</th>
                    <th style={{ textAlign: 'center', minWidth: '140px' }}>STATE</th>
                    <th style={{ textAlign: 'center', minWidth: '140px' }}>DISTRICT</th>
                    <th style={{ minWidth: '180px' }}>MATCH DETAILS</th>
                    <th style={{ textAlign: 'center', width: '100px' }}>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedRecords.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="table-empty" style={{ textAlign: 'center', padding: '40px 16px', color: '#7b8594' }}>
                        No matching records found.
                      </td>
                    </tr>
                  ) : (
                    paginatedRecords.map((row, idx) => {
                      const isTrashedMatch = row.status === 'matched_deleted';
                      const isActiveLeadMatch = row.status === 'matched_active' || (row.matchedLead && !row.matchedLead.deleted_at);
                      const isUserMatch = row.status === 'matched_user' || Boolean(row.matchedUser);
                      const isUnique = row.status === 'unique';
                      const missingFields = isUnique ? getRowMissingFields(row) : [];
                      const isReadyToCreate = isUnique && missingFields.length === 0;
                      const targetLeadId = row.matchedLead?.id || row.leadId;
                      const targetUserId = row.matchedUser?.id || row.userId;

                      return (
                        <tr key={row._uid || idx}>
                          {/* 1. Sr. No. */}
                          <td style={{ textAlign: 'center', color: '#7b8594', fontSize: '11px', fontWeight: 600, padding: '8px 4px', width: '40px' }}>
                            {row.rowNumber || idx + 1}
                          </td>

                          {/* 2. Mobile Status */}
                          <td style={{ textAlign: 'center', width: '120px', padding: '8px 4px' }}>
                            {isReadyToCreate ? (
                              <span className="role-badge rank-4" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', padding: '2px 6px', whiteSpace: 'nowrap' }}>
                                <CheckCircle2 size={11} /> Ready
                              </span>
                            ) : isUnique && !isReadyToCreate ? (
                              <span className="role-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', padding: '2px 6px', background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', whiteSpace: 'nowrap' }} title={`Missing required fields: ${missingFields.join(', ')}`}>
                                <AlertTriangle size={11} color="#d97706" /> Incomplete ({missingFields.length})
                              </span>
                            ) : row.status === 'duplicate_sheet' ? (
                              <span className="role-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', padding: '2px 6px', background: '#fff1f2', color: '#e11d48', border: '1px solid #fecdd3', whiteSpace: 'nowrap' }} title={row.matchDetails}>
                                <Copy size={11} color="#e11d48" /> Duplicate
                              </span>
                            ) : row.status === 'matched_active' ? (
                              <span className="role-badge rank-3" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', padding: '2px 6px', whiteSpace: 'nowrap' }}>
                                <Clock size={11} /> Matched Active
                              </span>
                            ) : row.status === 'matched_deleted' ? (
                              <span className="role-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', padding: '2px 6px', background: '#fef2f2', color: '#dc2626', whiteSpace: 'nowrap' }}>
                                <Trash2 size={11} /> Trashed
                              </span>
                            ) : row.status === 'matched_user' ? (
                              <span className="role-badge rank-0" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', padding: '2px 6px', whiteSpace: 'nowrap' }}>
                                <UserCheck size={11} /> User
                              </span>
                            ) : (
                              <span className="role-badge" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '11px', padding: '2px 6px', background: '#f1f5f9', color: '#64748b', whiteSpace: 'nowrap' }}>
                                <XCircle size={11} /> Invalid
                              </span>
                            )}
                          </td>

                          {/* 3. Mobile Number */}
                          <td style={{ textAlign: 'center', fontFamily: 'monospace', fontWeight: 800, color: row.status === 'duplicate_sheet' ? '#e11d48' : (row.isValidPhone ? '#0f172a' : '#dc2626'), fontSize: '13px', whiteSpace: 'nowrap' }}>
                            {row.phone || row.rawMobile || '—'}
                          </td>

                          {/* 4. Consumer Number (Editable Input) */}
                          <td style={{ textAlign: 'center', minWidth: '140px' }}>
                            <input
                              type="text"
                              value={row.consumerNumber || ''}
                              onChange={(e) => handleUpdateRowField(row._uid, 'consumerNumber', e.target.value)}
                              placeholder="Consumer #"
                              title={isUnique && !row.consumerNumber ? "Consumer Number (Required - Missing!)" : "Consumer Number (Editable)"}
                              style={{
                                width: '100%',
                                padding: '4px 8px',
                                borderRadius: '6px',
                                border: isUnique && !row.consumerNumber ? '1.5px dashed #f59e0b' : '1px solid #cbd5e1',
                                background: isUnique && !row.consumerNumber ? '#fffbeb' : '#fff',
                                fontSize: '12px',
                                fontFamily: 'monospace',
                                fontWeight: 700,
                                color: '#1e293b',
                                textAlign: 'center'
                              }}
                            />
                          </td>

                          {/* 5. Consumer Registration Number (Editable Input - Extended Width) */}
                          <td style={{ textAlign: 'center', minWidth: '230px' }}>
                            <input
                              type="text"
                              value={row.consumerRegistrationNumber || ''}
                              onChange={(e) => handleUpdateRowField(row._uid, 'consumerRegistrationNumber', e.target.value)}
                              placeholder="Registration #"
                              title={isUnique && !row.consumerRegistrationNumber ? "Registration Number (Required - Missing!)" : "Consumer Registration Number (Editable)"}
                              style={{
                                width: '100%',
                                minWidth: '210px',
                                padding: '4px 8px',
                                borderRadius: '6px',
                                border: isUnique && !row.consumerRegistrationNumber ? '1.5px dashed #f59e0b' : '1px solid #cbd5e1',
                                background: isUnique && !row.consumerRegistrationNumber ? '#fffbeb' : '#fff',
                                fontSize: '12px',
                                fontFamily: 'monospace',
                                color: '#334155',
                                textAlign: 'center'
                              }}
                            />
                          </td>

                          {/* 6. Client / User Name (Clickable) */}
                          <td style={{ fontWeight: 600, color: '#1e293b' }}>
                            {isActiveLeadMatch && targetLeadId ? (
                              <Link
                                to={`/leads/${targetLeadId}/workflow`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{ color: '#2563eb', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
                                title="Click to open Lead Workflow page"
                              >
                                <span style={{ textDecoration: 'underline' }}>{row.clientName || row.matchedLead?.name || 'Lead'}</span>
                                <ExternalLink size={12} style={{ opacity: 0.8 }} />
                              </Link>
                            ) : isUserMatch && targetUserId ? (
                              <button
                                type="button"
                                onClick={() => handleOpenUserProfile(targetUserId, row.matchedUser)}
                                style={{ background: 'none', border: 'none', padding: 0, color: '#7c3aed', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '5px', textAlign: 'left', font: 'inherit' }}
                                title="Click to open User Profile"
                              >
                                <span style={{ textDecoration: 'underline' }}>{row.clientName || row.matchedUser?.name || 'User'}</span>
                                <UserCheck size={13} style={{ opacity: 0.8 }} />
                              </button>
                            ) : (
                              row.clientName || '—'
                            )}
                          </td>

                          {/* 7. State (Select Dropdown) */}
                          <td style={{ textAlign: 'center', minWidth: '150px' }}>
                            <select
                              value={row.stateId || ''}
                              onChange={(e) => handleUpdateRowField(row._uid, 'stateId', e.target.value)}
                              style={{
                                width: '100%',
                                padding: '5px 8px',
                                borderRadius: '6px',
                                border: isUnique && !row.stateId ? '1.5px dashed #f59e0b' : '1px solid #cbd5e1',
                                background: isUnique && !row.stateId ? '#fffbeb' : '#fff',
                                fontSize: '12px',
                                fontWeight: row.stateId ? '600' : '500',
                                color: row.stateId ? '#1e293b' : '#b45309',
                                outline: 'none',
                                cursor: 'pointer'
                              }}
                            >
                              <option value="">— Select State —</option>
                              {states.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.name}
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* 8. District (Dependent Select Dropdown) */}
                          <td style={{ textAlign: 'center', minWidth: '150px' }}>
                            {(() => {
                              const stateDistricts = row.stateId
                                ? (districtsByState[String(row.stateId)] || [])
                                : allDistricts;
                              return (
                                <select
                                  value={row.districtId || ''}
                                  onChange={(e) => handleUpdateRowField(row._uid, 'districtId', e.target.value)}
                                  style={{
                                    width: '100%',
                                    padding: '5px 8px',
                                    borderRadius: '6px',
                                    border: isUnique && !row.districtId ? '1.5px dashed #f59e0b' : '1px solid #cbd5e1',
                                    background: isUnique && !row.districtId ? '#fffbeb' : '#fff',
                                    fontSize: '12px',
                                    fontWeight: row.districtId ? '600' : '500',
                                    color: row.districtId ? '#1e293b' : '#b45309',
                                    outline: 'none',
                                    cursor: 'pointer'
                                  }}
                                >
                                  <option value="">
                                    {row.stateId ? '— Select District —' : '— Select State First —'}
                                  </option>
                                  {stateDistricts.map((d) => (
                                    <option key={d.id} value={d.id}>
                                      {d.name}
                                    </option>
                                  ))}
                                </select>
                              );
                            })()}
                          </td>

                          {/* 9. Match Details (Clickable links) */}
                          <td style={{ fontSize: '11.5px' }}>
                            {isActiveLeadMatch && targetLeadId ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                <Link
                                  to={`/leads/${targetLeadId}/workflow`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  style={{ color: '#2563eb', fontWeight: 700, textDecoration: 'underline', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                                  title="Open Lead Workflow"
                                >
                                  <span>Lead #{targetLeadId} ({row.matchedLead?.name || row.clientName})</span>
                                  <ExternalLink size={11} />
                                </Link>
                                <span style={{ color: '#64748b', fontSize: '11px' }}>
                                  · Owner: {row.matchedLead?.owner_name || '—'} ({row.matchedLead?.approval_status === 'pending' ? 'In Approval' : 'Active'})
                                </span>
                              </div>
                            ) : isUserMatch && targetUserId ? (
                              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                                <button
                                  type="button"
                                  onClick={() => handleOpenUserProfile(targetUserId, row.matchedUser)}
                                  style={{ background: 'none', border: 'none', padding: 0, color: '#7c3aed', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px', textDecoration: 'underline', font: 'inherit', fontSize: '11.5px' }}
                                  title="View User Profile"
                                >
                                  <span>User: {row.matchedUser?.name || row.clientName} ({row.matchedUser?.role_name || row.matchedUser?.roleName || 'User'})</span>
                                  <UserCheck size={11} />
                                </button>
                              </div>
                            ) : isTrashedMatch ? (
                              <span style={{ color: '#dc2626', fontWeight: 600 }}>{row.matchDetails}</span>
                            ) : row.status === 'duplicate_sheet' ? (
                              <div style={{ color: '#e11d48', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <AlertTriangle size={12} color="#e11d48" />
                                <span>{row.matchDetails}</span>
                              </div>
                            ) : isReadyToCreate ? (
                              <div style={{ color: '#16a34a', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <CheckCircle2 size={12} color="#16a34a" />
                                <span>Ready for Record Creation (All details verified)</span>
                              </div>
                            ) : isUnique && !isReadyToCreate ? (
                              <div style={{ color: '#b45309', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <AlertTriangle size={12} color="#d97706" />
                                <span>Not Ready: Missing {missingFields.join(', ')}</span>
                              </div>
                            ) : (
                              <span style={{ color: '#64748b' }}>{row.matchDetails}</span>
                            )}
                          </td>

                          {/* 10. Action Column */}
                          <td style={{ textAlign: 'center' }}>
                            {isTrashedMatch ? (
                              <button
                                type="button"
                                className="secondary-button"
                                style={{ color: '#dc2626', borderColor: '#fca5a5', background: '#fef2f2', padding: '4px 8px', fontSize: '11.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                onClick={() => handleConfirmPermanentDelete([row])}
                                title="Permanently delete from database"
                              >
                                <Trash2 size={12} />
                                <span>Delete</span>
                              </button>
                            ) : isActiveLeadMatch && targetLeadId ? (
                              <Link
                                to={`/leads/${targetLeadId}/workflow`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="secondary-button"
                                style={{ color: '#2563eb', borderColor: '#bfdbfe', background: '#eff6ff', padding: '4px 8px', fontSize: '11.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}
                                title="Open Lead Workflow"
                              >
                                <ExternalLink size={12} />
                                <span>Workflow</span>
                              </Link>
                            ) : isUserMatch && targetUserId ? (
                              <button
                                type="button"
                                className="secondary-button"
                                style={{ color: '#7c3aed', borderColor: '#ddd6fe', background: '#f5f3ff', padding: '4px 8px', fontSize: '11.5px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                onClick={() => handleOpenUserProfile(targetUserId, row.matchedUser)}
                                title="View User Profile"
                              >
                                <Eye size={12} />
                                <span>Profile</span>
                              </button>
                            ) : row.status === 'duplicate_sheet' ? (
                              <span style={{ color: '#e11d48', fontSize: '11px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }} title="Duplicate mobile number in Excel sheet">
                                <Copy size={12} /> Duplicate
                              </span>
                            ) : isReadyToCreate ? (
                              <span style={{ color: '#16a34a', fontSize: '11.5px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <CheckCircle2 size={12} /> Ready
                              </span>
                            ) : isUnique && !isReadyToCreate ? (
                              <span style={{ color: '#d97706', fontSize: '11px', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }} title={`Please fill: ${missingFields.join(', ')}`}>
                                <AlertTriangle size={12} /> Fill Details
                              </span>
                            ) : (
                              <span style={{ color: '#94a3b8', fontSize: '11px' }}>—</span>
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

      {/* User Profile Modal */}
      {viewingUser && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(3px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#fff', borderRadius: '16px', maxWidth: '560px', width: '100%', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
            {/* Modal Header */}
            <div style={{ padding: '20px 24px', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: '#ede9fe', color: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '18px' }}>
                  {(viewingUser.name?.[0] || 'U').toUpperCase()}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
                    {viewingUser.name || 'User Profile'}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '3px' }}>
                    <span className="role-badge rank-0" style={{ fontSize: '11px', padding: '1px 7px' }}>
                      {viewingUser.role_name || viewingUser.roleName || (viewingUser.role?.name) || 'User'}
                    </span>
                    {viewingUser.public_id && (
                      <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>
                        ID: {viewingUser.public_id}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingUser(null)}
                style={{ background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px', borderRadius: '4px' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px' }}>
              {userLoading ? (
                <div style={{ padding: '30px', textAlign: 'center', color: '#64748b' }}>
                  <div style={{ display: 'inline-block', width: '24px', height: '24px', border: '2px solid #cbd5e1', borderTopColor: '#7c3aed', borderRadius: '50%', animation: 'spin 1s linear infinite', marginBottom: '8px' }} />
                  <div>Loading user profile...</div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                    <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', fontWeight: 600 }}>Mobile / Phone</span>
                      <strong style={{ fontSize: '13.5px', color: '#0f172a', fontFamily: 'monospace' }}>{viewingUser.phone || '—'}</strong>
                    </div>

                    <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', fontWeight: 600 }}>Email Address</span>
                      <strong style={{ fontSize: '13px', color: '#0f172a' }}>{viewingUser.email || '—'}</strong>
                    </div>

                    <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', fontWeight: 600 }}>Reporting Parent / Manager</span>
                      <strong style={{ fontSize: '13px', color: '#0f172a' }}>{viewingUser.parent_name || viewingUser.parent?.name || 'Top Level (Direct)'}</strong>
                    </div>

                    <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                      <span style={{ fontSize: '11px', color: '#64748b', display: 'block', fontWeight: 600 }}>Account Status</span>
                      <span className={viewingUser.status === 'active' ? 'role-badge rank-4' : 'role-badge'} style={{ fontSize: '11px', display: 'inline-block', marginTop: '2px' }}>
                        {viewingUser.status || 'Active'}
                      </span>
                    </div>

                    {viewingUser.business_details?.firmName && (
                      <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #f1f5f9', gridColumn: 'span 2' }}>
                        <span style={{ fontSize: '11px', color: '#64748b', display: 'block', fontWeight: 600 }}>Firm / Business Name</span>
                        <strong style={{ fontSize: '13px', color: '#0f172a' }}>{viewingUser.business_details.firmName}</strong>
                      </div>
                    )}

                    {viewingUser.created_at && (
                      <div style={{ background: '#f8fafc', padding: '10px 14px', borderRadius: '8px', border: '1px solid #f1f5f9', gridColumn: 'span 2' }}>
                        <span style={{ fontSize: '11px', color: '#64748b', display: 'block', fontWeight: 600 }}>Registered On</span>
                        <span style={{ fontSize: '12.5px', color: '#334155' }}>
                          {new Date(viewingUser.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{ padding: '14px 24px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              {(() => {
                const rCode = viewingUser.role_code || viewingUser.role?.code || viewingUser.roleCode || '';
                const codeUpper = String(rCode).toUpperCase();
                let grp = '';
                if (codeUpper === 'STATE_DISTRIBUTOR' || codeUpper === 'DISTRICT_DISTRIBUTOR') grp = 'stockist';
                else if (codeUpper === 'DEALER') grp = 'dealer';
                else if (codeUpper === 'RM') grp = 'rm';
                else if (codeUpper === 'INSTALLER') grp = 'installer';
                else if (codeUpper === 'BANKER' || codeUpper === 'LOAN_PERSON') grp = 'loan-person';
                else if (codeUpper === 'CLIENT') grp = 'client';
                else if (codeUpper === 'EMPLOYEE') grp = 'employee';

                const searchVal = encodeURIComponent(viewingUser.phone || viewingUser.name || '');
                const targetPath = grp ? `/users?group=${grp}&search=${searchVal}` : `/users?search=${searchVal}`;

                return (
                  <Link
                    to={targetPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="secondary-button"
                    style={{ fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px', textDecoration: 'none' }}
                  >
                    <span>Open in {grp ? `${grp.charAt(0).toUpperCase() + grp.slice(1)} Page` : 'Users Page'}</span>
                    <ExternalLink size={12} />
                  </Link>
                );
              })()}
              <button
                type="button"
                className="primary-button"
                style={{ background: '#7c3aed', borderColor: '#6d28d9' }}
                onClick={() => setViewingUser(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Confirmation Modal */}
      {deleteModalOpen && pendingDeleteRows.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(3px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#fff', borderRadius: '14px', maxWidth: '520px', width: '100%', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden', border: '1px solid #e2e8f0' }}>
            {/* Modal Header */}
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #fecaca', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#fef2f2' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Trash2 size={18} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#991b1b' }}>Permanently Delete Trashed Record(s)?</h3>
                  <p style={{ margin: 0, fontSize: '12px', color: '#b91c1c' }}>This action is permanent and cannot be undone.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isDeleting && setDeleteModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#991b1b', cursor: 'pointer', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px' }}>
              <p style={{ fontSize: '13.5px', color: '#334155', marginBottom: '14px', lineHeight: 1.5 }}>
                You are about to permanently remove <strong>{pendingDeleteRows.length}</strong> trashed record(s) from the database.
              </p>

              <div style={{ maxHeight: '160px', overflowY: 'auto', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '10px 14px', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
                {pendingDeleteRows.map((r, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: i < pendingDeleteRows.length - 1 ? '1px solid #e2e8f0' : 'none', paddingBottom: '4px' }}>
                    <span><strong>{r.phone || r.rawMobile}</strong> - {r.clientName || 'Lead'}</span>
                    <span style={{ color: '#dc2626', fontWeight: 600 }}>{r.matchDetails?.split('·')[0] || 'Trashed'}</span>
                  </div>
                ))}
              </div>

              <div style={{ padding: '10px 14px', background: '#fffbeb', border: '1px solid #fef3c7', borderRadius: '8px', fontSize: '12px', color: '#92400e', display: 'flex', gap: '8px' }}>
                <AlertCircle size={16} color="#d97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>All associated workflow history, documents, payments, and client accounts will be wiped. These mobile numbers will immediately become <strong>Unique / New</strong>!</span>
              </div>

              {deleteError && (
                <div style={{ marginTop: '12px', padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', fontSize: '12px', color: '#b91c1c' }}>
                  {deleteError}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{ padding: '14px 20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="secondary-button"
                disabled={isDeleting}
                onClick={() => setDeleteModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                style={{ background: '#dc2626', borderColor: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                disabled={isDeleting}
                onClick={executePermanentDelete}
              >
                <Trash2 size={14} />
                <span>{isDeleting ? 'Deleting Permanently...' : 'Yes, Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Ready Leads Confirmation Modal */}
      {createModalOpen && readyRecordsToCreate.length > 0 && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(3px)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#fff', borderRadius: '14px', maxWidth: '660px', width: '100%', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', overflow: 'hidden', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', maxHeight: '90vh' }}>
            {/* Modal Header */}
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#f0fdf4' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <UserPlus size={20} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#166534' }}>
                    Create {readyRecordsToCreate.length} Lead(s) in Database
                  </h3>
                  <p style={{ margin: 0, fontSize: '12px', color: '#15803d' }}>
                    Generate Leads & Client User Accounts for all verified ready records.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isCreatingLeads && setCreateModalOpen(false)}
                style={{ background: 'none', border: 'none', color: '#166534', cursor: 'pointer', padding: '4px' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {/* Login Credentials Notice */}
              <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', color: '#1e293b', fontWeight: 700, fontSize: '13px' }}>
                  <Key size={16} color="#2563eb" />
                  <span>Default User Account Login Credentials</span>
                </div>
                <p style={{ fontSize: '12.5px', color: '#475569', margin: '0 0 10px 0', lineHeight: 1.4 }}>
                  For every new lead, a <strong>Client User Account</strong> will be created so they can access their portal:
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                  <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 10px' }}>
                    <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Username</div>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>Mobile Number</div>
                  </div>
                  <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 10px' }}>
                    <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Default Password</div>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#2563eb', fontFamily: 'monospace' }}>12345678</div>
                  </div>
                  <div style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '8px 10px' }}>
                    <div style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>User Role</div>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#16a34a' }}>CLIENT</div>
                  </div>
                </div>
              </div>

              {/* Lead Field Mapping Details */}
              <div style={{ background: '#f0fdf4', border: '1px solid #dcfce7', borderRadius: '8px', padding: '10px 14px', fontSize: '12px', color: '#166534', display: 'flex', gap: '8px' }}>
                <CheckCircle2 size={16} color="#16a34a" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  Leads will be initialized in <strong>Pending Approval</strong> status with matched Consumer #, Registration #, State ID, District ID, and linked Client Account.
                </span>
              </div>

              {/* Ready Leads Preview List */}
              <div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Ready Leads Preview ({readyRecordsToCreate.length}):</span>
                  <span>All fields valid</span>
                </div>
                <div style={{ maxHeight: '170px', overflowY: 'auto', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', fontSize: '12px' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead style={{ background: '#f8fafc', position: 'sticky', top: 0, borderBottom: '1px solid #e2e8f0' }}>
                      <tr>
                        <th style={{ padding: '6px 8px', textAlign: 'left', fontSize: '11px', color: '#64748b' }}>#</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left', fontSize: '11px', color: '#64748b' }}>Mobile</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left', fontSize: '11px', color: '#64748b' }}>Name</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left', fontSize: '11px', color: '#64748b' }}>Consumer #</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left', fontSize: '11px', color: '#64748b' }}>Reg #</th>
                        <th style={{ padding: '6px 8px', textAlign: 'left', fontSize: '11px', color: '#64748b' }}>State / Dist</th>
                      </tr>
                    </thead>
                    <tbody>
                      {readyRecordsToCreate.map((r, i) => (
                        <tr key={r._uid || i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '6px 8px', color: '#94a3b8' }}>{i + 1}</td>
                          <td style={{ padding: '6px 8px', fontWeight: 600, color: '#0f172a', fontFamily: 'monospace' }}>{r.phone || r.rawMobile}</td>
                          <td style={{ padding: '6px 8px', color: '#334155' }}>{r.clientName || 'Lead'}</td>
                          <td style={{ padding: '6px 8px', fontFamily: 'monospace', color: '#2563eb' }}>{r.consumerNumber}</td>
                          <td style={{ padding: '6px 8px', fontFamily: 'monospace', color: '#7c3aed' }}>{r.consumerRegistrationNumber || r.applicationNumber}</td>
                          <td style={{ padding: '6px 8px', color: '#64748b', fontSize: '11px' }}>{r.state || '—'} / {r.district || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {createError && (
                <div style={{ padding: '10px 14px', background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', fontSize: '12px', color: '#b91c1c' }}>
                  {createError}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{ padding: '14px 20px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="secondary-button"
                disabled={isCreatingLeads}
                onClick={() => setCreateModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="primary-button"
                style={{ background: '#16a34a', borderColor: '#15803d', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                disabled={isCreatingLeads}
                onClick={executeCreateLeads}
              >
                <UserPlus size={15} />
                <span>{isCreatingLeads ? 'Creating Leads & Accounts...' : `Confirm & Create ${readyRecordsToCreate.length} Leads`}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
