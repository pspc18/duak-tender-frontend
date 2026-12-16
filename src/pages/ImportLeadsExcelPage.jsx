import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  RotateCcw,
  Search,
  UploadCloud,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import { api, getAccessToken } from '../api/client';
import ParentSelect from '../components/ParentSelect';

// ---------- compressed POST (live nginx rejects bodies > 1 MB) ----------
const API_URL = import.meta.env.VITE_API_URL || '/api';
async function gzipJson(obj) {
  if (typeof CompressionStream === 'undefined') return null;
  const stream = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Response(stream).blob();
}
async function postJson(path, body) {
  const gz = await gzipJson(body).catch(() => null);
  if (!gz) return api(path, { method: 'POST', body });
  const send = () => {
    const token = getAccessToken();
    return fetch(`${API_URL}${path}`, {
      method: 'POST', credentials: 'include', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: gz,
    });
  };
  let response = await send();
  if (response.status === 401) {
    await api('/navigation').catch(() => {}); // refreshes the access token
    response = await send();
  }
  if (response.status === 413) throw new Error('File is too large for the server upload limit. Split the Excel into smaller files.');
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
  return data;
}

// ---------- batching: every request stays small & fast whatever the file size ----------
const MATCH_CHUNK = 20000;  // consumer numbers per match request (~60 KB gzip)
const PREVIEW_CHUNK = 2000; // rows per preview request
const APPLY_CHUNK = 500;    // rows per save request (well under the 60 s proxy timeout)
const cleanNo = (v) => String(v ?? '').trim().replace(/^['"`]+|['"`]+$/g, '').replace(/\s+/g, '').toUpperCase();
const normName = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const chunkArr = (arr, size) => { const out = []; for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size)); return out; };
const sumInto = (target, src) => {
  for (const [k, v] of Object.entries(src || {})) {
    if (typeof v === 'number') target[k] = (target[k] || 0) + v;
    else if (v && typeof v === 'object' && !Array.isArray(v)) target[k] = sumInto(target[k] || {}, v);
  }
  return target;
};
// Same Circle/Division/Feeder can appear in several batches → merge and add up lead counts
const mergeNodes = (nodes, keyOf) => {
  const map = new Map();
  for (const n of nodes) {
    const k = keyOf(n); const cur = map.get(k);
    if (!cur) map.set(k, { ...n });
    else {
      cur.leadCount = (cur.leadCount || 0) + (n.leadCount || 0);
      if (n.status === 'existing' && cur.status !== 'existing') Object.assign(cur, { status: 'existing', userId: n.userId, existingName: n.existingName });
    }
  }
  return [...map.values()];
};
// First row of a Consumer Number wins; repeats are reported as duplicates (checked across the whole file)
const dedupeByConsumer = (rows) => {
  const seen = new Map(); const unique = []; const dups = [];
  for (const r of rows) {
    const k = cleanNo(r.consumerNo);
    if (k && seen.has(k)) dups.push({ row: r, firstRow: seen.get(k) });
    else { if (k) seen.set(k, r.rowNumber); unique.push(r); }
  }
  return { unique, dups };
};

// ---------- Excel parsing (runs in the browser, real-time) ----------
const normHeader = (h) => String(h ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');

const MASTER_FIELDS = [
  { key: 'consumerNo', label: 'Consumer Number', required: true, aliases: ['consumernumber', 'consumerno', 'kno', 'knumber', 'canumber'] },
  { key: 'applicationNumber', label: 'Application Number', aliases: ['applicationnumber', 'applicationno'] },
  { key: 'discomName', label: 'Discom Name', aliases: ['discomname', 'discom'] },
  { key: 'circle', label: 'Circle Name', aliases: ['circlename', 'circle'] },
  { key: 'division', label: 'Division Name', aliases: ['divisionname', 'division'] },
  { key: 'subDivision', label: 'Sub Division Name', aliases: ['subdivisionname', 'subdivision', 'subdivisionname'] },
  { key: 'feederName', label: 'Feeder Name', aliases: ['feedername', 'feeder'] },
  { key: 'consumerName', label: 'Consumer Name', aliases: ['consumername', 'name', 'clientname'] },
  { key: 'fatherName', label: 'Father Name', aliases: ['fathername', 'fathersname', 'fatherhusbandname', 'so', 'sonof'] },
  { key: 'mobile', label: 'Mobile No.', aliases: ['mobileno', 'mobile', 'mobilenumber', 'mobilenoofconsumer', 'phone', 'phoneno'] },
  { key: 'capacity', label: 'Proposed Capacity (kWp)', aliases: ['proposedcapacitykwp', 'proposedpvcapacitykwp', 'proposedcapacity', 'capacity', 'capacitykwp'] },
  { key: 'sanctionedLoad', label: 'Sanctioned Load', aliases: ['sanctionedload', 'sanctionload', 'sanctionloadkwp', 'sanctionedloadinkw', 'sanctionedloadkw', 'connectedload'] },
  { key: 'status', label: 'Status', aliases: ['status', 'statusonpmportal', 'currentstatus', 'currentstatusofapplication'] },
  { key: 'submittedOn', label: 'Submitted On', aliases: ['submittedon', 'submitteddate', 'applicationsubmitteddate'] },
];

const SMART_METER_FIELDS = [
  { key: 'consumerNo', label: 'Consumer Number', required: true, aliases: ['consumernumber', 'consumerno', 'kno'] },
  { key: 'feederName', label: 'Feeder Name', aliases: ['feedername', 'feeder'] },
  { key: 'consumerName', label: 'Consumer Name', aliases: ['consumername', 'name'] },
  { key: 'fatherName', label: 'Father Name', aliases: ['fathername', 'fathersname', 'fatherhusbandname', 'so', 'sonof'] },
  { key: 'mobile', label: 'Mobile Number', aliases: ['mobilenumber', 'mobileno', 'mobile', 'phone'] },
  { key: 'address', label: 'Address', aliases: ['address'] },
  { key: 'newMeterNo', label: 'New Meterno', aliases: ['newmeterno', 'newmeternumber', 'meterno'] },
  { key: 'sanctionedLoad', label: 'Sanctioned Load', aliases: ['sanctionedload', 'sanctionload', 'sanctionedloadinkw', 'sanctionedloadkw', 'connectedload'] },
  { key: 'latitude', label: 'latitude', aliases: ['latitude', 'lat'] },
  { key: 'longitude', label: 'longitude', aliases: ['longitude', 'lng', 'long'] },
];

const cellValue = (v) => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'number') return Number.isInteger(v) && Math.abs(v) >= 1e9 ? String(v) : v;
  return typeof v === 'string' ? v.trim() : v;
};

