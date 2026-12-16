import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ClipboardCheck,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  Network,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  Filter,
  X,
  SlidersHorizontal,
  FileSpreadsheet,
  Loader2,
  Download,
  Lock,
} from "lucide-react";
import { api, getAccessToken } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import Modal from "../components/Modal";
import HierarchyTreeModal from "../components/HierarchyTreeModal";
import AssignLeadsModal from "../components/AssignLeadsModal";
import BulkAssignOwnerModal from "../components/BulkAssignOwnerModal";
import AssignSupervisorModal from "../components/AssignSupervisorModal";
import HierarchyUserSelect from "../components/HierarchyUserSelect";
import TableColumnCustomizerModal from "../components/TableColumnCustomizerModal";
import { getLeadTableColumns, getDefaultVisibleLeadColumns } from "../utils/leadTableColumns";
import { exportLeadsToExcel, exportMissingConsentLeadsToExcel } from "../utils/leadExportHelper";
import { Link, useSearchParams } from "react-router-dom";

const formatDate = (value) => {
  const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : "—";
};

function LeadLostReasonCell({ reason }) {
  const [expanded, setExpanded] = useState(false);
  const CHAR_LIMIT = 45;

  if (!reason) {
    return <span style={{ color: "#94a3b8" }}>—</span>;
  }

  const trimmed = String(reason).trim();
  const isLong = trimmed.length > CHAR_LIMIT;
  const displayText = !isLong || expanded ? trimmed : `${trimmed.slice(0, CHAR_LIMIT)}...`;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: "4px",
        fontSize: "11.5px",
        fontWeight: 500,
        color: "#991b1b",
        background: "#fef2f2",
        border: "1px solid #fecaca",
        borderRadius: "4px",
        padding: "5px 8px",
        lineHeight: "1.4",
        wordBreak: "break-word",
        overflowWrap: "anywhere",
        whiteSpace: "normal",
        width: "100%",
        boxSizing: "border-box",
      }}
      title={isLong && !expanded ? trimmed : undefined}
    >
      <span style={{ width: "100%", wordBreak: "break-word", overflowWrap: "anywhere", whiteSpace: "normal" }}>
        {displayText}
      </span>
      {isLong && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setExpanded(!expanded);
          }}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            margin: "2px 0 0 0",
            fontSize: "11px",
            fontWeight: 700,
            color: "#0e62ab",
            cursor: "pointer",
            textDecoration: "underline",
            display: "inline-flex",
            alignItems: "center",
            gap: "2px",
            lineHeight: "1.2",
          }}
        >
          {expanded ? "View Less" : "View More"}
        </button>
      )}
    </div>
  );
}
const config = {
  approval: {
    title: "Leads for Approval",
    description: "Verify genuine leads before they enter the active Lead List.",
    approvalStatus: "pending",
  },
  list: {
    title: "Lead List",
    description: "Approved and verified leads available in your hierarchy.",
    approvalStatus: "",
  },
  closure: {
    title: "Lead Closure",
    description: "Closed & lost leads in your hierarchy.",
    approvalStatus: "",
    lifecycleStatus: "closed",
  },
};

