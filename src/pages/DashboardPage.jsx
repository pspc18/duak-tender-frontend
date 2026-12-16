import { useEffect, useState, useCallback, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  Store,
  UserCheck,
  UserRoundCheck,
  Wrench,
  Landmark,
  ArrowUpRight,
  RotateCcw,
  LoaderCircle,
  Layers,
  Sparkles,
  ShieldAlert,
  MapPin,
  TrendingUp,
  Zap,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  ChevronRight,
  FileSpreadsheet,
  PlusCircle,
  Search,
  Filter,
  UserPlus,
  FileText,
  ShieldCheck,
  Check,
  HelpCircle,
  Receipt,
  Wallet,
  CreditCard,
  ArrowRight,
  DollarSign,
  BarChart3,
  ListFilter,
  PieChart,
  ArrowDown,
  Activity,
  Phone,
  Calendar,
  Globe2,
  ExternalLink,
  Network,
  PhoneCall
} from "lucide-react";
import { api } from "../api/client";
import { formatIndianDateTime } from "../utils/dateTime";
import { useAuth } from "../auth/AuthContext";
import HierarchyUserSelect from "../components/HierarchyUserSelect";
import HierarchyTreeModal from "../components/HierarchyTreeModal";
import Modal from "../components/Modal";

// Hierarchy sequence: Stockists -> Dealers -> RMs -> Installers -> Loan Persons -> Clients
const hierarchyRoleOrder = [
  {
    key: "stockist",
    label: "Stockists",
    sublabel: "Distributors",
    icon: Building2,
    route: "/users?group=stockist",
    bg: "#eff6ff",
    text: "#2563eb",
  },
  {
    key: "dealer",
    label: "Dealers",
    sublabel: "Retail Partners",
    icon: Store,
    route: "/users?group=dealer",
    bg: "#faf5ff",
    text: "#9333ea",
  },
  {
    key: "rm",
    label: "RMs",
    sublabel: "Relationship Mgrs",
    icon: UserRoundCheck,
    route: "/users?group=rm",
    bg: "#f0fdfa",
    text: "#0d9488",
  },
  {
    key: "installer",
    label: "Installers",
    sublabel: "Site Technicians",
    icon: Wrench,
    route: "/users?group=installer",
    bg: "#fdf4ff",
    text: "#c026d3",
  },
  {
    key: "client",
    label: "Clients",
    sublabel: "Solar Consumers",
    icon: UserCheck,
    route: "/users?group=client",
    bg: "#ecfdf5",
    text: "#059669",
  },
];

const stageMetadata = {
  lead: {
    subtitle: "Lead intake & initial customer verification",
    phase: "Intake",
    phaseLabel: "1. Intake & Docs",
    phaseKey: "intake",
    icon: UserPlus,
    color: "#2563eb",
    bg: "#eff6ff",
    border: "#bfdbfe",
  },
  document: {
    subtitle: "Aadhaar, Electricity Bill & Photos upload",
    phase: "Intake",
    phaseLabel: "1. Intake & Docs",
    phaseKey: "intake",
    icon: FileText,
    color: "#4f46e5",
    bg: "#eef2ff",
    border: "#c7d2fe",
  },
  qualified: {
    subtitle: "Sanctioned load & rooftop feasibility audit",
    phase: "Intake",
    phaseLabel: "1. Intake & Docs",
    phaseKey: "intake",
    icon: ShieldCheck,
    color: "#7c3aed",
    bg: "#f5f3ff",
    border: "#ddd6fe",
  },
  bank_documents: {
    subtitle: "Passbook, cheque & applicant KYC upload",
    phase: "Banking",
    phaseLabel: "2. Banking & Loan",
    phaseKey: "banking",
    icon: FileSpreadsheet,
    color: "#0284c7",
    bg: "#f0f9ff",
    border: "#bae6fd",
  },
  bank_loan_process: {
    subtitle: "Bank underwriting, evaluation & credit review",
    phase: "Banking",
    phaseLabel: "2. Banking & Loan",
    phaseKey: "banking",
    icon: Landmark,
    color: "#0d9488",
    bg: "#f0fdfa",
    border: "#99f6e4",
  },
  payment: {
    subtitle: "Consumer margin money & advance payment",
    phase: "Execution",
    phaseLabel: "3. Execution & Setup",
    phaseKey: "execution",
    icon: Sparkles,
    color: "#9333ea",
    bg: "#faf5ff",
    border: "#e9d5ff",
  },
  discom: {
    subtitle: "Net metering approval & power utility NOC",
    phase: "Execution",
    phaseLabel: "3. Execution & Setup",
    phaseKey: "execution",
    icon: Zap,
    color: "#d97706",
    bg: "#fffbeb",
    border: "#fde68a",
  },
  installation: {
    subtitle: "Solar rooftop mounting & inverter setup",
    phase: "Execution",
    phaseLabel: "3. Execution & Setup",
    phaseKey: "execution",
    icon: Wrench,
    color: "#ea580c",
    bg: "#fff7ed",
    border: "#fed7aa",
  },
  project_commissioning: {
    subtitle: "Site engineering, BOM & structural design",
    phase: "Approvals",
    phaseLabel: "4. Subsidy & Disbursement",
    phaseKey: "approvals",
    icon: Layers,
    color: "#c026d3",
    bg: "#fdf4ff",
    border: "#f5d0fe",
  },
  subsidy: {
    subtitle: "PM Surya Ghar / CM Portal portal filing",
    phase: "Approvals",
    phaseLabel: "4. Subsidy & Disbursement",
    phaseKey: "approvals",
    icon: TrendingUp,
    color: "#059669",
    bg: "#ecfdf5",
    border: "#a7f3d0",
  },
  disbursed: {
    subtitle: "Bank subsidy & loan amount disbursement",
    phase: "Approvals",
    phaseLabel: "4. Subsidy & Disbursement",
    phaseKey: "approvals",
    icon: CheckCircle2,
    color: "#16a34a",
    bg: "#f0fdf4",
    border: "#bbf7d0",
  },
};

const getStateParam = (stateId) => {
  if (stateId === 0 || stateId === "0" || stateId === "unassigned") return "unassigned";
  if (stateId !== null && stateId !== undefined && String(stateId).trim() !== "") return String(stateId);
  return null;
};

const getDistrictParam = (districtId) => {
  if (districtId === 0 || districtId === "0" || districtId === "unassigned") return "unassigned";
  if (districtId !== null && districtId !== undefined && String(districtId).trim() !== "") return String(districtId);
  return null;
};

const getLeadFilterUrl = (basePath, stateId, districtId, leadStep, stepStatus, leadOwnerId) => {
  const s = getStateParam(stateId);
  const d = getDistrictParam(districtId);
  const params = new URLSearchParams();
  if (s) params.set("stateId", s);
  if (d) params.set("districtId", d);
  if (leadStep) params.set("leadStep", leadStep);
  if (stepStatus) params.set("stepStatus", stepStatus);
  if (leadOwnerId) params.set("leadOwnerId", leadOwnerId);
  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
};