async function parseExcel(file, fields) {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const matrix = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, raw: true, defval: '' });

  // Find the header row (first row that contains the Consumer Number column)
  const consumerAliases = fields[0].aliases;
  let headerIdx = matrix.slice(0, 15).findIndex((row) => (row || []).some((c) => consumerAliases.includes(normHeader(c))));
  if (headerIdx < 0) headerIdx = 0;
  const header = (matrix[headerIdx] || []).map((h) => String(h ?? '').trim());
  const normalized = header.map(normHeader);

  const columnIndex = {};
  for (const f of fields) {
    const idx = normalized.findIndex((h) => f.aliases.includes(h));
    if (idx >= 0) columnIndex[f.key] = idx;
  }
  const missingRequired = fields.filter((f) => f.required && columnIndex[f.key] === undefined).map((f) => f.label);

  const rows = [];
  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const raw = matrix[i] || [];
    if (!raw.some((c) => String(c ?? '').trim() !== '')) continue;
    const row = { rowNumber: i + 1 };
    for (const f of fields) row[f.key] = columnIndex[f.key] !== undefined ? cellValue(raw[columnIndex[f.key]]) : '';
    rows.push(row);
  }
  return { fileName: file.name, sheetName, header, columnIndex, missingRequired, rows };
}

// ---------- small UI pieces ----------
const ACTION_META = {
  create: { label: 'New – will import', color: '#166534', bg: '#dcfce7', border: '#bbf7d0' },
  update: { label: 'Matched – will update', color: '#1d4ed8', bg: '#eff6ff', border: '#bfdbfe' },
  unchanged: { label: 'Matched – no change', color: '#334155', bg: '#f1f5f9', border: '#e2e8f0' },
  existing: { label: 'Trashed – skip', color: '#92400e', bg: '#fef3c7', border: '#fde68a' },
  duplicate: { label: 'Duplicate in file – skip', color: '#6b21a8', bg: '#f3e8ff', border: '#e9d5ff' },
  invalid: { label: 'Invalid – skip', color: '#991b1b', bg: '#fee2e2', border: '#fecaca' },
};

const Badge = ({ children, color = '#334155', bg = '#f1f5f9', border = '#e2e8f0', title }) => (
  <span title={title} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 600, color, background: bg, border: `1px solid ${border}`, whiteSpace: 'nowrap' }}>
    {children}
  </span>
);

const HierCell = ({ name, status }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
    <span>{name || '—'}</span>
    {name && status === 'new' && <Badge color="#1d4ed8" bg="#dbeafe" border="#bfdbfe" title="User will be created">New user</Badge>}
  </span>
);

const Stat = ({ label, value, tone = '#0f172a', active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    style={{ textAlign: 'left', background: active ? '#eff6ff' : '#fff', border: `1px solid ${active ? '#93c5fd' : '#e2e8f0'}`, borderRadius: 8, padding: '10px 14px', cursor: onClick ? 'pointer' : 'default', minWidth: 130 }}
  >
    <div style={{ fontSize: 11.5, color: '#64748b', fontWeight: 600 }}>{label}</div>
    <div style={{ fontSize: 22, fontWeight: 700, color: tone, marginTop: 2 }}>{value}</div>
  </button>
);

const th = { textAlign: 'left', padding: '8px 10px', fontSize: 11.5, fontWeight: 700, color: '#475569', background: '#f8fafc', borderBottom: '1px solid #e2e8f0', position: 'sticky', top: 0, whiteSpace: 'nowrap' };
const td = { padding: '7px 10px', fontSize: 12.5, color: '#1e293b', borderBottom: '1px solid #f1f5f9', verticalAlign: 'top' };

function UploadCard({
  title, subtitle, icon: Icon, parsed, parsing, error, onFile, onReset, badge,
  requireSubDivision = false, subDivisions = [], subDivisionsLoading = false, subDivisionId = '', onSubDivisionChange,
}) {
  const inputRef = useRef(null);
  const [drag, setDrag] = useState(false);
  const disabled = requireSubDivision && (!subDivisionId || subDivisionsLoading);
  const selectedSd = requireSubDivision ? subDivisions.find((s) => String(s.id) === String(subDivisionId)) : null;
  return (
    <div className="panel" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 36, height: 36, borderRadius: 8, background: '#eff6ff', color: '#2563eb', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={18} /></span>
          <div>
            <div style={{ fontWeight: 700, color: '#0f172a' }}>{title}</div>
            <div style={{ fontSize: 12, color: '#64748b' }}>{subtitle}</div>
          </div>
        </div>
        {badge}
      </div>

      {requireSubDivision && (
        <div>
          <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
            Select Sub Division (Required) <span style={{ color: '#dc2626' }}>*</span>
          </label>
          <ParentSelect
            parents={subDivisions}
            value={subDivisionId}
            onChange={(val) => onSubDivisionChange(val ? String(val) : '')}
            disabled={subDivisionsLoading || !subDivisions.length}
            placeholder={
              subDivisionsLoading
                ? 'Loading Sub Divisions…'
                : subDivisions.length
                  ? 'Search & select Sub Division…'
                  : 'No Sub Division found (create one first)'
            }
            selectStyle={{
              borderColor: subDivisionId ? '#cbd5e1' : '#f59e0b',
            }}
          />
          {selectedSd && (
            <div style={{ fontSize: 11.5, color: '#475569', marginTop: 4 }}>
              Auto-detected hierarchy: <strong>{selectedSd.chainLabel}</strong> → Feeder (from Excel)
            </div>
          )}
          {!subDivisionsLoading && !subDivisions.length && (
            <div style={{ fontSize: 11.5, color: '#b45309', marginTop: 4 }}>
              No Sub Division user found. Create a Sub Division in User Management first, then upload Excel.
            </div>
          )}
        </div>
      )}

      <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: 'none' }} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
      {!parsed ? (
        <div
          onClick={() => { if (!disabled) inputRef.current?.click(); }}
          onDragOver={(e) => { e.preventDefault(); if (!disabled) setDrag(true); }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => { e.preventDefault(); setDrag(false); if (!disabled) onFile(e.dataTransfer.files?.[0]); }}
          style={{
            border: `2px dashed ${drag ? '#3b82f6' : '#cbd5e1'}`,
            background: disabled ? '#f1f5f9' : drag ? '#eff6ff' : '#f8fafc',
            borderRadius: 10, padding: '26px 16px', textAlign: 'center',
            cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.65 : 1,
          }}
        >
          {parsing ? <Loader2 size={26} className="spin" style={{ color: '#2563eb' }} /> : <UploadCloud size={26} style={{ color: '#64748b' }} />}
          <div style={{ fontWeight: 600, marginTop: 6, color: '#0f172a' }}>
            {parsing ? 'Reading Excel…' : disabled ? 'Select a Sub Division above first' : 'Click or drop Excel file here'}
          </div>
          <div style={{ fontSize: 12, color: '#64748b' }}>.xlsx / .xls / .csv</div>
        </div>
      ) : (
        <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#f8fafc' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <FileSpreadsheet size={18} style={{ color: '#16a34a', flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{parsed.fileName}</div>
                <div style={{ fontSize: 12, color: '#64748b' }}>Sheet “{parsed.sheetName}” · {parsed.rows.length.toLocaleString()} data rows · {Object.keys(parsed.columnIndex).length} columns detected</div>
              </div>
            </div>
            <button type="button" className="secondary-button" onClick={onReset} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><RotateCcw size={14} /> Change</button>
          </div>
          {parsed.missingRequired.length > 0 && (
            <div style={{ marginTop: 10, color: '#991b1b', fontSize: 12.5, display: 'flex', gap: 6 }}><AlertCircle size={15} /> Required column(s) not found: {parsed.missingRequired.join(', ')}</div>
          )}
        </div>
      )}
      {error && <div style={{ color: '#991b1b', fontSize: 12.5, display: 'flex', gap: 6 }}><AlertCircle size={15} /> {error}</div>}
    </div>
  );
}