const getStoredFilters = (m) => {
  try {
    const raw = sessionStorage.getItem(`lead_mgmt_filters_${m || "list"}`);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return null;
};

const saveStoredFilters = (m, state) => {
  try {
    sessionStorage.setItem(`lead_mgmt_filters_${m || "list"}`, JSON.stringify(state));
  } catch {
    // ignore
  }
};

const clearStoredFilters = (m) => {
  try {
    sessionStorage.removeItem(`lead_mgmt_filters_${m || "list"}`);
  } catch {
    // ignore
  }
};

export default function LeadsPage({ mode }) {
  const { user, can } = useAuth();
  const userRoleCode = String(user?.roleCode || user?.role?.code || "").toUpperCase();
  const isAdmin = userRoleCode === "ADMIN";
  const canAssignLeads = ["ADMIN", "EMPLOYEE", "STATE_DISTRIBUTOR", "DISTRICT_DISTRIBUTOR", "DEALER", "RM"].includes(userRoleCode);
  const [searchParams] = useSearchParams();
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showAssignOwnerModal, setShowAssignOwnerModal] = useState(false);
  const [showSupervisorModal, setShowSupervisorModal] = useState(false);
  const [assignSuccess, setAssignSuccess] = useState("");
  const emptyFilters = {
    ownLeads: false,
    leadOwnerId: "",
    includeDownline: false,
    ownerRole: "",
    memberUserId: "",
    stateId: "",
    districtId: "",
    search: "",
    createdFrom: "",
    createdTo: "",
  };
  const emptyListFilters = {
    ownLeads: false,
    leadOwnerId: "",
    includeDownline: false,
    ownerRole: "",
    memberUserId: "",
    portfolioUserId: "",
    portfolioKind: "",
    portfolioStatus: "",
    circleId: "",
    divisionId: "",
    subDivisionId: "",
    supervisorId: "",
    installerId: "",
    bankerId: "",
    leadStep: "",
    stepStatus: "",
    stateId: "",
    districtId: "",
    cityId: "",
    search: "",
    createdFrom: "",
    createdTo: "",
    applicationNumber: "",
    sanctionedLoad: "",
    appliedCapacity: "",
    installationStatus: "",
    subsidyType: "",
    paymentStatus: "",
    closureStatus: "",
    assignmentStatus: "",
    clientStatus: "",
  };
  const pageConfig = config[mode];
  useEffect(() => {
    document.title = `${pageConfig.title} | Duak Energy Pvt Ltd`;
  }, [pageConfig.title]);

  const extractUrlFilters = useCallback(() => {
    const sId = searchParams.get("stateId") || "";
    const dId = searchParams.get("districtId") || "";
    const cId = searchParams.get("cityId") || "";
    const ownerId = searchParams.get("leadOwnerId") || "";
    const incDownline = searchParams.get("includeDownline") === "1" || searchParams.get("includeDownline") === "true";
    const ownRole = searchParams.get("ownerRole") || searchParams.get("roleCode") || "";
    const memId = searchParams.get("memberUserId") || "";
    const portfolioUserId = searchParams.get("portfolioUserId") || "";
    const portfolioKind = searchParams.get("portfolioKind") || "";
    const portfolioStatus = searchParams.get("portfolioStatus") || "";
    const cirId = searchParams.get("circleId") || "";
    const divId = searchParams.get("divisionId") || "";
    const subDivId = searchParams.get("subDivisionId") || "";
    const supId = searchParams.get("supervisorId") || "";
    const instId = searchParams.get("installerId") || "";
    const bnkId = searchParams.get("bankerId") || "";
    const stp = searchParams.get("leadStep") || "";
    const stpSt = searchParams.get("stepStatus") || "";
    const appNum = searchParams.get("applicationNumber") || "";
    const sancLoad = searchParams.get("sanctionedLoad") || "";
    const appliedCap = searchParams.get("appliedCapacity") || "";
    const instSt = searchParams.get("installationStatus") || "";
    const subType = searchParams.get("subsidyType") || "";
    const paySt = searchParams.get("paymentStatus") || "";
    const assignSt = searchParams.get("assignmentStatus") || "";
    const clientSt = searchParams.get("clientStatus") || "";
    const fromDt = searchParams.get("createdFrom") || "";
    const toDt = searchParams.get("createdTo") || "";
    const q = searchParams.get("search") || "";
    const own = searchParams.get("ownLeads") === "1" || searchParams.get("ownLeads") === "true";

    const hasAny = Boolean(sId || dId || cId || ownerId || incDownline || ownRole || memId || portfolioUserId || portfolioKind || portfolioStatus || cirId || divId || subDivId || supId || instId || bnkId || stp || stpSt || appNum || sancLoad || appliedCap || instSt || subType || paySt || assignSt || clientSt || fromDt || toDt || q || own);
    if (!hasAny) return null;

    return {
      list: {
        ...emptyListFilters,
        stateId: sId,
        districtId: dId,
        cityId: cId,
        leadOwnerId: ownerId,
        includeDownline: incDownline,
        ownerRole: ownRole,
        memberUserId: memId,
        portfolioUserId,
        portfolioKind,
        portfolioStatus,
        circleId: cirId,
        divisionId: divId,
        subDivisionId: subDivId,
        supervisorId: supId,
        installerId: instId,
        bankerId: bnkId,
        leadStep: stp,
        stepStatus: stpSt,
        applicationNumber: appNum,
        sanctionedLoad: sancLoad,
        appliedCapacity: appliedCap,
        installationStatus: instSt,
        subsidyType: subType,
        paymentStatus: paySt,
        assignmentStatus: assignSt,
        clientStatus: clientSt,
        createdFrom: fromDt,
        createdTo: toDt,
        search: q,
        ownLeads: own,
      },
      approval: {
        ...emptyFilters,
        stateId: sId,
        districtId: dId,
        leadOwnerId: ownerId,
        includeDownline: incDownline,
        ownerRole: ownRole,
        memberUserId: memId,
        createdFrom: fromDt,
        createdTo: toDt,
        search: q,
        ownLeads: own,
      }
    };
  }, [searchParams]);

  const initialUrlFilters = useMemo(() => extractUrlFilters(), [extractUrlFilters]);
  const initialSaved = useMemo(() => getStoredFilters(mode), [mode]);

  const [data, setData] = useState({
    items: [],
    total: 0,
    page: initialUrlFilters ? 1 : (initialSaved?.page || 1),
    pageSize: 20,
  });
  const [pageSize, setPageSize] = useState(initialSaved?.pageSize || "20");
  const [search, setSearch] = useState("");
  const [approvalStatus, setApprovalStatus] = useState(
    pageConfig.approvalStatus || "",
  );
  const [lifecycleStatus, setLifecycleStatus] = useState(
    pageConfig.lifecycleStatus || "",
  );
  const [filters, setFilters] = useState(
    initialUrlFilters?.approval || initialSaved?.filters || emptyFilters
  );
  const [appliedFilters, setAppliedFilters] = useState(
    initialUrlFilters?.approval || initialSaved?.appliedFilters || initialSaved?.filters || emptyFilters
  );
  const [listFilters, setListFilters] = useState(
    initialUrlFilters?.list || initialSaved?.listFilters || emptyListFilters
  );
  const [appliedListFilters, setAppliedListFilters] = useState(
    initialUrlFilters?.list || initialSaved?.appliedListFilters || initialSaved?.listFilters || emptyListFilters
  );
  const [listOptions, setListOptions] = useState({
    owners: [],
    circles: [],
    divisions: [],
    subDivisions: [],
    supervisors: [],
    installers: [],
    bankers: [],
    applications: [],
    sanctionedLoads: [],
    steps: [],
    lockedHierarchy: { circleId: "", divisionId: "", subDivisionId: "", supervisorId: "" },
  });
  const [owners, setOwners] = useState([]);
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [cities, setCities] = useState([]);
  const [roleCounts, setRoleCounts] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [selected, setSelected] = useState([]);
  const [showTrashed, setShowTrashed] = useState(
    Boolean(initialSaved?.showTrashed),
  );
  const [confirmVerify, setConfirmVerify] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmTrash, setConfirmTrash] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [confirmPermanentDelete, setConfirmPermanentDelete] = useState(false);
  const [actionSuccess, setActionSuccess] = useState("");
  const [viewingHierarchy, setViewingHierarchy] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [consentCheckLoading, setConsentCheckLoading] = useState(false);
  const [consentModalData, setConsentModalData] = useState(null);
  const [consentDownloading, setConsentDownloading] = useState(false);
  const [consentError, setConsentError] = useState("");

  const handleOpenConsentModal = async () => {
    if (!selected.length || consentCheckLoading) return;
    setConsentCheckLoading(true);
    setConsentError("");
    try {
      const res = await api("/leads/bulk-consent-check", {
        method: "POST",
        body: { leadIds: selected },
      });
      setConsentModalData(res);
    } catch (err) {
      setActionSuccess("");
      setConsentModalData({
        total: selected.length,
        availableCount: 0,
        missingCount: selected.length,
        missingLeads: [],
      });
      setConsentError(err?.message || "Failed to check consent forms");
    } finally {
      setConsentCheckLoading(false);
    }
  };

  const handleConfirmConsentDownload = async () => {
    if (!selected.length || consentDownloading) return;
    setConsentDownloading(true);
    setConsentError("");
    try {
      const apiBase = import.meta.env.VITE_API_URL || "/api";
      const send = () => {
        const token = getAccessToken();
        return fetch(`${apiBase}/leads/bulk-consent-download`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ leadIds: selected }),
        });
      };
      let response = await send();
      if (response.status === 401) {
        await api("/navigation").catch(() => {});
        response = await send();
      }
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || `Download failed (${response.status})`);
      }
      const blob = await response.blob();
      if (!blob || !blob.size) {
        throw new Error("Received empty file from server");
      }
      const headerName = response.headers.get("X-Consent-Filename");
      const fileName = headerName || `consent_forms_${new Date().toISOString().slice(0, 10)}.zip`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 10000);

      const downloadedCount = consentModalData?.availableCount || 0;
      setConsentModalData(null);
      setActionSuccess(`Downloaded ${downloadedCount} consent form(s) in ${fileName}`);
    } catch (err) {
      setConsentError(err?.message || "Failed to download consent forms");
    } finally {
      setConsentDownloading(false);
    }
  };
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const currentTableKey = `leads_${mode || "list"}`;
  const allModeColumns = useMemo(() => getLeadTableColumns(mode), [mode]);
  const defaultVisibleKeys = useMemo(() => getDefaultVisibleLeadColumns(mode), [mode]);

  const [visibleColumnKeys, setVisibleColumnKeys] = useState(() => {
    try {
      const cached = localStorage.getItem(`duak_tbl_pref_${currentTableKey}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return defaultVisibleKeys;
  });

  const [showColumnModal, setShowColumnModal] = useState(false);
  const [savingColumnPrefs, setSavingColumnPrefs] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Load preferences from DB whenever mode changes
  useEffect(() => {
    let active = true;
    const tableKey = `leads_${mode || "list"}`;

    const ensurePaymentAmount = (keys) => {
      if (Array.isArray(keys) && !keys.includes('paymentAmount')) {
        const ownerIdx = keys.indexOf('owner');
        if (ownerIdx !== -1) {
          const copy = [...keys];
          copy.splice(ownerIdx + 1, 0, 'paymentAmount');
          return copy;
        }
        return [...keys, 'paymentAmount'];
      }
      return keys;
    };

    try {
      const cached = localStorage.getItem(`duak_tbl_pref_${tableKey}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setVisibleColumnKeys(ensurePaymentAmount(parsed));
        }
      }
    } catch {}

    api(`/table-preferences/${tableKey}`)
      .then((res) => {
        if (!active) return;
        if (res?.success && Array.isArray(res.visibleColumns) && res.visibleColumns.length > 0) {
          const adjusted = ensurePaymentAmount(res.visibleColumns);
          setVisibleColumnKeys(adjusted);
          try {
            localStorage.setItem(`duak_tbl_pref_${tableKey}`, JSON.stringify(adjusted));
          } catch {}
        } else {
          const defs = getDefaultVisibleLeadColumns(mode);
          setVisibleColumnKeys(defs);
        }
      })
      .catch((err) => {
        console.warn("Failed to load table preferences from DB:", err);
      });

    return () => {
      active = false;
    };
  }, [mode]);

  const isColVisible = useCallback(
    (key) => {
      if (!visibleColumnKeys || !Array.isArray(visibleColumnKeys)) return true;
      if (key === 'paymentAmount' && !visibleColumnKeys.includes('paymentAmount')) {
        return visibleColumnKeys.includes('owner');
      }
      return visibleColumnKeys.includes(key);
    },
    [visibleColumnKeys]
  );

  const handleSaveColumnPreferences = async (newKeys) => {
    const tableKey = `leads_${mode || "list"}`;
    setSavingColumnPrefs(true);
    try {
      await api(`/table-preferences/${tableKey}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ visibleColumns: newKeys }),
      });
      setVisibleColumnKeys(newKeys);
      try {
        localStorage.setItem(`duak_tbl_pref_${tableKey}`, JSON.stringify(newKeys));
      } catch {}
      setShowColumnModal(false);
    } catch (err) {
      alert("Failed to save column preferences: " + (err.message || "Unknown error"));
    } finally {
      setSavingColumnPrefs(false);
    }
  };

  const handleResetColumnPreferences = async () => {
    const tableKey = `leads_${mode || "list"}`;
    setSavingColumnPrefs(true);
    try {
      await api(`/table-preferences/${tableKey}`, {
        method: "DELETE",
      });
      const defs = getDefaultVisibleLeadColumns(mode);
      setVisibleColumnKeys(defs);
      try {
        localStorage.removeItem(`duak_tbl_pref_${tableKey}`);
      } catch {}
      setShowColumnModal(false);
    } catch (err) {
      alert("Failed to reset column preferences: " + (err.message || "Unknown error"));
    } finally {
      setSavingColumnPrefs(false);
    }
  };

  const handleExportExcel = async () => {
    if (!data.items || data.items.length === 0) {
      alert("No lead records available to export in the current view.");
      return;
    }
    setIsExporting(true);
    try {
      await exportLeadsToExcel({
        mode,
        reportTitle: showTrashed
          ? `Trashed Leads (${pageConfig.title})`
          : pageConfig.title || "Leads Report",
        items: data.items,
        visibleKeys: visibleColumnKeys,
        allColumns: allModeColumns,
      });
    } catch (err) {
      console.error("Export error:", err);
      alert("Failed to export Excel: " + (err.message || "Unknown error"));
    } finally {
      setIsExporting(false);
    }
  };

  const visibleTotalCols = 2 + allModeColumns.filter((c) => isColVisible(c.id)).length;

  const prevModeRef = useRef(mode);
  const skipSaveRef = useRef(false);

  // Sync when searchParams or mode change
  useEffect(() => {
    const urlF = extractUrlFilters();
    if (urlF) {
      if (mode === "approval") {
        setFilters(urlF.approval);
        setAppliedFilters(urlF.approval);
      } else {
        setListFilters(urlF.list);
        setAppliedListFilters(urlF.list);
      }
      setData((prev) => ({ ...prev, page: 1 }));
    }
  }, [mode, searchParams, extractUrlFilters]);

  // Restore stored filters when switching lead modes
  useEffect(() => {
    setApprovalStatus(pageConfig.approvalStatus || "");
    setLifecycleStatus(pageConfig.lifecycleStatus || "");
    setSelected([]);

    if (prevModeRef.current !== mode) {
      prevModeRef.current = mode;
      skipSaveRef.current = true;
      const urlF = extractUrlFilters();
      const saved = getStoredFilters(mode);
      if (urlF) {
        setPageSize("20");
        if (mode === "approval") {
          setFilters(urlF.approval);
          setAppliedFilters(urlF.approval);
        } else {
          setListFilters(urlF.list);
          setAppliedListFilters(urlF.list);
        }
        setShowTrashed(false);
        setData((prev) => ({ ...prev, page: 1 }));
      } else if (saved) {
        setPageSize(saved.pageSize || "20");
        setFilters(saved.filters || emptyFilters);
        setAppliedFilters(saved.appliedFilters || saved.filters || emptyFilters);
        setListFilters(saved.listFilters || emptyListFilters);
        setAppliedListFilters(saved.appliedListFilters || saved.listFilters || emptyListFilters);
        setShowTrashed(Boolean(saved.showTrashed));
        setData((prev) => ({ ...prev, page: saved.page || 1 }));
      } else {
        setPageSize("20");
        setFilters(emptyFilters);
        setAppliedFilters(emptyFilters);
        setListFilters(emptyListFilters);
        setAppliedListFilters(emptyListFilters);
        setShowTrashed(false);
        setData((prev) => ({ ...prev, page: 1 }));
      }
      setTimeout(() => {
        skipSaveRef.current = false;
      }, 50);
    }
  }, [mode, pageConfig, extractUrlFilters]);

  // Save current filter state to sessionStorage
  useEffect(() => {
    if (skipSaveRef.current) return;
    saveStoredFilters(mode, {
      page: data.page || 1,
      pageSize,
      filters,
      appliedFilters,
      listFilters,
      appliedListFilters,
      showTrashed,
    });
  }, [mode, data.page, pageSize, filters, appliedFilters, listFilters, appliedListFilters, showTrashed]);

  useEffect(() => {
    if (mode !== "approval") return;
    api("/leads/owners").then((r) => setOwners(r.items));
    api("/form-options").then((r) => setStates(r.states || []));
  }, [mode]);

  const applyLockedHierarchy = useCallback((f, locked, optionsData) => {
    const next = { ...f };
    if (locked.circleId) next.circleId = locked.circleId;
    if (locked.divisionId) next.divisionId = locked.divisionId;
    if (locked.subDivisionId) next.subDivisionId = locked.subDivisionId;
    if (locked.supervisorId) next.supervisorId = locked.supervisorId;

    const hasId = (arr, id) => !id || (arr || []).some((x) => String(x.id) === String(id));
    if (!hasId(optionsData.circles, next.circleId)) next.circleId = locked.circleId || "";
    if (!hasId(optionsData.divisions, next.divisionId)) next.divisionId = locked.divisionId || "";
    if (!hasId(optionsData.subDivisions, next.subDivisionId)) next.subDivisionId = locked.subDivisionId || "";
    if (!hasId(optionsData.supervisors, next.supervisorId)) next.supervisorId = locked.supervisorId || "";
    return next;
  }, []);

  useEffect(() => {
    if (!["list", "closure"].includes(mode)) return;
    Promise.all([api("/leads/filter-options"), api("/form-options")]).then(
      ([options, geo]) => {
        const locked = options.lockedHierarchy || { circleId: "", divisionId: "", subDivisionId: "", supervisorId: "" };
        setListOptions({
          ...options,
          circles: options.circles || [],
          divisions: options.divisions || [],
          subDivisions: options.subDivisions || [],
          lockedHierarchy: locked,
        });
        setListFilters((prev) => applyLockedHierarchy(prev, locked, options));
        setAppliedListFilters((prev) => applyLockedHierarchy(prev, locked, options));
        setStates(geo.states || []);
      },
    );
  }, [mode, user?.id, applyLockedHierarchy]);

  const hierarchyParentMap = useMemo(() => {
    const map = new Map();
    const all = [
      ...(listOptions.circles || []),
      ...(listOptions.divisions || []),
      ...(listOptions.subDivisions || []),
      ...(listOptions.supervisors || []),
      ...(listOptions.owners || []),
    ];
    for (const u of all) {
      if (u && u.id != null) {
        map.set(String(u.id), u.parent_id != null ? String(u.parent_id) : null);
      }
    }
    return map;
  }, [listOptions]);

  const isHierarchyDescendant = useCallback((userId, ancestorId) => {
    if (!ancestorId) return true;
    const targetAncestor = String(ancestorId);
    let cur = String(userId);
    const visited = new Set();
    for (let hop = 0; hop < 10 && cur; hop += 1) {
      if (cur === targetAncestor) return true;
      if (visited.has(cur)) break;
      visited.add(cur);
      cur = hierarchyParentMap.get(cur) || null;
    }
    return false;
  }, [hierarchyParentMap]);

  const lockedHierarchy = useMemo(
    () => listOptions.lockedHierarchy || { circleId: "", divisionId: "", subDivisionId: "", supervisorId: "" },
    [listOptions.lockedHierarchy],
  );

  const activeCircleId = lockedHierarchy.circleId || listFilters.circleId;
  const activeDivisionId = lockedHierarchy.divisionId || listFilters.divisionId;
  const activeSubDivisionId = lockedHierarchy.subDivisionId || listFilters.subDivisionId;

  const circleOptions = useMemo(() => listOptions.circles || [], [listOptions.circles]);

  const divisionOptions = useMemo(() => {
    const all = listOptions.divisions || [];
    if (!activeCircleId) return all;
    return all.filter((d) => isHierarchyDescendant(d.id, activeCircleId));
  }, [listOptions.divisions, activeCircleId, isHierarchyDescendant]);

  const subDivisionOptions = useMemo(() => {
    const all = listOptions.subDivisions || [];
    const parentFilter = activeDivisionId || activeCircleId;
    if (!parentFilter) return all;
    return all.filter((sd) => isHierarchyDescendant(sd.id, parentFilter));
  }, [listOptions.subDivisions, activeDivisionId, activeCircleId, isHierarchyDescendant]);

  const feederOptions = useMemo(() => {
    const all = listOptions.supervisors || [];
    const parentFilter = activeSubDivisionId || activeDivisionId || activeCircleId;
    if (!parentFilter) return all;
    return all.filter((f) => isHierarchyDescendant(f.id, parentFilter));
  }, [listOptions.supervisors, activeSubDivisionId, activeDivisionId, activeCircleId, isHierarchyDescendant]);

  useEffect(() => {
    if (!["list", "closure"].includes(mode)) return;
    const sId = listFilters.stateId || appliedListFilters.stateId;
    if (!sId || sId === "unassigned" || sId === "0") {
      setDistricts([]);
      setCities([]);
      return;
    }
    api(`/form-options?stateIds=${sId}`).then((r) =>
      setDistricts(r.districts || []),
    );
  }, [mode, listFilters.stateId, appliedListFilters.stateId]);

  useEffect(() => {
    if (!["list", "closure"].includes(mode)) return;
    const dId = listFilters.districtId || appliedListFilters.districtId;
    if (!dId || dId === "unassigned" || dId === "0") {
      setCities([]);
      return;
    }
    api(`/form-options?districtIds=${dId}`).then((r) =>
      setCities(r.cities || []),
    );
  }, [mode, listFilters.districtId, appliedListFilters.districtId]);

  useEffect(() => {
    if (mode !== "approval") return;
    const sId = filters.stateId || appliedFilters.stateId;
    if (!sId || sId === "unassigned" || sId === "0") {
      setDistricts([]);
      return;
    }
    api(`/form-options?stateIds=${sId}`).then((r) =>
      setDistricts(r.districts || []),
    );
  }, [mode, filters.stateId, appliedFilters.stateId]);

  const load = useCallback(
    async (page, overrideFilters) => {
      setLoading(true);
      try {
        const activePage = page !== undefined ? page : (data.page || 1);
        const baseFilters =
          ["list", "closure"].includes(mode)
            ? appliedListFilters
            : appliedFilters;
        const activeFilters = overrideFilters || baseFilters;
        const q = new URLSearchParams({
          page: String(activePage),
          pageSize: String(pageSize),
          search: activeFilters.search || "",
          approvalStatus: mode === "approval" ? "pending" : (showTrashed ? "" : approvalStatus),
          lifecycleStatus: mode === "closure" ? "closed" : lifecycleStatus,
          closureOutcome: mode === "closure" ? "closed_lost" : "",
          listScope:
            mode === "list" && !activeFilters.portfolioUserId && !activeFilters.portfolioStatus ? "lead" : mode === "closure" ? "closure" : mode === "approval" ? "approval" : "",
          trashed: (mode === "list" || mode === "approval") && showTrashed ? "1" : "",
          leadOwnerId: activeFilters.leadOwnerId || "",
          includeDownline: activeFilters.includeDownline ? "1" : "",
          ownerRole: activeFilters.ownerRole || "",
          memberUserId: activeFilters.memberUserId || "",
          portfolioUserId: activeFilters.portfolioUserId || "",
          portfolioKind: activeFilters.portfolioKind || "",
          portfolioStatus: activeFilters.portfolioStatus || "",
          stateId: activeFilters.stateId || "",
          districtId: activeFilters.districtId || "",
          cityId: activeFilters.cityId || "",
          circleId: activeFilters.circleId || "",
          divisionId: activeFilters.divisionId || "",
          subDivisionId: activeFilters.subDivisionId || "",
          supervisorId: (activeFilters.supervisorId && activeFilters.supervisorId !== "undefined" && activeFilters.supervisorId !== "null") ? String(activeFilters.supervisorId) : "",
          installerId: (activeFilters.installerId && activeFilters.installerId !== "undefined" && activeFilters.installerId !== "null") ? String(activeFilters.installerId) : "",
          bankerId: (activeFilters.bankerId && activeFilters.bankerId !== "undefined" && activeFilters.bankerId !== "null") ? String(activeFilters.bankerId) : "",
          leadStep: activeFilters.leadStep || "",
          stepStatus: activeFilters.stepStatus || "",
          applicationNumber: activeFilters.applicationNumber || "",
          sanctionedLoad: activeFilters.sanctionedLoad || "",
          appliedCapacity: activeFilters.appliedCapacity || "",
          installationStatus: activeFilters.installationStatus || "",
          subsidyType: activeFilters.subsidyType || "",
          paymentStatus: activeFilters.paymentStatus || "",
          assignmentStatus: activeFilters.assignmentStatus || "",
          clientStatus: activeFilters.clientStatus || "",
          createdFrom: activeFilters.createdFrom || "",
          createdTo: activeFilters.createdTo || "",
          ownLeads: activeFilters.ownLeads ? "1" : "",
          _t: String(Date.now()),
        });
        const res = await api(`/leads?${q}`);
        setData({
          items: res.items || [],
          total: res.total || 0,
          page: activePage,
          pageSize: res.pageSize || 20,
        });
        setRoleCounts(res.roleCounts || []);
        setTeamMembers(res.teamMembers || []);
        setError("");
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    },
    [
      approvalStatus,
      lifecycleStatus,
      mode,
      appliedFilters,
      appliedListFilters,
      showTrashed,
      pageSize,
      data.page,
    ],
  );

  useEffect(() => {
    const timer = setTimeout(() => load(data.page || 1), 250);
    return () => clearTimeout(timer);
  }, [load, data.page]);

  useEffect(() => {
    const refresh = () => load(data.page || 1);
    window.addEventListener("duak:leads-changed", refresh);
    return () => window.removeEventListener("duak:leads-changed", refresh);
  }, [load, data.page]);

  const resetApprovalFilters = () => {
    clearStoredFilters(mode);
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setPageSize("20");
    setData((prev) => ({ ...prev, page: 1 }));
    load(1);
  };

  const resetListFilters = () => {
    clearStoredFilters(mode);
    const resetState = {
      ...emptyListFilters,
      ...(lockedHierarchy.circleId ? { circleId: lockedHierarchy.circleId } : {}),
      ...(lockedHierarchy.divisionId ? { divisionId: lockedHierarchy.divisionId } : {}),
      ...(lockedHierarchy.subDivisionId ? { subDivisionId: lockedHierarchy.subDivisionId } : {}),
      ...(lockedHierarchy.supervisorId ? { supervisorId: lockedHierarchy.supervisorId } : {}),
    };
    setListFilters(resetState);
    setAppliedListFilters(resetState);
    setShowTrashed(false);
    setPageSize("20");
    setData((prev) => ({ ...prev, page: 1 }));
    load(1, resetState);
  };

  const removeApprovalFilter = useCallback((key) => {
    const nextFilters = { ...filters, [key]: key === "ownLeads" || key === "includeDownline" ? false : "" };
    if (key === "leadOwnerId") {
      nextFilters.includeDownline = false;
      nextFilters.ownerRole = "";
      nextFilters.memberUserId = "";
    }
    if (key === "stateId") nextFilters.districtId = "";
    setFilters(nextFilters);
    setAppliedFilters(nextFilters);
    setData((prev) => ({ ...prev, page: 1 }));
    load(1, nextFilters);
  }, [filters, load]);

  const removeListFilter = useCallback((key) => {
    if (lockedHierarchy[key]) return;
    const nextFilters = { ...listFilters, [key]: key === "ownLeads" || key === "includeDownline" ? false : "" };
    if (key === "leadOwnerId") {
      nextFilters.includeDownline = false;
      nextFilters.ownerRole = "";
      nextFilters.memberUserId = "";
    }
    if (key === "circleId") {
      if (!lockedHierarchy.divisionId) nextFilters.divisionId = "";
      if (!lockedHierarchy.subDivisionId) nextFilters.subDivisionId = "";
      if (!lockedHierarchy.supervisorId) nextFilters.supervisorId = "";
    } else if (key === "divisionId") {
      if (!lockedHierarchy.subDivisionId) nextFilters.subDivisionId = "";
      if (!lockedHierarchy.supervisorId) nextFilters.supervisorId = "";
    } else if (key === "subDivisionId") {
      if (!lockedHierarchy.supervisorId) nextFilters.supervisorId = "";
    } else if (key === "portfolioUserId") {
      nextFilters.portfolioKind = "";
    } else if (key === "stateId") {
      nextFilters.districtId = "";
      nextFilters.cityId = "";
    } else if (key === "districtId") {
      nextFilters.cityId = "";
    } else if (key === "leadStep") {
      nextFilters.stepStatus = "";
    }
    setListFilters(nextFilters);
    setAppliedListFilters(nextFilters);
    setData((prev) => ({ ...prev, page: 1 }));
    load(1, nextFilters);
  }, [listFilters, lockedHierarchy, load]);

  const activeFilterChips = useMemo(() => {
    const chips = [];
    if (mode === "approval") {
      const f = appliedFilters;
      if (f.ownLeads && !f.leadOwnerId) {
        chips.push({ key: "ownLeads", label: "Scope", display: "Own Leads Only", onRemove: () => removeApprovalFilter("ownLeads") });
      }
      if (f.leadOwnerId) {
        const o = owners.find((x) => String(x.id) === String(f.leadOwnerId));
        const oName = o ? (o.name || o.username || (o.phone ? `User (${o.phone})` : `User #${o.id}`)) : f.leadOwnerId;
        const scopeText = f.includeDownline ? "Overall / Team" : "Direct Leads Only";
        chips.push({ key: "leadOwnerId", label: "Downline User", display: `${o ? `${oName} (${o.role_name || o.roleName || "User"})` : f.leadOwnerId} (${scopeText})`, onRemove: () => removeApprovalFilter("leadOwnerId") });
      }
      if (f.ownerRole) {
        const rc = roleCounts.find((r) => r.roleCode === f.ownerRole);
        chips.push({ key: "ownerRole", label: "Team Role", display: rc ? rc.roleName : f.ownerRole, onRemove: () => removeApprovalFilter("ownerRole") });
      }
      if (f.memberUserId) {
        const m = teamMembers.find((t) => String(t.id) === String(f.memberUserId));
        chips.push({ key: "memberUserId", label: "Team Member", display: m ? `${m.name} (${m.roleName || m.role_name || "User"})` : `User #${f.memberUserId}`, onRemove: () => removeApprovalFilter("memberUserId") });
      }
      if (f.stateId) {
        const s = states.find((x) => String(x.id) === String(f.stateId));
        chips.push({ key: "stateId", label: "State", display: f.stateId === "unassigned" ? "Unassigned" : (s ? s.name : f.stateId), onRemove: () => removeApprovalFilter("stateId") });
      }
      if (f.districtId) {
        const d = districts.find((x) => String(x.id) === String(f.districtId));
        chips.push({ key: "districtId", label: "District", display: f.districtId === "unassigned" ? "Unassigned" : (d ? d.name : f.districtId), onRemove: () => removeApprovalFilter("districtId") });
      }
      if (f.search) {
        chips.push({ key: "search", label: "Keyword", display: `"${f.search}"`, onRemove: () => removeApprovalFilter("search") });
      }
      if (f.createdFrom) {
        chips.push({ key: "createdFrom", label: "From Date", display: formatDate(f.createdFrom), onRemove: () => removeApprovalFilter("createdFrom") });
      }
      if (f.createdTo) {
        chips.push({ key: "createdTo", label: "To Date", display: formatDate(f.createdTo), onRemove: () => removeApprovalFilter("createdTo") });
      }
    } else {
      const f = appliedListFilters;
      if (f.ownLeads && !f.leadOwnerId) {
        chips.push({ key: "ownLeads", label: "Scope", display: "Own Leads Only", onRemove: () => removeListFilter("ownLeads") });
      }
      if (f.leadOwnerId) {
        const o = listOptions.owners.find((x) => String(x.id) === String(f.leadOwnerId));
        const oName = o ? (o.name || o.username || (o.phone ? `User (${o.phone})` : `User #${o.id}`)) : f.leadOwnerId;
        const scopeText = f.includeDownline ? "Overall / Team" : "Direct Leads Only";
        chips.push({ key: "leadOwnerId", label: "Downline User", display: `${o ? `${oName} (${o.role_name || o.roleName || "User"})` : f.leadOwnerId} (${scopeText})`, onRemove: () => removeListFilter("leadOwnerId") });
      }
      if (f.ownerRole) {
        const rc = roleCounts.find((r) => r.roleCode === f.ownerRole);
        chips.push({ key: "ownerRole", label: "Team Role", display: rc ? rc.roleName : f.ownerRole, onRemove: () => removeListFilter("ownerRole") });
      }
      if (f.memberUserId) {
        const m = teamMembers.find((t) => String(t.id) === String(f.memberUserId));
        chips.push({ key: "memberUserId", label: "Team Member", display: m ? `${m.name} (${m.roleName || m.role_name || "User"})` : `User #${f.memberUserId}`, onRemove: () => removeListFilter("memberUserId") });
      }
      if (f.portfolioUserId) {
        const portfolioUser = listOptions.owners.find((x) => String(x.id) === String(f.portfolioUserId));
        const portfolioName = portfolioUser?.name || portfolioUser?.username || `User #${f.portfolioUserId}`;
        chips.push({ key: "portfolioUserId", label: "User Portfolio", display: portfolioUser ? `${portfolioName} (${portfolioUser.role_name || portfolioUser.roleName || "User"})` : portfolioName, onRemove: () => removeListFilter("portfolioUserId") });
      }
      if (f.portfolioKind) {
        chips.push({ key: "portfolioKind", label: "Portfolio Type", display: f.portfolioKind === "owner" ? "Owned Leads" : "Directly Assigned Leads", onRemove: () => removeListFilter("portfolioKind") });
      }
      if (f.portfolioStatus) {
        const portfolioStatusLabels = { pending_approval: "Pending Approval", active: "Active Leads", closed: "Closed Leads", converted: "Converted Leads", lost: "Lost Leads" };
        chips.push({ key: "portfolioStatus", label: "Portfolio Status", display: portfolioStatusLabels[f.portfolioStatus] || f.portfolioStatus, onRemove: () => removeListFilter("portfolioStatus") });
      }
      if (f.circleId && !lockedHierarchy.circleId) {
        const cir = (listOptions.circles || []).find((x) => String(x.id) === String(f.circleId));
        chips.push({ key: "circleId", label: "Circle", display: cir ? cir.name : f.circleId, onRemove: () => removeListFilter("circleId") });
      }
      if (f.divisionId && !lockedHierarchy.divisionId) {
        const div = (listOptions.divisions || []).find((x) => String(x.id) === String(f.divisionId));
        chips.push({ key: "divisionId", label: "Division", display: div ? div.name : f.divisionId, onRemove: () => removeListFilter("divisionId") });
      }
      if (f.subDivisionId && !lockedHierarchy.subDivisionId) {
        const subDiv = (listOptions.subDivisions || []).find((x) => String(x.id) === String(f.subDivisionId));
        chips.push({ key: "subDivisionId", label: "Sub-Division", display: subDiv ? subDiv.name : f.subDivisionId, onRemove: () => removeListFilter("subDivisionId") });
      }
      if (f.supervisorId && !lockedHierarchy.supervisorId) {
        const sup = (listOptions.supervisors || []).find((x) => String(x.id) === String(f.supervisorId));
        chips.push({ key: "supervisorId", label: "Feeder", display: sup ? sup.name : f.supervisorId, onRemove: () => removeListFilter("supervisorId") });
      }
      if (f.installerId && f.installerId !== "undefined" && f.installerId !== "null") {
        const inst = (listOptions.installers || []).find((x) => String(x.id) === String(f.installerId) || (x.legacy_source_id != null && String(x.legacy_source_id) === String(f.installerId)));
        chips.push({ key: "installerId", label: "Installer", display: inst ? inst.name : f.installerId, onRemove: () => removeListFilter("installerId") });
      }
      if (f.bankerId && f.bankerId !== "undefined" && f.bankerId !== "null") {
        const bnk = (listOptions.bankers || []).find((x) => String(x.id) === String(f.bankerId) || (x.legacy_source_id != null && String(x.legacy_source_id) === String(f.bankerId)));
        chips.push({ key: "bankerId", label: "Banker", display: bnk ? bnk.name : f.bankerId, onRemove: () => removeListFilter("bankerId") });
      }
      if (f.leadStep) {
        const stp = listOptions.steps.find((x) => x.key === f.leadStep);
        chips.push({ key: "leadStep", label: "Stage", display: stp ? stp.label : f.leadStep, onRemove: () => removeListFilter("leadStep") });
      }
      if (f.stepStatus) {
        chips.push({ key: "stepStatus", label: "Step Status", display: f.stepStatus.replace("_", " "), onRemove: () => removeListFilter("stepStatus") });
      }
      if (f.search) {
        chips.push({ key: "search", label: "Keyword", display: `"${f.search}"`, onRemove: () => removeListFilter("search") });
      }
      if (f.stateId) {
        const s = states.find((x) => String(x.id) === String(f.stateId));
        chips.push({ key: "stateId", label: "State", display: f.stateId === "unassigned" ? "Unassigned" : (s ? s.name : f.stateId), onRemove: () => removeListFilter("stateId") });
      }
      if (f.districtId) {
        const d = districts.find((x) => String(x.id) === String(f.districtId));
        chips.push({ key: "districtId", label: "District", display: f.districtId === "unassigned" ? "Unassigned" : (d ? d.name : f.districtId), onRemove: () => removeListFilter("districtId") });
      }
      if (f.cityId) {
        const c = cities.find((x) => String(x.id) === String(f.cityId));
        chips.push({ key: "cityId", label: "City", display: f.cityId === "unassigned" ? "Unassigned" : (c ? c.name : f.cityId), onRemove: () => removeListFilter("cityId") });
      }
      if (f.createdFrom) {
        chips.push({ key: "createdFrom", label: "From Date", display: formatDate(f.createdFrom), onRemove: () => removeListFilter("createdFrom") });
      }
      if (f.createdTo) {
        chips.push({ key: "createdTo", label: "To Date", display: formatDate(f.createdTo), onRemove: () => removeListFilter("createdTo") });
      }
      if (f.applicationNumber) {
        chips.push({ key: "applicationNumber", label: "App No", display: f.applicationNumber, onRemove: () => removeListFilter("applicationNumber") });
      }
      if (f.assignmentStatus) {
        chips.push({ key: "assignmentStatus", label: "Assignment", display: f.assignmentStatus === "assigned" ? "Assigned" : "Unassigned", onRemove: () => removeListFilter("assignmentStatus") });
      }
      if (f.clientStatus) {
        chips.push({ key: "clientStatus", label: "Client Status", display: f.clientStatus === "DECEASED" ? "DECEASED" : "ACTIVE", onRemove: () => removeListFilter("clientStatus") });
      }
      if (f.sanctionedLoad) {
        chips.push({ key: "sanctionedLoad", label: "Sanctioned Load", display: f.sanctionedLoad, onRemove: () => removeListFilter("sanctionedLoad") });
      }
      if (f.appliedCapacity) {
        chips.push({ key: "appliedCapacity", label: "Capacity", display: `${f.appliedCapacity} kW`, onRemove: () => removeListFilter("appliedCapacity") });
      }
      if (f.installationStatus) {
        const instLabel = f.installationStatus === "completed" ? "Completed" : f.installationStatus === "in_review" ? "In Review" : "Pending";
        chips.push({ key: "installationStatus", label: "Installation", display: instLabel, onRemove: () => removeListFilter("installationStatus") });
      }
      if (f.subsidyType) {
        const subLabels = {
          pm_disbursed: "PM Subsidy (Disbursed)",
          pm_redeemed: "PM Subsidy (Disbursed)",
          pm: "PM Subsidy (Disbursed)",
          pm_verified: "PM Subsidy (Disbursed)",
          pm_eligible: "PM Subsidy (Eligible)",
          pm_applied: "PM Subsidy (Eligible)",
          pm_not_eligible: "PM Subsidy (Rejected)",
          pm_rejected: "PM Subsidy (Rejected)",
          pm_not_applied: "PM Subsidy (Not Applied)",
          pm_pending: "PM Subsidy (Not Applied)",
          cm_disbursed: "CM Subsidy (Disbursed)",
          cm_redeemed: "CM Subsidy (Disbursed)",
          cm: "CM Subsidy (Disbursed)",
          cm_verified: "CM Subsidy (Disbursed)",
          cm_eligible: "CM Subsidy (Eligible)",
          cm_applied: "CM Subsidy (Eligible)",
          cm_not_eligible: "CM Subsidy (Rejected)",
          cm_rejected: "CM Subsidy (Rejected)",
          cm_not_applied: "CM Subsidy (Not Applied)",
          cm_pending: "CM Subsidy (Not Applied)",
          total_disbursed: "Total Subsidy (Disbursed)",
          total_redeemed: "Total Subsidy (Disbursed)",
          total: "Total Subsidy (Disbursed)",
          total_verified: "Total Subsidy (Disbursed)",
          any: "Any Subsidy (Disbursed)",
          total_eligible: "Total Subsidy (Eligible)",
          total_not_eligible: "Total Subsidy (Rejected)",
          total_rejected: "Total Subsidy (Rejected)",
          total_not_applied: "Total Subsidy (Not Applied)",
          total_pending: "Total Subsidy (Not Applied)",
        };
        chips.push({ key: "subsidyType", label: "Subsidy", display: subLabels[f.subsidyType] || f.subsidyType, onRemove: () => removeListFilter("subsidyType") });
      }
      if (f.paymentStatus) {
        const payLabels = { full: "Full Payment (100%)", partial: "Partial Payment", unpaid: "Unpaid / Pending" };
        chips.push({ key: "paymentStatus", label: "Payment", display: payLabels[f.paymentStatus] || f.paymentStatus, onRemove: () => removeListFilter("paymentStatus") });
      }
    }
    return chips;
  }, [mode, appliedFilters, appliedListFilters, owners, states, districts, cities, listOptions, removeApprovalFilter, removeListFilter]);
  const toggle = (id) =>
    setSelected((old) =>
      old.includes(id) ? old.filter((x) => x !== id) : [...old, id],
    );
  const allSelected =
    data.items.length > 0 &&
    data.items.every((lead) => selected.includes(lead.id));
  const toggleAll = () =>
    setSelected(allSelected ? [] : data.items.map((lead) => lead.id));
  const authenticity = async (action, ids = selected) => {
    if (!ids.length) return;
    setActionBusy(true);
    setError("");
    try {
      await api("/leads/authenticity-action", {
        method: "POST",
        body: JSON.stringify({ leadIds: ids, action }),
      });
      setSelected([]);
      setConfirmVerify(false);
      setConfirmDelete(false);
      await load(data.page);
    } catch (e) {
      setError(e.message);
      setConfirmVerify(false);
      setConfirmDelete(false);
    } finally {
      setActionBusy(false);
    }
  };

  const handleBulkTrash = async (ids = selected) => {
    if (!ids.length) return;
    setActionBusy(true);
    setError("");
    try {
      const res = await api("/leads/bulk-trash", {
        method: "POST",
        body: JSON.stringify({ leadIds: ids }),
      });
      setSelected([]);
      setConfirmTrash(false);
      setActionSuccess(res?.message || `${ids.length} lead(s) moved to trash`);
      await load(data.page);
    } catch (e) {
      setError(e.message);
      setConfirmTrash(false);
    } finally {
      setActionBusy(false);
    }
  };

  const handleRestore = async (ids = selected) => {
    if (!ids.length) return;
    setActionBusy(true);
    setError("");
    try {
      const res = await api("/leads/restore", {
        method: "POST",
        body: JSON.stringify({ leadIds: ids }),
      });
      setSelected([]);
      setConfirmRestore(false);
      setActionSuccess(res?.message || `${ids.length} lead(s) restored successfully`);
      await load(data.page);
    } catch (e) {
      setError(e.message);
      setConfirmRestore(false);
    } finally {
      setActionBusy(false);
    }
  };

  const handlePermanentDelete = async (ids = selected) => {
    if (!ids.length) return;
    setActionBusy(true);
    setError("");
    try {
      const res = await api("/leads/permanent-delete", {
        method: "POST",
        body: JSON.stringify({ leadIds: ids }),
      });
      setSelected([]);
      setConfirmPermanentDelete(false);
      setActionSuccess(res?.message || `${ids.length} lead(s) permanently deleted`);
      await load(data.page);
    } catch (e) {
      setError(e.message);
      setConfirmPermanentDelete(false);
    } finally {
      setActionBusy(false);
    }
  };
  return (
    <section className={`page leads-page leads-page-${mode}`}>
      <div className="page-heading">
        <div>
          <p className="eyebrow">Lead management</p>
          <h1>{showTrashed ? (mode === "approval" ? "Trashed Leads (Pending Approval)" : "Trashed Leads") : pageConfig.title}</h1>
          <p>{showTrashed ? (mode === "approval" ? "Soft-deleted pending leads. You can restore them back to the pending approval list or permanently delete them from the database." : "Soft-deleted leads. You can restore them or permanently delete them from the database.") : pageConfig.description}</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          {/* Export Excel Button */}
          <button
            type="button"
            className="secondary-button"
            onClick={handleExportExcel}
            disabled={isExporting || (data.items || []).length === 0}
            title={
              (data.items || []).length === 0
                ? "No records to export"
                : `Export currently visible ${visibleColumnKeys?.length || 0} columns of ${data.items.length} records to Excel`
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              height: "36px",
              padding: "0 12px",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 600,
              border: "1px solid #10b981",
              backgroundColor: "#ecfdf5",
              color: "#065f46",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              cursor: isExporting || (data.items || []).length === 0 ? "not-allowed" : "pointer",
              transition: "all 0.15s ease",
            }}
          >
            {isExporting ? <Loader2 size={14} className="spin" /> : <FileSpreadsheet size={15} color="#059669" />}
            <span>{isExporting ? "Exporting..." : "Export Excel"}</span>
          </button>

          {/* Column Customizer Button */}
          <button
            type="button"
            className="secondary-button"
            onClick={() => setShowColumnModal(true)}
            title="Show or hide table columns"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              height: "36px",
              padding: "0 12px",
              borderRadius: "8px",
              fontSize: "12px",
              fontWeight: 600,
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              color: "#334155",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)",
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            <SlidersHorizontal size={14} />
            <span>Columns</span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "1px 6px",
                fontSize: "10.5px",
                fontWeight: 700,
                borderRadius: "10px",
                backgroundColor: "#f1f5f9",
                color: "#475569",
              }}
            >
              {(visibleColumnKeys || []).length}/{allModeColumns.length}
            </span>
          </button>

          {(() => {
            const currentOwnerId = mode === "approval" ? (appliedFilters.leadOwnerId || filters.leadOwnerId) : (appliedListFilters.leadOwnerId || listFilters.leadOwnerId);
            const currentIncludeDownline = mode === "approval" ? (appliedFilters.includeDownline ?? filters.includeDownline) : (appliedListFilters.includeDownline ?? listFilters.includeDownline);
            const currentOwnLeads = mode === "approval" ? appliedFilters.ownLeads : appliedListFilters.ownLeads;

            if (currentOwnerId) {
              return (
                <button
                  type="button"
                  className={!currentIncludeDownline ? "primary-button" : "secondary-button"}
                  style={
                    !currentIncludeDownline
                      ? { background: "#16a34a", borderColor: "#15803d", color: "#fff", display: "inline-flex", alignItems: "center", gap: "6px" }
                      : { background: "#eff6ff", borderColor: "#93c5fd", color: "#1d4ed8", display: "inline-flex", alignItems: "center", gap: "6px" }
                  }
                  onClick={() => {
                    const nextInc = !currentIncludeDownline;
                    if (mode === "approval") {
                      const next = {
                        ...filters,
                        includeDownline: nextInc,
                        leadOwnerId: filters.leadOwnerId || appliedFilters.leadOwnerId,
                        ownLeads: false,
                      };
                      setFilters(next);
                      setAppliedFilters(next);
                      setData((prev) => ({ ...prev, page: 1 }));
                      load(1, next);
                    } else {
                      const next = {
                        ...listFilters,
                        includeDownline: nextInc,
                        leadOwnerId: listFilters.leadOwnerId || appliedListFilters.leadOwnerId,
                        ownLeads: false,
                      };
                      setListFilters(next);
                      setAppliedListFilters(next);
                      setData((prev) => ({ ...prev, page: 1 }));
                      load(1, next);
                    }
                  }}
                  title="Toggle Direct Leads Only vs Include Downline / Overall Team"
                >
                  <UserCheck size={16} />
                  {!currentIncludeDownline ? "Showing: Direct Leads" : "Showing: Overall Team"}
                </button>
              );
            }

            return (
              <button
                type="button"
                className={currentOwnLeads ? "primary-button" : "secondary-button"}
                style={
                  currentOwnLeads
                    ? { background: "#16a34a", borderColor: "#15803d", color: "#fff", display: "inline-flex", alignItems: "center", gap: "6px" }
                    : { display: "inline-flex", alignItems: "center", gap: "6px" }
                }
                onClick={() => {
                  if (mode === "approval") {
                    const nextOwn = !filters.ownLeads;
                    const next = {
                      ...filters,
                      ownLeads: nextOwn,
                      leadOwnerId: nextOwn && user?.id ? String(user.id) : "",
                      includeDownline: false,
                      ownerRole: "",
                      memberUserId: "",
                    };
                    setFilters(next);
                    setAppliedFilters(next);
                    setData((prev) => ({ ...prev, page: 1 }));
                    load(1, next);
                  } else {
                    const nextOwn = !listFilters.ownLeads;
                    const next = {
                      ...listFilters,
                      ownLeads: nextOwn,
                      leadOwnerId: nextOwn && user?.id ? String(user.id) : "",
                      includeDownline: false,
                      ownerRole: "",
                      memberUserId: "",
                    };
                    setListFilters(next);
                    setAppliedListFilters(next);
                    setData((prev) => ({ ...prev, page: 1 }));
                    load(1, next);
                  }
                }}
                title="Toggle between Own Direct Leads and Overall Team Leads"
              >
                <UserCheck size={16} />
                {currentOwnLeads ? "Showing: Own Leads" : "Own Leads"}
              </button>
            );
          })()}
          {(mode === "list" || mode === "approval") && (isAdmin || can("leads.delete")) && (
            <button
              type="button"
              className={showTrashed ? "primary-button" : "secondary-button"}
              style={showTrashed ? { background: "#dc2626", borderColor: "#b91c1c", color: "#fff", display: "inline-flex", alignItems: "center", gap: "6px" } : { display: "inline-flex", alignItems: "center", gap: "6px" }}
              onClick={() => {
                setShowTrashed((prev) => !prev);
                setSelected([]);
              }}
              title={showTrashed ? (mode === "approval" ? "Back to Pending Approval Leads" : "Back to Active Leads") : "View Trashed Leads"}
            >
              <Trash2 size={16} />
              {showTrashed ? (mode === "approval" ? "Show Pending Leads" : "Show Active Leads") : "Show Trashed"}
            </button>
          )}
          {(mode === "list" || mode === "closure") && !showTrashed && can("leads.create") && (
            <Link className="primary-button" to="/leads/add" title="Create New Lead">
              <UserPlus />
              New Lead
            </Link>
          )}
        </div>
      </div>
      <div className="panel leads-data-panel">
        {mode === "approval" ? (
          <div className="lead-approval-filters">
            <label className={filters.leadOwnerId ? "is-active-filter" : ""}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Downline / Lead Owner {filters.leadOwnerId && <span className="active-badge">• Active</span>}</span>
                {filters.leadOwnerId && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const nextInc = !filters.includeDownline;
                      const next = {
                        ...filters,
                        includeDownline: nextInc,
                        leadOwnerId: filters.leadOwnerId,
                        ownLeads: false,
                        ownerRole: "",
                        memberUserId: "",
                      };
                      setFilters(next);
                      setAppliedFilters(next);
                      setData((prev) => ({ ...prev, page: 1 }));
                      load(1, next);
                    }}
                    style={{
                      border: filters.includeDownline ? "1px solid #2563eb" : "1px solid #cbd5e1",
                      background: filters.includeDownline ? "#eff6ff" : "#f8fafc",
                      color: filters.includeDownline ? "#1d4ed8" : "#475569",
                      borderRadius: "4px",
                      padding: "1px 6px",
                      fontSize: "9px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "3px",
                      textTransform: "none",
                    }}
                    title="Toggle between Direct Leads Only and Overall Team Leads"
                  >
                    {filters.includeDownline ? "👥 Overall Team" : "👤 Direct Only"}
                  </button>
                )}
              </div>
              <HierarchyUserSelect
                users={owners}
                value={filters.leadOwnerId}
                onChange={(val) => {
                  const next = {
                    ...filters,
                    leadOwnerId: val,
                    includeDownline: false,
                    ownLeads: false,
                    ownerRole: "",
                    memberUserId: "",
                  };
                  setFilters(next);
                  setAppliedFilters(next);
                  setData((prev) => ({ ...prev, page: 1 }));
                  load(1, next);
                }}
                placeholder="All Downline Users"
                isActive={Boolean(filters.leadOwnerId)}
              />
            </label>
            <label className={filters.stateId ? "is-active-filter" : ""}>
              <span>State {filters.stateId && <span className="active-badge">• Active</span>}</span>
              <select
                className={filters.stateId ? "is-active-filter" : ""}
                value={filters.stateId}
                onChange={(e) =>
                  setFilters({
                    ...filters,
                    stateId: e.target.value,
                    districtId: "",
                  })
                }
              >
                <option value="">All states</option>
                <option value="unassigned">Unassigned / No State</option>
                {states.map((state) => (
                  <option key={state.id} value={state.id}>
                    {state.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={filters.districtId ? "is-active-filter" : ""}>
              <span>District {filters.districtId && <span className="active-badge">• Active</span>}</span>
              <select
                className={filters.districtId ? "is-active-filter" : ""}
                value={filters.districtId}
                onChange={(e) =>
                  setFilters({ ...filters, districtId: e.target.value })
                }
              >
                <option value="">All districts</option>
                <option value="unassigned">Unassigned / No District</option>
                {districts.map((district) => (
                  <option key={district.id} value={district.id}>
                    {district.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={filters.search ? "is-active-filter" : ""}>
              <span>Search by keyword {filters.search && <span className="active-badge">• Active</span>}</span>
              <div className={`search ${filters.search ? "is-active-filter" : ""}`}>
                <Search />
                <input
                  placeholder="Name, mobile or owner"
                  value={filters.search}
                  onChange={(e) =>
                    setFilters({ ...filters, search: e.target.value })
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setAppliedFilters({ ...filters });
                      setData((prev) => ({ ...prev, page: 1 }));
                      load(1);
                    }
                  }}
                />
              </div>
            </label>
            <label className={filters.createdFrom ? "is-active-filter" : ""}>
              <span>Created From Date {filters.createdFrom && <span className="active-badge">• Active</span>}</span>
              <input
                type="date"
                className={filters.createdFrom ? "is-active-filter" : ""}
                value={filters.createdFrom}
                onChange={(e) =>
                  setFilters({ ...filters, createdFrom: e.target.value })
                }
              />
            </label>
            <label className={filters.createdTo ? "is-active-filter" : ""}>
              <span>Created To Date {filters.createdTo && <span className="active-badge">• Active</span>}</span>
              <input
                type="date"
                className={filters.createdTo ? "is-active-filter" : ""}
                value={filters.createdTo}
                onChange={(e) =>
                  setFilters({ ...filters, createdTo: e.target.value })
                }
              />
            </label>
            <div className="lead-filter-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setAppliedFilters({ ...filters });
                  setData((prev) => ({ ...prev, page: 1 }));
                  load(1);
                }}
              >
                <Search size={14} />
                Search
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={resetApprovalFilters}
                title="Reset Filters"
                style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
              >
                <RotateCcw size={14} />
                Reset {activeFilterChips.length > 0 && `(${activeFilterChips.length})`}
              </button>
            </div>
          </div>
        ) : mode === "list" ? (
          <div className="lead-list-filters">
            <label className={listFilters.leadOwnerId ? "is-active-filter" : ""}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Downline / Lead Owner {listFilters.leadOwnerId && <span className="active-badge">• Active</span>}</span>
                {listFilters.leadOwnerId && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const nextInc = !listFilters.includeDownline;
                      const next = {
                        ...listFilters,
                        includeDownline: nextInc,
                        leadOwnerId: listFilters.leadOwnerId,
                        ownLeads: false,
                        ownerRole: "",
                        memberUserId: "",
                      };
                      setListFilters(next);
                      setAppliedListFilters(next);
                      setData((prev) => ({ ...prev, page: 1 }));
                      load(1, next);
                    }}
                    style={{
                      border: listFilters.includeDownline ? "1px solid #2563eb" : "1px solid #cbd5e1",
                      background: listFilters.includeDownline ? "#eff6ff" : "#f8fafc",
                      color: listFilters.includeDownline ? "#1d4ed8" : "#475569",
                      borderRadius: "4px",
                      padding: "1px 6px",
                      fontSize: "9px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "3px",
                      textTransform: "none",
                    }}
                    title="Toggle between Direct Leads Only and Overall Team Leads"
                  >
                    {listFilters.includeDownline ? "👥 Overall Team" : "👤 Direct Only"}
                  </button>
                )}
              </div>
              <HierarchyUserSelect
                users={listOptions.owners || []}
                value={listFilters.leadOwnerId}
                onChange={(val) => {
                  const next = {
                    ...listFilters,
                    leadOwnerId: val,
                    includeDownline: false,
                    ownLeads: false,
                    ownerRole: "",
                    memberUserId: "",
                  };
                  setListFilters(next);
                  setAppliedListFilters(next);
                  setData((prev) => ({ ...prev, page: 1 }));
                  load(1, next);
                }}
                placeholder="All Downline Users"
                isActive={Boolean(listFilters.leadOwnerId)}
              />
            </label>
            <label className={listFilters.leadStep ? "is-active-filter" : ""}>
              <span>Workflow Stage {listFilters.leadStep && <span className="active-badge">• Active</span>}</span>
              <select
                className={listFilters.leadStep ? "is-active-filter" : ""}
                value={listFilters.leadStep}
                onChange={(e) => setListFilters({ ...listFilters, leadStep: e.target.value })}
              >
                <option value="">All Stages</option>
                {(listOptions.steps || []).map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={listFilters.stepStatus ? "is-active-filter" : ""}>
              <span>Step Status {listFilters.stepStatus && <span className="active-badge">• Active</span>}</span>
              <select
                className={listFilters.stepStatus ? "is-active-filter" : ""}
                value={listFilters.stepStatus}
                onChange={(e) => setListFilters({ ...listFilters, stepStatus: e.target.value })}
              >
                <option value="">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="in_progress">In Progress</option>
                <option value="new">New</option>
                <option value="rejected">Rejected</option>
                <option value="pending">Pending</option>
              </select>
            </label>
            <label className={listFilters.circleId && !lockedHierarchy.circleId ? "is-active-filter" : ""}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                Circle
                {lockedHierarchy.circleId ? (
                  <Lock size={10} color="#64748b" title="Locked to your hierarchy" />
                ) : (
                  listFilters.circleId && <span className="active-badge">• Active</span>
                )}
              </span>
              <HierarchyUserSelect
                users={circleOptions}
                value={lockedHierarchy.circleId || listFilters.circleId}
                disabled={Boolean(lockedHierarchy.circleId)}
                onChange={(val) =>
                  setListFilters({
                    ...listFilters,
                    circleId: val,
                    divisionId: lockedHierarchy.divisionId || "",
                    subDivisionId: lockedHierarchy.subDivisionId || "",
                    supervisorId: lockedHierarchy.supervisorId || "",
                  })
                }
                placeholder="All Circles"
                allOptionLabel="All Circles"
                searchPlaceholder="Search circle by name, mobile..."
                emptyText="No circles available"
                isActive={Boolean(listFilters.circleId && !lockedHierarchy.circleId)}
              />
            </label>
            <label className={listFilters.divisionId && !lockedHierarchy.divisionId ? "is-active-filter" : ""}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                Division
                {lockedHierarchy.divisionId ? (
                  <Lock size={10} color="#64748b" title="Locked to your hierarchy" />
                ) : (
                  listFilters.divisionId && <span className="active-badge">• Active</span>
                )}
              </span>
              <HierarchyUserSelect
                users={divisionOptions}
                value={lockedHierarchy.divisionId || listFilters.divisionId}
                disabled={Boolean(lockedHierarchy.divisionId)}
                onChange={(val) =>
                  setListFilters({
                    ...listFilters,
                    divisionId: val,
                    subDivisionId: lockedHierarchy.subDivisionId || "",
                    supervisorId: lockedHierarchy.supervisorId || "",
                  })
                }
                placeholder="All Divisions"
                allOptionLabel="All Divisions"
                searchPlaceholder="Search division by name, mobile..."
                emptyText="No divisions available"
                isActive={Boolean(listFilters.divisionId && !lockedHierarchy.divisionId)}
              />
            </label>
            <label className={listFilters.subDivisionId && !lockedHierarchy.subDivisionId ? "is-active-filter" : ""}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                Sub-Division
                {lockedHierarchy.subDivisionId ? (
                  <Lock size={10} color="#64748b" title="Locked to your hierarchy" />
                ) : (
                  listFilters.subDivisionId && <span className="active-badge">• Active</span>
                )}
              </span>
              <HierarchyUserSelect
                users={subDivisionOptions}
                value={lockedHierarchy.subDivisionId || listFilters.subDivisionId}
                disabled={Boolean(lockedHierarchy.subDivisionId)}
                onChange={(val) =>
                  setListFilters({
                    ...listFilters,
                    subDivisionId: val,
                    supervisorId: lockedHierarchy.supervisorId || "",
                  })
                }
                placeholder="All Sub-Divisions"
                allOptionLabel="All Sub-Divisions"
                searchPlaceholder="Search sub-division by name, mobile..."
                emptyText="No sub-divisions available"
                isActive={Boolean(listFilters.subDivisionId && !lockedHierarchy.subDivisionId)}
              />
            </label>
            <label className={listFilters.supervisorId && !lockedHierarchy.supervisorId ? "is-active-filter" : ""}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                Feeders
                {lockedHierarchy.supervisorId ? (
                  <Lock size={10} color="#64748b" title="Locked to your hierarchy" />
                ) : (
                  listFilters.supervisorId && <span className="active-badge">• Active</span>
                )}
              </span>
              <HierarchyUserSelect
                users={feederOptions}
                value={lockedHierarchy.supervisorId || listFilters.supervisorId}
                disabled={Boolean(lockedHierarchy.supervisorId)}
                onChange={(val) => setListFilters({ ...listFilters, supervisorId: val })}
                placeholder="All Feeders"
                allOptionLabel="All Feeders"
                searchPlaceholder="Search feeder by name, mobile..."
                emptyText="No feeders available"
                isActive={Boolean(listFilters.supervisorId && !lockedHierarchy.supervisorId)}
              />
            </label>
            <label className={listFilters.installerId ? "is-active-filter" : ""}>
              <span>Installers {listFilters.installerId && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.installerId ? "is-active-filter" : ""} value={listFilters.installerId} onChange={(e)=>setListFilters({...listFilters,installerId:e.target.value})}>
                <option value="">All Installers</option>
                {(listOptions.installers || []).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <label className={listFilters.search ? "is-active-filter" : ""}>
              <span>Search By Keyword {listFilters.search && <span className="active-badge">• Active</span>}</span>
              <div className={`search ${listFilters.search ? "is-active-filter" : ""}`}>
                <Search/>
                <input value={listFilters.search} onChange={(e)=>setListFilters({...listFilters,search:e.target.value})} onKeyDown={(e)=>{if(e.key==="Enter"){setAppliedListFilters({...listFilters});setData((prev)=>({...prev,page:1}));load(1);}}} placeholder="Name, mobile, consumer no"/>
              </div>
            </label>
            <label className={listFilters.stateId ? "is-active-filter" : ""}>
              <span>State {listFilters.stateId && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.stateId ? "is-active-filter" : ""} value={listFilters.stateId} onChange={(e)=>setListFilters({...listFilters,stateId:e.target.value,districtId:"",cityId:""})}>
                <option value="">All States</option>
                <option value="unassigned">Unassigned / No State</option>
                {states.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <label className={listFilters.districtId ? "is-active-filter" : ""}>
              <span>District {listFilters.districtId && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.districtId ? "is-active-filter" : ""} value={listFilters.districtId} onChange={(e)=>setListFilters({...listFilters,districtId:e.target.value,cityId:""})}>
                <option value="">All Districts</option>
                <option value="unassigned">Unassigned / No District</option>
                {districts.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <label className={listFilters.cityId ? "is-active-filter" : ""}>
              <span>City {listFilters.cityId && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.cityId ? "is-active-filter" : ""} value={listFilters.cityId} onChange={(e)=>setListFilters({...listFilters,cityId:e.target.value})}>
                <option value="">All Cities</option>
                <option value="unassigned">Unassigned / No City</option>
                {cities.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <label className={listFilters.createdFrom ? "is-active-filter" : ""}>
              <span>Created From Date {listFilters.createdFrom && <span className="active-badge">• Active</span>}</span>
              <input type="date" className={listFilters.createdFrom ? "is-active-filter" : ""} value={listFilters.createdFrom} onChange={(e)=>setListFilters({...listFilters,createdFrom:e.target.value})}/>
            </label>
            <label className={listFilters.createdTo ? "is-active-filter" : ""}>
              <span>Created To Date {listFilters.createdTo && <span className="active-badge">• Active</span>}</span>
              <input type="date" className={listFilters.createdTo ? "is-active-filter" : ""} value={listFilters.createdTo} onChange={(e)=>setListFilters({...listFilters,createdTo:e.target.value})}/>
            </label>
            <label className={listFilters.applicationNumber ? "is-active-filter" : ""}>
              <span>Application Number {listFilters.applicationNumber && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.applicationNumber ? "is-active-filter" : ""} value={listFilters.applicationNumber} onChange={(e)=>setListFilters({...listFilters,applicationNumber:e.target.value})}>
                <option value="">All Applications</option>
                {listOptions.applications.map(x=><option key={x} value={x}>{x}</option>)}
              </select>
            </label>
            <label className={listFilters.assignmentStatus ? "is-active-filter" : ""}>
              <span>Assignment {listFilters.assignmentStatus && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.assignmentStatus ? "is-active-filter" : ""} value={listFilters.assignmentStatus} onChange={(e)=>setListFilters({...listFilters,assignmentStatus:e.target.value})}>
                <option value="">All Assignment</option>
                <option value="assigned">Assigned</option>
                <option value="unassigned">Unassigned</option>
              </select>
            </label>
            <label className={listFilters.sanctionedLoad ? "is-active-filter" : ""}>
              <span>Sanctioned Load {listFilters.sanctionedLoad && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.sanctionedLoad ? "is-active-filter" : ""} value={listFilters.sanctionedLoad} onChange={(e)=>setListFilters({...listFilters,sanctionedLoad:e.target.value})}>
                <option value="">All Loads</option>
                {listOptions.sanctionedLoads.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}
              </select>
            </label>
            <label className={listFilters.clientStatus ? "is-active-filter" : ""}>
              <span>Client Status {listFilters.clientStatus && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.clientStatus ? "is-active-filter" : ""} value={listFilters.clientStatus} onChange={(e)=>setListFilters({...listFilters,clientStatus:e.target.value})}>
                <option value="">All Status</option>
                <option value="ACTIVE">🟢 ACTIVE</option>
                <option value="DECEASED">🔴 DECEASED</option>
              </select>
            </label>
            <div className="lead-filter-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setAppliedListFilters({ ...listFilters });
                  setData((prev) => ({ ...prev, page: 1 }));
                  load(1);
                }}
              >
                <Search size={14} />
                Search
              </button>
              <button
                type="button"
                className="danger-button"
                onClick={resetListFilters}
                title="Reset Filters"
                style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                <RotateCcw size={14} />
                Reset {activeFilterChips.length > 0 && `(${activeFilterChips.length})`}
              </button>
            </div>
          </div>
        ) : mode === "closure" ? (
          <div className="lead-closure-filters">
            <label className={listFilters.leadOwnerId ? "is-active-filter" : ""}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Downline / Lead Owner {listFilters.leadOwnerId && <span className="active-badge">• Active</span>}</span>
                {listFilters.leadOwnerId && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const nextInc = !listFilters.includeDownline;
                      const next = {
                        ...listFilters,
                        includeDownline: nextInc,
                        leadOwnerId: listFilters.leadOwnerId,
                        ownLeads: false,
                        ownerRole: "",
                        memberUserId: "",
                      };
                      setListFilters(next);
                      setAppliedListFilters(next);
                      setData((prev) => ({ ...prev, page: 1 }));
                      load(1, next);
                    }}
                    style={{
                      border: listFilters.includeDownline ? "1px solid #2563eb" : "1px solid #cbd5e1",
                      background: listFilters.includeDownline ? "#eff6ff" : "#f8fafc",
                      color: listFilters.includeDownline ? "#1d4ed8" : "#475569",
                      borderRadius: "4px",
                      padding: "1px 6px",
                      fontSize: "9px",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "3px",
                      textTransform: "none",
                    }}
                    title="Toggle between Direct Leads Only and Overall Team Leads"
                  >
                    {listFilters.includeDownline ? "👥 Overall Team" : "👤 Direct Only"}
                  </button>
                )}
              </div>
              <HierarchyUserSelect
                users={listOptions.owners || []}
                value={listFilters.leadOwnerId}
                onChange={(val) => {
                  const next = {
                    ...listFilters,
                    leadOwnerId: val,
                    includeDownline: false,
                    ownLeads: false,
                    ownerRole: "",
                    memberUserId: "",
                  };
                  setListFilters(next);
                  setAppliedListFilters(next);
                  setData((prev) => ({ ...prev, page: 1 }));
                  load(1, next);
                }}
                placeholder="All Downline Users"
                isActive={Boolean(listFilters.leadOwnerId)}
              />
            </label>
            <label className={listFilters.leadStep ? "is-active-filter" : ""}>
              <span>Workflow Stage {listFilters.leadStep && <span className="active-badge">• Active</span>}</span>
              <select
                className={listFilters.leadStep ? "is-active-filter" : ""}
                value={listFilters.leadStep}
                onChange={(e) => setListFilters({ ...listFilters, leadStep: e.target.value })}
              >
                <option value="">All Stages</option>
                {(listOptions.steps || []).map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={listFilters.stepStatus ? "is-active-filter" : ""}>
              <span>Step Status {listFilters.stepStatus && <span className="active-badge">• Active</span>}</span>
              <select
                className={listFilters.stepStatus ? "is-active-filter" : ""}
                value={listFilters.stepStatus}
                onChange={(e) => setListFilters({ ...listFilters, stepStatus: e.target.value })}
              >
                <option value="">All Statuses</option>
                <option value="completed">Completed</option>
                <option value="in_progress">In Progress</option>
                <option value="new">New</option>
                <option value="rejected">Rejected</option>
                <option value="pending">Pending</option>
              </select>
            </label>
            <label className={listFilters.stateId ? "is-active-filter" : ""}>
              <span>State {listFilters.stateId && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.stateId ? "is-active-filter" : ""} value={listFilters.stateId} onChange={(e)=>setListFilters({...listFilters,stateId:e.target.value,districtId:""})}>
                <option value="">All States</option>
                <option value="unassigned">Unassigned / No State</option>
                {states.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <label className={listFilters.districtId ? "is-active-filter" : ""}>
              <span>District {listFilters.districtId && <span className="active-badge">• Active</span>}</span>
              <select className={listFilters.districtId ? "is-active-filter" : ""} value={listFilters.districtId} onChange={(e)=>setListFilters({...listFilters,districtId:e.target.value})}>
                <option value="">All Districts</option>
                <option value="unassigned">Unassigned / No District</option>
                {districts.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </label>
            <label className={listFilters.search ? "is-active-filter" : ""}>
              <span>Search By Keyword {listFilters.search && <span className="active-badge">• Active</span>}</span>
              <div className={`search ${listFilters.search ? "is-active-filter" : ""}`}>
                <Search/>
                <input value={listFilters.search} onChange={(e)=>setListFilters({...listFilters,search:e.target.value})} onKeyDown={(e)=>{if(e.key==="Enter"){setAppliedListFilters({...listFilters});setData((prev)=>({...prev,page:1}));load(1, listFilters);}}} placeholder="Name, mobile, email, Aadhaar"/>
              </div>
            </label>
            <label className={listFilters.createdFrom ? "is-active-filter" : ""}>
              <span>Created From Date {listFilters.createdFrom && <span className="active-badge">• Active</span>}</span>
              <input type="date" className={listFilters.createdFrom ? "is-active-filter" : ""} value={listFilters.createdFrom} onChange={(e)=>setListFilters({...listFilters,createdFrom:e.target.value})}/>
            </label>
            <label className={listFilters.createdTo ? "is-active-filter" : ""}>
              <span>Created To Date {listFilters.createdTo && <span className="active-badge">• Active</span>}</span>
              <input type="date" className={listFilters.createdTo ? "is-active-filter" : ""} value={listFilters.createdTo} onChange={(e)=>setListFilters({...listFilters,createdTo:e.target.value})}/>
            </label>
            <div className="lead-filter-actions">
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setAppliedListFilters({ ...listFilters });
                  setData((prev) => ({ ...prev, page: 1 }));
                  load(1, listFilters);
                }}
              >
                <Search size={14} />
                Search
              </button>
              <button
                type="button"
                className="danger-button"
                onClick={resetListFilters}
                title="Reset Filters"
                style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                <RotateCcw size={14} />
                Reset {activeFilterChips.length > 0 && `(${activeFilterChips.length})`}
              </button>
            </div>
          </div>
        ) : (
          <div className="filters">
            <div className="search">
              <Search />
              <input
                placeholder="Search name, phone or owner"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            {mode === "list" && (
              <select
                value={lifecycleStatus}
                onChange={(e) => setLifecycleStatus(e.target.value)}
              >
                <option value="">All lifecycle</option>
                <option value="open">Open</option>
                <option value="closed">Closed</option>
              </select>
            )}
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setSearch("");
                setLifecycleStatus(pageConfig.lifecycleStatus || "");
                setData((prev) => ({ ...prev, page: 1 }));
              }}
              title="Reset Filters"
            >
              <RotateCcw size={14} />
              Reset
            </button>
          </div>
        )}
        {activeFilterChips.length > 0 && (
          <div className="active-filters-bar">
            <div className="active-filters-label">
              <Filter size={12} color="#2563eb" />
              <span>Applied Filters ({activeFilterChips.length}):</span>
            </div>
            <div className="active-filters-chips">
              {activeFilterChips.map((chip) => (
                <span key={chip.key} className="active-filter-chip">
                  <strong>{chip.label}:</strong> {chip.display}
                  <button
                    type="button"
                    onClick={chip.onRemove}
                    title={`Remove ${chip.label} filter`}
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <button
                type="button"
                className="clear-all-filters-btn"
                onClick={mode === "approval" ? resetApprovalFilters : resetListFilters}
                title="Clear all active filters"
              >
                <RotateCcw size={11} />
                Clear All
              </button>
            </div>
          </div>
        )}
        {/* Quick Role & Team Member Filter Bar */}
        {(roleCounts.length > 0 || (teamMembers && teamMembers.length > 0)) && (
          <div className="lead-role-filter-strip">
            <span className="role-filter-label">
              <Users size={13} style={{ color: "#2563eb" }} />
              <span>Team Roles:</span>
            </span>
            <div className="role-pills-list">
              <button
                type="button"
                className={`role-pill ${!(mode === "approval" ? appliedFilters.ownerRole : appliedListFilters.ownerRole) ? "active" : ""}`}
                onClick={() => {
                  if (mode === "approval") {
                    setFilters((prev) => ({ ...prev, ownerRole: "", memberUserId: "" }));
                    setAppliedFilters((prev) => ({ ...prev, ownerRole: "", memberUserId: "" }));
                  } else {
                    setListFilters((prev) => ({ ...prev, ownerRole: "", memberUserId: "" }));
                    setAppliedListFilters((prev) => ({ ...prev, ownerRole: "", memberUserId: "" }));
                  }
                  setData((prev) => ({ ...prev, page: 1 }));
                  load(1);
                }}
              >
                <span>All Roles</span>
                <span className="role-count-badge">
                  {roleCounts.reduce((acc, curr) => acc + curr.count, 0) || data.total}
                </span>
              </button>
              {roleCounts.map((rc) => {
                const currentRole = mode === "approval" ? appliedFilters.ownerRole : appliedListFilters.ownerRole;
                const isSelected = currentRole === rc.roleCode;
                return (
                  <button
                    key={rc.roleCode}
                    type="button"
                    className={`role-pill ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      const nextRole = isSelected ? "" : rc.roleCode;
                      if (mode === "approval") {
                        setFilters((prev) => ({ ...prev, ownerRole: nextRole, memberUserId: "" }));
                        setAppliedFilters((prev) => ({ ...prev, ownerRole: nextRole, memberUserId: "" }));
                      } else {
                        setListFilters((prev) => ({ ...prev, ownerRole: nextRole, memberUserId: "" }));
                        setAppliedListFilters((prev) => ({ ...prev, ownerRole: nextRole, memberUserId: "" }));
                      }
                      setData((prev) => ({ ...prev, page: 1 }));
                      load(1);
                    }}
                    title={`Filter by ${rc.roleName}`}
                  >
                    {isSelected && <Check size={11} />}
                    <span>{rc.roleName}</span>
                    <span className="role-count-badge">{rc.count}</span>
                  </button>
                );
              })}
            </div>

            {teamMembers && teamMembers.length > 0 && (
              <div className="team-member-selector-wrap">
                <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#64748b" }}>Member:</span>
                <select
                  value={(mode === "approval" ? appliedFilters.memberUserId : appliedListFilters.memberUserId) || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (mode === "approval") {
                      setFilters((prev) => ({ ...prev, memberUserId: val }));
                      setAppliedFilters((prev) => ({ ...prev, memberUserId: val }));
                    } else {
                      setListFilters((prev) => ({ ...prev, memberUserId: val }));
                      setAppliedListFilters((prev) => ({ ...prev, memberUserId: val }));
                    }
                    setData((prev) => ({ ...prev, page: 1 }));
                    load(1);
                  }}
                  style={{
                    height: "26px",
                    fontSize: "11px",
                    padding: "2px 6px",
                    borderRadius: "4px",
                    border: (mode === "approval" ? appliedFilters.memberUserId : appliedListFilters.memberUserId) ? "1.5px solid #2563eb" : "1px solid #cbd5e1",
                    background: (mode === "approval" ? appliedFilters.memberUserId : appliedListFilters.memberUserId) ? "#eff6ff" : "#fff",
                    color: (mode === "approval" ? appliedFilters.memberUserId : appliedListFilters.memberUserId) ? "#1d4ed8" : "#334155",
                    fontWeight: (mode === "approval" ? appliedFilters.memberUserId : appliedListFilters.memberUserId) ? 700 : 500,
                    maxWidth: "200px",
                  }}
                >
                  <option value="">All Team Members ({teamMembers.length})</option>
                  {(
                    (mode === "approval" ? appliedFilters.ownerRole : appliedListFilters.ownerRole)
                      ? teamMembers.filter((m) => m.roleCode === (mode === "approval" ? appliedFilters.ownerRole : appliedListFilters.ownerRole))
                      : teamMembers
                  ).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.roleName || m.role_name || "User"})
                    </option>
                  ))}
                </select>
                {(mode === "approval" ? appliedFilters.memberUserId : appliedListFilters.memberUserId) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (mode === "approval") {
                        setFilters((prev) => ({ ...prev, memberUserId: "" }));
                        setAppliedFilters((prev) => ({ ...prev, memberUserId: "" }));
                      } else {
                        setListFilters((prev) => ({ ...prev, memberUserId: "" }));
                        setAppliedListFilters((prev) => ({ ...prev, memberUserId: "" }));
                      }
                      setData((prev) => ({ ...prev, page: 1 }));
                      load(1);
                    }}
                    style={{
                      border: "none",
                      background: "transparent",
                      cursor: "pointer",
                      padding: "2px",
                      color: "#dc2626",
                      display: "inline-flex",
                      alignItems: "center",
                    }}
                    title="Clear Member Filter"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {mode === "approval" && !showTrashed && (
          <div className="authenticity-banner">
            <ShieldCheck />
            <div>
              <strong>Authenticity Verification</strong>
              <small>
                Only pending leads are shown. Verified leads move to Lead List.
              </small>
            </div>
            {selected.length > 0 && (
              <div className="bulk-lead-actions" style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#166534" }}>{selected.length} selected</span>
                <button
                  className="primary-button"
                  style={{ height: "30px", borderRadius: "2px", fontSize: "11px", gap: "6px", background: "#16a34a", borderColor: "#15803d" }}
                  disabled={actionBusy}
                  onClick={() => setConfirmVerify(true)}
                >
                  <Check size={14} />
                  Mark Verified
                </button>
                {canAssignLeads && (
                  <button
                    type="button"
                    className="primary-button"
                    style={{ height: "30px", borderRadius: "2px", fontSize: "11px", gap: "6px" }}
                    onClick={() => setShowAssignModal(true)}
                  >
                    <UserCheck size={14} />
                    Assign To
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    className="secondary-button"
                    style={{
                      height: "30px",
                      borderRadius: "2px",
                      fontSize: "11px",
                      gap: "6px",
                      background: "#fff",
                      borderColor: "#0284c7",
                      color: "#0369a1",
                      fontWeight: 600,
                    }}
                    onClick={() => setShowAssignOwnerModal(true)}
                  >
                    <Users size={14} />
                    Assign Owner
                  </button>
                )}
                {(can("leads.delete") || isAdmin) && (
                  <button
                    className="danger-button"
                    style={{ height: "30px", borderRadius: "2px", fontSize: "11px", gap: "6px" }}
                    disabled={actionBusy}
                    onClick={() => setConfirmTrash(true)}
                  >
                    <Trash2 size={14} />
                    Move to Trash
                  </button>
                )}
              </div>
            )}
          </div>
        )}
        {error && <div className="alert error table-alert">{error}</div>}
        {(mode === "list" || mode === "approval") && showTrashed && (
          <div className="authenticity-banner" style={{ background: "#fef2f2", borderColor: "#fecaca", color: "#991b1b", marginBottom: "12px" }}>
            <Trash2 size={18} style={{ color: "#dc2626" }} />
            <div>
              <strong style={{ color: "#991b1b" }}>Trash Bin (Deleted Leads)</strong>
              <small style={{ color: "#b91c1c" }}>
                Leads here are soft-deleted. Click <strong>Restore</strong> to recover them back to {mode === "approval" ? "the pending approval list" : "active list"} or <strong>Permanent Delete</strong> to wipe them from the database and remove linked user records.
              </small>
            </div>
            {selected.length > 0 && (
              <div className="bulk-lead-actions" style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: "#991b1b" }}>{selected.length} trashed lead(s) selected</span>
                <button
                  type="button"
                  className="primary-button"
                  style={{ height: "30px", borderRadius: "2px", fontSize: "11px", gap: "6px", background: "#16a34a", borderColor: "#15803d" }}
                  disabled={actionBusy}
                  onClick={() => setConfirmRestore(true)}
                >
                  <RotateCcw size={14} />
                  Restore Selected
                </button>
                <button
                  type="button"
                  className="danger-button"
                  style={{ height: "30px", borderRadius: "2px", fontSize: "11px", gap: "6px" }}
                  disabled={actionBusy}
                  onClick={() => setConfirmPermanentDelete(true)}
                >
                  <Trash2 size={14} />
                  Permanent Delete Selected
                </button>
              </div>
            )}
          </div>
        )}
        {mode !== "approval" && !showTrashed && selected.length > 0 && (
          <div className="authenticity-banner" style={{ background: "#f0fdf4", borderColor: "#bbf7d0", marginBottom: "10px" }}>
            <UserCheck size={18} style={{ color: "#16a34a" }} />
            <div>
              <strong style={{ color: "#15803d" }}>Selected Actions</strong>
              <small>Perform actions on selected leads.</small>
            </div>
            <div className="bulk-lead-actions" style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "#166534" }}>{selected.length} lead(s) selected</span>
              <button
                type="button"
                className="secondary-button"
                style={{
                  height: "30px",
                  borderRadius: "2px",
                  fontSize: "11px",
                  gap: "6px",
                  background: "#fff",
                  borderColor: "#059669",
                  color: "#047857",
                  fontWeight: 600,
                }}
                disabled={consentCheckLoading}
                onClick={handleOpenConsentModal}
              >
                {consentCheckLoading ? <Loader2 size={14} className="spin" /> : <Download size={14} />}
                {consentCheckLoading ? "Checking…" : "Download Consent Form"}
              </button>
              {canAssignLeads && (
                <button
                  type="button"
                  className="primary-button"
                  style={{ height: "30px", borderRadius: "2px", fontSize: "11px", gap: "6px" }}
                  onClick={() => setShowAssignModal(true)}
                >
                  <UserCheck size={14} />
                  Assign To
                </button>
              )}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    className="secondary-button"
                    style={{
                      height: "30px",
                      borderRadius: "2px",
                      fontSize: "11px",
                      gap: "6px",
                      background: "#fff",
                      borderColor: "#0284c7",
                      color: "#0369a1",
                      fontWeight: 600,
                    }}
                    onClick={() => setShowAssignOwnerModal(true)}
                  >
                    <Users size={14} />
                    Assign Owner
                  </button>
                  {/* Assign Supervisor hidden for now as requested */}
                  {/* <button
                    type="button"
                    className="secondary-button"
                    style={{ height: "30px", borderRadius: "2px", fontSize: "11px", gap: "6px", background: "#f8fafc", borderColor: "#cbd5e1", color: "#334155" }}
                    onClick={() => setShowSupervisorModal(true)}
                  >
                    <UserCheck size={14} style={{ color: "#4f46e5" }} />
                    Assign Supervisor
                  </button> */}
                </>
              )}
              {(can("leads.delete") || isAdmin) && (
                <button
                  type="button"
                  className="danger-button"
                  style={{ height: "30px", borderRadius: "2px", fontSize: "11px", gap: "6px" }}
                  onClick={() => setConfirmTrash(true)}
                >
                  <Trash2 size={14} />
                  Move to Trash
                </button>
              )}
            </div>
          </div>
        )}
        {assignSuccess && (
          <div className="alert success" style={{ marginBottom: "10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>{assignSuccess}</span>
            <button type="button" style={{ background: "none", border: "none", cursor: "pointer", color: "inherit" }} onClick={() => setAssignSuccess("")}>×</button>
          </div>
        )}
        {actionSuccess && (
          <div className="alert success" style={{ marginBottom: "10px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span>{actionSuccess}</span>
            <button type="button" style={{ background: "none", border: "none", cursor: "pointer", color: "inherit" }} onClick={() => setActionSuccess("")}>×</button>
          </div>
        )}
        {/* Quick Toolbar above Table */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "10px",
            padding: "8px 12px",
            background: "#f8fafc",
            border: "1px solid var(--line)",
            borderBottom: "none",
            borderTopLeftRadius: "6px",
            borderTopRightRadius: "6px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "12px", color: "#475569" }}>
            <span style={{ fontWeight: 700, color: "#1e293b" }}>Total Records:</span>
            <span style={{ fontWeight: 600, color: "#0284c7" }}>{data.total || 0} leads</span>
            <span style={{ color: "#cbd5e1" }}>|</span>
            <span>
              Showing: <strong>{data.items?.length || 0}</strong> on page {data.page} of {data.totalPages || 1}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              onClick={() => setShowColumnModal(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "4px 10px",
                borderRadius: "5px",
                fontSize: "11px",
                fontWeight: 700,
                border: "1px solid #cbd5e1",
                backgroundColor: "#ffffff",
                color: "#334155",
                cursor: "pointer",
              }}
              title="Show or hide table columns"
            >
              <SlidersHorizontal size={13} />
              <span>Customize Columns ({(visibleColumnKeys || []).length}/{allModeColumns.length})</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting || (data.items || []).length === 0}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "4px 10px",
                borderRadius: "5px",
                fontSize: "11px",
                fontWeight: 700,
                border: "1px solid #10b981",
                backgroundColor: "#ecfdf5",
                color: "#065f46",
                cursor: isExporting || (data.items || []).length === 0 ? "not-allowed" : "pointer",
              }}
              title={
                (data.items || []).length === 0
                  ? "No records to export"
                  : `Export currently visible ${visibleColumnKeys?.length || 0} columns to Excel`
              }
            >
              {isExporting ? <Loader2 size={13} className="spin" /> : <FileSpreadsheet size={13} color="#059669" />}
              <span>{isExporting ? "Exporting..." : "Export Excel"}</span>
            </button>
          </div>
        </div>

        <div className={`table-wrap ${mode!=="approval"?"wide-leads-table-wrap":""}`}>
          <table className={mode!=="approval"?"wide-leads-table":""}>
            <thead>
              {mode === "approval" ? (
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleAll}
                    />
                  </th>
                  <th>SR.NO</th>
                  {isColVisible("owner") && <th>Lead Owner</th>}
                  {isColVisible("paymentAmount") && <th>Payment</th>}
                  {isColVisible("statusOnPmPortal") && <th>Status on PM Portal</th>}
                  {isColVisible("addedBy") && <th>Added By</th>}
                  {isColVisible("name") && <th>Lead Title</th>}
                  {isColVisible("phone") && <th>Phone</th>}
                  {isColVisible("state") && <th>State</th>}
                  {isColVisible("district") && <th>District</th>}
                  {isColVisible("city") && <th>City</th>}
                  {isColVisible("joinAs") && <th>Join As</th>}
                  {isColVisible("createdAt") && <th>Created At</th>}
                  {isColVisible("actions") && <th>Action</th>}
                </tr>
              ) : (
                <tr>
                  <th><input type="checkbox" checked={allSelected} onChange={toggleAll} /></th>
                  <th>SR.NO</th>
                  {isColVisible("name") && <th>Lead Title</th>}
                  {isColVisible("fatherName") && <th>Father Name</th>}
                  {isColVisible("owner") && <th>Lead Owner</th>}
                  {isColVisible("paymentAmount") && <th>Payment</th>}
                  {isColVisible("statusOnPmPortal") && <th>Status on PM Portal</th>}
                  {mode === "closure" && isColVisible("leadLostReason") && (
                    <th style={{ width: "230px", minWidth: "230px", maxWidth: "230px" }}>Lead Lost Reason</th>
                  )}
                  {isColVisible("consumerNo") && <th>Consumer No</th>}
                  {isColVisible("newMeterNo") && <th>New Meter No</th>}
                  {isColVisible("feederName") && <th>Feeder Name</th>}
                  {isColVisible("applicationNumber") && <th>Application Number</th>}
                  {isColVisible("sanctionedLoad") && <th>Sanction Load</th>}
                  {isColVisible("appliedCapacity") && <th>Applied Capacity</th>}
                  {isColVisible("installationDate") && <th>Installation Date</th>}
                  {isColVisible("projectCost") && <th>Project Cost</th>}
                  {isColVisible("joinAs") && <th>Join As</th>}
                  {isColVisible("addedBy") && <th>Added By</th>}
                  {isColVisible("assignedTo") && <th>Assigned To</th>}
                  {isColVisible("divisionMember") && <th>Division</th>}
                  {isColVisible("subDivisionMember") && <th>Sub Division</th>}
                  {isColVisible("supervisor") && <th>Feeder</th>}
                  {isColVisible("phone") && <th>Phone</th>}
                  {isColVisible("address") && <th>Address</th>}
                  {isColVisible("state") && <th>State</th>}
                  {isColVisible("district") && <th>District</th>}
                  {isColVisible("city") && <th>City</th>}
                  {isColVisible("adminMessage") && <th>Admin Message</th>}
                  {isColVisible("createdAt") && <th>Created At</th>}
                  {isColVisible("janSamarthId") && <th>Jan Samarth ID</th>}
                  {isColVisible("janSamarthIfsc") && <th>Jan Samarth IFSC</th>}
                  {isColVisible("janSamarthBranch") && <th>Jan Samarth Branch</th>}
                  {isColVisible("janSamarthBank") && <th>Jan Samarth Bank</th>}
                  {isColVisible("subsidyAccountHolder") && <th>Subsidy Account Holder</th>}
                  {isColVisible("subsidyAccountNo") && <th>Subsidy Account No</th>}
                  {isColVisible("subsidyIfsc") && <th>Subsidy IFSC</th>}
                  {isColVisible("subsidyBranch") && <th>Subsidy Branch</th>}
                  {isColVisible("subsidyBank") && <th>Subsidy Bank</th>}
                  {isColVisible("loanAccountHolder") && <th>Loan Account Holder</th>}
                  {isColVisible("loanAccountNo") && <th>Loan Account No</th>}
                  {isColVisible("loanIfsc") && <th>Loan IFSC</th>}
                  {isColVisible("loanBranch") && <th>Loan Branch</th>}
                  {isColVisible("loanBank") && <th>Loan Bank</th>}
                  {mode !== "closure" && isColVisible("actions") && <th className="actions-column">Action</th>}
                </tr>
              )}
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={visibleTotalCols} className="table-empty">
                    Loading leads…
                  </td>
                </tr>
              ) : !data.items.length ? (
                <tr>
                  <td colSpan={visibleTotalCols} className="table-empty">
                    No matching leads found.
                  </td>
                </tr>
              ) : (
                data.items.map((lead, index) =>
                  mode === "approval" ? (
                    <tr key={lead.id}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selected.includes(lead.id)}
                          onChange={() => toggle(lead.id)}
                        />
                      </td>
                      <td>{(data.page - 1) * (pageSize === 'all' ? (data.total || 0) : Number(pageSize || 20)) + index + 1}</td>
                      {isColVisible("owner") && (
                        <td>
                          {lead.owner.name}
                          <small className="cell-sub">
                            {lead.owner.roleName}
                          </small>
                        </td>
                      )}
                      {isColVisible("paymentAmount") && (
                        <td style={{ whiteSpace: "nowrap" }}>
                          {lead.paymentAmount > 0 ? (
                            <span style={{
                              fontWeight: 700,
                              color: "#0f766e",
                              background: "#f0fdfa",
                              border: "1px solid #ccfbf1",
                              padding: "2px 7px",
                              borderRadius: "4px",
                              fontSize: "12px",
                              display: "inline-block"
                            }}>
                              ₹{Number(lead.paymentAmount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          ) : (
                            <span style={{ color: "#94a3b8", fontSize: "12px" }}>—</span>
                          )}
                        </td>
                      )}
                      {isColVisible("statusOnPmPortal") && (
                        <td>
                          {lead.statusOnPmPortal ? (
                            <span style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '3px 8px', borderRadius: '4px', fontSize: '11.5px', fontWeight: 600, color: '#334155', display: 'inline-block', whiteSpace: 'nowrap' }}>
                              {lead.statusOnPmPortal}
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>—</span>
                          )}
                        </td>
                      )}
                      {isColVisible("addedBy") && <td>{lead.addedBy}</td>}
                      {isColVisible("name") && (
                        <td>
                          <div className="lead-title-cell">
                            <div className="lead-title-row">
                              <Link className="lead-name-link" to={`/leads/${lead.id}/workflow`} title="Open Lead Workflow">
                                <strong>{lead.name}</strong>
                              </Link>
                              {lead.owner && (
                                <button
                                  type="button"
                                  className="lead-hierarchy-button"
                                  title={`View hierarchy for ${lead.name}`}
                                  aria-label={`View hierarchy for ${lead.name}`}
                                  onClick={() => setViewingHierarchy({
                                    member: lead.owner,
                                    leadName: lead.name,
                                    leadId: lead.id,
                                  })}
                                >
                                  <Network />
                                </button>
                              )}
                            </div>
                            <small className="lead-title-phone">{lead.phone || "No phone"}</small>
                            <small className="cell-sub">Legacy #{lead.legacyId || lead.id}</small>
                          </div>
                        </td>
                      )}
                      {isColVisible("phone") && <td>{lead.phone}</td>}
                      {isColVisible("state") && <td>{lead.state || "—"}</td>}
                      {isColVisible("district") && <td>{lead.district || "—"}</td>}
                      {isColVisible("city") && <td>{lead.city || "—"}</td>}
                      {isColVisible("joinAs") && <td>{lead.joinAs || "—"}</td>}
                      {isColVisible("createdAt") && <td>{formatDate(lead.createdAt)}</td>}
                      {isColVisible("actions") && (
                        <td>
                          <div className="row-actions">
                            {showTrashed ? (
                              <>
                                <button
                                  type="button"
                                  className="icon-button"
                                  style={{ color: "#16a34a", borderColor: "#bbf7d0", background: "#f0fdf4" }}
                                  title="Restore lead to pending list"
                                  onClick={() => {
                                    setSelected([lead.id]);
                                    setConfirmRestore(true);
                                  }}
                                >
                                  <RotateCcw size={15} />
                                </button>
                                {(can("leads.delete") || isAdmin) && (
                                  <button
                                    type="button"
                                    className="icon-button delete-action"
                                    title="Permanently delete from database"
                                    onClick={() => {
                                      setSelected([lead.id]);
                                      setConfirmPermanentDelete(true);
                                    }}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <button
                                  className="icon-button approve-action"
                                  title="Mark verified"
                                  onClick={() => {
                                    setSelected([lead.id]);
                                    setConfirmVerify(true);
                                  }}
                                >
                                  <Check />
                                </button>
                                {(can("leads.delete") || isAdmin) && (
                                  <button
                                    className="icon-button delete-action"
                                    title="Move to trash"
                                    onClick={() => {
                                      setSelected([lead.id]);
                                      setConfirmTrash(true);
                                    }}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ) : (
                    <tr key={lead.id}>
                      <td><input type="checkbox" checked={selected.includes(lead.id)} onChange={()=>toggle(lead.id)} /></td>
                      <td>{(data.page - 1) * (pageSize === 'all' ? (data.total || 0) : Number(pageSize || 20)) + index + 1}</td>
                      {isColVisible("name") && (
                        <td>
                          <div className="lead-title-cell">
                            <div className="lead-title-row">
                              <Link className="lead-name-link" to={`/leads/${lead.id}/workflow`}>
                                <strong>{lead.name}</strong>
                              </Link>
                              {mode === "closure" && (
                                <span className={`lead-badge ${lead.closureOutcome === "closed_won" ? "closed_won" : "closed_lost"}`}>
                                  {lead.closureOutcome === "closed_won" ? "Closed Won" : "Closed Lost"}
                                </span>
                              )}
                              <button
                                type="button"
                                className="lead-hierarchy-button"
                                title={`View hierarchy for ${lead.name}`}
                                aria-label={`View hierarchy for ${lead.name}`}
                                onClick={() => setViewingHierarchy({
                                  member: lead.owner,
                                  leadName: lead.name,
                                  leadId: lead.id,
                                })}
                              >
                                <Network />
                              </button>
                              {/* Site Survey link hidden for now as requested */}
                              {/* <Link
                                to={`/leads/${lead.id}/survey`}
                                className="lead-hierarchy-button"
                                title={`Site Survey Report for ${lead.name}`}
                                aria-label={`Site Survey Report for ${lead.name}`}
                                style={{ color: "#16a34a", textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                              >
                                <ClipboardCheck size={14} />
                              </Link> */}
                            </div>
                            <small className="lead-title-phone">{lead.phone || "No phone"}</small>
                            <small className="cell-sub">Legacy #{lead.legacyId||lead.id}</small>
                            {lead.assignedTo && (
                              <small
                                style={{
                                  display: "inline-block",
                                  color: "#0369a1",
                                  background: "#f0f9ff",
                                  border: "1px solid #bae6fd",
                                  padding: "2px 6px",
                                  borderRadius: "2px",
                                  fontSize: "10px",
                                  fontWeight: 600,
                                  marginTop: "3px",
                                  width: "fit-content",
                                  maxWidth: "100%",
                                  whiteSpace: "normal",
                                  wordBreak: "break-word",
                                  overflowWrap: "anywhere",
                                  lineHeight: 1.35,
                                  boxSizing: "border-box",
                                }}
                              >
                                Assigned to: {lead.assignedTo}
                              </small>
                            )}
                            {/* Supervisor assigned label hidden as requested */}
                            {/* {lead.supervisorName && (
                              <small style={{ display: "inline-flex", alignItems: "center", gap: "3px", color: "#6b21a8", background: "#faf5ff", border: "1px solid #e9d5ff", padding: "1px 5px", borderRadius: "2px", fontSize: "10px", fontWeight: 600, marginTop: "3px", width: "fit-content" }}>
                                Supervisor: {lead.supervisorName}
                              </small>
                            )} */}
                          </div>
                        </td>
                      )}
                      {isColVisible("fatherName") && <td>{lead.fatherName || "—"}</td>}
                      {isColVisible("owner") && (
                        <td>
                          {lead.owner.name}
                          <small className="cell-sub">
                            {lead.owner.roleName}
                          </small>
                        </td>
                      )}
                      {isColVisible("paymentAmount") && (
                        <td style={{ whiteSpace: "nowrap" }}>
                          {lead.paymentAmount > 0 ? (
                            <span style={{
                              fontWeight: 700,
                              color: "#0f766e",
                              background: "#f0fdfa",
                              border: "1px solid #ccfbf1",
                              padding: "2px 7px",
                              borderRadius: "4px",
                              fontSize: "12px",
                              display: "inline-block"
                            }}>
                              ₹{Number(lead.paymentAmount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          ) : (
                            <span style={{ color: "#94a3b8", fontSize: "12px" }}>—</span>
                          )}
                        </td>
                      )}
                      {isColVisible("statusOnPmPortal") && (
                        <td>
                          {lead.statusOnPmPortal ? (
                            <span style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '3px 8px', borderRadius: '4px', fontSize: '11.5px', fontWeight: 600, color: '#334155', display: 'inline-block', whiteSpace: 'nowrap' }}>
                              {lead.statusOnPmPortal}
                            </span>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>—</span>
                          )}
                        </td>
                      )}
                      {mode === "closure" && isColVisible("leadLostReason") && (
                        <td style={{ width: "230px", minWidth: "230px", maxWidth: "230px", verticalAlign: "top" }}>
                          <LeadLostReasonCell reason={lead.lossReason} />
                        </td>
                      )}
                      {isColVisible("consumerNo") && <td>{lead.consumerNo||"—"}</td>}
                      {isColVisible("newMeterNo") && <td>{lead.newMeterNo||"—"}</td>}
                      {isColVisible("feederName") && <td>{lead.feederName||"—"}</td>}
                      {isColVisible("applicationNumber") && <td>{lead.applicationNumber||"—"}</td>}
                      {isColVisible("sanctionedLoad") && <td>{lead.sanctionedLoad||"—"}</td>}
                      {isColVisible("appliedCapacity") && <td>{lead.appliedCapacity||"—"}</td>}
                      {isColVisible("installationDate") && <td>{formatDate(lead.installationDate)}</td>}
                      {isColVisible("projectCost") && <td>{lead.projectCost??"—"}</td>}
                      {isColVisible("joinAs") && <td>{lead.joinAs||"—"}</td>}
                      {isColVisible("addedBy") && <td>{lead.addedBy}</td>}
                      {isColVisible("assignedTo") && <td>{lead.assignedTo||"—"}</td>}
                      {isColVisible("divisionMember") && <td>{lead.divisionMember||"—"}</td>}
                      {isColVisible("subDivisionMember") && <td>{lead.subDivisionMember||"—"}</td>}
                      {isColVisible("supervisor") && <td>{lead.supervisorName||lead.feederMember||"—"}</td>}
                      {isColVisible("phone") && <td>{lead.phone}</td>}
                      {isColVisible("address") && <td title={lead.address||""}>{lead.address||"—"}</td>}
                      {isColVisible("state") && <td>{lead.state||"—"}</td>}
                      {isColVisible("district") && <td>{lead.district||"—"}</td>}
                      {isColVisible("city") && <td>{lead.city||"—"}</td>}
                      {isColVisible("adminMessage") && <td title={lead.adminMessage||""}>{lead.adminMessage||"—"}</td>}
                      {isColVisible("createdAt") && <td>{formatDate(lead.createdAt)}</td>}
                      {isColVisible("janSamarthId") && <td>{lead.janSamarthId||"—"}</td>}
                      {isColVisible("janSamarthIfsc") && <td>{lead.janSamarthIfsc||"—"}</td>}
                      {isColVisible("janSamarthBranch") && <td>{lead.janSamarthBranch||"—"}</td>}
                      {isColVisible("janSamarthBank") && <td>{lead.janSamarthBank||"—"}</td>}
                      {isColVisible("subsidyAccountHolder") && <td>{lead.subsidyAccountHolder||"—"}</td>}
                      {isColVisible("subsidyAccountNo") && <td>{lead.subsidyAccountNo||"—"}</td>}
                      {isColVisible("subsidyIfsc") && <td>{lead.subsidyIfsc||"—"}</td>}
                      {isColVisible("subsidyBranch") && <td>{lead.subsidyBranch||"—"}</td>}
                      {isColVisible("subsidyBank") && <td>{lead.subsidyBank||"—"}</td>}
                      {isColVisible("loanAccountHolder") && <td>{lead.loanAccountHolder||"—"}</td>}
                      {isColVisible("loanAccountNo") && <td>{lead.loanAccountNo||"—"}</td>}
                      {isColVisible("loanIfsc") && <td>{lead.loanIfsc||"—"}</td>}
                      {isColVisible("loanBranch") && <td>{lead.loanBranch||"—"}</td>}
                      {isColVisible("loanBank") && <td>{lead.loanBank||"—"}</td>}
                      {mode !== "closure" && isColVisible("actions") && (
                        <td className="actions-column">
                          <div className="row-actions">
                            {showTrashed ? (
                              <>
                                <button
                                  type="button"
                                  className="icon-button"
                                  style={{ color: "#16a34a", borderColor: "#bbf7d0", background: "#f0fdf4" }}
                                  title="Restore lead to active list"
                                  onClick={() => {
                                    setSelected([lead.id]);
                                    setConfirmRestore(true);
                                  }}
                                >
                                  <RotateCcw size={15} />
                                </button>
                                <button
                                  type="button"
                                  className="icon-button delete-action"
                                  title="Permanently delete from database"
                                  onClick={() => {
                                    setSelected([lead.id]);
                                    setConfirmPermanentDelete(true);
                                  }}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </>
                            ) : (
                              (can("leads.delete") || isAdmin) && (
                                <button
                                  type="button"
                                  className="icon-button delete-action"
                                  title="Move to trash"
                                  onClick={() => {
                                    setSelected([lead.id]);
                                    setConfirmTrash(true);
                                  }}
                                >
                                  <Trash2 size={15} />
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ),
                )
              )}
            </tbody>
          </table>
        </div>
        <footer className="pagination" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', padding: '12px 16px', background: '#fafbfc', borderTop: '1px solid var(--line)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#475569' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', margin: 0, fontWeight: 500 }}>
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(e.target.value);
                }}
                style={{
                  height: '30px',
                  padding: '0 8px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#fff',
                  fontSize: '12px',
                  fontWeight: 600,
                  color: '#1e293b',
                  cursor: 'pointer',
                }}
              >
                <option value="20">20</option>
                <option value="100">100</option>
                <option value="500">500</option>
                <option value="all">All</option>
              </select>
            </label>
            <span style={{ color: '#64748b', fontSize: '12.5px' }}>
              {(data.total || 0) === 0
                ? '0 entries'
                : pageSize === 'all'
                ? `Showing all ${data.total} entries`
                : `Showing ${((data.page - 1) * Number(pageSize)) + 1} to ${Math.min(data.page * Number(pageSize), data.total)} of ${data.total} entries`}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              className="icon-button"
              disabled={data.page <= 1 || pageSize === 'all'}
              onClick={() => load(data.page - 1)}
              title="Previous page"
              aria-label="Previous page"
            >
              <ChevronLeft />
            </button>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#475569', minWidth: '70px', textAlign: 'center' }}>
              Page {data.page} of {pageSize === 'all' ? 1 : Math.max(1, Math.ceil((data.total || 0) / Number(pageSize)))}
            </span>
            <button
              type="button"
              className="icon-button"
              disabled={pageSize === 'all' || data.page >= Math.ceil((data.total || 0) / Number(pageSize))}
              onClick={() => load(data.page + 1)}
              title="Next page"
              aria-label="Next page"
            >
              <ChevronRight />
            </button>
          </div>
        </footer>
      </div>
      {confirmVerify && (
        <Modal
          title="Mark leads as verified?"
          subtitle="Verified leads will move to the active Lead List."
          onClose={() => !actionBusy && setConfirmVerify(false)}
        >
          <div className="delete-confirm verify-confirm">
            <div className="verify-confirm-icon">
              <ShieldCheck />
            </div>
            <div>
              <strong>{selected.length} lead(s) selected</strong>
              <p>
                Confirm that these leads are genuine and ready for the workflow.
              </p>
            </div>
          </div>
          <footer className="delete-modal-actions">
            <button
              className="secondary-button"
              disabled={actionBusy}
              onClick={() => setConfirmVerify(false)}
            >
              Cancel
            </button>
            <button
              className="primary-button"
              disabled={actionBusy}
              onClick={() => authenticity("verified")}
            >
              <Check />
              {actionBusy ? "Verifying…" : "Mark Verified"}
            </button>
          </footer>
        </Modal>
      )}
      {confirmDelete && (
        <Modal
          title="Permanently delete leads?"
          subtitle="This cannot be undone."
          onClose={() => !actionBusy && setConfirmDelete(false)}
        >
          <div className="delete-confirm">
            <div className="delete-warning-icon">
              <Trash2 />
            </div>
            <div>
              <strong>{selected.length} lead(s) selected</strong>
              <p>
                Linked Client accounts created with these leads will also be
                permanently removed.
              </p>
            </div>
          </div>
          <footer className="delete-modal-actions">
            <button
              className="secondary-button"
              disabled={actionBusy}
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
            <button
              className="danger-button"
              disabled={actionBusy}
              onClick={() => authenticity("delete")}
            >
              <Trash2 />
              {actionBusy ? "Deleting…" : "Permanent Delete"}
            </button>
          </footer>
        </Modal>
      )}
      {consentModalData && (
        <Modal
          title="Download Consent Forms"
          subtitle="Review consent form availability for the selected leads before downloading."
          onClose={() => !consentDownloading && setConsentModalData(null)}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "18px 22px 6px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "12px" }}>
              <div style={{ padding: "12px 14px", borderRadius: "8px", border: "1px solid #e2e8f0", background: "#f8fafc" }}>
                <div style={{ fontSize: "11.5px", color: "#64748b", fontWeight: 600 }}>Selected Leads</div>
                <div style={{ fontSize: "20px", fontWeight: 700, color: "#0f172a", marginTop: "2px" }}>{consentModalData.total}</div>
              </div>
              <div style={{ padding: "12px 14px", borderRadius: "8px", border: "1px solid #bbf7d0", background: "#f0fdf4" }}>
                <div style={{ fontSize: "11.5px", color: "#15803d", fontWeight: 600 }}>Consent Form Available</div>
                <div style={{ fontSize: "20px", fontWeight: 700, color: "#166534", marginTop: "2px" }}>{consentModalData.availableCount}</div>
              </div>
              <div style={{ padding: "12px 14px", borderRadius: "8px", border: "1px solid #fed7aa", background: "#fff7ed" }}>
                <div style={{ fontSize: "11.5px", color: "#c2410c", fontWeight: 600 }}>Consent Form Missing</div>
                <div style={{ fontSize: "20px", fontWeight: 700, color: "#9a3412", marginTop: "2px" }}>{consentModalData.missingCount}</div>
              </div>
            </div>

            {consentModalData.missingCount > 0 && (
              <div style={{ padding: "12px 14px", borderRadius: "8px", border: "1px solid #fed7aa", background: "#fffbeb", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                <div style={{ fontSize: "12.5px", color: "#92400e", lineHeight: 1.5, flex: "1 1 260px" }}>
                  <strong>{consentModalData.missingCount}</strong> selected lead(s) do not have a consent form uploaded. You can export their details (Consumer No., Lead Name, Father Name) to Excel.
                </div>
                <button
                  type="button"
                  className="secondary-button"
                  style={{ borderColor: "#059669", color: "#047857", background: "#fff", gap: "6px" }}
                  onClick={() => exportMissingConsentLeadsToExcel(consentModalData.missingLeads || [])}
                >
                  <FileSpreadsheet size={14} />
                  Export Missing Leads (Excel)
                </button>
              </div>
            )}

            {consentModalData.availableCount > 0 && (
              <div style={{ fontSize: "12.5px", color: "#334155", lineHeight: 1.5 }}>
                Click <strong>Confirm &amp; Download</strong> to download <strong>{consentModalData.availableCount}</strong> consent form PDF{consentModalData.availableCount > 1 ? "s" : ""} organized into <strong>Feeder-wise folders</strong> inside a single <strong>ZIP file</strong>, with each PDF named using the consumer&apos;s <strong>K Number</strong>.
              </div>
            )}

            {consentDownloading && (
              <div style={{ padding: "10px 12px", borderRadius: "8px", background: "#eff6ff", border: "1px solid #bfdbfe" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "12.5px", fontWeight: 600, color: "#1d4ed8", marginBottom: "8px" }}>
                  <Loader2 size={15} style={{ animation: "consentSpin 0.9s linear infinite" }} />
                  Preparing PDFs &amp; creating ZIP archive… Please wait.
                </div>
                <div style={{ height: "5px", width: "100%", background: "#dbeafe", borderRadius: "999px", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: "45%", background: "#2563eb", borderRadius: "999px", animation: "consentProgress 1.1s ease-in-out infinite" }} />
                </div>
              </div>
            )}

            {consentError && (
              <div style={{ padding: "10px 12px", borderRadius: "6px", background: "#fef2f2", border: "1px solid #fecaca", color: "#b91c1c", fontSize: "12.5px" }}>
                {consentError}
              </div>
            )}
          </div>
          <style>{`@keyframes consentSpin{to{transform:rotate(360deg)}}@keyframes consentProgress{0%{transform:translateX(-100%)}100%{transform:translateX(240%)}}`}</style>
          <footer className="delete-modal-actions" style={{ padding: "14px 22px 18px", marginTop: "6px" }}>
            <button
              type="button"
              className="secondary-button"
              disabled={consentDownloading}
              onClick={() => setConsentModalData(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="primary-button"
              disabled={!consentModalData.availableCount || consentDownloading}
              onClick={handleConfirmConsentDownload}
            >
              {consentDownloading ? (
                <Loader2 size={14} style={{ animation: "consentSpin 0.9s linear infinite" }} />
              ) : (
                <Download size={14} />
              )}
              {consentDownloading ? "Preparing ZIP…" : `Confirm & Download (${consentModalData.availableCount})`}
            </button>
          </footer>
        </Modal>
      )}
      {confirmTrash && (
        <Modal
          title="Move lead(s) to Trash?"
          subtitle="Trashed leads will be hidden from the active list but can be restored later."
          onClose={() => !actionBusy && setConfirmTrash(false)}
        >
          <div className="delete-confirm">
            <div className="delete-warning-icon" style={{ background: "#fff7ed", color: "#c2410c", borderColor: "#fed7aa" }}>
              <Trash2 />
            </div>
            <div>
              <strong>{selected.length} lead(s) selected</strong>
              <p>
                These leads will be moved to Trash. Associated client login accounts will also be temporarily deactivated. Admins can view trashed leads and restore them at any time.
              </p>
            </div>
          </div>
          <footer className="delete-modal-actions">
            <button
              className="secondary-button"
              disabled={actionBusy}
              onClick={() => setConfirmTrash(false)}
            >
              Cancel
            </button>
            <button
              className="danger-button"
              style={{ background: "#c2410c", borderColor: "#9a3412" }}
              disabled={actionBusy}
              onClick={() => handleBulkTrash()}
            >
              <Trash2 size={15} />
              {actionBusy ? "Moving to Trash…" : "Move to Trash"}
            </button>
          </footer>
        </Modal>
      )}
      {confirmRestore && (
        <Modal
          title="Restore lead(s)?"
          subtitle={mode === "approval" ? "Restored leads will return to the pending approval list." : "Restored leads will return to the active Lead List."}
          onClose={() => !actionBusy && setConfirmRestore(false)}
        >
          <div className="delete-confirm verify-confirm">
            <div className="verify-confirm-icon" style={{ background: "#f0fdf4", color: "#16a34a", borderColor: "#bbf7d0" }}>
              <RotateCcw />
            </div>
            <div>
              <strong>{selected.length} lead(s) selected</strong>
              <p>
                These leads and their associated client accounts will be restored back to active status.
              </p>
            </div>
          </div>
          <footer className="delete-modal-actions">
            <button
              className="secondary-button"
              disabled={actionBusy}
              onClick={() => setConfirmRestore(false)}
            >
              Cancel
            </button>
            <button
              className="primary-button"
              style={{ background: "#16a34a", borderColor: "#15803d" }}
              disabled={actionBusy}
              onClick={() => handleRestore()}
            >
              <RotateCcw size={15} />
              {actionBusy ? "Restoring…" : "Restore"}
            </button>
          </footer>
        </Modal>
      )}
      {confirmPermanentDelete && (
        <Modal
          title="Permanently delete leads from database?"
          subtitle="This action CANNOT be undone."
          onClose={() => !actionBusy && setConfirmPermanentDelete(false)}
        >
          <div className="delete-confirm">
            <div className="delete-warning-icon">
              <Trash2 />
            </div>
            <div>
              <strong>{selected.length} lead(s) selected for permanent deletion</strong>
              <p>
                This will permanently remove the lead(s), all workflow steps/progress, uploaded documents, and associated client accounts in the <code>users</code> table from the database.
              </p>
            </div>
          </div>
          <footer className="delete-modal-actions">
            <button
              className="secondary-button"
              disabled={actionBusy}
              onClick={() => setConfirmPermanentDelete(false)}
            >
              Cancel
            </button>
            <button
              className="danger-button"
              disabled={actionBusy}
              onClick={() => handlePermanentDelete()}
            >
              <Trash2 size={15} />
              {actionBusy ? "Deleting permanently…" : "Permanent Delete"}
            </button>
          </footer>
        </Modal>
      )}
      {showAssignModal && (
        <AssignLeadsModal
          leadIds={selected}
          onClose={() => setShowAssignModal(false)}
          onAssigned={(msg) => {
            setAssignSuccess(msg || "Leads assigned successfully");
            setSelected([]);
            load(data.page);
          }}
        />
      )}
      {showAssignOwnerModal && (
        <BulkAssignOwnerModal
          leadIds={selected}
          onClose={() => setShowAssignOwnerModal(false)}
          onAssigned={(msg) => {
            setAssignSuccess(msg || "Lead owner updated successfully");
            setSelected([]);
            load(data.page);
          }}
        />
      )}
      {showSupervisorModal && (
        <AssignSupervisorModal
          leadIds={selected}
          onClose={() => setShowSupervisorModal(false)}
          onAssigned={(msg) => {
            setAssignSuccess(msg || "Supervisors assigned successfully");
            setSelected([]);
            load(data.page);
          }}
        />
      )}
      {viewingHierarchy && (
        <HierarchyTreeModal
          member={viewingHierarchy.member}
          subjectName={viewingHierarchy.leadName}
          leadId={viewingHierarchy.leadId}
          onClose={() => setViewingHierarchy(null)}
        />
      )}
      <TableColumnCustomizerModal
        isOpen={showColumnModal}
        onClose={() => setShowColumnModal(false)}
        groupTitle={pageConfig.title}
        columns={allModeColumns}
        visibleKeys={visibleColumnKeys}
        onSave={handleSaveColumnPreferences}
        onReset={handleResetColumnPreferences}
        saving={savingColumnPrefs}
      />
    </section>
  );
}