const getPortfolioLeadUrl = (userId, kind = "all", status = "", stepStatus = "") => {
  const params = new URLSearchParams({ portfolioUserId: String(userId) });
  if (kind !== "all") params.set("portfolioKind", kind);
  if (status) params.set("portfolioStatus", status);
  if (stepStatus) params.set("stepStatus", stepStatus);
  return `/leads?${params.toString()}`;
};

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role?.code === "ADMIN";
  const isAdminOrAdminEmployee = isAdmin || (user?.role?.code === "EMPLOYEE" && Boolean(user?.hasGlobalScope || user?.isGlobalScope));
  const noPermissions =
    !isAdmin &&
    (!Array.isArray(user?.permissions) || user.permissions.length === 0);

  useEffect(() => {
    document.title = "Dashboard | Duak Energy Pvt Ltd";
  }, []);

  const [userStats, setUserStats] = useState(null);
  const [leadStats, setLeadStats] = useState(null);
  const [roleProgressData, setRoleProgressData] = useState(null);
  const [roleProgressFilter, setRoleProgressFilter] = useState("all");
  const [roleProgressSearch, setRoleProgressSearch] = useState("");
  const [billingStats, setBillingStats] = useState(null);
  const [ticketStats, setTicketStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // State Deep-Dive Filter
  const [selectedStateId, setSelectedStateId] = useState("all");
  const [stateSearch, setStateSearch] = useState("");
  const [stateViewMode, setStateViewMode] = useState("chart"); // 'chart' | 'cards'

  // Workflow Stage Funnel Filters
  const [funnelOwnerId, setFunnelOwnerId] = useState("");
  const [stagePhase, setStagePhase] = useState("all");

  // Pending Billing & Ledger Filters
  const [billingTab, setBillingTab] = useState("all"); // 'all', 'hierarchy', 'client', 'invoices'
  const [billingSearch, setBillingSearch] = useState("");

  // User Profile Modal State (for Ledger & Channel users)
  const [viewingProfile, setViewingProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");

  // Hierarchy Tree Modal State (for upline/downline view of user)
  const [viewingHierarchy, setViewingHierarchy] = useState(null);

  const handleOpenUserProfile = useCallback(async (userId, fallbackName, fallbackPhone, fallbackRole) => {
    if (!userId) return;
    setViewingProfile({
      id: userId,
      name: fallbackName || "Unnamed User",
      phone: fallbackPhone || "",
      role: { name: fallbackRole || "User" },
      loading: true
    });
    setProfileLoading(true);
    setProfileError("");

    try {
      const res = await api(`/users?id=${userId}&_t=${Date.now()}`);
      const foundUser = res?.items?.find((u) => Number(u.id) === Number(userId)) || res?.items?.[0];
      if (foundUser) {
        setViewingProfile(foundUser);
      } else {
        const singleRes = await api(`/users/${userId}`);
        if (singleRes?.user) {
          setViewingProfile({
            ...singleRes.user,
            personalDetails: singleRes.user.personal_details,
            businessDetails: singleRes.user.business_details,
            employmentDetails: singleRes.user.employment_details,
            geography: singleRes.user.geography,
            role: { id: singleRes.user.role_id, code: singleRes.user.role_code, name: singleRes.user.role_name },
            parent: singleRes.user.parent_id ? { id: singleRes.user.parent_id, name: singleRes.user.parent_name } : null,
          });
        }
      }
    } catch (err) {
      console.error("Failed to load user profile:", err);
      setProfileError(err.message || "Failed to load user details");
    } finally {
      setProfileLoading(false);
    }
  }, []);

  // Approved Capacity & Installation View Mode ('chart' | 'table')
  const [capacityViewMode, setCapacityViewMode] = useState("chart");
  const [hoveredCapacity, setHoveredCapacity] = useState(null);

  // Tickets Overview View Mode ('pie' | 'bars')
  const [ticketViewMode, setTicketViewMode] = useState("pie");
  const [hoveredTicketStatus, setHoveredTicketStatus] = useState(null);

  // 11-Stage Lead Workflow Funnel
  const [hoveredStageKey, setHoveredStageKey] = useState(null);

  // Overdue Follow-ups State
  const [followupData, setFollowupData] = useState(null);
  const [leadFollowupTimeframe, setLeadFollowupTimeframe] = useState("1day"); // '1day', 'today', 'week', 'all'
  const [ticketFollowupTimeframe, setTicketFollowupTimeframe] = useState("1day"); // '1day', 'today', 'week', 'all'
  const [followupsLoading, setFollowupsLoading] = useState(false);

  const loadFollowups = useCallback(async () => {
    if (noPermissions) return;
    setFollowupsLoading(true);
    try {
      const q = new URLSearchParams({
        leadTimeframe: leadFollowupTimeframe,
        ticketTimeframe: ticketFollowupTimeframe,
        ...(funnelOwnerId ? { leadOwnerId: funnelOwnerId } : {}),
      });
      const data = await api(`/leads/dashboard-overdue-followups?${q}`);
      setFollowupData(data);
    } catch {
      // ignore
    } finally {
      setFollowupsLoading(false);
    }
  }, [noPermissions, leadFollowupTimeframe, ticketFollowupTimeframe, funnelOwnerId]);

  useEffect(() => {
    loadFollowups();
  }, [loadFollowups]);

  const loadData = useCallback(async () => {
    if (noPermissions) {
      setUserStats(null);
      setLeadStats(null);
      setRoleProgressData(null);
      setBillingStats(null);
      setError("");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const analyticsUrl = funnelOwnerId
        ? `/leads/dashboard-analytics?leadOwnerId=${encodeURIComponent(funnelOwnerId)}`
        : "/leads/dashboard-analytics";
      const [uData, lData, bData, tData, roleData] = await Promise.all([
        api("/users/dashboard-stats").catch(() => null),
        api(analyticsUrl).catch(() => null),
        api("/billing/dashboard-summary").catch(() => null),
        api("/tickets/dashboard-summary").catch(() => null),
        isAdmin ? api("/leads/dashboard-role-progress").catch(() => null) : Promise.resolve(null),
      ]);
      setUserStats(uData);
      setLeadStats(lData);
      setRoleProgressData(roleData);
      setBillingStats(bData);
      setTicketStats(tData);
    } catch (err) {
      setError(err.message || "Failed to load dashboard statistics.");
    } finally {
      setLoading(false);
    }
  }, [noPermissions, funnelOwnerId, isAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const groupMap = useMemo(() => {
    const map = {};
    (userStats?.groups || []).forEach((g) => {
      map[g.key] = g;
    });
    return map;
  }, [userStats]);

  const roleProgressGroups = roleProgressData?.roles || [];
  const normalizedRoleProgressSearch = roleProgressSearch.trim().toLocaleLowerCase();
  const visibleRoleProgressGroups = roleProgressFilter === "all"
    ? roleProgressGroups
    : roleProgressGroups.filter((group) => group.roleCode === roleProgressFilter);
  const searchedRoleProgressGroups = visibleRoleProgressGroups
    .map((group) => {
      if (!normalizedRoleProgressSearch || group.roleName.toLocaleLowerCase().includes(normalizedRoleProgressSearch)) return group;
      return {
        ...group,
        users: group.users.filter((reportUser) =>
          `${reportUser.name} ${reportUser.id} ${reportUser.status}`.toLocaleLowerCase().includes(normalizedRoleProgressSearch),
        ),
      };
    })
    .filter((group) => group.users.length > 0);

  const summary = leadStats?.summary || {
    totalLeads: 0,
    pendingApproval: 0,
    activeLeads: 0,
    closedLeads: 0,
    wonClients: 0,
    lostLeads: 0,
    totalAppliedCapacity: 0,
    totalSanctionedLoad: 0,
    conversionRate: 0,
  };

  const activeMetrics = leadStats?.activeMetrics || {
    activeLeadsCount: 0,
    pmEligibleLeads: 0,
    pmEligibleAmount: 0,
    pmNotEligibleLeads: 0,
    pmAppliedLeads: 0,
    pmAppliedAmount: 0,
    pmNotAppliedLeads: 0,
    pmNotAppliedAmount: 0,
    pmRedeemedLeads: 0,
    pmRedeemedAmount: 0,
    pmSubsidyLeads: 0,
    pmSubsidyAmount: 0,
    pmInReviewLeads: 0,
    pmInReviewAmount: 0,
    pmPendingLeads: 0,
    cmEligibleLeads: 0,
    cmEligibleAmount: 0,
    cmNotEligibleLeads: 0,
    cmAppliedLeads: 0,
    cmAppliedAmount: 0,
    cmNotAppliedLeads: 0,
    cmNotAppliedAmount: 0,
    cmRedeemedLeads: 0,
    cmRedeemedAmount: 0,
    cmSubsidyLeads: 0,
    cmSubsidyAmount: 0,
    cmInReviewLeads: 0,
    cmInReviewAmount: 0,
    cmPendingLeads: 0,
    totalEligibleLeads: 0,
    totalEligibleAmount: 0,
    totalNotEligibleLeads: 0,
    totalAppliedLeads: 0,
    totalAppliedAmount: 0,
    totalNotAppliedLeads: 0,
    totalNotAppliedAmount: 0,
    totalRedeemedLeads: 0,
    totalRedeemedAmount: 0,
    totalSubsidyLeads: 0,
    totalSubsidyAmount: 0,
    totalInReviewLeads: 0,
    totalPendingLeads: 0,
    fullPaymentLeads: 0,
    fullPaymentAmount: 0,
    fullPaymentCollected: 0,
    fullPaymentCost: 0,
    partialPaymentLeads: 0,
    partialPaymentAmount: 0,
    partialPaymentCollected: 0,
    partialPaymentCost: 0,
    noPaymentLeads: 0,
    totalPaymentReceived: 0,
    totalProjectCost: 0,
    installationDoneLeads: 0,
    installationInReviewLeads: 0,
    installationPendingLeads: 0,
    collectionRate: 0,
    installationRate: 0,
  };

  const bSummary = billingStats?.summary || {
    totalInvoices: 0,
    totalInvoiced: 0,
    totalCollected: 0,
    totalOutstanding: 0,
    directClientPending: 0,
    hierarchyUserPending: 0,
    unpaidCount: 0,
    partialCount: 0,
    paidCount: 0,
    recoveryRate: "0.0",
  };

  const allPendingAccounts = billingStats?.accounts || [];
  const pendingInvoices = billingStats?.pendingInvoices || [];

  const filteredAccounts = useMemo(() => {
    let list = allPendingAccounts;
    if (billingTab === "hierarchy") {
      list = list.filter((a) => a.buyerType === "hierarchy_user");
    } else if (billingTab === "client") {
      list = list.filter((a) => a.buyerType === "client");
    }
    if (billingSearch.trim()) {
      const q = billingSearch.toLowerCase();
      list = list.filter(
        (a) =>
          (a.buyerName || "").toLowerCase().includes(q) ||
          (a.buyerPhone || "").toLowerCase().includes(q) ||
          (a.buyerRole || "").toLowerCase().includes(q) ||
          (a.sellerName || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [allPendingAccounts, billingTab, billingSearch]);

  const filteredInvoices = useMemo(() => {
    let list = pendingInvoices;
    if (billingSearch.trim()) {
      const q = billingSearch.toLowerCase();
      list = list.filter(
        (inv) =>
          (inv.invoiceNo || "").toLowerCase().includes(q) ||
          (inv.buyerName || "").toLowerCase().includes(q) ||
          (inv.buyerPhone || "").toLowerCase().includes(q) ||
          (inv.buyerRole || "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [pendingInvoices, billingSearch]);

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return `₹${num.toLocaleString("en-IN")}`;
  };

  const formatCompactCurrency = (val) => {
    const num = Number(val || 0);
    if (num >= 10000000) {
      return `₹${(num / 10000000).toFixed(2)} Cr`;
    }
    if (num >= 100000) {
      return `₹${(num / 100000).toFixed(2)} L`;
    }
    return `₹${num.toLocaleString("en-IN")}`;
  };

  const formatDateStr = (val) => {
    if (!val) return "—";
    const d = new Date(val);
    if (isNaN(d.getTime())) {
      if (typeof val === "string") {
        const m = val.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return `${m[3]}-${m[2]}-${m[1]}`;
      }
      return String(val).slice(0, 10);
    }
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const formatFollowupDate = (val) => {
    if (!val) return "Pending";
    return formatIndianDateTime(val);
  };

  const states = leadStats?.states || [];
  const stages = leadStats?.stages || [];

  // Filtered states by search keyword
  const filteredStates = useMemo(() => {
    if (!stateSearch.trim()) return states;
    const q = stateSearch.toLowerCase();
    return states.filter((s) => {
      const matchState = (s.stateName || "").toLowerCase().includes(q);
      const matchDistrict = (s.districts || []).some((d) =>
        (d.name || "").toLowerCase().includes(q)
      );
      return matchState || matchDistrict;
    });
  }, [states, stateSearch]);


  // Active Pipeline Stages with State-awareness and Phase filtering (Sequential Funnel)
  const activeStages = useMemo(() => {
    let list = stages;
    if (selectedStateId !== "all" && leadStats?.stateFunnels) {
      const sId = String(selectedStateId);
      list = leadStats.stateFunnels[sId] || leadStats.stateFunnels[Number(sId)] || [];
    }

    if (stagePhase !== "all") {
      list = list.filter((s) => stageMetadata[s.key]?.phaseKey === stagePhase);
    }

    return list;
  }, [stages, selectedStateId, leadStats?.stateFunnels, stagePhase]);

  // News Ticker State & Auto-Slide Effect (2.8 seconds interval, bottom-to-top)
  const [tickerIndex, setTickerIndex] = useState(0);
  const [tickerPaused, setTickerPaused] = useState(false);

  const newsItems = useMemo(() => {
    if (noPermissions) return [];
    const items = [];

    // 1. Total Overdue Lead Follow-ups
    const leadOverdueCount = followupData?.leadCounts?.total ?? 0;
    items.push({
      id: "overdue_leads",
      badge: "Lead Follow-ups",
      badgeBg: "#fef3c7",
      badgeColor: "#b45309",
      icon: PhoneCall,
      iconColor: "#d97706",
      text: leadOverdueCount > 0
        ? `${leadOverdueCount} Overdue Lead Follow-ups require immediate callback`
        : "All customer lead follow-ups are up to date",
      link: "/leads?listScope=lead",
      highlight: leadOverdueCount > 0 ? `${leadOverdueCount} Overdue` : "All Clear",
    });

    // 2. Total Overdue Ticket Follow-ups
    const ticketOverdueCount = followupData?.ticketCounts?.total ?? 0;
    items.push({
      id: "overdue_tickets",
      badge: "Support Tickets",
      badgeBg: "#ffe4e6",
      badgeColor: "#e11d48",
      icon: AlertCircle,
      iconColor: "#e11d48",
      text: ticketOverdueCount > 0
        ? `${ticketOverdueCount} Support Ticket follow-ups are past due date`
        : "All support ticket follow-ups are on schedule",
      link: "/tickets",
      highlight: ticketOverdueCount > 0 ? `${ticketOverdueCount} Overdue` : "All Clear",
    });

    // 3. Total Outstanding Receivables
    const outstandingAmt = billingStats?.totalOutstanding ?? 0;
    const unpaidInvCount = billingStats?.unpaidInvoices ?? billingStats?.unpaidCount ?? 0;
    items.push({
      id: "outstanding_amount",
      badge: "Outstanding Amount",
      badgeBg: "#fef2f2",
      badgeColor: "#dc2626",
      icon: Wallet,
      iconColor: "#dc2626",
      text: `Total Outstanding Receivables: ${formatCurrency(outstandingAmt)} across ${unpaidInvCount} unpaid invoices`,
      link: "/billing",
      highlight: formatCurrency(outstandingAmt),
    });

    // 4. Installation Pending
    const pendingInst = (leadStats?.capacityBreakdown || []).reduce(
      (acc, c) => acc + (Number(c.totalLeads || 0) - Number(c.instCompleted || 0)),
      0
    );
    items.push({
      id: "installation_pending",
      badge: "Installation Pending",
      badgeBg: "#fff7ed",
      badgeColor: "#c2410c",
      icon: Zap,
      iconColor: "#ea580c",
      text: `${pendingInst} Solar Projects currently awaiting site installation & commissioning`,
      link: "/leads?installationStatus=pending",
      highlight: `${pendingInst} Pending`,
    });

    // 5. Approvals Pending (if any)
    if (summary?.pendingApproval > 0) {
      items.push({
        id: "pending_approvals",
        badge: "Approvals",
        badgeBg: "#faf5ff",
        badgeColor: "#7e22ce",
        icon: Clock,
        iconColor: "#9333ea",
        text: `${summary.pendingApproval} Leads waiting for administrative verification and approval`,
        link: "/leads/approval",
        highlight: `${summary.pendingApproval} In Queue`,
      });
    }

    return items;
  }, [noPermissions, followupData, billingStats, leadStats, summary]);

  useEffect(() => {
    if (newsItems.length <= 1 || tickerPaused) return;
    const interval = setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % newsItems.length);
    }, 2800);
    return () => clearInterval(interval);
  }, [newsItems.length, tickerPaused]);

  if (noPermissions) {
    return (
      <section
        className="page dashboard-page"
        style={{ minHeight: "calc(100vh - 64px)", display: "grid", placeItems: "center" }}
      >
        <div
          style={{
            width: "min(520px, 100%)",
            textAlign: "center",
            background: "#fff",
            border: "1px solid var(--line)",
            borderRadius: "10px",
            padding: "42px 34px",
            boxShadow: "0 10px 28px rgba(15,23,42,.06)",
          }}
        >
          <span
            style={{
              width: 58,
              height: 58,
              margin: "0 auto 18px",
              display: "grid",
              placeItems: "center",
              borderRadius: "10px",
              background: "#fff7ed",
              color: "#d97706",
              border: "1px solid #fed7aa",
            }}
          >
            <ShieldAlert size={28} />
          </span>
          <p className="eyebrow" style={{ justifyContent: "center" }}>
            Access not configured
          </p>
          <h1 style={{ margin: "7px 0 9px", fontSize: 22 }}>
            No permissions have been assigned yet
          </h1>
          <p style={{ margin: 0, color: "var(--muted)", fontSize: 13, lineHeight: 1.65 }}>
            Your account is active, but you do not currently have access to any modules. Please contact your administrator to request permissions.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="page dashboard-page" style={{ padding: "20px 24px 36px" }}>
      {/* Top Header Row (Title on Left, News Ticker in Middle, Buttons on Right) */}
      <div
        className="page-heading"
        style={{
          marginBottom: "16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "14px",
        }}
      >
        {/* Left: Heading Title */}
        <div
          className="page-heading-info"
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: "2px",
            flexShrink: 0,
          }}
        >
          <p className="eyebrow" style={{ margin: 0 }}>
            Operational Intelligence
          </p>
          <h1 style={{ fontSize: "20px", fontWeight: 800, color: "#0f172a", margin: "2px 0 0", lineHeight: 1.25 }}>
            Lead Pipeline & Workflow Dashboard
          </h1>
        </div>

        {/* Middle: Live News Ticker Strip (Bottom to Top Slide Animation) */}
        {newsItems.length > 0 && (
          <div
            onMouseEnter={() => setTickerPaused(true)}
            onMouseLeave={() => setTickerPaused(false)}
            style={{
              flex: 1,
              minWidth: "260px",
              maxWidth: "620px",
              background: "#ffffff",
              borderRadius: "8px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 1px 3px rgba(15, 23, 42, 0.03)",
              display: "flex",
              alignItems: "center",
              padding: "0 10px",
              height: "36px",
              gap: "8px",
              overflow: "hidden",
            }}
          >
            {/* Live Updates Badge */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                background: "#0f172a",
                color: "#ffffff",
                padding: "2px 7px",
                borderRadius: "5px",
                fontSize: "10px",
                fontWeight: 800,
                letterSpacing: "0.4px",
                textTransform: "uppercase",
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  width: "6px",
                  height: "6px",
                  borderRadius: "50%",
                  background: "#22c55e",
                  boxShadow: "0 0 6px #22c55e",
                }}
              />
              <span>Live</span>
            </div>

            {/* Sliding Viewport */}
            <div
              style={{
                flex: 1,
                height: "32px",
                overflow: "hidden",
                position: "relative",
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  transform: `translateY(-${tickerIndex * 32}px)`,
                  transition: "transform 0.45s cubic-bezier(0.16, 1, 0.3, 1)",
                }}
              >
                {newsItems.map((item) => {
                  const IconComponent = item.icon;
                  return (
                    <Link
                      key={item.id}
                      to={item.link}
                      style={{
                        height: "32px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        textDecoration: "none",
                        color: "#1e293b",
                        fontSize: "11.5px",
                        gap: "8px",
                      }}
                      title="Click to view details"
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "6px", minWidth: 0, overflow: "hidden" }}>
                        <span
                          style={{
                            fontSize: "10px",
                            fontWeight: 700,
                            padding: "1px 6px",
                            borderRadius: "4px",
                            background: item.badgeBg,
                            color: item.badgeColor,
                            flexShrink: 0,
                          }}
                        >
                          {item.badge}
                        </span>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontWeight: 600,
                            color: "#334155",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          <IconComponent size={12} color={item.iconColor} />
                          <span>{item.text}</span>
                        </span>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 700,
                            color: "#2563eb",
                            background: "#eff6ff",
                            padding: "1px 6px",
                            borderRadius: "4px",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "2px",
                          }}
                        >
                          <span>View</span>
                          <ArrowUpRight size={10} />
                        </span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Item Counter indicator */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "2px",
                fontSize: "10px",
                color: "#94a3b8",
                fontWeight: 700,
                flexShrink: 0,
                borderLeft: "1px solid #e2e8f0",
                paddingLeft: "8px",
              }}
            >
              <span>{tickerIndex + 1}</span>
              <span>/</span>
              <span>{newsItems.length}</span>
            </div>
          </div>
        )}

        {/* Right: Action Buttons */}
        <div className="page-heading-actions" style={{ display: "flex", gap: "8px", alignItems: "center", flexShrink: 0 }}>
          {isAdminOrAdminEmployee && (
            <Link
              to="/find-records"
              className="secondary-button"
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
              title="Verify consumer numbers with uploaded Excel/CSV"
            >
              <FileSpreadsheet size={14} color="#059669" />
              <span>Find Records</span>
            </Link>
          )}
          <Link
            to="/leads/add"
            className="primary-button"
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <PlusCircle size={14} />
            <span>New Lead</span>
          </Link>
          <button
            type="button"
            className="secondary-button"
            onClick={loadData}
            disabled={loading}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            <RotateCcw size={14} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && <div className="alert error" style={{ marginBottom: "16px" }}>{error}</div>}

      {/* =========================================================================
          1. TOP USER HIERARCHY NETWORK BAR
         ========================================================================= */}
      <div
        className="dashboard-top-stats-bar"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
          gap: "10px",
          marginBottom: "16px",
        }}
      >
        {hierarchyRoleOrder.map((role) => {
          const grp = groupMap[role.key] || { total: 0, active: 0 };
          const Icon = role.icon;

          return (
            <Link
              key={role.key}
              to={role.route}
              className="dashboard-mini-stat-card"
              style={{
                textDecoration: "none",
                background: "white",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "10px 12px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                transition: "all 0.15s ease",
              }}
            >
              <div
                className="dashboard-mini-stat-icon"
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "8px",
                  backgroundColor: role.bg,
                  color: role.text,
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <Icon size={16} />
              </div>
              <div className="dashboard-mini-stat-info" style={{ minWidth: 0, flex: 1 }}>
                <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 600, display: "block", textTransform: "capitalize" }}>
                  {role.label}
                </span>
                <strong style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a", display: "block", lineHeight: 1.15 }}>
                  {grp.total}
                </strong>
                <small style={{ fontSize: "10px", color: "#16a34a", fontWeight: 600, display: "block" }}>
                  {grp.active} Active
                </small>
              </div>
            </Link>
          );
        })}
      </div>

      {/* =========================================================================
          ACTIVE LEADS INTELLIGENCE & REALIZATION (SUBSIDY, PAYMENTS & INSTALLATION)
         ========================================================================= */}
      <div
        className="panel"
        style={{
          background: "white",
          borderRadius: "12px",
          border: "1px solid #e2e8f0",
          overflow: "hidden",
          boxShadow: "0 2px 8px rgba(15, 23, 42, 0.03)",
          marginBottom: "20px",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "12px 18px",
            background: "linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                background: "#eff6ff",
                color: "#2563eb",
                display: "grid",
                placeItems: "center",
                border: "1px solid #bfdbfe",
              }}
            >
              <Activity size={17} />
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <h2 style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
                  Active Leads Intelligence & Realization
                </h2>
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    background: "#ecfdf5",
                    color: "#059669",
                    padding: "2px 8px",
                    borderRadius: "10px",
                    border: "1px solid #a7f3d0",
                  }}
                >
                  {activeMetrics.activeLeadsCount} Active Leads
                </span>
              </div>
              <p style={{ margin: "2px 0 0", fontSize: "11.5px", color: "#64748b" }}>
                Real-time breakdown of PM & CM subsidies received, project cost payments (full vs partial), and site installation execution.
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            <Link
              to={`/leads?listScope=lead${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                color: "#2563eb",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "4px 10px",
                borderRadius: "6px",
                background: "#ffffff",
                border: "1px solid #cbd5e1",
                boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                transition: "all 0.15s ease",
              }}
              title="View all active leads"
            >
              <span>View All Active Leads</span>
              <ChevronRight size={13} />
            </Link>
          </div>
        </div>

        {/* 3 Interactive Primary Cards Grid */}
        <div
          style={{
            padding: "16px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: "14px",
            background: "#ffffff",
          }}
        >
          {/* =========================================================================
              CARD 1: SUBSIDY REALIZATION
             ========================================================================= */}
          <div
              style={{
                background: "#fafbfc",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                padding: "14px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: "12px",
                height: "100%",
              }}
            >
              {/* Header */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "36px", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                  <div
                    style={{
                      width: "30px",
                      height: "30px",
                      borderRadius: "7px",
                      background: "#f5f3ff",
                      color: "#7c3aed",
                      display: "grid",
                      placeItems: "center",
                      border: "1px solid #ede9fe",
                      flexShrink: 0,
                    }}
                  >
                    <Landmark size={15} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Subsidy Breakdown</div>
                    <div style={{ fontSize: "10.5px", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Government Solar Subsidies</div>
                  </div>
                </div>
                <Link
                  to={`/leads?listScope=lead&subsidyType=total_disbursed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    background: "#ecfdf5",
                    color: "#059669",
                    padding: "3px 9px",
                    borderRadius: "6px",
                    border: "1px solid #a7f3d0",
                    textDecoration: "none",
                    flexShrink: 0,
                  }}
                  title="View leads with disbursed subsidy"
                >
                  {activeMetrics.totalDisbursedLeads || activeMetrics.totalRedeemedLeads || 0} Disbursed ({formatCompactCurrency(activeMetrics.totalDisbursedAmount || activeMetrics.totalRedeemedAmount)})
                </Link>
              </div>

              {/* PM & CM Subsidy Columns */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                {/* PM Subsidy Column */}
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid #e0e7ff",
                    borderRadius: "8px",
                    padding: "10px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#4338ca", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                      PM Subsidy (Central)
                    </span>
                    <Link
                      to={`/leads?listScope=lead&subsidyType=pm_disbursed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                      title="View PM Disbursed leads"
                      style={{ color: "#6366f1", display: "inline-flex" }}
                    >
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>

                  {/* Primary Metric: PM Disbursed */}
                  <Link
                    to={`/leads?listScope=lead&subsidyType=pm_disbursed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                    style={{
                      textDecoration: "none",
                      background: "#f0fdf4",
                      border: "1px solid #bbf7d0",
                      borderRadius: "6px",
                      padding: "8px 10px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "2px",
                    }}
                    title="Click to view PM Disbursed leads"
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "10px", fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>Disbursed</span>
                      <span style={{ fontSize: "10px", fontWeight: 700, color: "#15803d", background: "#dcfce7", padding: "1px 6px", borderRadius: "4px" }}>
                        {activeMetrics.pmDisbursedLeads || activeMetrics.pmRedeemedLeads || 0} Leads
                      </span>
                    </div>
                    <div style={{ fontSize: "16px", fontWeight: 800, color: "#14532d", lineHeight: 1.2 }}>
                      {formatCompactCurrency(activeMetrics.pmDisbursedAmount || activeMetrics.pmRedeemedAmount)}
                    </div>
                  </Link>

                  {/* 3 Status Rows: Eligible, Rejected, Not Applied */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                    {/* 1. Eligible (Applied & Verified) */}
                    <Link
                      to={`/leads?listScope=lead&subsidyType=pm_eligible${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                      style={{
                        textDecoration: "none",
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        borderRadius: "5px",
                        padding: "5px 8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "10px",
                      }}
                      title="PM Subsidy Eligible"
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#1d4ed8", fontWeight: 600 }}>
                        <CheckCircle2 size={11} color="#2563eb" />
                        <span>Eligible:</span>
                        <strong style={{ color: "#1e40af" }}>{activeMetrics.pmEligibleLeads || 0}</strong>
                      </div>
                      <span style={{ fontWeight: 700, color: "#1d4ed8" }}>
                        {formatCompactCurrency(activeMetrics.pmEligibleAmount)}
                      </span>
                    </Link>

                    {/* 2. Rejected (Not Eligible) */}
                    <Link
                      to={`/leads?listScope=lead&subsidyType=pm_not_eligible${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                      style={{
                        textDecoration: "none",
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        borderRadius: "5px",
                        padding: "5px 8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "10px",
                      }}
                      title="PM Subsidy Rejected / Not Eligible"
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#dc2626", fontWeight: 600 }}>
                        <XCircle size={11} color="#dc2626" />
                        <span>Rejected:</span>
                        <strong style={{ color: "#b91c1c" }}>{activeMetrics.pmNotEligibleLeads || 0}</strong>
                      </div>
                      <span style={{ fontWeight: 700, color: "#b91c1c" }}>
                        {formatCompactCurrency(activeMetrics.pmNotEligibleAmount)}
                      </span>
                    </Link>

                    {/* 3. Not Applied / Pending */}
                    <Link
                      to={`/leads?listScope=lead&subsidyType=pm_not_applied${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                      style={{
                        textDecoration: "none",
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "5px",
                        padding: "5px 8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "10px",
                      }}
                      title="PM Subsidy Not Applied / Pending"
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#64748b", fontWeight: 600 }}>
                        <Clock size={11} color="#64748b" />
                        <span>Not Applied:</span>
                      </div>
                      <strong style={{ color: "#334155", fontSize: "10px" }}>{activeMetrics.pmNotAppliedLeads || 0} Leads</strong>
                    </Link>
                  </div>
                </div>

                {/* CM Subsidy Column */}
                <div
                  style={{
                    background: "#ffffff",
                    border: "1px solid #f3e8ff",
                    borderRadius: "8px",
                    padding: "10px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#7e22ce", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                      CM Subsidy (State)
                    </span>
                    <Link
                      to={`/leads?listScope=lead&subsidyType=cm_disbursed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                      title="View CM Disbursed leads"
                      style={{ color: "#a855f7", display: "inline-flex" }}
                    >
                      <ArrowUpRight size={13} />
                    </Link>
                  </div>

                  {/* Primary Metric: CM Disbursed */}
                  <Link
                    to={`/leads?listScope=lead&subsidyType=cm_disbursed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                    style={{
                      textDecoration: "none",
                      background: "#f0fdf4",
                      border: "1px solid #bbf7d0",
                      borderRadius: "6px",
                      padding: "8px 10px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "2px",
                    }}
                    title="Click to view CM Disbursed leads"
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: "10px", fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>Disbursed</span>
                      <span style={{ fontSize: "10px", fontWeight: 700, color: "#15803d", background: "#dcfce7", padding: "1px 6px", borderRadius: "4px" }}>
                        {activeMetrics.cmDisbursedLeads || activeMetrics.cmRedeemedLeads || 0} Leads
                      </span>
                    </div>
                    <div style={{ fontSize: "16px", fontWeight: 800, color: "#14532d", lineHeight: 1.2 }}>
                      {formatCompactCurrency(activeMetrics.cmDisbursedAmount || activeMetrics.cmRedeemedAmount)}
                    </div>
                  </Link>

                  {/* 3 Status Rows: Eligible, Rejected, Not Applied */}
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                    {/* 1. Eligible (Applied & Verified) */}
                    <Link
                      to={`/leads?listScope=lead&subsidyType=cm_eligible${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                      style={{
                        textDecoration: "none",
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        borderRadius: "5px",
                        padding: "5px 8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "10px",
                      }}
                      title="CM Subsidy Eligible"
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#1d4ed8", fontWeight: 600 }}>
                        <CheckCircle2 size={11} color="#2563eb" />
                        <span>Eligible:</span>
                        <strong style={{ color: "#1e40af" }}>{activeMetrics.cmEligibleLeads || 0}</strong>
                      </div>
                      <span style={{ fontWeight: 700, color: "#1d4ed8" }}>
                        {formatCompactCurrency(activeMetrics.cmEligibleAmount)}
                      </span>
                    </Link>

                    {/* 2. Rejected (Not Eligible) */}
                    <Link
                      to={`/leads?listScope=lead&subsidyType=cm_not_eligible${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                      style={{
                        textDecoration: "none",
                        background: "#fef2f2",
                        border: "1px solid #fecaca",
                        borderRadius: "5px",
                        padding: "5px 8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "10px",
                      }}
                      title="CM Subsidy Rejected / Not Eligible"
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#dc2626", fontWeight: 600 }}>
                        <XCircle size={11} color="#dc2626" />
                        <span>Rejected:</span>
                        <strong style={{ color: "#b91c1c" }}>{activeMetrics.cmNotEligibleLeads || 0}</strong>
                      </div>
                      <span style={{ fontWeight: 700, color: "#b91c1c" }}>
                        {formatCompactCurrency(activeMetrics.cmNotEligibleAmount)}
                      </span>
                    </Link>

                    {/* 3. Not Applied / Pending */}
                    <Link
                      to={`/leads?listScope=lead&subsidyType=cm_not_applied${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                      style={{
                        textDecoration: "none",
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "5px",
                        padding: "5px 8px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        fontSize: "10px",
                      }}
                      title="CM Subsidy Not Applied / Pending"
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", color: "#64748b", fontWeight: 600 }}>
                        <Clock size={11} color="#64748b" />
                        <span>Not Applied:</span>
                      </div>
                      <strong style={{ color: "#334155", fontSize: "10px" }}>{activeMetrics.cmNotAppliedLeads || 0} Leads</strong>
                    </Link>
                  </div>
                </div>
              </div>

              {/* Total Combined Subsidy Footer */}
              <Link
                to={`/leads?listScope=lead&subsidyType=total_disbursed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                style={{
                  textDecoration: "none",
                  background: "#f5f3ff",
                  border: "1px dashed #c4b5fd",
                  borderRadius: "8px",
                  padding: "9px 14px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "8px",
                  minHeight: "40px",
                }}
                title="Click to view all disbursed subsidy leads"
              >
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <Sparkles size={14} color="#7c3aed" />
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#5b21b6" }}>
                    Total Subsidy Realized
                  </span>
                </div>
                <div style={{ textAlign: "right" }}>
                  <span style={{ fontSize: "15px", fontWeight: 800, color: "#6d28d9" }}>
                    {formatCompactCurrency(activeMetrics.totalDisbursedAmount || activeMetrics.totalRedeemedAmount)}
                  </span>
                  <span style={{ fontSize: "10.5px", color: "#7c3aed", marginLeft: "5px", fontWeight: 600 }}>
                    ({activeMetrics.totalDisbursedLeads || activeMetrics.totalRedeemedLeads || 0} Disbursed)
                  </span>
                </div>
              </Link>
            </div>

          {/* CARD 2: PAYMENT REALIZATION & COLLECTION */}
          <div
            style={{
              background: "#fafbfc",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "14px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "12px",
              height: "100%",
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "36px", gap: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                <div
                  style={{
                    width: "30px",
                    height: "30px",
                    borderRadius: "7px",
                    background: "#ecfdf5",
                    color: "#059669",
                    display: "grid",
                    placeItems: "center",
                    border: "1px solid #d1fae5",
                    flexShrink: 0,
                  }}
                >
                  <Wallet size={15} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Payment Realization</div>
                  <div style={{ fontSize: "10.5px", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Collections & Stage Status</div>
                </div>
              </div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  background: activeMetrics.collectionRate > 0 ? "#ecfdf5" : "#f8fafc",
                  color: activeMetrics.collectionRate > 0 ? "#059669" : "#64748b",
                  padding: "2px 8px",
                  borderRadius: "6px",
                  border: `1px solid ${activeMetrics.collectionRate > 0 ? "#a7f3d0" : "#e2e8f0"}`,
                  flexShrink: 0,
                }}
              >
                {activeMetrics.collectionRate}% Leads Paid
              </span>
            </div>

            {/* Full vs Partial Payment Columns */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              {/* Full Payment */}
              <Link
                to={`/leads?listScope=lead&paymentStatus=full${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                style={{
                  textDecoration: "none",
                  background: "#ffffff",
                  border: "1px solid #bbf7d0",
                  borderRadius: "8px",
                  padding: "10px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  height: "108px",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "#16a34a";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(22,163,74,0.12)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "#bbf7d0";
                  e.currentTarget.style.boxShadow = "none";
                }}
                title="Click to view leads with Payment stage Completed and received amount"
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "10px", fontWeight: 700, color: "#15803d", textTransform: "uppercase", letterSpacing: "0.3px" }}>
                    Full Payment
                  </span>
                  <ArrowUpRight size={12} color="#16a34a" />
                </div>
                <div style={{ fontSize: "18px", fontWeight: 800, color: "#14532d", lineHeight: 1.1 }}>
                  {activeMetrics.fullPaymentLeads} <span style={{ fontSize: "11.5px", fontWeight: 600, color: "#16a34a" }}>Leads</span>
                </div>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#15803d", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {formatCompactCurrency(activeMetrics.fullPaymentCollected || activeMetrics.fullPaymentAmount)}
                </div>
                <div style={{ fontSize: "9.5px", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {formatCurrency(activeMetrics.fullPaymentCollected || activeMetrics.fullPaymentAmount)}
                </div>
              </Link>

              {/* Partial Payment */}
              <Link
                to={`/leads?listScope=lead&paymentStatus=partial${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                style={{
                  textDecoration: "none",
                  background: "#ffffff",
                  border: "1px solid #fed7aa",
                  borderRadius: "8px",
                  padding: "10px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  height: "108px",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "#ea580c";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(234,88,12,0.12)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "#fed7aa";
                  e.currentTarget.style.boxShadow = "none";
                }}
                title="Click to view leads with partial payment (Payment stage Pending & amount received)"
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "10px", fontWeight: 700, color: "#c2410c", textTransform: "uppercase", letterSpacing: "0.3px" }}>
                    Partial Payment
                  </span>
                  <ArrowUpRight size={12} color="#ea580c" />
                </div>
                <div style={{ fontSize: "18px", fontWeight: 800, color: "#7c2d12", lineHeight: 1.1 }}>
                  {activeMetrics.partialPaymentLeads} <span style={{ fontSize: "11.5px", fontWeight: 600, color: "#ea580c" }}>Leads</span>
                </div>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#c2410c", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {formatCompactCurrency(activeMetrics.partialPaymentCollected || activeMetrics.partialPaymentAmount)}
                </div>
                <div style={{ fontSize: "9.5px", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {formatCurrency(activeMetrics.partialPaymentCollected || activeMetrics.partialPaymentAmount)}
                </div>
              </Link>
            </div>

            {/* Total Received Summary Strip */}
            <div
              style={{
                background: "#f0fdf4",
                border: "1px dashed #86efac",
                borderRadius: "8px",
                padding: "8px 12px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                height: "42px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <Sparkles size={13} color="#16a34a" />
                <span style={{ fontSize: "11.5px", fontWeight: 700, color: "#166534" }}>
                  Total Payment Realized
                </span>
              </div>
              <div style={{ textAlign: "right" }}>
                <span style={{ fontSize: "13px", fontWeight: 800, color: "#15803d" }}>
                  {formatCompactCurrency(activeMetrics.totalPaymentReceived)}
                </span>
                <span style={{ fontSize: "10px", color: "#16a34a", marginLeft: "4px" }}>
                  ({activeMetrics.totalPaidLeads || (activeMetrics.fullPaymentLeads + activeMetrics.partialPaymentLeads)} Leads)
                </span>
              </div>
            </div>

            {/* Need Focus (Zero Payment & Stage Pending) */}
            <div
              style={{
                background: "#fff7ed",
                border: "1px solid #fed7aa",
                borderRadius: "8px",
                padding: "7px 10px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "nowrap",
                gap: "6px",
                height: "36px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "5px", flexShrink: 0 }}>
                <Clock size={13} color="#ea580c" />
                <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#9a3412" }}>
                  Need Focus:
                </span>
              </div>
              <Link
                to={`/leads?listScope=lead&paymentStatus=none${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                style={{
                  fontSize: "10px",
                  fontWeight: 700,
                  color: "#9a3412",
                  background: "#ffedd5",
                  padding: "2px 6px",
                  borderRadius: "4px",
                  textDecoration: "none",
                  border: "1px solid #fed7aa",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  flexShrink: 0,
                }}
                title="Click to view active leads with 0 payment received"
              >
                <span>0 Payment Awaited:</span>
                <strong style={{ color: "#c2410c" }}>{activeMetrics.noPaymentLeads} Leads</strong>
              </Link>
            </div>
          </div>

          {/* CARD 3: SITE INSTALLATION STATUS */}
          <div
            style={{
              background: "#fafbfc",
              border: "1px solid #e2e8f0",
              borderRadius: "10px",
              padding: "14px",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: "12px",
              height: "100%",
            }}
          >
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: "36px", gap: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                <div
                  style={{
                    width: "30px",
                    height: "30px",
                    borderRadius: "7px",
                    background: "#eff6ff",
                    color: "#2563eb",
                    display: "grid",
                    placeItems: "center",
                    border: "1px solid #dbeafe",
                    flexShrink: 0,
                  }}
                >
                  <Wrench size={15} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Site Installations</div>
                  <div style={{ fontSize: "10.5px", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Execution & Commissioning</div>
                </div>
              </div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  background: activeMetrics.installationRate > 0 ? "#eff6ff" : "#f8fafc",
                  color: activeMetrics.installationRate > 0 ? "#2563eb" : "#64748b",
                  padding: "2px 8px",
                  borderRadius: "6px",
                  border: `1px solid ${activeMetrics.installationRate > 0 ? "#bfdbfe" : "#e2e8f0"}`,
                  flexShrink: 0,
                }}
              >
                {activeMetrics.installationRate}% Done
              </span>
            </div>

            {/* Installation Done vs In Review vs Pending Columns */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
              {/* Installation Done */}
              <Link
                to={`/leads?listScope=lead&installationStatus=completed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                style={{
                  textDecoration: "none",
                  background: "#ffffff",
                  border: "1px solid #bfdbfe",
                  borderRadius: "8px",
                  padding: "9px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  height: "108px",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "#2563eb";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(37,99,235,0.12)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "#bfdbfe";
                  e.currentTarget.style.boxShadow = "none";
                }}
                title="Click to view active leads with installation done"
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#1d4ed8", textTransform: "uppercase", letterSpacing: "0.3px" }}>
                    Installation Done
                  </span>
                  <CheckCircle2 size={12} color="#2563eb" />
                </div>
                <div style={{ fontSize: "17px", fontWeight: 800, color: "#1e3a8a", lineHeight: 1.1 }}>
                  {activeMetrics.installationDoneLeads} <span style={{ fontSize: "11px", fontWeight: 600, color: "#2563eb" }}>Leads</span>
                </div>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#1d4ed8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  Completed
                </div>
                <div style={{ fontSize: "9px", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  Solar kit commissioned
                </div>
              </Link>

              {/* In Review (Serials Entered but Status Pending) */}
              <Link
                to={`/leads?listScope=lead&installationStatus=in_review${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                style={{
                  textDecoration: "none",
                  background: "#ffffff",
                  border: "1px solid #fde68a",
                  borderRadius: "8px",
                  padding: "9px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  height: "108px",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "#d97706";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(217,119,6,0.14)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "#fde68a";
                  e.currentTarget.style.boxShadow = "none";
                }}
                title="Click to view leads with serials assigned awaiting installation verification"
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#b45309", textTransform: "uppercase", letterSpacing: "0.3px" }}>
                    In Review
                  </span>
                  <Wrench size={12} color="#d97706" />
                </div>
                <div style={{ fontSize: "17px", fontWeight: 800, color: "#78350f", lineHeight: 1.1 }}>
                  {activeMetrics.installationInReviewLeads} <span style={{ fontSize: "11px", fontWeight: 600, color: "#d97706" }}>Leads</span>
                </div>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#b45309", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  Serials Assigned
                </div>
                <div style={{ fontSize: "9px", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  Pending sign-off
                </div>
              </Link>

              {/* Installation Pending */}
              <Link
                to={`/leads?listScope=lead&installationStatus=pending${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                style={{
                  textDecoration: "none",
                  background: "#ffffff",
                  border: "1px solid #fed7aa",
                  borderRadius: "8px",
                  padding: "9px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  height: "108px",
                  transition: "all 0.15s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = "#ea580c";
                  e.currentTarget.style.boxShadow = "0 2px 8px rgba(234,88,12,0.12)";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = "#fed7aa";
                  e.currentTarget.style.boxShadow = "none";
                }}
                title="Click to view active leads with installation pending"
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#c2410c", textTransform: "uppercase", letterSpacing: "0.3px" }}>
                    Installation Pending
                  </span>
                  <Clock size={12} color="#ea580c" />
                </div>
                <div style={{ fontSize: "17px", fontWeight: 800, color: "#7c2d12", lineHeight: 1.1 }}>
                  {activeMetrics.installationPendingLeads} <span style={{ fontSize: "11px", fontWeight: 600, color: "#ea580c" }}>Leads</span>
                </div>
                <div style={{ fontSize: "10.5px", fontWeight: 700, color: "#c2410c", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  In Pipeline / Awaited
                </div>
                <div style={{ fontSize: "9px", color: "#64748b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  Serials not allocated
                </div>
              </Link>
            </div>

            {/* Execution Progress Bar */}
            <div
              style={{
                background: "#eff6ff",
                border: "1px dashed #93c5fd",
                borderRadius: "8px",
                padding: "8px 12px",
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                gap: "5px",
                height: "42px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "11px" }}>
                <span style={{ fontWeight: 600, color: "#1e40af" }}>
                  Installed: <strong>{activeMetrics.installationDoneLeads}</strong> of {activeMetrics.activeLeadsCount} Leads
                </span>
                <span style={{ color: "#2563eb", fontWeight: 700 }}>
                  {activeMetrics.installationRate}%
                </span>
              </div>
              <div style={{ width: "100%", height: "5px", background: "#dbeafe", borderRadius: "3px", overflow: "hidden" }}>
                <div
                  style={{
                    width: `${Math.min(100, activeMetrics.installationRate)}%`,
                    height: "100%",
                    background: "linear-gradient(90deg, #3b82f6, #1d4ed8)",
                    borderRadius: "3px",
                    transition: "width 0.5s ease",
                  }}
                />
              </div>
            </div>

            {/* Site Commissioning Pipeline Strip */}
            <div
              style={{
                background: "#eff6ff",
                border: "1px solid #bfdbfe",
                borderRadius: "8px",
                padding: "7px 10px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "nowrap",
                gap: "6px",
                height: "36px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "5px", flexShrink: 0 }}>
                <Clock size={13} color="#2563eb" />
                <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#1e40af" }}>
                  Commissioning:
                </span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                <Link
                  to={`/leads?listScope=lead&installationStatus=in_review${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#92400e",
                    background: "#fef3c7",
                    padding: "2px 6px",
                    borderRadius: "4px",
                    textDecoration: "none",
                    border: "1px solid #fde68a",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "3px",
                  }}
                  title="Click to view leads in review"
                >
                  <span>In Review:</span>
                  <strong style={{ color: "#b45309" }}>{activeMetrics.installationInReviewLeads}</strong>
                </Link>
                <Link
                  to={`/leads?listScope=lead&installationStatus=pending${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                  style={{
                    fontSize: "10px",
                    fontWeight: 700,
                    color: "#1e40af",
                    background: "#dbeafe",
                    padding: "2px 6px",
                    borderRadius: "4px",
                    textDecoration: "none",
                    border: "1px solid #bfdbfe",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "3px",
                  }}
                  title="Click to view pending rooftop installations"
                >
                  <span>Work Orders:</span>
                  <strong style={{ color: "#1d4ed8" }}>{activeMetrics.installationPendingLeads} Leads</strong>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          2. WORKFLOW FUNNEL & APPROVED CAPACITY / TICKETS
         ========================================================================= */}
      <div
        className="dashboard-main-grid"
        style={{
          display: "grid",
          gridTemplateColumns: leadStats?.capacityBreakdown?.length > 0 || ticketStats ? "1.05fr 1fr" : "1fr",
          gap: "18px",
          marginBottom: "22px",
          alignItems: "stretch",
        }}
      >
        {/* =========================================================================
            LEFT COLUMN: 11-STAGE LEAD WORKFLOW FUNNEL
           ========================================================================= */}
        <div
          className="panel"
          style={{
            background: "white",
            borderRadius: "12px",
            border: "1px solid #e2e8f0",
            overflow: "hidden",
            boxShadow: "0 2px 8px rgba(15, 23, 42, 0.03)",
            height: "100%",
          }}
        >
          {/* Panel Header */}
          <div
            style={{
              padding: "11px 14px",
              borderBottom: "1px solid #e2e8f0",
              background: "#f8fafc",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "10px", marginBottom: "8px" }}>
              <div>
                <h2 style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                  <TrendingUp size={16} color="#059669" />
                  <span>11-Stage Lead Workflow Funnel</span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      background: selectedStateId === "all" ? "#eff6ff" : "#ecfdf5",
                      color: selectedStateId === "all" ? "#2563eb" : "#059669",
                      padding: "2px 8px",
                      borderRadius: "10px",
                    }}
                  >
                    {selectedStateId === "all" ? "All Active Leads" : states.find((s) => String(s.stateId) === String(selectedStateId))?.stateName || "Filtered"}
                  </span>
                </h2>
                <p style={{ fontSize: "11.5px", color: "#64748b", margin: "2px 0 0" }}>
                  Real-time pipeline progression, completions & drop-off metrics per workflow stage.
                </p>
              </div>

              {/* Downline Hierarchy User Filter */}
              <div style={{ width: "240px", minWidth: "180px" }}>
                <HierarchyUserSelect
                  users={leadStats?.owners || []}
                  value={funnelOwnerId}
                  onChange={(val) => setFunnelOwnerId(val)}
                  placeholder={user?.role?.code === "ADMIN" ? "All Organization Leads" : "My Team Leads"}
                  isActive={Boolean(funnelOwnerId)}
                />
              </div>
            </div>

            {/* Workflow Phase Filter Tabs & Inline View All Leads */}
            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", alignItems: "center" }}>
              {[
                { key: "all", label: "All Stages (11)" },
                { key: "intake", label: "1. Intake & Docs (3)" },
                { key: "banking", label: "2. Banking & Loan (2)" },
                { key: "execution", label: "3. Execution & Setup (3)" },
                { key: "approvals", label: "4. Subsidy & Disbursement (3)" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStagePhase(tab.key)}
                  style={{
                    fontSize: "10.5px",
                    fontWeight: stagePhase === tab.key ? 700 : 600,
                    padding: "3px 8px",
                    borderRadius: "6px",
                    border: stagePhase === tab.key ? "1px solid #059669" : "1px solid #e2e8f0",
                    background: stagePhase === tab.key ? "#059669" : "white",
                    color: stagePhase === tab.key ? "white" : "#475569",
                    cursor: "pointer",
                    transition: "all 0.15s ease",
                  }}
                >
                  {tab.label}
                </button>
              ))}

              <Link
                to={getLeadFilterUrl("/leads", selectedStateId === "all" ? null : selectedStateId, null, null, null, funnelOwnerId)}
                style={{
                  fontSize: "10.5px",
                  fontWeight: 700,
                  color: "#059669",
                  textDecoration: "none",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  padding: "3px 8px",
                  borderRadius: "6px",
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  transition: "all 0.15s ease",
                }}
              >
                <span>View All Leads</span>
                <ArrowUpRight size={11} />
              </Link>
            </div>
          </div>

          {/* 11 Stages Content Area: Streamlined Funnel Flow */}
          <div
            style={{
              padding: "12px 14px",
              display: "flex",
              flexDirection: "column",
              gap: "2px",
              maxHeight: "680px",
              overflowY: "auto",
            }}
          >
            {activeStages.length === 0 ? (
              <div style={{ textAlign: "center", padding: "36px 16px", color: "#94a3b8", fontSize: "13px" }}>
                No active stages in this workflow phase
              </div>
            ) : (() => {
              const maxStageTotal = Math.max(...activeStages.map((s) => s.total || 0), 1);
              const currentFilteredState = selectedStateId === "all" ? null : selectedStateId;

              return activeStages.map((stg, index) => {
                const meta = stageMetadata[stg.key] || {
                  subtitle: "Workflow milestone",
                  phase: "Stage",
                  phaseLabel: "Stage",
                  icon: TrendingUp,
                  color: "#2563eb",
                  bg: "#eff6ff",
                  border: "#bfdbfe",
                };
                const IconComponent = meta.icon;
                const total = stg.total || 0;
                const completed = stg.completed || 0;
                const inProgress = stg.in_progress || 0;
                const pending = stg.pending || 0;
                const rejected = stg.rejected || 0;
                const newCount = stg.new || 0;
                const doneCount = stg.passed !== undefined ? stg.passed : (stg.key === "payment" ? (completed + inProgress) : completed);
                const compPercent = total > 0 ? Math.round((doneCount / total) * 100) : 0;
                const inProgPercent = total > 0 ? Math.round((inProgress / total) * 100) : 0;
                const pendingPercent = total > 0 ? Math.round((pending / total) * 100) : 0;
                const rejPercent = total > 0 ? Math.round((rejected / total) * 100) : 0;
                const newPercent = total > 0 ? Math.round((newCount / total) * 100) : 0;
                const stageIndex = stages.findIndex((x) => x.key === stg.key);
                const isHovered = hoveredStageKey === stg.key;

                // Relative width of active funnel bar
                const relativeWidthPct = Math.max(22, Math.min(100, Math.round((total / maxStageTotal) * 100)));

                // Throughput / retention from previous stage
                const prevStg = index > 0 ? activeStages[index - 1] : null;
                const retentionPct = prevStg && prevStg.total > 0
                  ? Math.min(100, Math.round((total / prevStg.total) * 100))
                  : null;
                const dropOffCount = prevStg && prevStg.total > total
                  ? (prevStg.total - total)
                  : 0;

                return (
                  <div key={stg.key} style={{ display: "flex", flexDirection: "column" }}>
                    {/* Funnel Stage Row Container */}
                    <div
                      onMouseEnter={() => setHoveredStageKey(stg.key)}
                      onMouseLeave={() => setHoveredStageKey(null)}
                      style={{
                        borderRadius: "10px",
                        border: isHovered ? `1px solid ${meta.color}` : "1px solid #e2e8f0",
                        background: isHovered ? "#ffffff" : "#ffffff",
                        boxShadow: isHovered ? `0 4px 14px ${meta.color}18` : "0 1px 3px rgba(15, 23, 42, 0.02)",
                        padding: "9px 12px",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        transition: "all 0.15s ease",
                        transform: isHovered ? "translateX(2px)" : "none",
                      }}
                    >
                      {/* Left: Step Badge + Name & Phase */}
                      <div style={{ display: "flex", alignItems: "center", gap: "9px", width: "170px", minWidth: "150px", flexShrink: 0 }}>
                        <div
                          style={{
                            width: "30px",
                            height: "30px",
                            borderRadius: "7px",
                            background: meta.bg,
                            border: `1px solid ${meta.border}`,
                            color: meta.color,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontWeight: 800,
                            fontSize: "11px",
                            flexShrink: 0,
                          }}
                        >
                          <IconComponent size={15} />
                        </div>

                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                            <span style={{ fontSize: "9px", fontWeight: 800, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                              Step {String(stageIndex + 1).padStart(2, "0")}
                            </span>
                            <span
                              style={{
                                fontSize: "8.5px",
                                fontWeight: 700,
                                background: meta.bg,
                                color: meta.color,
                                padding: "0.5px 4px",
                                borderRadius: "3px",
                                textTransform: "uppercase",
                              }}
                            >
                              {meta.phase}
                            </span>
                          </div>
                          <Link
                            to={getLeadFilterUrl("/leads", currentFilteredState, null, stg.key, null, funnelOwnerId)}
                            style={{
                              fontSize: "12px",
                              fontWeight: 800,
                              color: isHovered ? meta.color : "#0f172a",
                              textDecoration: "none",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              display: "block",
                              lineHeight: 1.2,
                              marginTop: "1px",
                            }}
                            title={stg.label}
                          >
                            {stg.label}
                          </Link>
                        </div>
                      </div>

                      {/* Center: Scaled Proportional Funnel Bar */}
                      <div style={{ flex: 1, minWidth: "110px", display: "flex", flexDirection: "column", gap: "3px" }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "10.5px" }}>
                          <span style={{ fontWeight: 800, color: "#0f172a" }}>
                            {total} <span style={{ fontWeight: 500, color: "#64748b", fontSize: "10px" }}>leads</span>
                          </span>
                          <span style={{ fontWeight: 700, color: compPercent >= 75 ? "#166534" : "#2563eb", fontSize: "10px" }}>
                            {compPercent}% Done
                          </span>
                        </div>

                        {/* Bar Track & Fill */}
                        <div
                          style={{
                            width: "100%",
                            height: "9px",
                            background: "#f1f5f9",
                            borderRadius: "5px",
                            overflow: "hidden",
                            display: "flex",
                          }}
                        >
                          <div
                            style={{
                              width: `${relativeWidthPct}%`,
                              height: "100%",
                              display: "flex",
                              borderRadius: "5px",
                              overflow: "hidden",
                              transition: "width 0.25s ease",
                            }}
                          >
                            {completed > 0 && (
                              <div style={{ width: `${Math.round((completed / total) * 100)}%`, background: "#16a34a", height: "100%" }} title={`${completed} Completed`} />
                            )}
                            {inProgPercent > 0 && (
                              <div style={{ width: `${inProgPercent}%`, background: "#2563eb", height: "100%" }} title={`${inProgress} In Progress`} />
                            )}
                            {pendingPercent > 0 && (
                              <div style={{ width: `${pendingPercent}%`, background: "#f59e0b", height: "100%" }} title={`${pending} Pending`} />
                            )}
                            {newPercent > 0 && (
                              <div style={{ width: `${newPercent}%`, background: "#9333ea", height: "100%" }} title={`${newCount} New`} />
                            )}
                            {rejPercent > 0 && (
                              <div style={{ width: `${rejPercent}%`, background: "#dc2626", height: "100%" }} title={`${rejected} Rejected`} />
                            )}
                            {total === 0 && (
                              <div style={{ width: "100%", background: "#e2e8f0", height: "100%" }} />
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Right: Quick Clickable Status Badges */}
                      <div style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0 }}>
                        {/* Completed Done Badge */}
                        <Link
                          to={getLeadFilterUrl("/leads", currentFilteredState, null, stg.key, "completed", funnelOwnerId)}
                          style={{
                            fontSize: "10px",
                            padding: "2px 6px",
                            borderRadius: "5px",
                            background: "#f0fdf4",
                            color: "#166534",
                            fontWeight: 700,
                            border: "1px solid #bbf7d0",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "3px",
                          }}
                          title={`${completed} Completed leads`}
                        >
                          <CheckCircle2 size={11} color="#16a34a" />
                          <span>{completed}</span>
                        </Link>

                        {/* Pending Badge */}
                        {pending > 0 && (
                          <Link
                            to={getLeadFilterUrl("/leads", currentFilteredState, null, stg.key, "pending", funnelOwnerId)}
                            style={{
                              fontSize: "10px",
                              padding: "2px 6px",
                              borderRadius: "5px",
                              background: "#fffbeb",
                              color: "#b45309",
                              fontWeight: 700,
                              border: "1px solid #fde68a",
                              textDecoration: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                            }}
                            title={`${pending} Pending leads`}
                          >
                            <Clock size={11} color="#d97706" />
                            <span>{pending}</span>
                          </Link>
                        )}

                        {/* In Progress Badge */}
                        {inProgress > 0 && (
                          <Link
                            to={getLeadFilterUrl("/leads", currentFilteredState, null, stg.key, "in_progress", funnelOwnerId)}
                            style={{
                              fontSize: "10px",
                              padding: "2px 6px",
                              borderRadius: "5px",
                              background: "#eff6ff",
                              color: "#1d4ed8",
                              fontWeight: 700,
                              border: "1px solid #bfdbfe",
                              textDecoration: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                            }}
                            title={`${inProgress} In Progress leads`}
                          >
                            <Activity size={11} color="#2563eb" />
                            <span>{inProgress}</span>
                          </Link>
                        )}

                        {/* New Badge */}
                        {newCount > 0 && (
                          <Link
                            to={getLeadFilterUrl("/leads", currentFilteredState, null, stg.key, "new", funnelOwnerId)}
                            style={{
                              fontSize: "10px",
                              padding: "2px 6px",
                              borderRadius: "5px",
                              background: "#faf5ff",
                              color: "#7e22ce",
                              fontWeight: 700,
                              border: "1px solid #e9d5ff",
                              textDecoration: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                            }}
                            title={`${newCount} New leads`}
                          >
                            <Sparkles size={11} color="#9333ea" />
                            <span>{newCount}</span>
                          </Link>
                        )}

                        {/* Rejected Badge */}
                        {rejected > 0 && (
                          <Link
                            to={getLeadFilterUrl("/leads", currentFilteredState, null, stg.key, "rejected", funnelOwnerId)}
                            style={{
                              fontSize: "10px",
                              padding: "2px 6px",
                              borderRadius: "5px",
                              background: "#fef2f2",
                              color: "#991b1b",
                              fontWeight: 700,
                              border: "1px solid #fecaca",
                              textDecoration: "none",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                            }}
                            title={`${rejected} Rejected leads`}
                          >
                            <XCircle size={11} color="#dc2626" />
                            <span>{rejected}</span>
                          </Link>
                        )}

                        {/* View Button */}
                        <Link
                          to={getLeadFilterUrl("/leads", currentFilteredState, null, stg.key, null, funnelOwnerId)}
                          style={{
                            padding: "3px 7px",
                            borderRadius: "5px",
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            color: "#475569",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "2px",
                            fontSize: "10.5px",
                            fontWeight: 700,
                            transition: "all 0.15s ease",
                          }}
                          title={`Explore leads in ${stg.label}`}
                        >
                          <span>View</span>
                          <ArrowUpRight size={11} />
                        </Link>
                      </div>
                    </div>

                    {/* Stage-to-Stage Funnel Flow Connector */}
                    {index < activeStages.length - 1 && (
                      <div style={{ display: "flex", alignItems: "center", padding: "2px 0 2px 26px", gap: "8px" }}>
                        <div style={{ width: "2px", height: "12px", background: "#cbd5e1" }} />
                        {retentionPct !== null && (
                          <div style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "9px", color: "#64748b", fontWeight: 600 }}>
                            <ArrowDown size={10} color="#94a3b8" />
                            <span>{retentionPct}% throughput</span>
                            {dropOffCount > 0 && (
                              <span style={{ color: "#ef4444", fontSize: "8.5px" }}>({dropOffCount} dropped)</span>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>
        </div>

        {/* =========================================================================
            RIGHT COLUMN: APPROVED CAPACITY & TICKETS OVERVIEW (STACKED)
           ========================================================================= */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          {/* ---- LEFT HALF (50%): APPROVED CAPACITY & INSTALLATION BREAKDOWN ---- */}
        {leadStats && Array.isArray(leadStats.capacityBreakdown) && leadStats.capacityBreakdown.length > 0 && (() => {
          const breakdown = [...leadStats.capacityBreakdown].sort((a, b) => (Number(a.capacity) || 0) - (Number(b.capacity) || 0));
          const unassignedLeads = leadStats.unassignedCapacity?.totalLeads || 0;
          const unassignedInstalled = leadStats.unassignedCapacity?.instCompleted || 0;
          const totalLeadsWithCap = breakdown.reduce((acc, c) => acc + c.totalLeads, 0);
          const totalAllLeads = totalLeadsWithCap + unassignedLeads;
          const totalInstalled = breakdown.reduce((acc, c) => acc + c.instCompleted, 0) + unassignedInstalled;
          const totalKw = breakdown.reduce((acc, c) => acc + c.totalKw, 0);
          const overallPct = totalAllLeads > 0 ? Math.round((totalInstalled / totalAllLeads) * 100) : 0;

          return (
            <div
              className="panel"
              style={{
                background: "white",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                overflow: "hidden",
                boxShadow: "0 2px 8px rgba(15, 23, 42, 0.03)",
                height: "100%",
                display: "flex",
                flexDirection: "column",
              }}
            >
              {/* Header */}
              <div
                style={{
                  padding: "12px 16px",
                  borderBottom: "1px solid #e2e8f0",
                  background: "#f8fafc",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <div>
                  <h2
                    style={{
                      fontSize: "14.5px",
                      fontWeight: 800,
                      color: "#0f172a",
                      margin: 0,
                      display: "flex",
                      alignItems: "center",
                      gap: "7px",
                    }}
                  >
                    <Zap size={15} color="#2563eb" />
                    <span>Approved Capacity & Installation</span>
                    <span
                      style={{
                        fontSize: "10.5px",
                        fontWeight: 700,
                        background: "#eff6ff",
                        color: "#2563eb",
                        padding: "1px 7px",
                        borderRadius: "10px",
                      }}
                    >
                      {breakdown.length} Kits
                    </span>
                  </h2>
                  <p style={{ margin: "2px 0 0", fontSize: "11px", color: "#64748b" }}>
                    Capacity distribution & installation progress. Click any bar to filter leads.
                  </p>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  {/* View Mode Toggle: Chart / Table */}
                  <div
                    style={{
                      display: "inline-flex",
                      background: "#ffffff",
                      padding: "2px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setCapacityViewMode("chart")}
                      style={{
                        padding: "4px 10px",
                        borderRadius: "6px",
                        fontSize: "11.5px",
                        fontWeight: 700,
                        border: "none",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                        background: capacityViewMode === "chart" ? "#2563eb" : "transparent",
                        color: capacityViewMode === "chart" ? "#ffffff" : "#64748b",
                        boxShadow: capacityViewMode === "chart" ? "0 1px 3px rgba(37, 99, 235, 0.3)" : "none",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <BarChart3 size={13} />
                      Vertical Bars
                    </button>
                    <button
                      type="button"
                      onClick={() => setCapacityViewMode("table")}
                      style={{
                        padding: "4px 10px",
                        borderRadius: "6px",
                        fontSize: "11.5px",
                        fontWeight: 700,
                        border: "none",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                        background: capacityViewMode === "table" ? "#2563eb" : "transparent",
                        color: capacityViewMode === "table" ? "#ffffff" : "#64748b",
                        boxShadow: capacityViewMode === "table" ? "0 1px 3px rgba(37, 99, 235, 0.3)" : "none",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <ListFilter size={13} />
                      Data Table
                    </button>
                  </div>

                  <span
                    style={{
                      padding: "3px 8px",
                      borderRadius: "6px",
                      background: "#f1f5f9",
                      fontSize: "11px",
                      fontWeight: 600,
                      color: "#334155",
                    }}
                  >
                    Leads: <strong>{totalAllLeads}</strong>
                  </span>
                  <span
                    style={{
                      padding: "3px 8px",
                      borderRadius: "6px",
                      background: "#ecfdf5",
                      fontSize: "11px",
                      fontWeight: 700,
                      color: "#059669",
                    }}
                  >
                    Done: <strong>{totalInstalled} ({overallPct}%)</strong>
                  </span>
                </div>
              </div>

              {/* Quick KPI Stats Strip */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                  gap: "10px",
                  padding: "10px 16px",
                  background: "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                {/* Total Sanctioned Load */}
                <div style={{ background: "#ffffff", padding: "8px 12px", borderRadius: "8px", border: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#fffbeb", border: "1px solid #fef3c7", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Zap size={15} color="#d97706" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.3px" }}>Total Load</div>
                    <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#0f172a", whiteSpace: "nowrap" }}>{totalKw.toFixed(1)} <span style={{ fontSize: "10px", color: "#64748b", fontWeight: 600 }}>kWp</span></div>
                  </div>
                </div>

                {/* Total Leads */}
                <div style={{ background: "#ffffff", padding: "8px 12px", borderRadius: "8px", border: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: "10px" }}>
                  <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#eff6ff", border: "1px solid #dbeafe", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <FileText size={15} color="#2563eb" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.3px" }}>Total Leads</div>
                    <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#0f172a" }}>{totalAllLeads} <span style={{ fontSize: "10px", color: "#64748b", fontWeight: 600 }}>({breakdown.length} Kits)</span></div>
                  </div>
                </div>

                {/* Installed (Done) */}
                <Link
                  to={`/leads?installationStatus=completed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                  style={{ background: "#ffffff", padding: "8px 12px", borderRadius: "8px", border: "1px solid #d1fae5", display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", transition: "all 0.15s ease" }}
                  title="Click to view all completed installation leads"
                >
                  <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#ecfdf5", border: "1px solid #a7f3d0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <CheckCircle2 size={15} color="#059669" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, color: "#059669", textTransform: "uppercase", letterSpacing: "0.3px" }}>Installed</div>
                    <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#059669" }}>{totalInstalled} <span style={{ fontSize: "10.5px", fontWeight: 700 }}>({overallPct}%)</span></div>
                  </div>
                </Link>

                {/* Pending */}
                <Link
                  to={`/leads?installationStatus=pending${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                  style={{ background: "#ffffff", padding: "8px 12px", borderRadius: "8px", border: "1px solid #fed7aa", display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", transition: "all 0.15s ease" }}
                  title="Click to view all pending installation leads"
                >
                  <div style={{ width: "32px", height: "32px", borderRadius: "8px", background: "#fff7ed", border: "1px solid #ffedd5", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Clock size={15} color="#c2410c" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "10px", fontWeight: 700, color: "#c2410c", textTransform: "uppercase", letterSpacing: "0.3px" }}>Pending</div>
                    <div style={{ fontSize: "13.5px", fontWeight: 800, color: "#c2410c" }}>{totalAllLeads - totalInstalled}</div>
                  </div>
                </Link>
              </div>

              {/* Conditional View: Vertical Bar Chart or Detailed Table */}
              {capacityViewMode === "chart" ? (
                <div style={{ padding: "14px 16px 12px", display: "flex", flexDirection: "column", gap: "10px", flex: 1 }}>
                  {/* Top Bar Status / Dynamic Tooltip */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: "28px" }}>
                    {hoveredCapacity ? (
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#1e293b",
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          background: "#eff6ff",
                          padding: "4px 10px",
                          borderRadius: "6px",
                          border: "1px solid #bfdbfe",
                          boxShadow: "0 1px 3px rgba(37, 99, 235, 0.1)",
                        }}
                      >
                        <Zap size={14} color="#2563eb" />
                        <span><strong>{hoveredCapacity.capacity} kW Kit</strong>: <strong>{hoveredCapacity.totalLeads}</strong> leads ({((hoveredCapacity.totalLeads / totalAllLeads) * 100).toFixed(1)}% share) · <strong>{hoveredCapacity.totalKw.toFixed(1)} kWp</strong> load</span>
                        <span style={{ color: "#059669", fontWeight: 700 }}>· {hoveredCapacity.instCompleted} Done</span>
                        <span style={{ color: "#c2410c", fontWeight: 700 }}>· {hoveredCapacity.instPending} Pending</span>
                      </div>
                    ) : (
                      <div style={{ fontSize: "11.5px", color: "#64748b", display: "flex", alignItems: "center", gap: "6px" }}>
                        <BarChart3 size={13} color="#2563eb" />
                        <span>Vertical Bars show lead volume per kit capacity. Hover over any bar for details or click to filter.</span>
                      </div>
                    )}
                  </div>

                  {/* Vertical Bars Chart Area */}
                  <div
                    style={{
                      overflowX: "auto",
                      paddingTop: "6px",
                      paddingBottom: "8px",
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "space-around",
                      gap: "10px",
                      minHeight: "220px",
                      borderBottom: "2px solid #e2e8f0",
                      position: "relative",
                      background: "linear-gradient(180deg, #ffffff 0%, #fafbfc 100%)",
                      borderRadius: "8px 8px 0 0",
                    }}
                  >
                    {/* Background horizontal guide lines */}
                    <div style={{ position: "absolute", left: 0, right: 0, top: "28px", borderTop: "1px dashed #f1f5f9", pointerEvents: "none" }} />
                    <div style={{ position: "absolute", left: 0, right: 0, top: "85px", borderTop: "1px dashed #f1f5f9", pointerEvents: "none" }} />
                    <div style={{ position: "absolute", left: 0, right: 0, top: "140px", borderTop: "1px dashed #f1f5f9", pointerEvents: "none" }} />

                    {breakdown.map((row) => {
                      const maxLeads = Math.max(...breakdown.map((b) => b.totalLeads), 1);
                      const pct = row.totalLeads / maxLeads;
                      // Calculated height with min-height of 10px so small values (e.g. 1 or 2) are visibly clickable
                      const barHeightPx = Math.max(10, Math.round(pct * 140));
                      const donePx = row.totalLeads > 0 ? Math.round((row.instCompleted / row.totalLeads) * barHeightPx) : 0;
                      const pendingPx = barHeightPx - donePx;
                      const isHovered = hoveredCapacity?.capacity === row.capacity;

                      return (
                        <Link
                          key={row.capacity}
                          to={`/leads?appliedCapacity=${row.capacity}${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                          onMouseEnter={() => setHoveredCapacity(row)}
                          onMouseLeave={() => setHoveredCapacity(null)}
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            flex: 1,
                            minWidth: "44px",
                            maxWidth: "68px",
                            textDecoration: "none",
                            cursor: "pointer",
                            transition: "transform 0.15s ease",
                            transform: isHovered ? "translateY(-4px)" : "none",
                            zIndex: 1,
                          }}
                          title={`${row.label || row.capacity + ' kW'}: ${row.totalLeads} Leads (${row.totalKw.toFixed(1)} kWp) - Click to filter`}
                        >
                          {/* Lead Count on Top of Bar */}
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 800,
                              color: isHovered ? "#2563eb" : "#0f172a",
                              marginBottom: "5px",
                              background: isHovered ? "#eff6ff" : "transparent",
                              padding: "1px 5px",
                              borderRadius: "4px",
                              transition: "all 0.15s ease",
                            }}
                          >
                            {row.totalLeads}
                          </span>

                          {/* Vertical Column Track */}
                          <div
                            style={{
                              width: "100%",
                              maxWidth: "38px",
                              height: "145px",
                              background: isHovered ? "#e0e7ff" : "#f1f5f9",
                              borderRadius: "6px 6px 2px 2px",
                              display: "flex",
                              flexDirection: "column-reverse",
                              overflow: "hidden",
                              border: isHovered ? "1.5px solid #2563eb" : "1px solid #e2e8f0",
                              boxShadow: isHovered ? "0 6px 16px rgba(37, 99, 235, 0.25)" : "none",
                              transition: "all 0.2s ease",
                              padding: "2px",
                            }}
                          >
                            {/* Completed segment (green) */}
                            {donePx > 0 && (
                              <div
                                style={{
                                  height: `${donePx}px`,
                                  background: "linear-gradient(180deg, #10b981, #059669)",
                                  borderRadius: "0 0 3px 3px",
                                  width: "100%",
                                }}
                              />
                            )}
                            {/* Pending segment (blue gradient) */}
                            <div
                              style={{
                                height: `${pendingPx}px`,
                                background: isHovered
                                  ? "linear-gradient(180deg, #3b82f6, #1d4ed8)"
                                  : "linear-gradient(180deg, #60a5fa, #2563eb)",
                                borderRadius: donePx > 0 ? "3px 3px 0 0" : "4px 4px 2px 2px",
                                width: "100%",
                                transition: "background 0.2s ease",
                              }}
                            />
                          </div>

                          {/* X-Axis Capacity Badge & kWp */}
                          <div style={{ marginTop: "7px", display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                            <span
                              style={{
                                fontSize: "11px",
                                fontWeight: 700,
                                color: isHovered ? "#ffffff" : "#1e40af",
                                background: isHovered ? "#2563eb" : "#eff6ff",
                                border: isHovered ? "1px solid #2563eb" : "1px solid #dbeafe",
                                padding: "1px 6px",
                                borderRadius: "5px",
                                whiteSpace: "nowrap",
                                transition: "all 0.15s ease",
                              }}
                            >
                              {row.capacity} kW
                            </span>
                            <span style={{ fontSize: "10px", color: "#64748b", fontWeight: 600 }}>
                              {row.totalKw >= 100 ? `${Math.round(row.totalKw)}` : row.totalKw.toFixed(1)} kWp
                            </span>
                          </div>
                        </Link>
                      );
                    })}

                    {/* Unassigned column if any */}
                    {unassignedLeads > 0 && (
                      <Link
                        to={`/leads?appliedCapacity=unassigned${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          flex: 1,
                          minWidth: "44px",
                          maxWidth: "68px",
                          textDecoration: "none",
                          cursor: "pointer",
                          zIndex: 1,
                        }}
                        title={`Unassigned: ${unassignedLeads} leads - Click to filter`}
                      >
                        <span style={{ fontSize: "11px", fontWeight: 800, color: "#64748b", marginBottom: "5px" }}>
                          {unassignedLeads}
                        </span>
                        <div
                          style={{
                            width: "100%",
                            maxWidth: "38px",
                            height: "145px",
                            background: "#f8fafc",
                            borderRadius: "6px 6px 2px 2px",
                            display: "flex",
                            flexDirection: "column-reverse",
                            border: "1px dashed #cbd5e1",
                            padding: "2px",
                          }}
                        >
                          <div
                            style={{
                              height: `${Math.max(8, Math.round((unassignedLeads / Math.max(...breakdown.map((b) => b.totalLeads), 1)) * 140))}px`,
                              background: "#cbd5e1",
                              borderRadius: "4px 4px 2px 2px",
                              width: "100%",
                            }}
                          />
                        </div>
                        <div style={{ marginTop: "7px", display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
                          <span style={{ fontSize: "10.5px", fontWeight: 600, color: "#64748b", background: "#f1f5f9", padding: "1px 5px", borderRadius: "5px", whiteSpace: "nowrap" }}>
                            Unassigned
                          </span>
                          <span style={{ fontSize: "10px", color: "#94a3b8" }}>—</span>
                        </div>
                      </Link>
                    )}
                  </div>

                  {/* Chart Footer: Legend & Tip */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: "10px",
                      padding: "4px 4px 0",
                      fontSize: "11px",
                      color: "#64748b",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                      <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                        <span style={{ width: "10px", height: "10px", borderRadius: "2px", background: "#2563eb", display: "inline-block" }} />
                        <span>Pending Installation (<strong>{totalAllLeads - totalInstalled}</strong>)</span>
                      </span>
                      <span style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                        <span style={{ width: "10px", height: "10px", borderRadius: "2px", background: "#10b981", display: "inline-block" }} />
                        <span>Completed (<strong>{totalInstalled}</strong>)</span>
                      </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "11px" }}>
                      <span style={{ color: "#94a3b8" }}>Tip:</span>
                      <span style={{ color: "#334155", fontWeight: 500 }}>
                        Click any vertical bar to filter leads by that capacity
                      </span>
                    </div>
                  </div>
                </div>
              ) : (
                /* Table View */
                <div style={{ overflowX: "auto", flex: 1, maxHeight: "380px", overflowY: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                  <thead>
                    <tr style={{ background: "#f8fafc", position: "sticky", top: 0, zIndex: 2 }}>
                      <th style={{ padding: "8px 12px", textAlign: "left", fontWeight: 700, color: "#64748b", fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.3px", borderBottom: "1px solid #e2e8f0" }}>
                        Capacity
                      </th>
                      <th style={{ padding: "8px 12px", textAlign: "center", fontWeight: 700, color: "#64748b", fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.3px", borderBottom: "1px solid #e2e8f0" }}>
                        Leads
                      </th>
                      <th style={{ padding: "8px 12px", textAlign: "center", fontWeight: 700, color: "#64748b", fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.3px", borderBottom: "1px solid #e2e8f0" }}>
                        Load
                      </th>
                      <th style={{ padding: "8px 12px", textAlign: "left", fontWeight: 700, color: "#64748b", fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.3px", borderBottom: "1px solid #e2e8f0", minWidth: "110px" }}>
                        Progress
                      </th>
                      <th style={{ padding: "8px 12px", textAlign: "center", fontWeight: 700, color: "#64748b", fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.3px", borderBottom: "1px solid #e2e8f0" }}>
                        Completed
                      </th>
                      <th style={{ padding: "8px 12px", textAlign: "center", fontWeight: 700, color: "#64748b", fontSize: "10.5px", textTransform: "uppercase", letterSpacing: "0.3px", borderBottom: "1px solid #e2e8f0" }}>
                        Pending
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {breakdown.map((row, idx) => {
                      const donePct = row.totalLeads > 0 ? Math.round((row.instCompleted / row.totalLeads) * 100) : 0;
                      return (
                        <tr
                          key={row.capacity}
                          style={{
                            borderBottom: idx < breakdown.length - 1 ? "1px solid #f1f5f9" : "none",
                            background: idx % 2 === 0 ? "#ffffff" : "#fcfcfd",
                          }}
                        >
                          {/* Capacity Label -> Clickable Link */}
                          <td style={{ padding: "8px 12px", whiteSpace: "nowrap" }}>
                            <Link
                              to={`/leads?appliedCapacity=${row.capacity}${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "2px 7px",
                                borderRadius: "5px",
                                background: "#eff6ff",
                                color: "#1d4ed8",
                                fontWeight: 700,
                                fontSize: "12px",
                                border: "1px solid #dbeafe",
                                textDecoration: "none",
                              }}
                              title={`View all leads with ${row.label}`}
                            >
                              <Zap size={11} color="#2563eb" />
                              {row.label}
                            </Link>
                          </td>

                          {/* Total Leads -> Clickable Link */}
                          <td style={{ padding: "8px 12px", textAlign: "center" }}>
                            <Link
                              to={`/leads?appliedCapacity=${row.capacity}${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                              style={{
                                fontWeight: 700,
                                color: "#0f172a",
                                textDecoration: "none",
                              }}
                              title={`View all ${row.totalLeads} leads with ${row.label}`}
                            >
                              {row.totalLeads}
                            </Link>
                          </td>

                          {/* Total Capacity kWp */}
                          <td style={{ padding: "8px 12px", textAlign: "center", color: "#475569", fontWeight: 600, fontSize: "11px" }}>
                            {row.totalKw.toFixed(1)} <span style={{ fontSize: "9.5px", color: "#94a3b8" }}>kWp</span>
                          </td>

                          {/* Installation Progress Bar */}
                          <td style={{ padding: "8px 12px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <div style={{ flex: 1, height: "6px", background: "#f1f5f9", borderRadius: "3px", overflow: "hidden" }}>
                                <div
                                  style={{
                                    width: `${donePct}%`,
                                    height: "100%",
                                    background: donePct > 0 ? "linear-gradient(90deg, #10b981, #059669)" : "transparent",
                                    borderRadius: "3px",
                                    transition: "width 0.4s ease",
                                  }}
                                />
                              </div>
                              <span style={{ fontSize: "10.5px", fontWeight: 700, color: donePct > 0 ? "#059669" : "#94a3b8", minWidth: "28px", textAlign: "right" }}>
                                {donePct}%
                              </span>
                            </div>
                          </td>

                          {/* Completed Badge -> Clickable Link */}
                          <td style={{ padding: "8px 12px", textAlign: "center" }}>
                            <Link
                              to={`/leads?appliedCapacity=${row.capacity}&installationStatus=completed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 8px",
                                borderRadius: "10px",
                                background: row.instCompleted > 0 ? "#ecfdf5" : "#f8fafc",
                                color: row.instCompleted > 0 ? "#059669" : "#94a3b8",
                                fontWeight: 700,
                                fontSize: "11px",
                                border: row.instCompleted > 0 ? "1px solid #d1fae5" : "1px solid #f1f5f9",
                                textDecoration: "none",
                                cursor: "pointer",
                                transition: "all 0.15s ease",
                              }}
                              title={`Click to view ${row.instCompleted} leads with ${row.label} installation completed`}
                            >
                              <CheckCircle2 size={10} />
                              {row.instCompleted} Done
                            </Link>
                          </td>

                          {/* Pending Badge -> Clickable Link */}
                          <td style={{ padding: "8px 12px", textAlign: "center" }}>
                            <Link
                              to={`/leads?appliedCapacity=${row.capacity}&installationStatus=pending${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "2px 8px",
                                borderRadius: "10px",
                                background: row.instPending > 0 ? "#fff7ed" : "#f8fafc",
                                color: row.instPending > 0 ? "#c2410c" : "#94a3b8",
                                fontWeight: 600,
                                fontSize: "11px",
                                border: row.instPending > 0 ? "1px solid #ffedd5" : "1px solid #f1f5f9",
                                textDecoration: "none",
                                cursor: "pointer",
                                transition: "all 0.15s ease",
                              }}
                              title={`Click to view ${row.instPending} leads with ${row.label} installation pending`}
                            >
                              <Clock size={10} />
                              {row.instPending} Pending
                            </Link>
                          </td>
                        </tr>
                      );
                    })}

                    {/* Unassigned row if any */}
                    {leadStats.unassignedCapacity && (
                      <tr style={{ background: "#f8fafc", borderTop: "1px dashed #e2e8f0" }}>
                        <td style={{ padding: "8px 12px", color: "#64748b", fontStyle: "italic", fontSize: "11px" }}>
                          <Link
                            to={`/leads?appliedCapacity=unassigned${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                            style={{ color: "#64748b", textDecoration: "none", fontStyle: "italic", fontWeight: 600 }}
                            title="View leads without assigned capacity"
                          >
                            Unassigned
                          </Link>
                        </td>
                        <td style={{ padding: "8px 12px", textAlign: "center", fontWeight: 700, color: "#64748b" }}>
                          <Link
                            to={`/leads?appliedCapacity=unassigned${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                            style={{ color: "#0f172a", textDecoration: "none", fontWeight: 700 }}
                            title={`View all ${leadStats.unassignedCapacity.totalLeads} unassigned leads`}
                          >
                            {leadStats.unassignedCapacity.totalLeads}
                          </Link>
                        </td>
                        <td style={{ padding: "8px 12px", textAlign: "center", color: "#94a3b8" }}>—</td>
                        <td style={{ padding: "8px 12px" }}>
                          <span style={{ fontSize: "10px", color: "#94a3b8" }}>Pending qualification</span>
                        </td>
                        <td style={{ padding: "8px 12px", textAlign: "center" }}>
                          <Link
                            to={`/leads?appliedCapacity=unassigned&installationStatus=completed${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                            style={{
                              fontSize: "11px",
                              color: "#059669",
                              textDecoration: "none",
                              fontWeight: 600,
                            }}
                            title={`View ${leadStats.unassignedCapacity.instCompleted} unassigned leads with installation completed`}
                          >
                            {leadStats.unassignedCapacity.instCompleted} Done
                          </Link>
                        </td>
                        <td style={{ padding: "8px 12px", textAlign: "center" }}>
                          <Link
                            to={`/leads?appliedCapacity=unassigned&installationStatus=pending${funnelOwnerId ? `&leadOwnerId=${encodeURIComponent(funnelOwnerId)}` : ""}`}
                            style={{
                              fontSize: "11px",
                              color: "#64748b",
                              textDecoration: "none",
                              fontWeight: 600,
                            }}
                            title={`View ${leadStats.unassignedCapacity.instPending} unassigned leads with installation pending`}
                          >
                            {leadStats.unassignedCapacity.instPending} Pending
                          </Link>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
            </div>
          );
        })()}

          {/* ---- RIGHT HALF (50%): TICKETS OVERVIEW (PIE/DONUT CHART & BAR CHART) ---- */}
        {ticketStats && (() => {
          const total = Number(ticketStats.total || 0);
          const statuses = ticketStats.statuses || [];
          const priorities = ticketStats.priorities || [];

          const defaultStatusColors = [
            "#3b82f6", // Blue (Open)
            "#8b5cf6", // Purple (In Progress)
            "#f59e0b", // Amber (Pending Client)
            "#10b981", // Green (Resolved)
            "#64748b", // Slate (Closed)
            "#ec4899", // Pink
            "#06b6d4", // Cyan
          ];

          const resolvedStatuses = statuses.filter((s) => /resolved|closed|done/i.test(s.name));
          const resolvedCount = resolvedStatuses.reduce((acc, s) => acc + s.count, 0);
          const activeCount = total - resolvedCount;
          const resolutionPct = total > 0 ? Math.round((resolvedCount / total) * 100) : 0;

          // Donut SVG Math
          const radius = 62;
          const circumference = 2 * Math.PI * radius; // ~389.56
          let accumulatedLength = 0;
          const donutSlices = statuses.map((s, idx) => {
            const count = Number(s.count || 0);
            const color = s.color || defaultStatusColors[idx % defaultStatusColors.length];
            const pct = total > 0 ? count / total : 0;
            const strokeLength = pct * circumference;
            const strokeOffset = -accumulatedLength;
            accumulatedLength += strokeLength;

            return {
              ...s,
              count,
              color,
              pct,
              pctPercent: Math.round(pct * 100),
              strokeLength,
              strokeOffset,
            };
          });

          return (
            <div
              className="panel"
              style={{
                background: "#fff",
                border: "1px solid #e2e8f0",
                borderRadius: "12px",
                overflow: "hidden",
                boxShadow: "0 2px 8px rgba(15,23,42,0.03)",
                height: "100%",
                display: "flex",
                flexDirection: "column",
              }}
            >
              {/* Header */}
              <div
                style={{
                  padding: "12px 16px",
                  borderBottom: "1px solid #e2e8f0",
                  background: "#f8fafc",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <div>
                  <h2
                    style={{
                      fontSize: "14.5px",
                      fontWeight: 800,
                      color: "#0f172a",
                      margin: 0,
                      display: "flex",
                      alignItems: "center",
                      gap: "7px",
                    }}
                  >
                    <HelpCircle size={15} color="#7c3aed" />
                    <span>Tickets Overview</span>
                    <span
                      style={{
                        fontSize: "10.5px",
                        fontWeight: 700,
                        background: "#f5f3ff",
                        color: "#7c3aed",
                        padding: "1px 7px",
                        borderRadius: "10px",
                      }}
                    >
                      {total} Total
                    </span>
                  </h2>
                  <p style={{ margin: "2px 0 0", fontSize: "11px", color: "#64748b" }}>
                    Active support tickets & resolution tracking.
                  </p>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                  {/* View Mode Toggle: Donut Pie / Bar Chart */}
                  <div
                    style={{
                      display: "inline-flex",
                      background: "#ffffff",
                      padding: "2px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      boxShadow: "0 1px 2px rgba(0,0,0,0.04)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setTicketViewMode("pie")}
                      style={{
                        padding: "4px 9px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        fontWeight: 700,
                        border: "none",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        background: ticketViewMode === "pie" ? "#7c3aed" : "transparent",
                        color: ticketViewMode === "pie" ? "#ffffff" : "#64748b",
                        boxShadow: ticketViewMode === "pie" ? "0 1px 3px rgba(124, 58, 237, 0.3)" : "none",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <PieChart size={12} />
                      Pie Chart
                    </button>
                    <button
                      type="button"
                      onClick={() => setTicketViewMode("bars")}
                      style={{
                        padding: "4px 9px",
                        borderRadius: "6px",
                        fontSize: "11px",
                        fontWeight: 700,
                        border: "none",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        background: ticketViewMode === "bars" ? "#7c3aed" : "transparent",
                        color: ticketViewMode === "bars" ? "#ffffff" : "#64748b",
                        boxShadow: ticketViewMode === "bars" ? "0 1px 3px rgba(124, 58, 237, 0.3)" : "none",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <BarChart3 size={12} />
                      Bar Chart
                    </button>
                  </div>

                  <Link
                    to="/tickets"
                    style={{
                      fontSize: "11.5px",
                      fontWeight: 700,
                      color: "#7c3aed",
                      textDecoration: "none",
                      display: "flex",
                      alignItems: "center",
                      gap: "3px",
                      padding: "4px 8px",
                      borderRadius: "6px",
                      background: "#f5f3ff",
                      transition: "background 0.15s ease",
                    }}
                  >
                    View All <ChevronRight size={13} />
                  </Link>
                </div>
              </div>

              {/* Quick KPI Stats Strip */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))",
                  gap: "8px",
                  padding: "10px 16px",
                  background: "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <Link
                  to="/tickets"
                  style={{ background: "#ffffff", padding: "6px 10px", borderRadius: "8px", border: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: "8px", textDecoration: "none" }}
                  title="Click to view all tickets"
                >
                  <div style={{ width: "28px", height: "28px", borderRadius: "6px", background: "#f5f3ff", border: "1px solid #ede9fe", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <HelpCircle size={14} color="#7c3aed" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase" }}>Total</div>
                    <div style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a" }}>{total}</div>
                  </div>
                </Link>

                <Link
                  to="/tickets"
                  style={{ background: "#ffffff", padding: "6px 10px", borderRadius: "8px", border: "1px solid #fed7aa", display: "flex", alignItems: "center", gap: "8px", textDecoration: "none" }}
                  title="Click to view active tickets"
                >
                  <div style={{ width: "28px", height: "28px", borderRadius: "6px", background: "#fff7ed", border: "1px solid #ffedd5", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <Clock size={14} color="#c2410c" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#c2410c", textTransform: "uppercase" }}>Active</div>
                    <div style={{ fontSize: "13px", fontWeight: 800, color: "#c2410c" }}>{activeCount}</div>
                  </div>
                </Link>

                <Link
                  to="/tickets"
                  style={{ background: "#ffffff", padding: "6px 10px", borderRadius: "8px", border: "1px solid #d1fae5", display: "flex", alignItems: "center", gap: "8px", textDecoration: "none" }}
                  title="Click to view resolved tickets"
                >
                  <div style={{ width: "28px", height: "28px", borderRadius: "6px", background: "#ecfdf5", border: "1px solid #a7f3d0", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <CheckCircle2 size={14} color="#059669" />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: "9.5px", fontWeight: 700, color: "#059669", textTransform: "uppercase" }}>Resolved</div>
                    <div style={{ fontSize: "13px", fontWeight: 800, color: "#059669" }}>{resolvedCount} <span style={{ fontSize: "10px", fontWeight: 700 }}>({resolutionPct}%)</span></div>
                  </div>
                </Link>
              </div>

              {/* Content: Pie Chart or Bar Chart */}
              <div style={{ padding: "14px 16px", flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                {ticketViewMode === "pie" ? (
                  /* PIE / DONUT CHART VIEW */
                  <div style={{ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap", justifyContent: "space-around", minHeight: "185px" }}>
                    {/* Left: Donut SVG with Centered Stat */}
                    <div style={{ position: "relative", width: "165px", height: "165px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <svg width="165" height="165" viewBox="0 0 165 165" style={{ transform: "rotate(-90deg)", overflow: "visible" }}>
                        {/* Background Ring */}
                        <circle
                          cx="82.5"
                          cy="82.5"
                          r={radius}
                          fill="transparent"
                          stroke="#f1f5f9"
                          strokeWidth="18"
                        />
                        {/* Donut Slices */}
                        {total > 0 && donutSlices.filter(s => s.count > 0).map((s) => {
                          const isHovered = hoveredTicketStatus?.id === s.id;
                          return (
                            <circle
                              key={s.id}
                              cx="82.5"
                              cy="82.5"
                              r={radius}
                              fill="transparent"
                              stroke={s.color}
                              strokeWidth={isHovered ? 22 : 18}
                              strokeDasharray={`${s.strokeLength} ${circumference - s.strokeLength}`}
                              strokeDashoffset={s.strokeOffset}
                              strokeLinecap="butt"
                              style={{
                                transition: "all 0.2s ease",
                                cursor: "pointer",
                                filter: isHovered ? `drop-shadow(0 0 8px ${s.color}aa)` : "none",
                              }}
                              onMouseEnter={() => setHoveredTicketStatus(s)}
                              onMouseLeave={() => setHoveredTicketStatus(null)}
                              onClick={() => navigate(`/tickets?status=${s.id}`)}
                            />
                          );
                        })}
                      </svg>

                      {/* Center Donut Label */}
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          pointerEvents: "none",
                          textAlign: "center",
                          padding: "8px",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "25px",
                            fontWeight: 900,
                            color: hoveredTicketStatus ? hoveredTicketStatus.color : "#0f172a",
                            lineHeight: 1,
                            transition: "all 0.15s ease",
                          }}
                        >
                          {hoveredTicketStatus ? hoveredTicketStatus.count : total}
                        </span>
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 700,
                            color: hoveredTicketStatus ? hoveredTicketStatus.color : "#64748b",
                            textTransform: "uppercase",
                            marginTop: "3px",
                            maxWidth: "85px",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            transition: "all 0.15s ease",
                          }}
                        >
                          {hoveredTicketStatus ? hoveredTicketStatus.name : "Tickets"}
                        </span>
                        {hoveredTicketStatus && (
                          <span style={{ fontSize: "9.5px", color: "#94a3b8", fontWeight: 600 }}>
                            {hoveredTicketStatus.pctPercent}%
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Right: Status Legend with interactive hover & progress */}
                    <div style={{ flex: 1, minWidth: "160px", display: "flex", flexDirection: "column", gap: "7px" }}>
                      {donutSlices.map((s) => {
                        const isHovered = hoveredTicketStatus?.id === s.id;
                        return (
                          <Link
                            key={s.id}
                            to={`/tickets?status=${s.id}`}
                            onMouseEnter={() => setHoveredTicketStatus(s)}
                            onMouseLeave={() => setHoveredTicketStatus(null)}
                            style={{
                              textDecoration: "none",
                              display: "block",
                              padding: "5px 8px",
                              borderRadius: "7px",
                              background: isHovered ? "#f8fafc" : "transparent",
                              border: isHovered ? `1px solid ${s.color}55` : "1px solid transparent",
                              boxShadow: isHovered ? "0 2px 6px rgba(0,0,0,0.04)" : "none",
                              transition: "all 0.15s ease",
                              cursor: "pointer",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "4px" }}>
                              <span style={{ fontSize: "11.5px", fontWeight: isHovered ? 700 : 600, color: isHovered ? s.color : "#334155", display: "flex", alignItems: "center", gap: "6px" }}>
                                <span style={{ width: 8, height: 8, borderRadius: "50%", background: s.color, flexShrink: 0, display: "inline-block" }} />
                                {s.name}
                              </span>
                              <span style={{ fontSize: "11px", fontWeight: 700, color: "#0f172a" }}>
                                {s.count} <span style={{ color: "#94a3b8", fontWeight: 500, fontSize: "10px" }}>({s.pctPercent}%)</span>
                              </span>
                            </div>
                            <div style={{ height: "8px", background: "#f1f5f9", borderRadius: "4px", overflow: "hidden" }}>
                              <div style={{ width: `${s.pctPercent}%`, height: "100%", background: s.color, borderRadius: "4px", transition: "width 0.4s ease" }} />
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* VERTICAL / COMPARATIVE BAR CHART VIEW */
                  <div style={{ display: "flex", flexDirection: "column", gap: "10px", minHeight: "170px" }}>
                    <div style={{ fontSize: "11px", color: "#64748b" }}>
                      Ticket volume by status. Click any bar to view matching tickets.
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-end",
                        justifyContent: "space-around",
                        gap: "10px",
                        height: "140px",
                        borderBottom: "2px solid #e2e8f0",
                        paddingBottom: "8px",
                        paddingTop: "6px",
                        background: "linear-gradient(180deg, #ffffff 0%, #fafbfc 100%)",
                        borderRadius: "8px 8px 0 0",
                      }}
                    >
                      {donutSlices.map((s) => {
                        const maxCount = Math.max(...donutSlices.map((x) => x.count), 1);
                        const barHeight = Math.max(8, Math.round((s.count / maxCount) * 95));
                        const isHovered = hoveredTicketStatus?.id === s.id;

                        return (
                          <Link
                            key={s.id}
                            to={`/tickets?status=${s.id}`}
                            onMouseEnter={() => setHoveredTicketStatus(s)}
                            onMouseLeave={() => setHoveredTicketStatus(null)}
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              flex: 1,
                              minWidth: "38px",
                              maxWidth: "58px",
                              textDecoration: "none",
                              cursor: "pointer",
                              transition: "transform 0.15s ease",
                              transform: isHovered ? "translateY(-4px)" : "none",
                            }}
                            title={`${s.name}: ${s.count} tickets (${s.pctPercent}%)`}
                          >
                            <span style={{ fontSize: "11px", fontWeight: 800, color: isHovered ? s.color : "#0f172a", marginBottom: "4px" }}>
                              {s.count}
                            </span>
                            <div
                              style={{
                                width: "100%",
                                maxWidth: "32px",
                                height: "95px",
                                background: isHovered ? `${s.color}22` : "#f1f5f9",
                                borderRadius: "6px 6px 2px 2px",
                                display: "flex",
                                flexDirection: "column-reverse",
                                overflow: "hidden",
                                border: isHovered ? `1.5px solid ${s.color}` : "1px solid #e2e8f0",
                                boxShadow: isHovered ? `0 4px 12px ${s.color}44` : "none",
                                transition: "all 0.2s ease",
                                padding: "2px",
                              }}
                            >
                              <div
                                style={{
                                  height: `${barHeight}px`,
                                  background: s.color,
                                  borderRadius: "4px 4px 2px 2px",
                                  width: "100%",
                                  transition: "height 0.3s ease",
                                }}
                              />
                            </div>
                            <span
                              style={{
                                marginTop: "6px",
                                fontSize: "10px",
                                fontWeight: 700,
                                color: isHovered ? s.color : "#64748b",
                                textAlign: "center",
                                maxWidth: "48px",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {s.name}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Priority Breakdown Strip */}
                {priorities.length > 0 && (
                  <div style={{ marginTop: "12px", paddingTop: "10px", borderTop: "1px solid #f1f5f9" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
                      <span style={{ fontSize: "10.5px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.4px" }}>
                        Tickets By Priority
                      </span>
                      <span style={{ fontSize: "10px", color: "#94a3b8" }}>Click to filter</span>
                    </div>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {priorities.map((p) => {
                        const pColors = {
                          Urgent: { bg: "#fff1f2", color: "#be123c", border: "#fecdd3" },
                          High: { bg: "#fff7ed", color: "#c2410c", border: "#fed7aa" },
                          Medium: { bg: "#fefce8", color: "#a16207", border: "#fef08a" },
                          Low: { bg: "#f0fdf4", color: "#15803d", border: "#bbf7d0" },
                        };
                        const c = pColors[p.priority] || { bg: "#f8fafc", color: "#475569", border: "#e2e8f0" };
                        return (
                          <Link
                            key={p.priority}
                            to={`/tickets?priority=${encodeURIComponent(p.priority)}`}
                            style={{
                              fontSize: "10.5px",
                              fontWeight: 700,
                              padding: "3px 9px",
                              borderRadius: "14px",
                              background: c.bg,
                              color: c.color,
                              border: `1px solid ${c.border}`,
                              textDecoration: "none",
                              cursor: "pointer",
                              transition: "all 0.15s ease",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.transform = "translateY(-1px)";
                              e.currentTarget.style.boxShadow = "0 2px 6px rgba(0,0,0,0.08)";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.transform = "none";
                              e.currentTarget.style.boxShadow = "none";
                            }}
                          >
                            <span style={{ width: 6, height: 6, borderRadius: "50%", background: c.color }} />
                            {p.priority}: <strong>{p.count}</strong>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
        </div>
      </div>

      {/* =========================================================================
          3. PENDING LEDGER & DIRECT BILLING INTELLIGENCE PANEL
         ========================================================================= */}
      <div
        className="panel"
        style={{
          background: "white",
          borderRadius: "12px",
          border: "1px solid #e2e8f0",
          overflow: "hidden",
          boxShadow: "0 2px 8px rgba(15, 23, 42, 0.03)",
        }}
      >
        {/* Panel Header */}
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid #e2e8f0",
            background: "#f8fafc",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <div
                style={{
                  width: "28px",
                  height: "28px",
                  borderRadius: "6px",
                  background: "#eff6ff",
                  color: "#2563eb",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <Receipt size={16} />
              </div>
              <h2 style={{ fontSize: "16px", fontWeight: 800, color: "#0f172a", margin: 0 }}>
                Pending Ledger & Direct Billing Intelligence
              </h2>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  background: bSummary.totalOutstanding > 0 ? "#fef2f2" : "#f0fdf4",
                  color: bSummary.totalOutstanding > 0 ? "#dc2626" : "#16a34a",
                  border: `1px solid ${bSummary.totalOutstanding > 0 ? "#fecaca" : "#bbf7d0"}`,
                  padding: "2px 8px",
                  borderRadius: "10px",
                }}
              >
                {bSummary.totalOutstanding > 0
                  ? `${formatCurrency(bSummary.totalOutstanding)} Total Pending`
                  : "All Dues Cleared"}
              </span>
            </div>
            <p style={{ fontSize: "12px", color: "#64748b", margin: "3px 0 0" }}>
              Comprehensive real-time tracking of channel partner ledger balances (Stockists/Dealers) and direct solar client pending payments.
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            {/* Quick Search in Billing */}
            <div
              className="search"
              style={{
                height: "32px",
                minWidth: "210px",
                background: "white",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                display: "flex",
                alignItems: "center",
                padding: "0 8px",
                gap: "6px",
              }}
            >
              <Search size={13} color="#94a3b8" />
              <input
                placeholder="Search party, phone or invoice..."
                value={billingSearch}
                onChange={(e) => setBillingSearch(e.target.value)}
                style={{ border: 0, outline: 0, width: "100%", fontSize: "11.5px" }}
              />
            </div>

            <Link
              to="/billing?tab=ledger"
              className="secondary-button"
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "5px 10px",
                textDecoration: "none",
                borderRadius: "6px",
                height: "32px",
              }}
              title="Open full accounts ledger in Billing module"
            >
              <Wallet size={13} color="#2563eb" />
              <span>Full Ledger</span>
              <ArrowUpRight size={12} />
            </Link>

            <Link
              to="/billing"
              className="primary-button"
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                padding: "5px 12px",
                textDecoration: "none",
                borderRadius: "6px",
                height: "32px",
              }}
            >
              <span>Manage Billing</span>
              <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>

        {/* 3 Financial Cashflow Metric Cards */}
        <div
          style={{
            padding: "16px 20px 12px",
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: "14px",
          }}
        >
          {/* 1. Total Billed / Invoiced Amount */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #bfdbfe",
              borderRadius: "10px",
              padding: "14px 16px",
              borderLeft: "4px solid #2563eb",
              boxShadow: "0 1px 3px rgba(37, 99, 235, 0.04)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
              <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                1. Total Billing (Invoiced)
              </span>
              <span style={{ background: "#eff6ff", color: "#2563eb", border: "1px solid #bfdbfe", padding: "2px 7px", borderRadius: "4px", fontSize: "10px", fontWeight: 800 }}>
                {bSummary.totalInvoices} Invoices Generated
              </span>
            </div>
            <strong style={{ fontSize: "22px", fontWeight: 800, color: "#1d4ed8", display: "block", lineHeight: 1.2 }}>
              {formatCurrency(bSummary.totalInvoiced)}
            </strong>
            <small style={{ fontSize: "11.5px", color: "#64748b", display: "block", marginTop: "4px" }}>
              Cumulative tax invoices generated till date
            </small>
          </div>

          {/* 2. Total Collected / Paid Amount */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #bbf7d0",
              borderRadius: "10px",
              padding: "14px 16px",
              borderLeft: "4px solid #16a34a",
              boxShadow: "0 1px 3px rgba(22, 163, 74, 0.04)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
              <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                2. Total Collected (Received)
              </span>
              <span style={{ background: "#f0fdf4", color: "#166534", border: "1px solid #bbf7d0", padding: "2px 7px", borderRadius: "4px", fontSize: "10px", fontWeight: 800 }}>
                {bSummary.recoveryRate}% Recovery Rate
              </span>
            </div>
            <strong style={{ fontSize: "22px", fontWeight: 800, color: "#166534", display: "block", lineHeight: 1.2 }}>
              {formatCurrency(bSummary.totalCollected)}
            </strong>
            <small style={{ fontSize: "11.5px", color: "#64748b", display: "block", marginTop: "4px" }}>
              {bSummary.paidCount} Fully Paid • Real-time payment collections
            </small>
          </div>

          {/* 3. Total Outstanding / Pending Due */}
          <div
            style={{
              background: "#fff",
              border: "1px solid #fecaca",
              borderRadius: "10px",
              padding: "14px 16px",
              borderLeft: "4px solid #dc2626",
              boxShadow: "0 1px 3px rgba(220, 38, 38, 0.04)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" }}>
              <span style={{ fontSize: "11px", color: "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.5px" }}>
                3. Total Outstanding (Pending)
              </span>
              <span style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca", padding: "2px 7px", borderRadius: "4px", fontSize: "10px", fontWeight: 800 }}>
                {bSummary.unpaidCount + bSummary.partialCount} Invoices Due
              </span>
            </div>
            <strong style={{ fontSize: "22px", fontWeight: 800, color: "#dc2626", display: "block", lineHeight: 1.2 }}>
              {formatCurrency(bSummary.totalOutstanding)}
            </strong>
            <small style={{ fontSize: "11.5px", color: "#64748b", display: "block", marginTop: "4px" }}>
              Channel: {formatCurrency(bSummary.hierarchyUserPending)} • Direct: {formatCurrency(bSummary.directClientPending)}
            </small>
          </div>
        </div>

        {/* Breakdown Tabs Filter Bar */}
        <div
          style={{
            padding: "0 20px 12px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            flexWrap: "wrap",
            borderBottom: "1px solid #f1f5f9",
          }}
        >
          {[
            { key: "all", label: `All Pending Accounts (${allPendingAccounts.length})`, icon: Wallet },
            {
              key: "hierarchy",
              label: `Channel Ledger (${allPendingAccounts.filter((a) => a.buyerType === "hierarchy_user").length})`,
              icon: Building2,
            },
            {
              key: "client",
              label: `Direct Client Billing (${allPendingAccounts.filter((a) => a.buyerType === "client").length})`,
              icon: UserCheck,
            },
            {
              key: "invoices",
              label: `Pending Invoices (${pendingInvoices.length})`,
              icon: FileText,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = billingTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setBillingTab(tab.key)}
                style={{
                  fontSize: "11.5px",
                  fontWeight: active ? 700 : 600,
                  padding: "5px 12px",
                  borderRadius: "6px",
                  border: active ? "1px solid #2563eb" : "1px solid #e2e8f0",
                  background: active ? "#eff6ff" : "white",
                  color: active ? "#1d4ed8" : "#475569",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px",
                  transition: "all 0.15s ease",
                }}
              >
                <Icon size={12} color={active ? "#2563eb" : "#64748b"} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Detailed Table View */}
        <div className="table-wrap" style={{ margin: 0, border: 0 }}>
          {billingTab === "invoices" ? (
            /* Pending Invoices Listing Table */
            <table>
              <thead>
                <tr>
                  <th style={{ width: "45px", textAlign: "center" }}>#</th>
                  <th>Invoice No</th>
                  <th>Date</th>
                  <th>Billed To (Party)</th>
                  <th>Category</th>
                  <th style={{ textAlign: "right" }}>Grand Total</th>
                  <th style={{ textAlign: "right" }}>Paid Amount</th>
                  <th style={{ textAlign: "right" }}>Pending Balance</th>
                  <th style={{ textAlign: "center" }}>Status</th>
                  <th style={{ width: "90px", textAlign: "center" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={10} style={{ textAlign: "center", padding: "32px 16px", color: "#94a3b8", fontSize: "13px" }}>
                      No pending invoices found matching "{billingSearch}". All invoices are fully paid! 🎉
                    </td>
                  </tr>
                ) : (
                  filteredInvoices.map((inv, idx) => (
                    <tr key={inv.id || idx}>
                      <td style={{ textAlign: "center", color: "#64748b", fontWeight: 600, fontSize: "11px" }}>
                        {idx + 1}
                      </td>
                      <td>
                        <strong style={{ color: "#0f172a", fontSize: "12.5px" }}>{inv.invoiceNo}</strong>
                      </td>
                      <td style={{ color: "#64748b", fontSize: "11.5px" }}>
                        {formatDateStr(inv.invoiceDate)}
                      </td>
                      <td>
                        <div>
                          {inv.buyerType === "client" ? (
                            <Link
                              to={`/leads/${inv.buyerId}/workflow`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open Client Lead Workflow in new tab"
                              style={{
                                color: "#0284c7",
                                fontWeight: 700,
                                fontSize: "12.5px",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                textDecoration: "none",
                                lineHeight: 1.25,
                              }}
                              onMouseEnter={(e) => (e.currentTarget.style.textDecoration = "underline")}
                              onMouseLeave={(e) => (e.currentTarget.style.textDecoration = "none")}
                            >
                              <span>{inv.buyerName}</span>
                              <ExternalLink size={11} style={{ opacity: 0.7 }} />
                            </Link>
                          ) : (
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                              <button
                                type="button"
                                onClick={() => handleOpenUserProfile(inv.buyerId, inv.buyerName, inv.buyerPhone, inv.buyerRole)}
                                title={`View ${inv.buyerRole || "User"} Profile`}
                                style={{
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  margin: 0,
                                  color: "#1d4ed8",
                                  fontWeight: 700,
                                  fontSize: "12.5px",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "4px",
                                  cursor: "pointer",
                                  textAlign: "left",
                                  lineHeight: 1.25,
                                }}
                                onMouseEnter={(e) => (e.currentTarget.style.textDecoration = "underline")}
                                onMouseLeave={(e) => (e.currentTarget.style.textDecoration = "none")}
                              >
                                <span>{inv.buyerName}</span>
                              </button>
                              {inv.buyerId && (
                                <button
                                  type="button"
                                  className="lead-hierarchy-button"
                                  title={`View upline & downline hierarchy for ${inv.buyerName}`}
                                  aria-label={`View hierarchy for ${inv.buyerName}`}
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    width: "20px",
                                    height: "20px",
                                    padding: 0,
                                    border: "1px solid #cbd5e1",
                                    borderRadius: "4px",
                                    background: "#f8fafc",
                                    color: "#2563eb",
                                    cursor: "pointer",
                                    flexShrink: 0,
                                  }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setViewingHierarchy({
                                      member: {
                                        id: inv.buyerId,
                                        name: inv.buyerName,
                                        phone: inv.buyerPhone,
                                        role: { name: inv.buyerRole },
                                        roleName: inv.buyerRole,
                                      },
                                      userName: inv.buyerName,
                                    });
                                  }}
                                >
                                  <Network size={12} />
                                </button>
                              )}
                            </div>
                          )}
                          {inv.buyerPhone && (
                            <small style={{ color: "#64748b", display: "block", fontSize: "11px" }}>
                              {inv.buyerPhone}
                            </small>
                          )}
                        </div>
                      </td>
                      <td>
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 700,
                            padding: "2px 7px",
                            borderRadius: "4px",
                            background: inv.buyerType === "client" ? "#faf5ff" : "#eff6ff",
                            color: inv.buyerType === "client" ? "#7e22ce" : "#1d4ed8",
                            border: `1px solid ${inv.buyerType === "client" ? "#e9d5ff" : "#bfdbfe"}`,
                          }}
                        >
                          {inv.buyerType === "client" ? "Direct Client" : inv.buyerRole || "Partner"}
                        </span>
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 700, fontSize: "12.5px" }}>
                        {formatCurrency(inv.grandTotal)}
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 700, color: "#16a34a", fontSize: "12.5px" }}>
                        {formatCurrency(inv.paidAmount)}
                      </td>
                      <td style={{ textAlign: "right", fontWeight: 800, color: "#dc2626", fontSize: "13px" }}>
                        {formatCurrency(inv.balanceAmount)}
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 800,
                            padding: "2px 8px",
                            borderRadius: "4px",
                            background: inv.paymentStatus === "unpaid" ? "#fef2f2" : "#fffbeb",
                            color: inv.paymentStatus === "unpaid" ? "#dc2626" : "#d97706",
                            border: `1px solid ${inv.paymentStatus === "unpaid" ? "#fecaca" : "#fde68a"}`,
                            textTransform: "capitalize",
                          }}
                        >
                          {inv.paymentStatus}
                        </span>
                      </td>
                      <td style={{ textAlign: "center" }}>
                        <Link
                          to="/billing"
                          className="secondary-button"
                          style={{
                            padding: "3px 8px",
                            fontSize: "11px",
                            fontWeight: 700,
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "2px",
                          }}
                        >
                          <span>View</span>
                          <ChevronRight size={12} />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            /* Accounts / Party Wise Pending Ledger Breakdown Table */
            <table>
              <thead>
                <tr>
                  <th style={{ width: "45px", textAlign: "center" }}>#</th>
                  <th>Party / Customer Name</th>
                  <th>Account Type / Role</th>
                  <th style={{ textAlign: "center" }}>Invoices</th>
                  <th style={{ textAlign: "right" }}>Total Invoiced</th>
                  <th style={{ textAlign: "right" }}>Total Collected</th>
                  <th style={{ textAlign: "right" }}>Pending Outstanding</th>
                  <th style={{ textAlign: "center" }}>Last Activity</th>
                  <th style={{ width: "120px", textAlign: "center" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ textAlign: "center", padding: "32px 16px", color: "#94a3b8", fontSize: "13px" }}>
                      No pending accounts found matching "{billingSearch}". All accounts are cleared! 🎉
                    </td>
                  </tr>
                ) : (
                  filteredAccounts.map((acc, idx) => {
                    const invoiced = acc.totalInvoiced || 0;
                    const paid = acc.totalPaid || 0;
                    const outstanding = acc.totalOutstanding || 0;
                    const paidPercent = invoiced > 0 ? Math.round((paid / invoiced) * 100) : 0;

                    return (
                      <tr key={`${acc.sellerId}_${acc.buyerType}_${acc.buyerId}` || idx}>
                        <td style={{ textAlign: "center", color: "#64748b", fontWeight: 600, fontSize: "11px" }}>
                          {idx + 1}
                        </td>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <span
                              style={{
                                width: "26px",
                                height: "26px",
                                borderRadius: "6px",
                                background: acc.buyerType === "client" ? "#faf5ff" : "#eff6ff",
                                color: acc.buyerType === "client" ? "#9333ea" : "#2563eb",
                                display: "grid",
                                placeItems: "center",
                                flexShrink: 0,
                              }}
                            >
                              {acc.buyerType === "client" ? <UserCheck size={13} /> : <Building2 size={13} />}
                            </span>
                            <div>
                              {acc.buyerType === "client" ? (
                                <Link
                                  to={`/leads/${acc.buyerId}/workflow`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Open Client Lead Workflow in new tab"
                                  style={{
                                    color: "#0284c7",
                                    fontWeight: 700,
                                    fontSize: "13px",
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    textDecoration: "none",
                                    lineHeight: 1.25,
                                  }}
                                  onMouseEnter={(e) => (e.currentTarget.style.textDecoration = "underline")}
                                  onMouseLeave={(e) => (e.currentTarget.style.textDecoration = "none")}
                                >
                                  <span>{acc.buyerName}</span>
                                  <ExternalLink size={11} style={{ opacity: 0.7 }} />
                                </Link>
                              ) : (
                                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenUserProfile(acc.buyerId, acc.buyerName, acc.buyerPhone, acc.buyerRole)}
                                    title={`View ${acc.buyerRole || "User"} Profile`}
                                    style={{
                                      background: "none",
                                      border: "none",
                                      padding: 0,
                                      margin: 0,
                                      color: "#1d4ed8",
                                      fontWeight: 700,
                                      fontSize: "13px",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                      cursor: "pointer",
                                      textAlign: "left",
                                      lineHeight: 1.25,
                                    }}
                                    onMouseEnter={(e) => (e.currentTarget.style.textDecoration = "underline")}
                                    onMouseLeave={(e) => (e.currentTarget.style.textDecoration = "none")}
                                  >
                                    <span>{acc.buyerName}</span>
                                  </button>
                                  {acc.buyerId && (
                                    <button
                                      type="button"
                                      className="lead-hierarchy-button"
                                      title={`View upline & downline hierarchy for ${acc.buyerName}`}
                                      aria-label={`View hierarchy for ${acc.buyerName}`}
                                      style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        width: "20px",
                                        height: "20px",
                                        padding: 0,
                                        border: "1px solid #cbd5e1",
                                        borderRadius: "4px",
                                        background: "#f8fafc",
                                        color: "#2563eb",
                                        cursor: "pointer",
                                        flexShrink: 0,
                                      }}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setViewingHierarchy({
                                          member: {
                                            id: acc.buyerId,
                                            name: acc.buyerName,
                                            phone: acc.buyerPhone,
                                            role: { name: acc.buyerRole },
                                            roleName: acc.buyerRole,
                                          },
                                          userName: acc.buyerName,
                                        });
                                      }}
                                    >
                                      <Network size={12} />
                                    </button>
                                  )}
                                </div>
                              )}
                              {acc.buyerPhone && (
                                <small style={{ color: "#64748b", fontSize: "11px", display: "block" }}>
                                  {acc.buyerPhone}
                                </small>
                              )}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 700,
                              padding: "2px 8px",
                              borderRadius: "4px",
                              background: acc.buyerType === "client" ? "#faf5ff" : "#f0fdf4",
                              color: acc.buyerType === "client" ? "#7e22ce" : "#166534",
                              border: `1px solid ${acc.buyerType === "client" ? "#e9d5ff" : "#bbf7d0"}`,
                            }}
                          >
                            {acc.buyerRole || (acc.buyerType === "client" ? "Direct Client" : "Downline")}
                          </span>
                        </td>
                        <td style={{ textAlign: "center", fontWeight: 700, fontSize: "12px" }}>
                          <span style={{ background: "#f1f5f9", padding: "2px 7px", borderRadius: "10px", color: "#334155" }}>
                            {acc.totalInvoices}
                          </span>
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700, fontSize: "12.5px" }}>
                          {formatCurrency(invoiced)}
                        </td>
                        <td style={{ textAlign: "right", fontWeight: 700, color: "#16a34a", fontSize: "12.5px" }}>
                          {formatCurrency(paid)}
                          <div style={{ fontSize: "10px", color: "#16a34a", fontWeight: 600 }}>
                            {paidPercent}% collected
                          </div>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-block", textAlign: "right" }}>
                            <strong style={{ fontSize: "14px", fontWeight: 800, color: "#dc2626", display: "block" }}>
                              {formatCurrency(outstanding)}
                            </strong>
                            <div style={{ width: "90px", height: "4px", background: "#fee2e2", borderRadius: "2px", overflow: "hidden", marginTop: "2px", marginLeft: "auto" }}>
                              <div style={{ width: `${100 - paidPercent}%`, background: "#dc2626", height: "100%" }} />
                            </div>
                          </div>
                        </td>
                        <td style={{ textAlign: "center", color: "#64748b", fontSize: "11px" }}>
                          {formatDateStr(acc.lastInvoiceDate)}
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <div style={{ display: "flex", gap: "4px", justifyContent: "center" }}>
                            <Link
                              to="/billing?tab=ledger"
                              className="secondary-button"
                              style={{
                                padding: "3px 8px",
                                fontSize: "11px",
                                fontWeight: 700,
                                textDecoration: "none",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "2px",
                              }}
                              title={`View complete ledger statement for ${acc.buyerName}`}
                            >
                              <span>Ledger</span>
                              <ChevronRight size={11} />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* =========================================================================
          4. 3-COLUMN SECTION ROW (4-4-4 GRID): STATE-WISE LEAD DISTRIBUTION
         ========================================================================= */}
      {isAdmin && (
        <div
          className="dashboard-row-12"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
            gap: "18px",
            marginTop: "22px",
            marginBottom: "22px",
            alignItems: "start",
          }}
        >
          {/* Column 1 (Span 6 of 12): State-Wise Lead Distribution */}
          <div
            className="panel dashboard-col-6"
            style={{
              gridColumn: "span 6",
              background: "white",
              borderRadius: "12px",
              border: "1px solid #e2e8f0",
              overflow: "hidden",
              boxShadow: "0 2px 8px rgba(15, 23, 42, 0.03)",
              display: "flex",
              flexDirection: "column",
              height: "100%",
            }}
          >
            {/* Panel Header with Quick Search & View Mode Switcher */}
            <div
              style={{
                padding: "12px 16px",
                borderBottom: "1px solid #e2e8f0",
                background: "#f8fafc",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div>
                <h2 style={{ fontSize: "14.5px", fontWeight: 800, color: "#0f172a", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                  <MapPin size={16} color="#2563eb" />
                  <span>State-Wise Lead Distribution</span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      background: "#eff6ff",
                      color: "#2563eb",
                      padding: "2px 8px",
                      borderRadius: "10px",
                    }}
                  >
                    {states.length} Active Territories
                  </span>
                </h2>
                <p style={{ fontSize: "11px", color: "#64748b", margin: "2px 0 0" }}>
                  Geographic volume, stage conversion matrix & territory benchmarks
                </p>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                {/* Quick Search */}
                <div
                  className="search"
                  style={{
                    height: "30px",
                    minWidth: "130px",
                    background: "white",
                    border: "1px solid #cbd5e1",
                    borderRadius: "6px",
                    display: "flex",
                    alignItems: "center",
                    padding: "0 8px",
                    gap: "5px",
                  }}
                >
                  <Search size={12} color="#94a3b8" />
                  <input
                    placeholder="Filter territory..."
                    value={stateSearch}
                    onChange={(e) => setStateSearch(e.target.value)}
                    style={{ border: 0, outline: 0, width: "100%", fontSize: "11px" }}
                  />
                </div>

                {/* View Mode Switcher */}
                <div
                  style={{
                    display: "inline-flex",
                    background: "#e2e8f0",
                    padding: "2px",
                    borderRadius: "6px",
                    gap: "2px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setStateViewMode("chart")}
                    style={{
                      border: 0,
                      background: stateViewMode === "chart" ? "#ffffff" : "transparent",
                      color: stateViewMode === "chart" ? "#0f172a" : "#64748b",
                      fontWeight: stateViewMode === "chart" ? 800 : 600,
                      fontSize: "11px",
                      padding: "3px 8px",
                      borderRadius: "4px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      boxShadow: stateViewMode === "chart" ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <BarChart3 size={12} color={stateViewMode === "chart" ? "#2563eb" : "#64748b"} />
                    <span>Chart</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStateViewMode("cards")}
                    style={{
                      border: 0,
                      background: stateViewMode === "cards" ? "#ffffff" : "transparent",
                      color: stateViewMode === "cards" ? "#0f172a" : "#64748b",
                      fontWeight: stateViewMode === "cards" ? 800 : 600,
                      fontSize: "11px",
                      padding: "3px 8px",
                      borderRadius: "4px",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      boxShadow: stateViewMode === "cards" ? "0 1px 2px rgba(0,0,0,0.06)" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    <Layers size={12} color={stateViewMode === "cards" ? "#2563eb" : "#64748b"} />
                    <span>Cards</span>
                  </button>
                </div>
              </div>
            </div>

            {/* CHART VIEW: SINGLE UNIFIED VERTICAL BARS GRAPH WITH EXPLICIT X & Y AXES */}
            {stateViewMode === "chart" && (
              <>
                {/* Top Legend Bar */}
                <div
                  style={{
                    padding: "8px 16px",
                    background: "#fafbfc",
                    borderBottom: "1px solid #f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "8px",
                    fontSize: "11px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "14px", flexWrap: "wrap" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#166534", fontWeight: 700 }}>
                      <span style={{ width: "9px", height: "9px", borderRadius: "2px", background: "#16a34a" }} />
                      <span>Active</span>
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#6b21a8", fontWeight: 700 }}>
                      <span style={{ width: "9px", height: "9px", borderRadius: "2px", background: "#9333ea" }} />
                      <span>Won</span>
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#92400e", fontWeight: 700 }}>
                      <span style={{ width: "9px", height: "9px", borderRadius: "2px", background: "#f59e0b" }} />
                      <span>In Approval</span>
                    </span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px", color: "#475569", fontWeight: 700 }}>
                      <span style={{ width: "9px", height: "9px", borderRadius: "2px", background: "#94a3b8" }} />
                      <span>Closed / Lost</span>
                    </span>
                  </div>
                  <span style={{ fontSize: "10.5px", color: "#64748b", fontWeight: 700, background: "#f1f5f9", padding: "2px 8px", borderRadius: "5px", border: "1px solid #e2e8f0" }}>
                    Top 4 Territories Multi-Bar Graph
                  </span>
                </div>

                {/* Single Unified Chart Canvas (Full Height Utilization) */}
                <div style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "14px", flex: 1, height: "100%", justifyContent: "space-between" }}>
                  {filteredStates.length === 0 ? (
                    <div style={{ textAlign: "center", padding: "48px 16px", color: "#94a3b8", fontSize: "13px" }}>
                      No states found matching "{stateSearch}"
                    </div>
                  ) : (() => {
                    const top4 = filteredStates.slice(0, 4);
                    const rawMax = Math.max(
                      ...top4.flatMap((s) => [
                        s.activeLeads || 0,
                        s.convertedClients || 0,
                        s.pendingApproval || 0,
                        s.closedLeads || 0,
                      ]),
                      10
                    );

                    // Calculate clean round ticks for Y-Axis
                    let yStep = 100;
                    if (rawMax <= 50) yStep = 10;
                    else if (rawMax <= 100) yStep = 25;
                    else if (rawMax <= 400) yStep = 50;
                    else if (rawMax <= 1000) yStep = 150;
                    else yStep = 250;

                    const yMax = Math.ceil(rawMax / yStep) * yStep || 100;
                    const yTicks = [
                      yMax,
                      Math.round(yMax * 0.75),
                      Math.round(yMax * 0.5),
                      Math.round(yMax * 0.25),
                      0,
                    ];

                    const GRAPH_HEIGHT = 200; // Height of plot canvas in px

                    return (
                      <>
                        {/* Main Graph Box with Explicit X and Y Axes */}
                        <div
                          style={{
                            background: "#ffffff",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            padding: "16px 16px 12px",
                            display: "flex",
                            flexDirection: "column",
                            boxShadow: "0 1px 3px rgba(15, 23, 42, 0.02)",
                          }}
                        >
                          {/* Graph Canvas Container (Y-Axis + Plot Area) */}
                          <div style={{ display: "flex", width: "100%", height: `${GRAPH_HEIGHT}px` }}>
                            {/* Y-Axis Column (Labels + Solid Axis Line) */}
                            <div
                              style={{
                                width: "45px",
                                height: "100%",
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                alignItems: "flex-end",
                                paddingRight: "8px",
                                borderRight: "2px solid #64748b",
                                position: "relative",
                                flexShrink: 0,
                              }}
                            >
                              {yTicks.map((tickVal, idx) => (
                                <div key={idx} style={{ display: "flex", alignItems: "center", position: "relative" }}>
                                  <span style={{ fontSize: "10px", fontWeight: 700, color: "#64748b", lineHeight: 1 }}>
                                    {tickVal}
                                  </span>
                                  {/* Y-Axis Tick Mark */}
                                  <span style={{ width: "4px", height: "1.5px", background: "#64748b", position: "absolute", right: "-10px" }} />
                                </div>
                              ))}
                            </div>

                            {/* Plot Area with Horizontal Gridlines & 4 State Columns */}
                            <div
                              style={{
                                flex: 1,
                                height: "100%",
                                position: "relative",
                                borderBottom: "2px solid #64748b",
                              }}
                            >
                              {/* Horizontal Dotted Gridlines across Plot Area */}
                              <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "space-between", pointerEvents: "none" }}>
                                <div style={{ borderTop: "1px dashed #e2e8f0", width: "100%" }} />
                                <div style={{ borderTop: "1px dashed #e2e8f0", width: "100%" }} />
                                <div style={{ borderTop: "1px dashed #e2e8f0", width: "100%" }} />
                                <div style={{ borderTop: "1px dashed #e2e8f0", width: "100%" }} />
                                <div style={{ height: "0px" }} />
                              </div>

                              {/* 4 State Column Groups on Baseline */}
                              <div
                                style={{
                                  position: "relative",
                                  zIndex: 1,
                                  height: "100%",
                                  display: "grid",
                                  gridTemplateColumns: `repeat(${top4.length}, minmax(0, 1fr))`,
                                  alignItems: "flex-end",
                                  padding: "0 8px",
                                }}
                              >
                                {top4.map((st) => {
                                  const activeH = (st.activeLeads || 0) > 0 ? Math.max(8, Math.round(((st.activeLeads || 0) / yMax) * (GRAPH_HEIGHT - 25))) : 0;
                                  const wonH = (st.convertedClients || 0) > 0 ? Math.max(8, Math.round(((st.convertedClients || 0) / yMax) * (GRAPH_HEIGHT - 25))) : 0;
                                  const approvalH = (st.pendingApproval || 0) > 0 ? Math.max(8, Math.round(((st.pendingApproval || 0) / yMax) * (GRAPH_HEIGHT - 25))) : 0;
                                  const closedH = (st.closedLeads || 0) > 0 ? Math.max(8, Math.round(((st.closedLeads || 0) / yMax) * (GRAPH_HEIGHT - 25))) : 0;

                                  const activePct = st.totalLeads > 0 ? Math.round(((st.activeLeads || 0) / st.totalLeads) * 100) : 0;
                                  const wonPct = st.totalLeads > 0 ? Math.round(((st.convertedClients || 0) / st.totalLeads) * 100) : 0;
                                  const approvalPct = st.totalLeads > 0 ? Math.round(((st.pendingApproval || 0) / st.totalLeads) * 100) : 0;
                                  const closedPct = st.totalLeads > 0 ? Math.round(((st.closedLeads || 0) / st.totalLeads) * 100) : 0;

                                  const bars = [
                                    {
                                      label: "Active",
                                      count: st.activeLeads || 0,
                                      pct: activePct,
                                      h: activeH,
                                      gradient: "linear-gradient(180deg, #22c55e, #16a34a)",
                                      color: "#15803d",
                                      link: getLeadFilterUrl("/leads", st.stateId),
                                    },
                                    {
                                      label: "Won",
                                      count: st.convertedClients || 0,
                                      pct: wonPct,
                                      h: wonH,
                                      gradient: "linear-gradient(180deg, #a855f7, #9333ea)",
                                      color: "#7e22ce",
                                      link: getLeadFilterUrl("/users?group=client", st.stateId),
                                    },
                                    {
                                      label: "Approval",
                                      count: st.pendingApproval || 0,
                                      pct: approvalPct,
                                      h: approvalH,
                                      gradient: "linear-gradient(180deg, #fbbf24, #f59e0b)",
                                      color: "#b45309",
                                      link: getLeadFilterUrl("/leads/approval", st.stateId),
                                    },
                                    {
                                      label: "Closed",
                                      count: st.closedLeads || 0,
                                      pct: closedPct,
                                      h: closedH,
                                      gradient: "linear-gradient(180deg, #94a3b8, #64748b)",
                                      color: "#475569",
                                      link: getLeadFilterUrl("/leads/closure", st.stateId),
                                    },
                                  ];

                                  return (
                                    <div
                                      key={st.stateId}
                                      style={{
                                        height: "100%",
                                        display: "flex",
                                        alignItems: "flex-end",
                                        justifyContent: "center",
                                        gap: "5px",
                                        padding: "0 6px",
                                        minWidth: 0,
                                      }}
                                    >
                                      {bars.map((bar, bIdx) => (
                                        <Link
                                          key={bIdx}
                                          to={bar.link}
                                          style={{
                                            display: "flex",
                                            flexDirection: "column",
                                            alignItems: "center",
                                            justifyContent: "flex-end",
                                            height: "100%",
                                            textDecoration: "none",
                                            flex: 1,
                                            maxWidth: "20px",
                                          }}
                                          title={`${bar.label}: ${bar.count} (${bar.pct}%) in ${st.stateName}`}
                                        >
                                          <span
                                            style={{
                                              fontSize: "9.5px",
                                              fontWeight: 800,
                                              color: bar.color,
                                              marginBottom: "3px",
                                              lineHeight: 1,
                                              visibility: bar.count > 0 ? "visible" : "hidden",
                                            }}
                                          >
                                            {bar.count}
                                          </span>
                                          <div
                                            style={{
                                              width: "100%",
                                              height: `${bar.h}px`,
                                              background: bar.gradient,
                                              borderRadius: "4px 4px 0 0",
                                              transition: "height 0.35s cubic-bezier(0.16, 1, 0.3, 1)",
                                              boxShadow: bar.count > 0 ? "0 2px 6px rgba(0,0,0,0.06)" : "none",
                                            }}
                                          />
                                        </Link>
                                      ))}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          {/* X-Axis Labels Row (Directly below Baseline) */}
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: `repeat(${top4.length}, minmax(0, 1fr))`,
                              marginLeft: "45px",
                              padding: "10px 8px 0",
                            }}
                          >
                            {top4.map((st) => {
                              const totalInState = st.totalLeads || 0;
                              const percentOfTotal = summary.totalLeads > 0 ? ((totalInState / summary.totalLeads) * 100).toFixed(1) : "0.0";
                              return (
                                <div
                                  key={st.stateId}
                                  style={{
                                    display: "flex",
                                    flexDirection: "column",
                                    alignItems: "center",
                                    textAlign: "center",
                                    gap: "3px",
                                    padding: "0 4px",
                                    minWidth: 0,
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: "13px",
                                      fontWeight: 800,
                                      color: "#0f172a",
                                      whiteSpace: "nowrap",
                                      overflow: "hidden",
                                      textOverflow: "ellipsis",
                                      maxWidth: "100%",
                                    }}
                                    title={st.stateName}
                                  >
                                    {st.stateName}
                                  </div>
                                  <div style={{ display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap", justifyContent: "center" }}>
                                    <span
                                      style={{
                                        fontSize: "10px",
                                        fontWeight: 700,
                                        background: "#f1f5f9",
                                        color: "#334155",
                                        padding: "1px 6px",
                                        borderRadius: "4px",
                                        border: "1px solid #e2e8f0",
                                      }}
                                    >
                                      {totalInState} ({percentOfTotal}%)
                                    </span>
                                    {st.appliedCapacity > 0 && (
                                      <span
                                        style={{
                                          fontSize: "9.5px",
                                          fontWeight: 700,
                                          color: "#b45309",
                                          background: "#fffbeb",
                                          padding: "1px 5px",
                                          borderRadius: "4px",
                                          border: "1px solid #fef3c7",
                                        }}
                                      >
                                        {st.appliedCapacity.toFixed(1)} kWp
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Bottom Territory Highlights Strip (Equal Height, No Overflow & Clean 4-Col Grid) */}
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: `repeat(${top4.length}, minmax(0, 1fr))`,
                            gap: "8px",
                            width: "100%",
                          }}
                        >
                          {top4.map((st) => (
                            <div
                              key={st.stateId}
                              style={{
                                background: "#ffffff",
                                border: "1px solid #e2e8f0",
                                borderRadius: "8px",
                                padding: "10px 10px",
                                display: "flex",
                                flexDirection: "column",
                                justifyContent: "space-between",
                                gap: "8px",
                                minHeight: "108px",
                                minWidth: 0,
                                boxShadow: "0 1px 2px rgba(15, 23, 42, 0.02)",
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "4px", minWidth: 0 }}>
                                <strong
                                  style={{
                                    fontSize: "12px",
                                    fontWeight: 800,
                                    color: "#0f172a",
                                    whiteSpace: "nowrap",
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    minWidth: 0,
                                    flex: 1,
                                  }}
                                  title={st.stateName}
                                >
                                  {st.stateName}
                                </strong>
                                <Link
                                  to={getLeadFilterUrl("/leads", st.stateId)}
                                  style={{
                                    fontSize: "10px",
                                    fontWeight: 700,
                                    color: "#2563eb",
                                    textDecoration: "none",
                                    whiteSpace: "nowrap",
                                    flexShrink: 0,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "2px",
                                  }}
                                  title={`View all active leads in ${st.stateName}`}
                                >
                                  <span>Active ({st.activeLeads})</span>
                                  <ArrowUpRight size={10} />
                                </Link>
                              </div>

                              {/* Districts chips list */}
                              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", alignItems: "center", minWidth: 0 }}>
                                {st.districts && st.districts.length > 0 ? (
                                  st.districts.slice(0, 3).map((d, idx) => (
                                    <Link
                                      key={idx}
                                      to={getLeadFilterUrl("/leads", st.stateId, d.id)}
                                      style={{
                                        fontSize: "9.5px",
                                        fontWeight: 600,
                                        color: "#334155",
                                        background: "#f1f5f9",
                                        padding: "2px 5px",
                                        borderRadius: "4px",
                                        textDecoration: "none",
                                        border: "1px solid #e2e8f0",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "2px",
                                        maxWidth: "100%",
                                        minWidth: 0,
                                      }}
                                      title={`${d.name} (${d.count})`}
                                    >
                                      <span
                                        style={{
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          whiteSpace: "nowrap",
                                          maxWidth: "75px",
                                          display: "inline-block",
                                        }}
                                      >
                                        {d.name}
                                      </span>
                                      <strong style={{ color: "#2563eb", flexShrink: 0 }}>({d.count})</strong>
                                    </Link>
                                  ))
                                ) : (
                                  <span style={{ fontSize: "10.5px", color: "#94a3b8", fontStyle: "italic", padding: "4px 0" }}>
                                    No sub-districts recorded
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </>
            )}

            {/* CARDS VIEW */}
            {stateViewMode === "cards" && (
              <div style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {filteredStates.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "32px 16px", color: "#94a3b8", fontSize: "12.5px" }}>
                    No states found matching "{stateSearch}"
                  </div>
                ) : (
                  filteredStates.slice(0, 4).map((st) => {
                    const totalInState = st.totalLeads || 0;
                    const percentOfTotal = summary.totalLeads > 0 ? ((totalInState / summary.totalLeads) * 100).toFixed(1) : "0.0";
                    const isSelected = String(selectedStateId) === String(st.stateId);

                    const activePct = totalInState > 0 ? Math.round(((st.activeLeads || 0) / totalInState) * 100) : 0;
                    const wonPct = totalInState > 0 ? Math.round(((st.convertedClients || 0) / totalInState) * 100) : 0;
                    const approvalPct = totalInState > 0 ? Math.round(((st.pendingApproval || 0) / totalInState) * 100) : 0;
                    const closedPct = totalInState > 0 ? Math.round(((st.closedLeads || 0) / totalInState) * 100) : 0;

                    const stateBg = st.stateId === 29 ? "#eff6ff" : st.stateId === 7 ? "#f0fdf4" : st.stateId === 33 ? "#faf5ff" : "#fff7ed";
                    const stateColor = st.stateId === 29 ? "#2563eb" : st.stateId === 7 ? "#16a34a" : st.stateId === 33 ? "#9333ea" : "#ea580c";

                    return (
                      <div
                        key={st.stateId}
                        style={{
                          border: isSelected ? "1.5px solid #2563eb" : "1px solid #e2e8f0",
                          borderRadius: "10px",
                          background: isSelected ? "#f8fafc" : "#ffffff",
                          padding: "10px 12px",
                          transition: "all 0.15s ease",
                          boxShadow: "0 1px 2px rgba(15, 23, 42, 0.02)",
                        }}
                      >
                        {/* Top Row: State Name, Total, Action */}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px", flexWrap: "wrap", gap: "6px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "7px", minWidth: 0 }}>
                            <span
                              style={{
                                width: "24px",
                                height: "24px",
                                borderRadius: "6px",
                                background: stateBg,
                                color: stateColor,
                                display: "grid",
                                placeItems: "center",
                                fontSize: "11px",
                                fontWeight: 800,
                                flexShrink: 0,
                              }}
                            >
                              <MapPin size={12} />
                            </span>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", minWidth: 0 }}>
                              <strong style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a", whiteSpace: "nowrap" }}>
                                {st.stateName}
                              </strong>
                              {st.appliedCapacity > 0 && (
                                <span
                                  style={{
                                    fontSize: "10px",
                                    color: "#b45309",
                                    background: "#fffbeb",
                                    border: "1px solid #fef3c7",
                                    padding: "1px 5px",
                                    borderRadius: "4px",
                                    fontWeight: 700,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "3px",
                                    lineHeight: "1.2",
                                  }}
                                >
                                  <Zap size={10} color="#d97706" />
                                  {st.appliedCapacity.toFixed(1)} kWp
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                            <span
                              style={{
                                fontSize: "10.5px",
                                fontWeight: 700,
                                padding: "2px 7px",
                                borderRadius: "6px",
                                background: "#f1f5f9",
                                color: "#334155",
                                border: "1px solid #e2e8f0",
                                lineHeight: "1.2",
                              }}
                              title={`Total ${totalInState.toLocaleString()} leads in ${st.stateName} (${percentOfTotal}% share)`}
                            >
                              Total: <strong>{totalInState.toLocaleString()}</strong> ({percentOfTotal}%)
                            </span>

                            <Link
                              to={getLeadFilterUrl("/leads", st.stateId)}
                              style={{
                                fontSize: "10.5px",
                                fontWeight: 700,
                                color: "#2563eb",
                                textDecoration: "none",
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "2px",
                                padding: "2px 7px",
                                borderRadius: "6px",
                                background: "#eff6ff",
                                border: "1px solid #bfdbfe",
                                lineHeight: "1.2",
                                transition: "all 0.15s ease",
                              }}
                              title={`View ${st.activeLeads} active leads in ${st.stateName}`}
                            >
                              <span>Active ({st.activeLeads})</span>
                              <ArrowUpRight size={11} />
                            </Link>
                          </div>
                        </div>

                        {/* Multi-Segment Conversion Progress Bar */}
                        <div style={{ height: "4px", background: "#f1f5f9", borderRadius: "2px", display: "flex", overflow: "hidden", marginBottom: "8px" }}>
                          {activePct > 0 && (
                            <div style={{ width: `${activePct}%`, background: "#16a34a", height: "100%" }} title={`Active: ${st.activeLeads} (${activePct}%)`} />
                          )}
                          {wonPct > 0 && (
                            <div style={{ width: `${wonPct}%`, background: "#9333ea", height: "100%" }} title={`Won Clients: ${st.convertedClients} (${wonPct}%)`} />
                          )}
                          {approvalPct > 0 && (
                            <div style={{ width: `${approvalPct}%`, background: "#f59e0b", height: "100%" }} title={`In Approval: ${st.pendingApproval} (${approvalPct}%)`} />
                          )}
                          {closedPct > 0 && (
                            <div style={{ width: `${closedPct}%`, background: "#94a3b8", height: "100%" }} title={`Closed/Lost: ${st.closedLeads} (${closedPct}%)`} />
                          )}
                        </div>

                        {/* Compact 4-Column Status Breakdown Grid */}
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "6px", marginBottom: "8px" }}>
                          <Link
                            to={getLeadFilterUrl("/leads", st.stateId)}
                            style={{
                              textDecoration: "none",
                              background: "#f0fdf4",
                              border: "1px solid #dcfce7",
                              borderRadius: "6px",
                              padding: "4px 6px",
                              textAlign: "center",
                              display: "flex",
                              flexDirection: "column",
                              gap: "1px",
                              transition: "all 0.15s ease",
                            }}
                            title={`View ${st.activeLeads} active leads in ${st.stateName}`}
                          >
                            <span style={{ fontSize: "9px", fontWeight: 700, color: "#166534", textTransform: "uppercase", letterSpacing: "0.3px" }}>
                              Active
                            </span>
                            <span style={{ fontSize: "11px", fontWeight: 800, color: "#14532d", lineHeight: 1.1 }}>
                              {st.activeLeads} <span style={{ fontSize: "9.5px", fontWeight: 600, color: "#16a34a" }}>({activePct}%)</span>
                            </span>
                          </Link>

                          <Link
                            to={getLeadFilterUrl("/users?group=client", st.stateId)}
                            style={{
                              textDecoration: "none",
                              background: "#faf5ff",
                              border: "1px solid #f3e8ff",
                              borderRadius: "6px",
                              padding: "4px 6px",
                              textAlign: "center",
                              display: "flex",
                              flexDirection: "column",
                              gap: "1px",
                              transition: "all 0.15s ease",
                            }}
                            title={`View ${st.convertedClients} won clients in ${st.stateName}`}
                          >
                            <span style={{ fontSize: "9px", fontWeight: 700, color: "#7e22ce", textTransform: "uppercase", letterSpacing: "0.3px" }}>
                              Won
                            </span>
                            <span style={{ fontSize: "11px", fontWeight: 800, color: "#581c87", lineHeight: 1.1 }}>
                              {st.convertedClients} <span style={{ fontSize: "9.5px", fontWeight: 600, color: "#9333ea" }}>({wonPct}%)</span>
                            </span>
                          </Link>

                          <Link
                            to={getLeadFilterUrl("/leads/approval", st.stateId)}
                            style={{
                              textDecoration: "none",
                              background: "#fffbeb",
                              border: "1px solid #fef3c7",
                              borderRadius: "6px",
                              padding: "4px 6px",
                              textAlign: "center",
                              display: "flex",
                              flexDirection: "column",
                              gap: "1px",
                              transition: "all 0.15s ease",
                            }}
                            title={`View ${st.pendingApproval || 0} pending approval leads in ${st.stateName}`}
                          >
                            <span style={{ fontSize: "9px", fontWeight: 700, color: "#b45309", textTransform: "uppercase", letterSpacing: "0.3px" }}>
                              Approval
                            </span>
                            <span style={{ fontSize: "11px", fontWeight: 800, color: "#78350f", lineHeight: 1.1 }}>
                              {st.pendingApproval || 0} <span style={{ fontSize: "9.5px", fontWeight: 600, color: "#d97706" }}>({approvalPct}%)</span>
                            </span>
                          </Link>

                          <Link
                            to={getLeadFilterUrl("/leads/closure", st.stateId)}
                            style={{
                              textDecoration: "none",
                              background: "#f8fafc",
                              border: "1px solid #e2e8f0",
                              borderRadius: "6px",
                              padding: "4px 6px",
                              textAlign: "center",
                              display: "flex",
                              flexDirection: "column",
                              gap: "1px",
                              transition: "all 0.15s ease",
                            }}
                            title={`View ${st.closedLeads || 0} closed leads in ${st.stateName}`}
                          >
                            <span style={{ fontSize: "9px", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.3px" }}>
                              Closed
                            </span>
                            <span style={{ fontSize: "11px", fontWeight: 800, color: "#334155", lineHeight: 1.1 }}>
                              {st.closedLeads || 0} <span style={{ fontSize: "9.5px", fontWeight: 600, color: "#64748b" }}>({closedPct}%)</span>
                            </span>
                          </Link>
                        </div>

                        {/* Top Districts inside this State (Compact Tag Row) */}
                        {st.districts && st.districts.length > 0 && (
                          <div style={{ borderTop: "1px dashed #f1f5f9", paddingTop: "6px", display: "flex", alignItems: "center", gap: "4px", flexWrap: "wrap" }}>
                            <span style={{ fontSize: "9.5px", fontWeight: 700, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.4px", marginRight: "2px" }}>
                              Districts:
                            </span>
                            {st.districts.map((d, i) => (
                              <Link
                                key={i}
                                to={getLeadFilterUrl("/leads", st.stateId, d.id)}
                                style={{
                                  fontSize: "10px",
                                  fontWeight: 600,
                                  color: "#334155",
                                  background: "#f8fafc",
                                  padding: "1px 6px",
                                  borderRadius: "4px",
                                  textDecoration: "none",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "3px",
                                  border: "1px solid #e2e8f0",
                                  transition: "all 0.15s ease",
                                }}
                                title={`Filter leads in ${d.name} (${d.count} active leads)`}
                              >
                                <span>{d.name}</span>
                                <strong style={{ color: "#2563eb", fontWeight: 700 }}>({d.count})</strong>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Column 2 (Span 6 of 12): Overdue Follow-ups (Stacked: Leads & Tickets) */}
          <div
            className="dashboard-col-6"
            style={{
              gridColumn: "span 6",
              display: "flex",
              flexDirection: "column",
              gap: "18px",
            }}
          >
            {/* 1. Overdue Lead Follow-ups Panel */}
            <div
              className="panel"
              style={{
                background: "white",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                overflow: "hidden",
                boxShadow: "0 2px 8px rgba(15, 23, 42, 0.03)",
                display: "flex",
                flexDirection: "column",
              }}
            >
              {/* Card Header */}
              <div
                style={{
                  padding: "14px 18px",
                  borderBottom: "1px solid #e2e8f0",
                  background: "#fffbf5",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div>
                  <h2 style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ width: "26px", height: "26px", borderRadius: "6px", background: "#fef3c7", color: "#d97706", display: "grid", placeItems: "center" }}>
                      <PhoneCall size={15} />
                    </span>
                    <span>Overdue Lead Follow-ups</span>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 800,
                        background: (followupData?.leadCounts?.total || 0) > 0 ? "#fef2f2" : "#f0fdf4",
                        color: (followupData?.leadCounts?.total || 0) > 0 ? "#dc2626" : "#16a34a",
                        padding: "2px 8px",
                        borderRadius: "10px",
                        border: `1px solid ${(followupData?.leadCounts?.total || 0) > 0 ? "#fecaca" : "#bbf7d0"}`,
                      }}
                    >
                      {followupData?.leadCounts?.total || 0} Overdue
                    </span>
                  </h2>
                  <p style={{ fontSize: "11.5px", color: "#64748b", margin: "2px 0 0" }}>
                    Pending client call-backs and customer touchpoint schedules
                  </p>
                </div>

                {/* Quick Timeframe Filters */}
                <div style={{ display: "flex", alignItems: "center", gap: "4px", background: "#f1f5f9", padding: "3px", borderRadius: "8px" }}>
                  {[
                    { id: "1day", label: "1+ Day", count: followupData?.leadCounts?.oneDay },
                    { id: "today", label: "Today", count: followupData?.leadCounts?.today },
                    { id: "week", label: "Week", count: followupData?.leadCounts?.week },
                    { id: "all", label: "All", count: followupData?.leadCounts?.total },
                  ].map((tab) => {
                    const isActive = leadFollowupTimeframe === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setLeadFollowupTimeframe(tab.id)}
                        style={{
                          border: 0,
                          cursor: "pointer",
                          padding: "4px 9px",
                          borderRadius: "6px",
                          fontSize: "11px",
                          fontWeight: isActive ? 800 : 600,
                          background: isActive ? "#d97706" : "transparent",
                          color: isActive ? "#ffffff" : "#475569",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          transition: "all 0.15s ease",
                        }}
                      >
                        <span>{tab.label}</span>
                        {typeof tab.count === "number" && (
                          <span
                            style={{
                              fontSize: "10px",
                              padding: "1px 5px",
                              borderRadius: "10px",
                              background: isActive ? "rgba(255,255,255,0.25)" : "#e2e8f0",
                              color: isActive ? "#ffffff" : "#334155",
                              fontWeight: 700,
                            }}
                          >
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Items List (Top 5) */}
              <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {followupsLoading && !followupData ? (
                  <div style={{ textAlign: "center", padding: "28px 16px", color: "#94a3b8", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                    <LoaderCircle size={18} className="animate-spin" color="#d97706" />
                    <span style={{ fontSize: "12px" }}>Loading overdue lead follow-ups...</span>
                  </div>
                ) : !followupData?.leadFollowups || followupData.leadFollowups.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "26px 16px", background: "#f8fafc", borderRadius: "8px", border: "1px dashed #e2e8f0" }}>
                    <CheckCircle2 size={24} color="#16a34a" style={{ margin: "0 auto 6px" }} />
                    <strong style={{ fontSize: "13px", color: "#1e293b", display: "block" }}>No Overdue Lead Follow-ups!</strong>
                    <p style={{ fontSize: "11.5px", color: "#64748b", margin: "2px 0 0" }}>All customer schedules for this timeframe are up to date.</p>
                  </div>
                ) : (
                  (followupData.leadFollowups || []).slice(0, 5).map((lead) => {
                    const overdueLabel = lead.days_overdue > 0
                      ? `${lead.days_overdue}d overdue`
                      : lead.hours_overdue > 0
                      ? `${lead.hours_overdue}h overdue`
                      : `${lead.minutes_overdue || 0}m overdue`;

                    return (
                      <div
                        key={lead.id}
                        style={{
                          border: "1px solid #fde68a",
                          borderRadius: "8px",
                          background: "#fffdfa",
                          padding: "10px 12px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "6px",
                          transition: "all 0.15s ease",
                        }}
                      >
                        {/* Row 1: Name, Phone & Overdue Badge */}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "6px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                            <Link
                              to={`/leads?search=${encodeURIComponent(lead.phone || lead.name)}`}
                              style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a", textDecoration: "none" }}
                              title={`View Lead: ${lead.name}`}
                            >
                              {lead.name}
                            </Link>
                            {lead.phone && (
                              <a
                                href={`tel:${lead.phone}`}
                                style={{
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  color: "#2563eb",
                                  background: "#eff6ff",
                                  padding: "1px 6px",
                                  borderRadius: "4px",
                                  textDecoration: "none",
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "3px",
                                }}
                              >
                                <Phone size={10} />
                                <span>{lead.phone}</span>
                              </a>
                            )}
                          </div>

                          <span
                            style={{
                              fontSize: "10.5px",
                              fontWeight: 800,
                              background: "#fef2f2",
                              color: "#dc2626",
                              padding: "2px 7px",
                              borderRadius: "6px",
                              border: "1px solid #fecaca",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                            }}
                          >
                            <Clock size={11} />
                            <span>{overdueLabel}</span>
                          </span>
                        </div>

                        {/* Row 2: Follow-up Time, Assignee & Location */}
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", fontSize: "11px", color: "#64748b" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontWeight: 600, color: "#b45309" }}>
                            <Calendar size={11} />
                            <span>Due: {formatFollowupDate(lead.next_follow_up)}</span>
                          </span>
                          <span>•</span>
                          <span>Assigned: <strong style={{ color: "#334155" }}>{lead.assigned_to_name}</strong></span>
                          {lead.district_name && (
                            <>
                              <span>•</span>
                              <span>{lead.district_name}{lead.state_name ? `, ${lead.state_name}` : ""}</span>
                            </>
                          )}
                        </div>

                        {/* Row 3: Latest Note Snippet */}
                        {lead.latest_note && (
                          <div style={{ fontSize: "11px", color: "#475569", background: "#fefce8", padding: "4px 8px", borderRadius: "4px", border: "1px solid #fef08a", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            <strong>Note:</strong> {lead.latest_note}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Card Footer */}
              <div
                style={{
                  padding: "10px 16px",
                  borderTop: "1px solid #e2e8f0",
                  background: "#f8fafc",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ fontSize: "11px", color: "#64748b" }}>
                  Showing {Math.min(5, followupData?.leadFollowups?.length || 0)} of {followupData?.leadCounts?.[leadFollowupTimeframe === '1day' ? 'oneDay' : leadFollowupTimeframe === 'today' ? 'today' : leadFollowupTimeframe === 'week' ? 'week' : 'total'] || 0} overdue
                </span>
                <Link
                  to="/leads?listScope=lead"
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#d97706",
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <span>View All Overdue Leads</span>
                  <ArrowUpRight size={13} />
                </Link>
              </div>
            </div>

            {/* 2. Overdue Ticket Follow-ups Panel */}
            <div
              className="panel"
              style={{
                background: "white",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                overflow: "hidden",
                boxShadow: "0 2px 8px rgba(15, 23, 42, 0.03)",
                display: "flex",
                flexDirection: "column",
              }}
            >
              {/* Card Header */}
              <div
                style={{
                  padding: "14px 18px",
                  borderBottom: "1px solid #e2e8f0",
                  background: "#fff5f5",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "10px",
                }}
              >
                <div>
                  <h2 style={{ fontSize: "15px", fontWeight: 800, color: "#0f172a", margin: 0, display: "flex", alignItems: "center", gap: "8px" }}>
                    <span style={{ width: "26px", height: "26px", borderRadius: "6px", background: "#ffe4e6", color: "#e11d48", display: "grid", placeItems: "center" }}>
                      <AlertCircle size={15} />
                    </span>
                    <span>Overdue Ticket Follow-ups</span>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 800,
                        background: (followupData?.ticketCounts?.total || 0) > 0 ? "#fef2f2" : "#f0fdf4",
                        color: (followupData?.ticketCounts?.total || 0) > 0 ? "#dc2626" : "#16a34a",
                        padding: "2px 8px",
                        borderRadius: "10px",
                        border: `1px solid ${(followupData?.ticketCounts?.total || 0) > 0 ? "#fecaca" : "#bbf7d0"}`,
                      }}
                    >
                      {followupData?.ticketCounts?.total || 0} Overdue
                    </span>
                  </h2>
                  <p style={{ fontSize: "11.5px", color: "#64748b", margin: "2px 0 0" }}>
                    Support tickets and issues past target follow-up timestamp
                  </p>
                </div>

                {/* Quick Timeframe Filters */}
                <div style={{ display: "flex", alignItems: "center", gap: "4px", background: "#f1f5f9", padding: "3px", borderRadius: "8px" }}>
                  {[
                    { id: "1day", label: "1+ Day", count: followupData?.ticketCounts?.oneDay },
                    { id: "today", label: "Today", count: followupData?.ticketCounts?.today },
                    { id: "week", label: "Week", count: followupData?.ticketCounts?.week },
                    { id: "all", label: "All", count: followupData?.ticketCounts?.total },
                  ].map((tab) => {
                    const isActive = ticketFollowupTimeframe === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setTicketFollowupTimeframe(tab.id)}
                        style={{
                          border: 0,
                          cursor: "pointer",
                          padding: "4px 9px",
                          borderRadius: "6px",
                          fontSize: "11px",
                          fontWeight: isActive ? 800 : 600,
                          background: isActive ? "#e11d48" : "transparent",
                          color: isActive ? "#ffffff" : "#475569",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          transition: "all 0.15s ease",
                        }}
                      >
                        <span>{tab.label}</span>
                        {typeof tab.count === "number" && (
                          <span
                            style={{
                              fontSize: "10px",
                              padding: "1px 5px",
                              borderRadius: "10px",
                              background: isActive ? "rgba(255,255,255,0.25)" : "#e2e8f0",
                              color: isActive ? "#ffffff" : "#334155",
                              fontWeight: 700,
                            }}
                          >
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Items List (Top 5) */}
              <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                {followupsLoading && !followupData ? (
                  <div style={{ textAlign: "center", padding: "28px 16px", color: "#94a3b8", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                    <LoaderCircle size={18} className="animate-spin" color="#e11d48" />
                    <span style={{ fontSize: "12px" }}>Loading overdue ticket follow-ups...</span>
                  </div>
                ) : !followupData?.ticketFollowups || followupData.ticketFollowups.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "26px 16px", background: "#f8fafc", borderRadius: "8px", border: "1px dashed #e2e8f0" }}>
                    <CheckCircle2 size={24} color="#16a34a" style={{ margin: "0 auto 6px" }} />
                    <strong style={{ fontSize: "13px", color: "#1e293b", display: "block" }}>No Overdue Ticket Follow-ups!</strong>
                    <p style={{ fontSize: "11.5px", color: "#64748b", margin: "2px 0 0" }}>All support tickets have been attended to on schedule.</p>
                  </div>
                ) : (
                  (followupData.ticketFollowups || []).slice(0, 5).map((ticket) => {
                    const overdueLabel = ticket.days_overdue > 0
                      ? `${ticket.days_overdue}d overdue`
                      : ticket.hours_overdue > 0
                      ? `${ticket.hours_overdue}h overdue`
                      : `${ticket.minutes_overdue || 0}m overdue`;

                    const priorityBg = ticket.priority === "Urgent" ? "#fff1f2" : ticket.priority === "High" ? "#fff7ed" : "#f8fafc";
                    const priorityColor = ticket.priority === "Urgent" ? "#e11d48" : ticket.priority === "High" ? "#ea580c" : "#64748b";

                    return (
                      <div
                        key={ticket.id}
                        style={{
                          border: "1px solid #fecdd3",
                          borderRadius: "8px",
                          background: "#fffafb",
                          padding: "10px 12px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "6px",
                          transition: "all 0.15s ease",
                        }}
                      >
                        {/* Row 1: Ticket #, Subject, Status & Overdue Badge */}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "6px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                            <Link
                              to={`/tickets?search=${encodeURIComponent(ticket.ticket_number || ticket.subject)}`}
                              style={{ fontSize: "12.5px", fontWeight: 800, color: "#0f172a", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "4px" }}
                              title={`View Ticket: #${ticket.ticket_number}`}
                            >
                              <span style={{ color: "#2563eb" }}>#{ticket.ticket_number}</span>
                              <span>-</span>
                              <span>{ticket.subject}</span>
                            </Link>
                            {ticket.status_name && (
                              <span
                                style={{
                                  fontSize: "10px",
                                  fontWeight: 700,
                                  padding: "1px 6px",
                                  borderRadius: "4px",
                                  background: `${ticket.status_color || '#64748b'}18`,
                                  color: ticket.status_color || '#475569',
                                  border: `1px solid ${ticket.status_color || '#cbd5e1'}40`,
                                }}
                              >
                                {ticket.status_name}
                              </span>
                            )}
                            {ticket.priority && (
                              <span
                                style={{
                                  fontSize: "10px",
                                  fontWeight: 700,
                                  padding: "1px 6px",
                                  borderRadius: "4px",
                                  background: priorityBg,
                                  color: priorityColor,
                                }}
                              >
                                {ticket.priority}
                              </span>
                            )}
                          </div>

                          <span
                            style={{
                              fontSize: "10.5px",
                              fontWeight: 800,
                              background: "#fef2f2",
                              color: "#dc2626",
                              padding: "2px 7px",
                              borderRadius: "6px",
                              border: "1px solid #fecaca",
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                            }}
                          >
                            <Clock size={11} />
                            <span>{overdueLabel}</span>
                          </span>
                        </div>

                        {/* Row 2: Follow-up Time, Client, Assignee */}
                        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", fontSize: "11px", color: "#64748b" }}>
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "4px", fontWeight: 600, color: "#be123c" }}>
                            <Calendar size={11} />
                            <span>Due: {formatFollowupDate(ticket.next_follow_up)}</span>
                          </span>
                          <span>•</span>
                          <span>Client: <strong style={{ color: "#334155" }}>{ticket.client_name || "N/A"}</strong> {ticket.client_phone ? `(${ticket.client_phone})` : ""}</span>
                          <span>•</span>
                          <span>Assigned: <strong style={{ color: "#334155" }}>{ticket.assigned_user_name || "Unassigned"}</strong></span>
                        </div>

                        {/* Row 3: Remarks Snippet */}
                        {ticket.remarks && (
                          <div style={{ fontSize: "11px", color: "#475569", background: "#f8fafc", padding: "4px 8px", borderRadius: "4px", border: "1px solid #e2e8f0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            <strong>Remarks:</strong> {ticket.remarks}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Card Footer */}
              <div
                style={{
                  padding: "10px 16px",
                  borderTop: "1px solid #e2e8f0",
                  background: "#f8fafc",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ fontSize: "11px", color: "#64748b" }}>
                  Showing {Math.min(5, followupData?.ticketFollowups?.length || 0)} of {followupData?.ticketCounts?.[ticketFollowupTimeframe === '1day' ? 'oneDay' : ticketFollowupTimeframe === 'today' ? 'today' : ticketFollowupTimeframe === 'week' ? 'week' : 'total'] || 0} overdue
                </span>
                <Link
                  to="/tickets"
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#e11d48",
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <span>View All Overdue Tickets</span>
                  <ArrowUpRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          LEAD ASSIGNMENT & PROGRESS BY ROLE (MOVED TO BOTTOM)
         ========================================================================= */}
      {isAdmin && (
        <div className="panel" style={{ marginTop: "22px", marginBottom: "22px", border: "1px solid #dbe4ef", borderRadius: "12px", overflow: "hidden", background: "#fff" }}>
          <div style={{ padding: "14px 16px", borderBottom: "1px solid #e2e8f0", background: "linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%)", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
            <div>
              <h2 style={{ margin: 0, fontSize: "15px", fontWeight: 800, color: "#0f172a", display: "flex", alignItems: "center", gap: "8px" }}>
                <Network size={16} color="#2563eb" /> Lead Assignment & Progress by Role
              </h2>
              <p style={{ margin: "3px 0 0", fontSize: "11.5px", color: "#64748b" }}>
                User worklists include leads they own and leads assigned across multi-level hierarchy roles (Circle, Division, Sub Division, Feeder, Installer & Banker).
              </p>
            </div>
            <Link to="/leads" className="secondary-button" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "5px" }}>
              View Leads <ArrowUpRight size={13} />
            </Link>
          </div>

          <div style={{ padding: "10px 14px", borderBottom: "1px solid #e2e8f0", display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
            {[{ roleCode: "all", roleName: "All Roles" }, ...roleProgressGroups].map((item) => (
              <button
                key={item.roleCode}
                type="button"
                onClick={() => setRoleProgressFilter(item.roleCode)}
                style={{ padding: "5px 9px", borderRadius: "6px", border: roleProgressFilter === item.roleCode ? "1px solid #2563eb" : "1px solid #dbe3ed", background: roleProgressFilter === item.roleCode ? "#eff6ff" : "#fff", color: roleProgressFilter === item.roleCode ? "#1d4ed8" : "#475569", fontSize: "10.5px", fontWeight: 700, cursor: "pointer" }}
              >
                {item.roleName}{item.roleCode !== "all" ? ` (${item.users.length})` : ""}
              </button>
            ))}
            <label style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: "7px", border: "1px solid #dbe3ed", borderRadius: "7px", background: "#fff", padding: "0 9px", minWidth: "220px", height: "32px" }}>
              <Search size={14} color="#94a3b8" />
              <input
                type="search"
                aria-label="Filter lead progress by user or role"
                placeholder="Filter users or roles..."
                value={roleProgressSearch}
                onChange={(event) => setRoleProgressSearch(event.target.value)}
                style={{ minWidth: 0, flex: 1, border: 0, outline: 0, background: "transparent", color: "#334155", fontSize: "11px" }}
              />
              {roleProgressSearch && (
                <button type="button" aria-label="Clear user filter" onClick={() => setRoleProgressSearch("")} style={{ border: 0, background: "transparent", color: "#64748b", cursor: "pointer", padding: 0, fontSize: "16px", lineHeight: 1 }}>×</button>
              )}
            </label>
          </div>

          {loading && !roleProgressData ? (
            <div className="table-empty" style={{ padding: "28px 16px" }}><span className="spinner" /> Loading role-wise lead progress…</div>
          ) : !roleProgressData ? (
            <div className="table-empty" style={{ padding: "24px 16px", color: "#b45309" }}>
              Could not load the role-wise lead report. <button type="button" className="secondary-button" onClick={loadData}>Retry</button>
            </div>
          ) : searchedRoleProgressGroups.length === 0 ? (
            <div className="table-empty" style={{ padding: "24px 16px" }}>{normalizedRoleProgressSearch ? "No users or roles match this filter." : "No user groups found for this role."}</div>
          ) : (
            <div className="table-wrap" style={{ maxHeight: "560px", overflow: "auto" }}>
              <table style={{ minWidth: "1120px", width: "100%" }}>
                <thead style={{ position: "sticky", top: 0, zIndex: 2, background: "#fff" }}>
                  <tr>
                    <th>User</th><th>Portfolio</th><th>Owned</th><th>Assigned</th><th>Pending Approval</th><th>Active</th><th>Converted</th><th>Closed</th><th>Lost</th><th>Workflow Progress</th>
                  </tr>
                </thead>
                <tbody>
                  {searchedRoleProgressGroups.flatMap((group) => [
                    <tr key={`role-${group.roleCode}`}>
                      <td colSpan={10} style={{ background: "#f8fafc", padding: "8px 10px", borderTop: "1px solid #e2e8f0" }}>
                        <strong style={{ color: "#1e293b", fontSize: "11.5px" }}>{group.roleName}</strong>
                        <span style={{ marginLeft: "8px", color: "#64748b", fontSize: "10.5px" }}>{group.users.length} users</span>
                      </td>
                    </tr>,
                    ...group.users.map((reportUser) => {
                      const statLink = (count, kind = "all", status = "", stepStatus = "") => (
                        <Link to={getPortfolioLeadUrl(reportUser.id, kind, status, stepStatus)} title={`View ${count} matching leads`} style={{ color: count > 0 ? "#1d4ed8" : "#94a3b8", fontWeight: 800, textDecoration: "none" }}>{count}</Link>
                      );
                      return (
                        <tr key={`user-${reportUser.id}`}>
                          <td style={{ minWidth: "175px" }}>
                            <strong style={{ display: "block", color: "#1e293b", fontSize: "11.5px" }}>{reportUser.name}</strong>
                            {reportUser.status !== "active" && <small style={{ color: "#b45309" }}>Inactive account · historical leads</small>}
                          </td>
                          <td>{statLink(reportUser.totalLeads)}</td>
                          <td>{statLink(reportUser.ownedLeads, "owner")}</td>
                          <td>{statLink(reportUser.assignedLeads, "assigned")}</td>
                          <td>{statLink(reportUser.pendingApproval, "all", "pending_approval")}</td>
                          <td>{statLink(reportUser.activeLeads, "all", "active")}</td>
                          <td>{statLink(reportUser.convertedLeads, "all", "converted")}</td>
                          <td>{statLink(reportUser.closedLeads, "all", "closed")}</td>
                          <td>{statLink(reportUser.lostLeads, "all", "lost")}</td>
                          <td style={{ minWidth: "135px" }}>
                            <Link to={getPortfolioLeadUrl(reportUser.id, "all", "", "completed")} style={{ color: "#166534", fontWeight: 800, textDecoration: "none", display: "flex", alignItems: "center", gap: "7px" }}>
                              <span>{reportUser.progressPercent}%</span>
                              <span style={{ height: "6px", flex: 1, minWidth: "35px", background: "#e2e8f0", borderRadius: "5px", overflow: "hidden" }}><i style={{ display: "block", width: `${reportUser.progressPercent}%`, height: "100%", background: "#16a34a" }} /></span>
                            </Link>
                            <small style={{ color: "#64748b" }}>{reportUser.completedStages}/{reportUser.trackedStages} stages complete</small>
                          </td>
                        </tr>
                      );
                    }),
                  ])}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* User Profile Modal (Channel Partners & Team Members) */}
      {viewingProfile && (
        <Modal
          title={`${viewingProfile.role?.name || "User"} Profile`}
          subtitle={`Complete profile information for ${viewingProfile.name || "user"}.`}
          width="880px"
          className="employee-profile-modal"
          onClose={() => setViewingProfile(null)}
        >
          {profileLoading && !viewingProfile.email && !viewingProfile.personalDetails ? (
            <div style={{ padding: "40px 20px", textAlign: "center", color: "#64748b" }}>
              <LoaderCircle size={28} className="spin" style={{ margin: "0 auto 12px", color: "#2563eb" }} />
              <p style={{ fontSize: "13px", fontWeight: 600 }}>Loading profile details for {viewingProfile.name}…</p>
            </div>
          ) : (
            <div className="employee-profile-view">
              <div className="employee-profile-hero">
                <span className="avatar-status-wrapper">
                  <span className="employee-profile-avatar">
                    {viewingProfile.name?.[0]?.toUpperCase() || "?"}
                  </span>
                  <span
                    className={`avatar-status-dot ${viewingProfile.status === "active" ? "active" : "inactive"}`}
                    style={{ width: "13px", height: "13px", bottom: "1px", right: "1px", borderWidth: "2.5px" }}
                  />
                </span>
                <div>
                  <h3>{viewingProfile.name || "Unnamed user"}</h3>
                  <p style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>{viewingProfile.role?.name || "User"}</span>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        fontWeight: 700,
                        color: viewingProfile.status === "active" ? "#059669" : "#dc2626",
                        backgroundColor: viewingProfile.status === "active" ? "#ecfdf5" : "#fef2f2",
                        padding: "1px 6px",
                        borderRadius: "4px",
                        fontSize: "10px",
                        border: `1px solid ${viewingProfile.status === "active" ? "#a7f3d0" : "#fecaca"}`,
                      }}
                    >
                      <span style={{ width: "5px", height: "5px", borderRadius: "50%", backgroundColor: viewingProfile.status === "active" ? "#10b981" : "#ef4444" }} />
                      {viewingProfile.status === "active" ? "Active" : "Inactive"}
                    </span>
                  </p>
                  <small>
                    Reports to: {viewingProfile.parent?.name ? `${viewingProfile.parent.name} (${viewingProfile.parent.roleName || ""})` : "—"}
                  </small>
                </div>
              </div>

              {/* Basic Information */}
              <section className="employee-profile-section">
                <h4>Basic Information</h4>
                <div className="employee-profile-grid">
                  <div><span>Email</span><strong>{viewingProfile.email || "—"}</strong></div>
                  <div><span>Mobile</span><strong>{viewingProfile.phone || "—"}</strong></div>
                  <div><span>Alternate Mobile</span><strong>{viewingProfile.personalDetails?.alternateMobile || viewingProfile.personalDetails?.alternate_mobile || "—"}</strong></div>
                  <div><span>Username</span><strong>{viewingProfile.username || "—"}</strong></div>
                  <div><span>Status</span><strong>{viewingProfile.status === "active" ? "Active" : "Inactive"}</strong></div>
                  <div><span>Verification</span><strong>{viewingProfile.verificationStatus ? viewingProfile.verificationStatus.replace(/_/g, " ").toUpperCase() : "Verified"}</strong></div>
                </div>
              </section>

              {/* Business Details for Stockists & Dealers */}
              {viewingProfile.businessDetails && Object.keys(viewingProfile.businessDetails).length > 0 && (
                <section className="employee-profile-section">
                  <h4>Business & Firm Details</h4>
                  <div className="employee-profile-grid">
                    <div><span>Firm Name</span><strong>{viewingProfile.businessDetails.dealerFirmName || viewingProfile.businessDetails.firmName || "—"}</strong></div>
                    <div><span>GST Number</span><strong>{viewingProfile.businessDetails.gst || "—"}</strong></div>
                    <div><span>PAN Number</span><strong>{viewingProfile.personalDetails?.pan || "—"}</strong></div>
                    <div><span>Bank Account</span><strong>{viewingProfile.businessDetails.bankAccount || viewingProfile.businessDetails.bank_account || "—"}</strong></div>
                    <div><span>IFSC Code</span><strong>{viewingProfile.businessDetails.ifscCode || viewingProfile.businessDetails.ifsc_code || "—"}</strong></div>
                    <div><span>Branch Name</span><strong>{viewingProfile.businessDetails.branchName || viewingProfile.businessDetails.branch_name || "—"}</strong></div>
                    <div><span>Credit Limit</span><strong>{viewingProfile.businessDetails.creditLimit ? `₹${viewingProfile.businessDetails.creditLimit}` : "—"}</strong></div>
                    <div><span>Payment Terms</span><strong>{viewingProfile.businessDetails.paymentTerms || "—"}</strong></div>
                  </div>
                </section>
              )}

              {/* Personal Details */}
              {viewingProfile.personalDetails && Object.keys(viewingProfile.personalDetails).length > 0 && (
                <section className="employee-profile-section">
                  <h4>Personal Details</h4>
                  <div className="employee-profile-grid">
                    <div><span>Aadhar</span><strong>{viewingProfile.personalDetails.aadhar || "—"}</strong></div>
                    <div><span>PAN</span><strong>{viewingProfile.personalDetails.pan || "—"}</strong></div>
                    <div><span>DOB</span><strong>{viewingProfile.personalDetails.dob || "—"}</strong></div>
                    <div><span>Gender</span><strong>{viewingProfile.personalDetails.gender || "—"}</strong></div>
                    <div style={{ gridColumn: "span 2" }}><span>Address</span><strong>{viewingProfile.personalDetails.address || "—"}</strong></div>
                  </div>
                </section>
              )}

              {/* Employment & Banking Details for Employees, RMs, Installers */}
              {viewingProfile.employmentDetails && Object.keys(viewingProfile.employmentDetails).length > 0 && (
                <section className="employee-profile-section">
                  <h4>Employment & Banking Details</h4>
                  <div className="employee-profile-grid">
                    <div><span>Department</span><strong>{viewingProfile.employmentDetails.department || "—"}</strong></div>
                    <div><span>Designation</span><strong>{viewingProfile.employmentDetails.designation || "—"}</strong></div>
                    <div><span>Joining Date</span><strong>{viewingProfile.employmentDetails.joiningDate || "—"}</strong></div>
                    <div><span>Salary / CTC</span><strong>{viewingProfile.employmentDetails.salaryCtc || "—"}</strong></div>
                    <div><span>Bank Account</span><strong>{viewingProfile.employmentDetails.bankAccount || "—"}</strong></div>
                    <div><span>IFSC Code</span><strong>{viewingProfile.employmentDetails.ifscCode || "—"}</strong></div>
                  </div>
                </section>
              )}
            </div>
          )}
          <footer className="employee-profile-actions">
            <button type="button" className="secondary-button" onClick={() => setViewingProfile(null)}>
              Close
            </button>
            <Link
              to={`/users?search=${encodeURIComponent(viewingProfile.phone || viewingProfile.name || "")}`}
              className="primary-button"
              style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <span>Open in User Management</span>
              <ArrowUpRight size={14} />
            </Link>
          </footer>
        </Modal>
      )}

      {/* Hierarchy Tree Modal (Showing upline & downline of specific partner/user) */}
      {viewingHierarchy && (
        <HierarchyTreeModal
          member={viewingHierarchy.member}
          subjectName={viewingHierarchy.userName}
          onClose={() => setViewingHierarchy(null)}
        />
      )}

    </section>
  );
}