const PAGE_SIZE = 50;

const SMART_ACTION_META = {
  update: { label: 'Matched – data will update', color: '#166534', bg: '#dcfce7', border: '#bbf7d0' },
  unchanged: { label: 'Matched – already up to date', color: '#334155', bg: '#f1f5f9', border: '#e2e8f0' },
  notFound: { label: 'Not in leads – skip', color: '#92400e', bg: '#fef3c7', border: '#fde68a' },
  duplicate: { label: 'Duplicate in file – skip', color: '#6b21a8', bg: '#f3e8ff', border: '#e9d5ff' },
  invalid: { label: 'Invalid – skip', color: '#991b1b', bg: '#fee2e2', border: '#fecaca' },
};

function CreatedUsersTable({ users }) {
  if (!users?.length) return null;
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>New users created (default password {users[0].password})</div>
      <div style={{ overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr>{['Role', 'Name', 'Parent', 'Username', 'Mobile (placeholder)', 'Email'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>{users.map((u) => (
            <tr key={u.id}><td style={td}>{u.level}</td><td style={td}>{u.name}</td><td style={td}>{u.parentName}</td><td style={td}>{u.username}</td><td style={td}>{u.phone}</td><td style={td}>{u.email}</td></tr>
          ))}</tbody>
        </table>
      </div>
      <div style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>Mobile numbers / emails are auto-generated placeholders – update them from User Management.</div>
    </div>
  );
}

function SmartMeterPanel({ parsed, preview, loading, submitting, result, onSubmit, onReset, progressText }) {
  const [filter, setFilter] = useState('update');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [confirming, setConfirming] = useState(false);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (preview?.items || []).filter((it) => {
      if (filter !== 'all' && it.action !== filter) return false;
      if (!q) return true;
      return [it.consumerNo, it.consumerName, it.fatherName, it.phone, it.feederName, it.newMeterNo, it.sanctionedLoad].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [preview, filter, query]);
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const pageItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const s = preview?.summary;
  const pick = (f) => () => { setFilter(f); setPage(1); };

  if (result) {
    return (
      <div className="panel" style={{ padding: 18, marginBottom: 18, borderLeft: '4px solid #16a34a' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#166534', fontSize: 15 }}><CheckCircle2 size={18} /> Smart Meter: {result.message}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
          <Stat label="Leads updated" value={result.updatedLeads ?? 0} tone="#166534" />
          <Stat label="Assigned to Feeder" value={result.feederAssigned ?? 0} tone="#1d4ed8" />
          <Stat label="Feeder users created" value={result.createdUsers?.length ?? 0} tone="#1d4ed8" />
          {(result.reparentedUsers?.length ?? 0) > 0 && (
            <Stat label="Feeder parents updated" value={result.reparentedUsers.length} tone="#0369a1" />
          )}
          <Stat label="Not in leads – skipped" value={result.summary?.notFound ?? 0} tone="#92400e" />
          <Stat label="Already up to date" value={result.summary?.unchanged ?? 0} />
        </div>
        <CreatedUsersTable users={result.createdUsers} />
        <div style={{ marginTop: 14 }}><button type="button" className="secondary-button" onClick={onReset}>Upload another Smart Meter file</button></div>
      </div>
    );
  }
  if (loading) {
    return <div className="panel" style={{ padding: 18, marginBottom: 18, display: 'flex', alignItems: 'center', gap: 8 }}><Loader2 size={16} className="spin" /> Matching {parsed?.rows.length.toLocaleString()} Smart Meter rows with leads… {progressText}</div>;
  }
  if (!preview) return null;

  const newFeeders = (preview.feeders || []).filter((f) => f.status === 'new');
  const reparentedFeeders = (preview.feeders || []).filter((f) => f.needsReparent);
  return (
    <div className="panel" style={{ padding: 18, marginBottom: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Smart Meter Data – Preview</div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {!confirming ? (
            <button type="button" className="primary-button" disabled={!s?.toUpdate || submitting} onClick={() => setConfirming(true)}>
              Submit &amp; Update {s?.toUpdate?.toLocaleString() || 0} lead(s)
            </button>
          ) : (
            <>
              <span style={{ fontSize: 12.5, color: '#334155' }}>Update {s.toUpdate} leads{newFeeders.length ? ` and create ${newFeeders.length} Feeder user(s)` : ''}?</span>
              <button type="button" className="secondary-button" disabled={submitting} onClick={() => setConfirming(false)}>Cancel</button>
              <button type="button" className="primary-button" disabled={submitting} onClick={async () => { await onSubmit(); setConfirming(false); }} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {submitting && <Loader2 size={14} className="spin" />} {submitting ? (progressText || 'Updating…') : 'Yes, update'}
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
        <Stat label="Total rows" value={s.total} active={filter === 'all'} onClick={pick('all')} />
        <Stat label="Matched – will update" value={s.toUpdate} tone="#166534" active={filter === 'update'} onClick={pick('update')} />
        <Stat label="Matched – no change" value={s.unchanged} active={filter === 'unchanged'} onClick={pick('unchanged')} />
        <Stat label="Not in leads – skip" value={s.notFound} tone="#92400e" active={filter === 'notFound'} onClick={pick('notFound')} />
        <Stat label="Duplicate in file" value={s.duplicate} tone="#6b21a8" active={filter === 'duplicate'} onClick={pick('duplicate')} />
        <Stat label="Invalid" value={s.invalid} tone="#991b1b" active={filter === 'invalid'} onClick={pick('invalid')} />
      </div>

      {preview.feeders?.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
            <Users size={15} /> Feeder (Supervisor) users
            {newFeeders.length > 0
              ? <Badge color="#1d4ed8" bg="#dbeafe" border="#bfdbfe">{newFeeders.length} Feeder user(s) will be created</Badge>
              : <Badge color="#166534" bg="#dcfce7" border="#bbf7d0">All matched with existing Feeder users</Badge>}
            {reparentedFeeders.length > 0 && (
              <Badge color="#0369a1" bg="#e0f2fe" border="#bae6fd">{reparentedFeeders.length} Feeder parent(s) will update to {preview.selectedSubDivision?.name || 'selected Sub Division'}</Badge>
            )}
          </div>
          <div style={{ maxHeight: 240, overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{['Feeder in Excel', 'Matched user', 'Matched leads'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>{preview.feeders.map((f) => (
                <tr key={f.name}>
                  <td style={td}>{f.name}</td>
                  <td style={td}>
                    {f.status === 'existing' ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <span>{f.existingName} <span style={{ color: '#94a3b8' }}>({f.uniqueId || `#${f.userId}`})</span></span>
                        {f.needsReparent && <Badge color="#0369a1" bg="#e0f2fe" border="#bae6fd">Parent → {preview.selectedSubDivision?.name}</Badge>}
                      </span>
                    ) : <Badge color="#1d4ed8" bg="#dbeafe" border="#bfdbfe">Will be created under {preview.selectedSubDivision?.name || 'Sub Division'}</Badge>}
                  </td>
                  <td style={td}>{f.leadCount}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 8 }}>
        <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 360 }}>
          <Search size={14} style={{ position: 'absolute', left: 9, top: 9, color: '#94a3b8' }} />
          <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search consumer no, name, mobile, feeder…" style={{ width: '100%', padding: '7px 10px 7px 28px', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: 12.5 }} />
        </div>
        <span style={{ fontSize: 12, color: '#64748b' }}>{items.length.toLocaleString()} row(s)</span>
      </div>
      <div style={{ maxHeight: 520, overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead><tr>{['Row', 'Consumer No.', 'Matched Lead (DB)', 'Result', 'Will update', 'Feeder', 'Father Name', 'Mobile', 'New Meter No.', 'Sanctioned Load'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
          <tbody>
            {pageItems.map((it) => {
              const meta = SMART_ACTION_META[it.action] || SMART_ACTION_META.invalid;
              return (
                <tr key={it.rowNumber}>
                  <td style={td}>{it.rowNumber}</td>
                  <td style={{ ...td, fontFamily: 'monospace' }}>{it.consumerNo || '—'}</td>
                  <td style={td}>{it.leadId
                    ? <a href={`/leads/${it.leadId}/workflow`} target="_blank" rel="noreferrer">#{it.leadId} {it.leadName}</a>
                    : <span style={{ color: '#94a3b8' }}>—</span>}</td>
                  <td style={td}>
                    <Badge color={meta.color} bg={meta.bg} border={meta.border}>{['update', 'unchanged'].includes(it.action) ? <CheckCircle2 size={11} /> : <XCircle size={11} />}{meta.label}</Badge>
                    {it.reason && it.action !== 'unchanged' && <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>{it.reason}</div>}
                  </td>
                  <td style={td}>
                    {it.updateFields?.length
                      ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{it.updateFields.map((f) => <Badge key={f} color="#1d4ed8" bg="#eff6ff" border="#bfdbfe">{f}</Badge>)}</div>
                      : <span style={{ color: '#94a3b8' }}>—</span>}
                  </td>
                  <td style={td}><HierCell name={it.feederName} status={it.feederStatus} /></td>
                  <td style={td}>{it.fatherName || '—'}</td>
                  <td style={td}>{it.phone || '—'}</td>
                  <td style={td}>{it.newMeterNo || '—'}</td>
                  <td style={td}>{it.sanctionedLoad || '—'}</td>
                </tr>
              );
            })}
            {!pageItems.length && <tr><td style={{ ...td, textAlign: 'center', color: '#94a3b8' }} colSpan={10}>No rows</td></tr>}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 12.5 }}>
          <button type="button" className="secondary-button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
          <span>Page {page} / {totalPages}</span>
          <button type="button" className="secondary-button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}

export default function ImportLeadsExcelPage() {
  const [subDivisions, setSubDivisions] = useState([]);
  const [subDivisionsLoading, setSubDivisionsLoading] = useState(true);
  const [smartSubDivisionId, setSmartSubDivisionId] = useState('');

  useEffect(() => {
    let active = true;
    setSubDivisionsLoading(true);
    api('/leads/import-excel/sub-divisions')
      .then((res) => { if (active) setSubDivisions(res.subDivisions || []); })
      .catch(() => { if (active) setSubDivisions([]); })
      .finally(() => { if (active) setSubDivisionsLoading(false); });
    return () => { active = false; };
  }, []);

  const [master, setMaster] = useState(null);
  const [masterParsing, setMasterParsing] = useState(false);
  const [masterError, setMasterError] = useState('');
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState(null);

  const [smart, setSmart] = useState(null);
  const [smartParsing, setSmartParsing] = useState(false);
  const [smartError, setSmartError] = useState('');
  const [smartPreview, setSmartPreview] = useState(null);
  const [smartLoading, setSmartLoading] = useState(false);
  const [smartSubmitting, setSmartSubmitting] = useState(false);
  const [smartResult, setSmartResult] = useState(null);
  const [smartMatchedRows, setSmartMatchedRows] = useState([]);

  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const resetMaster = () => { setMaster(null); setPreview(null); setResult(null); setMasterError(''); setConfirming(false); setFilter('all'); setQuery(''); setPage(1); };

  const [masterProgress, setMasterProgress] = useState('');
  const [smartProgress, setSmartProgress] = useState('');

  const runPreview = async (parsed) => {
    setPreviewLoading(true); setMasterError('');
    try {
      const { unique, dups } = dedupeByConsumer(parsed.rows);
      const parts = chunkArr(unique, PREVIEW_CHUNK);
      const merged = { summary: {}, hierarchy: [], items: [] };
      for (let i = 0; i < parts.length; i++) {
        setMasterProgress(parts.length > 1 ? `Checking batch ${i + 1} of ${parts.length}…` : '');
        const data = await postJson('/leads/import-excel/master/preview', {
          fileName: parsed.fileName, rows: parts[i],
        });
        sumInto(merged.summary, data.summary);
        merged.hierarchy.push(...(data.hierarchy || []));
        merged.items.push(...(data.items || []));
      }
      merged.hierarchy = mergeNodes(merged.hierarchy, (n) => `${n.level}|${normName(n.name)}`);
      merged.items.push(...dups.map(({ row, firstRow }) => ({
        rowNumber: row.rowNumber, action: 'duplicate', reason: `Repeated in file (row ${firstRow})`, warnings: [],
        consumerNo: cleanNo(row.consumerNo), applicationNumber: row.applicationNumber, name: row.consumerName, fatherName: row.fatherName,
        phone: String(row.mobile || ''), circle: row.circle, division: row.division, subDivision: row.subDivision,
        feederName: row.feederName, capacity: row.capacity, sanctionedLoad: row.sanctionedLoad,
        status: row.status, submittedOn: row.submittedOn, updateFields: [],
      })));
      merged.items.sort((x, y) => x.rowNumber - y.rowNumber);
      merged.summary.total = parsed.rows.length;
      merged.summary.duplicate = (merged.summary.duplicate || 0) + dups.length;
      merged.summary.newUsers = {
        circle: merged.hierarchy.filter((n) => n.level === 'circle' && n.status === 'new').length,
        division: merged.hierarchy.filter((n) => n.level === 'division' && n.status === 'new').length,
        subDivision: merged.hierarchy.filter((n) => n.level === 'subDivision' && n.status === 'new').length,
        feeder: merged.hierarchy.filter((n) => n.level === 'feeder' && n.status === 'new').length,
      };
      merged.summary.newFeeders = merged.summary.newUsers.feeder;
      merged.summary.reparentedFeeders = merged.hierarchy.filter((n) => n.level === 'feeder' && n.needsReparent).length;
      setPreview(merged);
    } catch (e) {
      setMasterError(e.message || 'Could not check data against the database');
    } finally { setPreviewLoading(false); setMasterProgress(''); }
  };

  const handleMasterFile = async (file) => {
    if (!file) return;
    resetMaster(); setMasterParsing(true);
    try {
      const parsed = await parseExcel(file, MASTER_FIELDS);
      setMaster(parsed);
      if (!parsed.rows.length) setMasterError('No data rows found in this file');
      else if (!parsed.missingRequired.length) await runPreview(parsed);
    } catch (e) {
      setMasterError(`Could not read Excel: ${e.message}`);
    } finally { setMasterParsing(false); }
  };

  const resetSmart = () => { setSmart(null); setSmartError(''); setSmartPreview(null); setSmartResult(null); setSmartMatchedRows([]); };

  const handleSmartFile = async (file) => {
    if (!file) return;
    if (!smartSubDivisionId) { setSmartError('Please select a Sub Division first'); return; }
    resetSmart(); setSmartParsing(true);
    try {
      const parsed = await parseExcel(file, SMART_METER_FIELDS);
      setSmart(parsed);
      if (!parsed.rows.length) setSmartError('No data rows found in this file');
      else if (!parsed.missingRequired.length) {
        setSmartLoading(true);
        try {
          // 1) only Consumer Numbers go to the server; 2) full data only for rows that exist in leads
          const allNos = [...new Set(parsed.rows.map((r) => cleanNo(r.consumerNo)).filter(Boolean))];
          const matchedSet = new Set();
          const numParts = chunkArr(allNos, MATCH_CHUNK);
          for (let i = 0; i < numParts.length; i++) {
            setSmartProgress(numParts.length > 1 ? `Matching batch ${i + 1} of ${numParts.length}…` : '');
            const match = await postJson('/leads/import-excel/smart-meter/match', { consumerNos: numParts[i] });
            (match.matched || []).forEach((k) => matchedSet.add(k));
          }
          const { unique, dups } = dedupeByConsumer(parsed.rows);
          const matchedRows = unique.filter((r) => matchedSet.has(cleanNo(r.consumerNo)));
          const localItems = unique.filter((r) => !matchedSet.has(cleanNo(r.consumerNo))).map((r) => ({
            rowNumber: r.rowNumber,
            action: cleanNo(r.consumerNo) ? 'notFound' : 'invalid',
            reason: cleanNo(r.consumerNo) ? 'Consumer Number not found in leads' : 'Consumer Number missing',
            consumerNo: cleanNo(r.consumerNo), feederName: String(r.feederName || '').trim().toUpperCase(), consumerName: r.consumerName,
            phone: String(r.mobile || ''), newMeterNo: r.newMeterNo, updateFields: [],
          }));
          localItems.push(...dups.map(({ row, firstRow }) => ({
            rowNumber: row.rowNumber, action: 'duplicate', reason: `Repeated in file (row ${firstRow})`,
            consumerNo: cleanNo(row.consumerNo), feederName: String(row.feederName || '').trim().toUpperCase(), consumerName: row.consumerName,
            phone: String(row.mobile || ''), newMeterNo: row.newMeterNo, updateFields: [],
          })));

          const merged = { summary: { toUpdate: 0, unchanged: 0, duplicate: 0, invalid: 0, feederAssignments: 0, newFeeders: 0, reparentedFeeders: 0 }, feeders: [], items: [], selectedSubDivision: null };
          const parts = chunkArr(matchedRows, PREVIEW_CHUNK);
          for (let i = 0; i < parts.length; i++) {
            setSmartProgress(parts.length > 1 ? `Checking batch ${i + 1} of ${parts.length}…` : '');
            const data = await postJson('/leads/import-excel/smart-meter/preview', {
              fileName: parsed.fileName, subDivisionId: Number(smartSubDivisionId), rows: parts[i],
            });
            sumInto(merged.summary, data.summary);
            merged.selectedSubDivision = data.selectedSubDivision || merged.selectedSubDivision;
            merged.feeders.push(...(data.feeders || []));
            merged.items.push(...(data.items || []));
          }
          merged.feeders = mergeNodes(merged.feeders, (f) => normName(f.name));
          merged.summary.newFeeders = merged.feeders.filter((f) => f.status === 'new').length;
          merged.summary.reparentedFeeders = merged.feeders.filter((f) => f.needsReparent).length;
          merged.summary.total = parsed.rows.length;
          merged.summary.notFound = localItems.filter((i) => i.action === 'notFound').length;
          merged.summary.invalid = (merged.summary.invalid || 0) + localItems.filter((i) => i.action === 'invalid').length;
          merged.summary.duplicate = (merged.summary.duplicate || 0) + dups.length;
          merged.items = [...merged.items, ...localItems].sort((x, y) => x.rowNumber - y.rowNumber);
          setSmartMatchedRows(matchedRows);
          setSmartPreview(merged);
        } catch (e) {
          setSmartError(e.message || 'Could not match data with leads');
        } finally { setSmartLoading(false); setSmartProgress(''); }
      }
    } catch (e) {
      setSmartError(`Could not read Excel: ${e.message}`);
    } finally { setSmartParsing(false); }
  };

  const handleSmartSubmit = async () => {
    if (!smart || !smartSubDivisionId) return;
    setSmartSubmitting(true); setSmartError('');
    const parts = chunkArr(smartMatchedRows, APPLY_CHUNK);
    const total = { updatedLeads: 0, feederAssigned: 0, createdUsers: [], reparentedUsers: [] };
    let doneRows = 0;
    try {
      for (let i = 0; i < parts.length; i++) {
        setSmartProgress(parts.length > 1 ? `Updating batch ${i + 1} of ${parts.length}…` : '');
        const data = await postJson('/leads/import-excel/smart-meter/apply', {
          fileName: smart.fileName, subDivisionId: Number(smartSubDivisionId), rows: parts[i],
        });
        total.updatedLeads += data.updatedLeads || 0;
        total.feederAssigned += data.feederAssigned || 0;
        total.createdUsers.push(...(data.createdUsers || []));
        total.reparentedUsers.push(...(data.reparentedUsers || []));
        doneRows += parts[i].length;
      }
      setSmartResult({
        ...total,
        message: `${total.updatedLeads} lead(s) updated, ${total.feederAssigned} assigned to Feeder, ${total.createdUsers.length} Feeder user(s) created${total.reparentedUsers.length ? `, ${total.reparentedUsers.length} Feeder parent(s) updated` : ''}`,
        summary: { notFound: smartPreview?.summary?.notFound ?? 0, unchanged: smartPreview?.summary?.unchanged ?? 0 },
      });
    } catch (e) {
      setSmartError(doneRows
        ? `${e.message}. ${doneRows} of ${smartMatchedRows.length} matched rows were already saved – upload the same file again to finish (saved rows will show as up to date).`
        : (e.message || 'Update failed – nothing was saved'));
    } finally { setSmartSubmitting(false); setSmartProgress(''); }
  };

  const handleSubmit = async () => {
    if (!master) return;
    setSubmitting(true); setMasterError('');
    const { unique } = dedupeByConsumer(master.rows);
    const parts = chunkArr(unique, APPLY_CHUNK);
    const total = { createdLeads: 0, updatedLeads: 0, clientsCreated: 0, createdUsers: [], reparentedUsers: [] };
    let doneRows = 0;
    try {
      for (let i = 0; i < parts.length; i++) {
        setMasterProgress(parts.length > 1 ? `Importing batch ${i + 1} of ${parts.length}…` : '');
        const data = await postJson('/leads/import-excel/master/apply', {
          fileName: master.fileName, rows: parts[i],
        });
        total.createdLeads += data.createdLeads || 0;
        total.updatedLeads += data.updatedLeads || 0;
        total.clientsCreated += data.clientsCreated || 0;
        total.createdUsers.push(...(data.createdUsers || []));
        total.reparentedUsers.push(...(data.reparentedUsers || []));
        doneRows += parts[i].length;
      }
      setResult({
        ...total,
        message: `${total.createdLeads} lead(s) created, ${total.updatedLeads} updated, ${total.createdUsers.length} hierarchy user(s) created${total.reparentedUsers.length ? `, ${total.reparentedUsers.length} Feeder parent(s) updated` : ''}`,
        summary: preview?.summary || {},
      });
      setConfirming(false);
    } catch (e) {
      setMasterError(doneRows
        ? `${e.message}. ${doneRows} of ${unique.length} rows were already processed – upload the same file again to finish (already imported Consumer Numbers will be skipped).`
        : (e.message || 'Import failed – nothing was saved'));
    } finally { setSubmitting(false); setMasterProgress(''); }
  };

  const filteredItems = useMemo(() => {
    const items = preview?.items || [];
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (filter === 'warnings') { if (!(it.action === 'create' && it.warnings?.length)) return false; }
      else if (filter !== 'all' && it.action !== filter) return false;
      if (!q) return true;
      return [it.consumerNo, it.name, it.fatherName, it.phone, it.applicationNumber, it.circle, it.division, it.subDivision, it.feederName, it.sanctionedLoad].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [preview, filter, query]);
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const pageItems = filteredItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const s = preview?.summary;
  const newHierarchy = (preview?.hierarchy || []).filter((n) => n.status === 'new');

  return (
    <section className="page find-records-page">
      <style>{'.spin{animation:duakspin 1s linear infinite}@keyframes duakspin{to{transform:rotate(360deg)}}'}</style>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Lead Management</p>
          <h1>Import Leads from Excel</h1>
          <p>Upload an Excel file – data is read instantly and checked against the database. Review the preview, then submit to save. Master Import creates new leads (existing Consumer Numbers are skipped). Smart Meter Data updates matched leads by Consumer Number and assigns them to Feeder users.</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginBottom: 18 }}>
        <UploadCard
          title="1. Master Import"
          subtitle="Consumer Number, Circle, Division, Sub Division, Feeder (optional), Consumer, Mobile, Sanctioned Load…"
          icon={FileSpreadsheet}
          parsed={master}
          parsing={masterParsing}
          error={masterError}
          onFile={handleMasterFile}
          onReset={resetMaster}
          badge={preview ? <Badge color="#166534" bg="#dcfce7" border="#bbf7d0"><CheckCircle2 size={12} /> Preview ready</Badge> : null}
        />
        <UploadCard
          title="2. Smart Meter Data"
          subtitle="Select Sub Division, then upload Smart Meter Excel (updates leads & creates/reparents Feeder users)"
          icon={Zap}
          parsed={smart}
          parsing={smartParsing}
          error={smartError}
          onFile={handleSmartFile}
          onReset={resetSmart}
          requireSubDivision={true}
          subDivisions={subDivisions}
          subDivisionsLoading={subDivisionsLoading}
          subDivisionId={smartSubDivisionId}
          onSubDivisionChange={(val) => { setSmartSubDivisionId(val); resetSmart(); }}
          badge={smartPreview ? <Badge color="#166534" bg="#dcfce7" border="#bbf7d0"><CheckCircle2 size={12} /> Preview ready</Badge> : null}
        />
      </div>

      {/* ---------- MASTER RESULT ---------- */}
      {result && (
        <div className="panel" style={{ padding: 18, marginBottom: 18, borderLeft: '4px solid #16a34a' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: '#166534', fontSize: 15 }}><CheckCircle2 size={18} /> {result.message}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 12 }}>
            <Stat label="New leads created" value={result.createdLeads ?? 0} tone="#166534" />
            <Stat label="Existing leads updated" value={result.updatedLeads ?? 0} tone="#1d4ed8" />
            <Stat label="Client logins created" value={result.clientsCreated ?? 0} />
            <Stat label="Hierarchy users created" value={result.createdUsers?.length ?? 0} tone="#1d4ed8" />
            {(result.reparentedUsers?.length ?? 0) > 0 && (
              <Stat label="Feeder parents updated" value={result.reparentedUsers.length} tone="#0369a1" />
            )}
            <Stat label="Skipped (duplicate / invalid)" value={(result.summary?.duplicate ?? 0) + (result.summary?.invalid ?? 0)} tone="#991b1b" />
          </div>
          <CreatedUsersTable users={result.createdUsers} />
          <div style={{ marginTop: 14 }}><button type="button" className="secondary-button" onClick={resetMaster}>Import another file</button></div>
        </div>
      )}

      {/* ---------- MASTER PREVIEW ---------- */}
      {previewLoading && (
        <div className="panel" style={{ padding: 18, marginBottom: 18, display: 'flex', alignItems: 'center', gap: 8 }}><Loader2 size={16} className="spin" /> Checking {master?.rows.length.toLocaleString()} rows against the database… {masterProgress}</div>
      )}

      {preview && !result && (
        <div className="panel" style={{ padding: 18, marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Master Import – Preview</div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {!confirming ? (
                <button
                  type="button"
                  className="primary-button"
                  disabled={(!(s?.toCreate || 0) && !(s?.toUpdate || 0) && !(s?.reparentedFeeders || 0)) || submitting}
                  onClick={() => setConfirming(true)}
                >
                  Submit &amp; Sync {((s?.toCreate || 0) + (s?.toUpdate || 0)).toLocaleString()} lead(s)
                </button>
              ) : (
                <>
                  <span style={{ fontSize: 12.5, color: '#334155' }}>
                    Create {s.toCreate || 0} &amp; update {s.toUpdate || 0} lead(s){newHierarchy.length ? `, create ${newHierarchy.length} Feeder(s)` : ''}?
                  </span>
                  <button type="button" className="secondary-button" disabled={submitting} onClick={() => setConfirming(false)}>Cancel</button>
                  <button type="button" className="primary-button" disabled={submitting} onClick={handleSubmit} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    {submitting && <Loader2 size={14} className="spin" />} {submitting ? (masterProgress || 'Importing…') : 'Yes, submit'}
                  </button>
                </>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
            <Stat label="Total rows" value={s.total} active={filter === 'all'} onClick={() => { setFilter('all'); setPage(1); }} />
            <Stat label="New – will import" value={s.toCreate || 0} tone="#166534" active={filter === 'create'} onClick={() => { setFilter('create'); setPage(1); }} />
            <Stat label="Matched – will update" value={s.toUpdate || 0} tone="#1d4ed8" active={filter === 'update'} onClick={() => { setFilter('update'); setPage(1); }} />
            <Stat label="Already up to date" value={s.unchanged || 0} active={filter === 'unchanged'} onClick={() => { setFilter('unchanged'); setPage(1); }} />
            <Stat label="Trashed – skip" value={s.existing || 0} tone="#92400e" active={filter === 'existing'} onClick={() => { setFilter('existing'); setPage(1); }} />
            <Stat label="Duplicate in file" value={s.duplicate || 0} tone="#6b21a8" active={filter === 'duplicate'} onClick={() => { setFilter('duplicate'); setPage(1); }} />
            <Stat label="Invalid" value={s.invalid || 0} tone="#991b1b" active={filter === 'invalid'} onClick={() => { setFilter('invalid'); setPage(1); }} />
            <Stat label="With warnings" value={s.warnings || 0} tone="#b45309" active={filter === 'warnings'} onClick={() => { setFilter('warnings'); setPage(1); }} />
          </div>

          {/* Hierarchy plan */}
          {preview.hierarchy?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13, marginBottom: 6 }}>
                <Users size={15} /> Circle / Division / Sub Division / Feeder assignment
                {newHierarchy.length > 0
                  ? <Badge color="#1d4ed8" bg="#dbeafe" border="#bfdbfe">{s.newUsers?.circle || 0} Circle · {s.newUsers?.division || 0} Division · {s.newUsers?.subDivision || 0} Sub Division · {s.newUsers?.feeder || 0} Feeder users will be created</Badge>
                  : <Badge color="#166534" bg="#dcfce7" border="#bbf7d0">All matched with existing users</Badge>}
                {(s.reparentedFeeders || 0) > 0 && (
                  <Badge color="#0369a1" bg="#e0f2fe" border="#bae6fd">{s.reparentedFeeders} Feeder parent(s) will update</Badge>
                )}
              </div>
              <div style={{ maxHeight: 260, overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead><tr>{['Level', 'Name', 'Parent', 'Matched user', 'Leads'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
                  <tbody>{preview.hierarchy.map((n, i) => (
                    <tr key={`${n.level}-${i}`}>
                      <td style={td}>{n.levelLabel}</td>
                      <td style={td}>{n.name}</td>
                      <td style={td}>{n.parentName}</td>
                      <td style={td}>{n.status === 'existing'
                        ? (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span>{n.existingName} <span style={{ color: '#94a3b8' }}>({n.uniqueId || `#${n.userId}`})</span></span>
                            {n.needsReparent && <Badge color="#0369a1" bg="#e0f2fe" border="#bae6fd">Parent → {n.parentName}</Badge>}
                          </span>
                        )
                        : <Badge color="#1d4ed8" bg="#dbeafe" border="#bfdbfe">Will be created</Badge>}</td>
                      <td style={td}>{n.leadCount}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            </div>
          )}

          {/* Rows */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 16, marginBottom: 8 }}>
            <div style={{ position: 'relative', flex: '1 1 260px', maxWidth: 360 }}>
              <Search size={14} style={{ position: 'absolute', left: 9, top: 9, color: '#94a3b8' }} />
              <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search consumer no, name, mobile, circle…" style={{ width: '100%', padding: '7px 10px 7px 28px', border: '1px solid #e2e8f0', borderRadius: 6, fontSize: 12.5 }} />
            </div>
            <span style={{ fontSize: 12, color: '#64748b' }}>{filteredItems.length.toLocaleString()} row(s)</span>
          </div>
          <div style={{ maxHeight: 520, overflow: 'auto', border: '1px solid #e2e8f0', borderRadius: 8 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead><tr>{['Row', 'Result', 'Will update', 'Consumer No.', 'Application No.', 'Consumer Name', 'Father Name', 'Mobile', 'Circle', 'Division', 'Sub Division', 'Feeder', 'Capacity', 'Sanctioned Load', 'Status', 'Submitted On'].map((h) => <th key={h} style={th}>{h}</th>)}</tr></thead>
              <tbody>
                {pageItems.map((it) => {
                  const meta = ACTION_META[it.action] || ACTION_META.invalid;
                  return (
                    <tr key={it.rowNumber}>
                      <td style={td}>{it.rowNumber}</td>
                      <td style={td}>
                        <Badge color={meta.color} bg={meta.bg} border={meta.border}>{['create', 'update', 'unchanged'].includes(it.action) ? <CheckCircle2 size={11} /> : <XCircle size={11} />}{meta.label}</Badge>
                        {it.reason && it.action !== 'unchanged' && <div style={{ fontSize: 11, color: '#64748b', marginTop: 3 }}>{it.reason}</div>}
                        {it.warnings?.map((w) => <div key={w} style={{ fontSize: 11, color: '#b45309', marginTop: 3 }}>⚠ {w}</div>)}
                      </td>
                      <td style={td}>
                        {it.updateFields?.length
                          ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{it.updateFields.map((f) => <Badge key={f} color="#1d4ed8" bg="#eff6ff" border="#bfdbfe">{f}</Badge>)}</div>
                          : <span style={{ color: '#94a3b8' }}>—</span>}
                      </td>
                      <td style={{ ...td, fontFamily: 'monospace' }}>{it.consumerNo || '—'}</td>
                      <td style={td}>{it.applicationNumber || '—'}</td>
                      <td style={td}>{it.name || '—'}</td>
                      <td style={td}>{it.fatherName || '—'}</td>
                      <td style={td}>{it.phone || '—'}</td>
                      <td style={td}><HierCell name={it.circle} status={it.circleStatus} /></td>
                      <td style={td}><HierCell name={it.division} status={it.divisionStatus} /></td>
                      <td style={td}><HierCell name={it.subDivision} status={it.subDivisionStatus} /></td>
                      <td style={td}><HierCell name={it.feederName} status={it.feederStatus} /></td>
                      <td style={td}>{it.capacity || '—'}</td>
                      <td style={td}>{it.sanctionedLoad || '—'}</td>
                      <td style={td}>{it.status || '—'}</td>
                      <td style={td}>{it.submittedOn || '—'}</td>
                    </tr>
                  );
                })}
                {!pageItems.length && <tr><td style={{ ...td, textAlign: 'center', color: '#94a3b8' }} colSpan={16}>No rows</td></tr>}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, marginTop: 8, fontSize: 12.5 }}>
              <button type="button" className="secondary-button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</button>
              <span>Page {page} / {totalPages}</span>
              <button type="button" className="secondary-button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
            </div>
          )}
        </div>
      )}

      {/* ---------- SMART METER ---------- */}
      <SmartMeterPanel parsed={smart} preview={smartPreview} loading={smartLoading} submitting={smartSubmitting} result={smartResult} onSubmit={handleSmartSubmit} onReset={resetSmart} progressText={smartProgress} />
    </section>
  );
}
