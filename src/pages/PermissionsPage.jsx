import { useEffect, useMemo, useState } from "react";
import {
  Shield,
  ShieldCheck,
  UserCheck,
  Search,
  Check,
  Menu,
  LayoutDashboard,
  Users,
  Target,
  Package,
  Landmark,
  LifeBuoy,
  Settings,
  TrendingUp,
  RotateCcw,
  X,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckCheck,
  FileSpreadsheet,
  AlertCircle,
  Clock,
  LoaderCircle,
} from "lucide-react";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

// Canonical definition of sidebar modules and their associated menus and action permissions
const SIDEBAR_MODULE_DEFINITIONS = [
  {
    id: "dashboard",
    title: "Dashboard & Analytics",
    icon: LayoutDashboard,
    badge: "Core",
    color: "#2563eb",
    bgColor: "#eff6ff",
    borderColor: "#bfdbfe",
    menus: [],
    permissions: [
      {
        key: "dashboard.view",
        label: "View Analytics Dashboard",
        desc: "Access high-level sales KPIs, conversion rates, pipeline health, and realization charts",
      },
    ],
  },
  {
    id: "user_management",
    title: "User Management & Network",
    icon: Users,
    badge: "Module #100",
    color: "#4f46e5",
    bgColor: "#eef2ff",
    borderColor: "#c7d2fe",
    parentMenuId: 100,
    menus: [
      { id: 101, label: "Employee Directory", route: "/users?group=employee", requiredPerm: "users.view" },
      { id: 102, label: "Circles", route: "/users?group=stockist", requiredPerm: "users.view" },
      { id: 103, label: "Divisions", route: "/users?group=dealer", requiredPerm: "users.view" },
      { id: 104, label: "Sub Divisions", route: "/users?group=rm", requiredPerm: "users.view" },
      { id: 110, label: "Feeders", route: "/users?group=supervisor", requiredPerm: "users.view" },
      { id: 105, label: "Installers", route: "/users?group=installer", requiredPerm: "users.view" },
      { id: 107, label: "Clients", route: "/users?group=client", requiredPerm: "users.view" },
      { id: 108, label: "View Team (Hierarchy Tree)", route: "/hierarchy", requiredPerm: "hierarchy.view" },
      { id: 109, label: "Roles & Permissions", route: "/permissions", requiredPerm: "permissions.manage" },
    ],
    permissions: [
      { key: "users.view", label: "View Users & Profiles", desc: "Access user directories, profile details, and downline hierarchy lists" },
      { key: "users.create", label: "Create Downline Users", desc: "Register new users, assign roles below own hierarchy rank" },
      { key: "users.update", label: "Edit & Update Users", desc: "Modify contact details, parent distributors, and profile information" },
      { key: "users.delete", label: "Deactivate Users", desc: "Suspend or deactivate user accounts in downline" },
      { key: "hierarchy.view", label: "View Hierarchy Tree", desc: "Inspect multi-tier organizational tree and parent-child linkage" },
      { key: "permissions.manage", label: "Manage Role & User Permissions", desc: "Configure role defaults and custom user permission overrides (Admin only)" },
      { key: "audit.view", label: "View System Audit Logs", desc: "Inspect sensitive user action logs and audit trail" },
    ],
  },
  {
    id: "lead_management",
    title: "Lead & Pipeline Management",
    icon: Target,
    badge: "Module #200",
    color: "#059669",
    bgColor: "#ecfdf5",
    borderColor: "#a7f3d0",
    parentMenuId: 200,
    menus: [
      { id: 201, label: "Add Lead", route: "/leads/add", requiredPerm: "leads.create" },
      { id: 202, label: "Leads for Approval", route: "/leads/approval", requiredPerm: "leads.approve" },
      { id: 203, label: "Lead List (Active Pipeline)", route: "/leads", requiredPerm: "leads.view" },
      { id: 204, label: "Lead Closure (Won / Lost)", route: "/leads/closure", requiredPerm: "leads.close" },
      { id: 205, label: "Find / Create Records (Excel Tool)", route: "/find-records", requiredPerm: "leads.view" },
      { id: 206, label: "Sync Leads with PM Portal", route: "/leads/sync-pm-portal", requiredPerm: "leads.view" },
    ],
    permissions: [
      { key: "leads.view", label: "View Visible Leads", desc: "Access leads in user's downline hierarchy, filters, and pipeline details" },
      { key: "leads.create", label: "Create Solar Leads", desc: "Add single leads, import Excel sheets, and create missing consumer records" },
      { key: "leads.approve", label: "Approve / Reject Leads", desc: "Conduct authenticity checks and approve intake leads into workflow" },
      { key: "leads.close", label: "Close Leads (Won / Lost)", desc: "Mark leads as successfully won client or declare lost with reason" },
      { key: "leads.delete", label: "Trash & Delete Leads", desc: "Move leads to trash, restore deleted leads, or permanently delete" },
    ],
  },
  {
    id: "product_management",
    title: "Product & Inventory Management",
    icon: Package,
    badge: "Module #500",
    color: "#d97706",
    bgColor: "#fffbeb",
    borderColor: "#fde68a",
    parentMenuId: 500,
    menus: [
      { id: 501, label: "Products & Accessories", route: "/products", requiredPerm: "products.view" },
      { id: 502, label: "Product Categories", route: "/products/categories", requiredPerm: "categories.view" },
      { id: 505, label: "My Stock & Inventory", route: "/my-stock", requiredPerm: "products.view" },
      { id: 503, label: "Serial Numbers Inventory", route: "/products/serials", requiredPerm: "serials.view" },
      { id: 504, label: "Track Serials (Scanner)", route: "/track-serials", requiredPerm: "products.view" },
    ],
    permissions: [
      { key: "products.view", label: "View Products & Stock", desc: "Browse solar panels, inverters, structures, kits, and warehouse stock" },
      { key: "products.create", label: "Create Products", desc: "Add new products, kits, specifications, and SKUs" },
      { key: "products.update", label: "Edit Product Details", desc: "Update pricing, warranty, capacity rating, and specs" },
      { key: "products.delete", label: "Delete Products", desc: "Remove products and accessories from catalog" },
      { key: "categories.view", label: "View Categories", desc: "Browse solar category taxonomy" },
      { key: "categories.manage", label: "Manage Categories", desc: "Create, rename, or delete product categories" },
      { key: "serials.view", label: "View Serial Numbers", desc: "Inspect barcode and serial inventory assigned or unassigned" },
      { key: "serials.inward", label: "Inward Serial Numbers", desc: "Scan and receive serialized stock from suppliers into warehouse" },
      { key: "serials.manage", label: "Manage & Assign Serials", desc: "Allocate panel/inverter serials to specific installations or dealers" },
      { key: "serials.track", label: "Track Serial Barcodes", desc: "Look up warranty, delivery status, and history of any serial number" },
    ],
  },
  {
    id: "billing_management",
    title: "Billing, Ledger & Invoicing",
    icon: Landmark,
    badge: "Module #600",
    color: "#0891b2",
    bgColor: "#ecfeff",
    borderColor: "#a5f3fc",
    menus: [
      { id: 600, label: "Billing & Ledger", route: "/billing", requiredPerm: "billing.view" },
    ],
    permissions: [
      { key: "billing.view", label: "View Invoices & Billing", desc: "Browse invoice records, payment receipts, and billing dashboard" },
      { key: "billing.create", label: "Generate & Edit Invoices", desc: "Create GST tax invoices, perform cancellations or revisions" },
      { key: "billing.payment", label: "Collect Payments & Issue Receipts", desc: "Record cash, cheque, bank transfer, or online customer payments" },
      { key: "billing.credit_note", label: "Issue Credit Notes", desc: "Issue financial credit notes for billing adjustments or returns" },
      { key: "billing.ledger", label: "Access Party Ledger & Statements", desc: "View detailed debit/credit transaction history and account balances" },
    ],
  },
  {
    id: "ticket_management",
    title: "Ticket & Service Management",
    icon: LifeBuoy,
    badge: "Module #400",
    color: "#e11d48",
    bgColor: "#fff1f2",
    borderColor: "#fecdd3",
    parentMenuId: 400,
    menus: [
      { id: 401, label: "Ticket List", route: "/tickets", requiredPerm: "tickets.view" },
    ],
    permissions: [
      { key: "tickets.view", label: "View Support Tickets", desc: "View service requests, complaints, and breakdown tickets" },
      { key: "tickets.create", label: "Raise Service Tickets", desc: "Create new tickets for inverter faults, panel repair, or query" },
      { key: "tickets.update", label: "Update Ticket Status", desc: "Add remarks, change status (open, in-progress, resolved, closed)" },
      { key: "tickets.assign", label: "Assign Tickets to Technicians", desc: "Delegate ticket resolution to specific installers or staff" },
      { key: "tickets.delete", label: "Delete Support Tickets", desc: "Remove spam or duplicate service tickets" },
    ],
  },
  {
    id: "settings",
    title: "Organization Settings",
    icon: Settings,
    badge: "Module #300",
    color: "#64748b",
    bgColor: "#f8fafc",
    borderColor: "#cbd5e1",
    parentMenuId: 300,
    menus: [
      { id: 301, label: "States We Serve", route: "/settings/states", requiredPerm: "settings.manage" },
      { id: 302, label: "Financial Settings", route: "/settings/financial", requiredPerm: "settings.manage" },
      { id: 303, label: "Web Settings", route: "/settings/web", requiredPerm: "settings.manage" },
    ],
    permissions: [
      { key: "settings.manage", label: "Manage System Settings", desc: "Configure active states, DISCOM tariffs, invoice prefixes, and branding" },
    ],
  },
  {
    id: "workflow_stages",
    title: "11-Stage Solar Lead Workflow",
    icon: TrendingUp,
    badge: "Workflow Engine",
    color: "#7c3aed",
    bgColor: "#f5f3ff",
    borderColor: "#ddd6fe",
    menus: [],
    permissions: [
      { key: "workflow.stage.lead", stageNum: 1, label: "Stage 1: Lead Information & Intake", desc: "Consumer details, electricity connection, load, coordinates, and site address" },
      { key: "workflow.stage.document", stageNum: 2, label: "Stage 2: Customer Document Verification", desc: "Aadhaar, PAN, electricity bill, selfie, bank passbook/cheque verification" },
      { key: "workflow.stage.qualified", stageNum: 3, label: "Stage 3: Qualification, Capacity & Quotation", desc: "Approved kW capacity, quotation generation, PM & CM portal update tracking" },
      { key: "workflow.stage.bank_documents", stageNum: 4, label: "Stage 4: Bank Loan Documents", desc: "Application acknowledgement, net-metering agreement, feasibility documents" },
      { key: "workflow.stage.bank_loan_process", stageNum: 5, label: "Stage 5: Bank Loan Processing & Sanctions", desc: "Bank loan sanction letter, Jan Samarth ID, loan disbursement tracking" },
      { key: "workflow.stage.payment", stageNum: 6, label: "Stage 6: Customer Payment Collections", desc: "Customer direct payment collections, receipts, and project cost realization" },
      { key: "workflow.stage.discom", stageNum: 7, label: "Stage 7: DISCOM Net-Metering Approval", desc: "DISCOM feasibility approval date, sub-division, net-meter installation order" },
      { key: "workflow.stage.installation", stageNum: 8, label: "Stage 8: Rooftop Solar Installation", desc: "Site installation execution, rooftop structure, panels, inverter mounting & photos" },
      { key: "workflow.stage.project_commissioning", stageNum: 9, label: "Stage 9: Plant Commissioning & Certificate", desc: "Grid sync, commissioning certificate generation, safety compliance check" },
      { key: "workflow.stage.subsidy", stageNum: 10, label: "Stage 10: PM & CM Subsidy Claim", desc: "Subsidy claim submission, verification, and government portal approval" },
      { key: "workflow.stage.disbursed", stageNum: 11, label: "Stage 11: Final Disbursement & Settlement", desc: "Direct benefit transfer subsidy credit and final project ledger settlement" },
    ],
  },
];

export default function PermissionsPage() {
  useEffect(() => {
    document.title = "Roles & Permissions Control | Duak Energy";
  }, []);

  const { user: currentUser } = useAuth();

  // Mode: 'role' (Role Defaults) vs 'user' (Individual Overrides)
  const [mode, setMode] = useState("role");

  // Global & Catalog Data
  const [catalog, setCatalog] = useState([]);
  const [menuCatalog, setMenuCatalog] = useState([]);
  const [allMenus, setAllMenus] = useState([]);
  const [roles, setRoles] = useState([]);
  const [userList, setUserList] = useState([]);
  const [workflowDefaults, setWorkflowDefaults] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', message: '' }

  // Filter query in permissions view
  const [permSearch, setPermSearch] = useState("");
  // Collapsed state for accordion modules
  const [collapsedModules, setCollapsedModules] = useState({});

  // --- 1. ROLE MODE STATES ---
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [rolePermissions, setRolePermissions] = useState(new Set());
  const [roleMenuIds, setRoleMenuIds] = useState(new Set());
  const [initialRolePerms, setInitialRolePerms] = useState(new Set());
  const [initialRoleMenus, setInitialRoleMenus] = useState(new Set());

  // --- 2. USER MODE STATES ---
  const [userSearch, setUserSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [selectedUserDetail, setSelectedUserDetail] = useState(null);
  const [userOverrides, setUserOverrides] = useState({}); // { [permKey]: boolean }
  const [userMenuOverrides, setUserMenuOverrides] = useState({}); // { [menuId]: boolean }
  const [initialUserOverrides, setInitialUserOverrides] = useState({});
  const [initialUserMenuOverrides, setInitialUserMenuOverrides] = useState({});

  // Loading & Animation transition state when switching role or user
  const [loadingDetail, setLoadingDetail] = useState(false);

  const handleSelectRole = (roleId) => {
    if (selectedRoleId === roleId) return;
    setLoadingDetail(true);
    setSelectedRoleId(roleId);
    setFeedback(null);
    setTimeout(() => {
      setLoadingDetail(false);
    }, 220);
  };

  const handleSelectUser = (userId) => {
    if (selectedUserId === userId) return;
    setLoadingDetail(true);
    setSelectedUserId(userId);
    setFeedback(null);
  };

  // Load Initial Catalog, Roles, and Users
  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [catRes, rolesRes, usersRes] = await Promise.all([
        api("/permissions/catalog"),
        api("/permissions/roles"),
        api("/users?pageSize=100"),
      ]);

      setCatalog(catRes.permissions || []);
      setMenuCatalog(catRes.menuCatalog || []);
      setAllMenus(catRes.allMenus || []);
      setWorkflowDefaults(catRes.workflowDefaults || {});
      setRoles(rolesRes.roles || []);
      setUserList(usersRes.items || []);

      // Select first non-admin role by default if available
      const defaultRole = rolesRes.roles?.find((r) => r.code !== "ADMIN") || rolesRes.roles?.[0];
      if (defaultRole) {
        setSelectedRoleId(defaultRole.id);
      }

      if (usersRes.items?.[0]) {
        setSelectedUserId(usersRes.items[0].id);
      }
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Failed to load permissions catalog" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadInitialData();
  }, []);

  // Load specific Role data when selected
  useEffect(() => {
    if (!selectedRoleId || mode !== "role") return;
    const role = roles.find((r) => r.id === selectedRoleId);
    if (role) {
      const pSet = new Set(role.permissions || []);
      const mSet = new Set(role.menuIds || []);
      setRolePermissions(pSet);
      setRoleMenuIds(mSet);
      setInitialRolePerms(new Set(pSet));
      setInitialRoleMenus(new Set(mSet));
      setFeedback(null);
    }
  }, [selectedRoleId, roles, mode]);

  // Load specific User data when selected
  useEffect(() => {
    if (!selectedUserId || mode !== "user") return;
    let isMounted = true;
    const loadUserDetail = async () => {
      setLoadingDetail(true);
      try {
        const res = await api(`/permissions/users/${selectedUserId}`);
        if (!isMounted) return;
        setSelectedUserDetail(res);
        const oMap = {};
        (res.overrides || []).forEach((o) => {
          oMap[o.permission_key] = Boolean(o.allowed);
        });
        const mOMap = {};
        (res.menuOverrides || []).forEach((mo) => {
          mOMap[mo.menu_id] = Boolean(mo.allowed);
        });
        setUserOverrides(oMap);
        setUserMenuOverrides(mOMap);
        setInitialUserOverrides({ ...oMap });
        setInitialUserMenuOverrides({ ...mOMap });
        setFeedback(null);
      } catch (err) {
        if (isMounted) {
          setFeedback({ type: "error", message: err.message || "Failed to load user permissions" });
        }
      } finally {
        if (isMounted) {
          setTimeout(() => {
            if (isMounted) setLoadingDetail(false);
          }, 180);
        }
      }
    };
    loadUserDetail();
    return () => {
      isMounted = false;
    };
  }, [selectedUserId, mode]);

  // Filter users in user picker
  const filteredUsers = useMemo(() => {
    const q = userSearch.toLowerCase().trim();
    if (!q) return userList;
    return userList.filter(
      (u) =>
        (u.name && u.name.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.phone && u.phone.includes(q)) ||
        (u.role?.name && u.role.name.toLowerCase().includes(q))
    );
  }, [userList, userSearch]);

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  const selectedUser = useMemo(() => {
    const fromList = userList.find((u) => u.id === selectedUserId);
    const detailUser = selectedUserDetail?.user;
    if (!fromList && !detailUser) return null;
    const roleCode = fromList?.role?.code || detailUser?.role_code || "";
    const roleName = fromList?.role?.name || detailUser?.role_name || "";
    const roleId = fromList?.role?.id || detailUser?.role_id;
    return {
      ...(fromList || {}),
      ...(detailUser || {}),
      role: {
        id: roleId,
        code: roleCode,
        name: roleName,
      },
      hasGlobalScope: Boolean(fromList?.hasGlobalScope ?? detailUser?.hasGlobalScope),
      isGlobalScope: Boolean(fromList?.isGlobalScope ?? detailUser?.isGlobalScope),
    };
  }, [userList, selectedUserId, selectedUserDetail]);

  // Check if role has unsaved changes
  const hasRoleChanges = useMemo(() => {
    if (mode !== "role") return false;
    if (rolePermissions.size !== initialRolePerms.size) return true;
    if (roleMenuIds.size !== initialRoleMenus.size) return true;
    for (const p of rolePermissions) if (!initialRolePerms.has(p)) return true;
    for (const m of roleMenuIds) if (!initialRoleMenus.has(m)) return true;
    return false;
  }, [mode, rolePermissions, roleMenuIds, initialRolePerms, initialRoleMenus]);

  // Check if user has unsaved changes
  const hasUserChanges = useMemo(() => {
    if (mode !== "user") return false;
    return (
      JSON.stringify(userOverrides) !== JSON.stringify(initialUserOverrides) ||
      JSON.stringify(userMenuOverrides) !== JSON.stringify(initialUserMenuOverrides)
    );
  }, [mode, userOverrides, userMenuOverrides, initialUserOverrides, initialUserMenuOverrides]);

  // --- SMART ROLE HANDLERS ---

  // Toggle single permission key
  const toggleRolePermission = (key) => {
    setRolePermissions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Toggle single menu with Smart Synchronization
  const toggleRoleMenu = (menuId, parentMenuId, requiredPerm) => {
    setRoleMenuIds((prevMenus) => {
      const nextMenus = new Set(prevMenus);
      const willEnable = !nextMenus.has(menuId);

      if (willEnable) {
        nextMenus.add(menuId);
        // If child menu, ensure parent menu is also enabled
        if (parentMenuId) nextMenus.add(parentMenuId);
      } else {
        nextMenus.delete(menuId);
      }
      return nextMenus;
    });

    // Auto-enable required permission when menu is enabled
    if (requiredPerm) {
      setRolePermissions((prevPerms) => {
        const nextPerms = new Set(prevPerms);
        if (!roleMenuIds.has(menuId)) {
          // It's becoming enabled
          nextPerms.add(requiredPerm);
        }
        return nextPerms;
      });
    }
  };

  // Toggle entire parent menu (cascades to all its children)
  const toggleParentMenu = (parentMenuId, childMenus) => {
    const isParentEnabled = roleMenuIds.has(parentMenuId);
    setRoleMenuIds((prev) => {
      const next = new Set(prev);
      if (isParentEnabled) {
        next.delete(parentMenuId);
        childMenus.forEach((cm) => next.delete(cm.id));
      } else {
        next.add(parentMenuId);
        childMenus.forEach((cm) => next.add(cm.id));
      }
      return next;
    });

    if (!isParentEnabled) {
      // Auto-enable child permissions
      setRolePermissions((prev) => {
        const next = new Set(prev);
        childMenus.forEach((cm) => {
          if (cm.requiredPerm) next.add(cm.requiredPerm);
        });
        return next;
      });
    }
  };

  // Select all items (menus + permissions) in a specific module
  const selectAllInModule = (moduleDef) => {
    setRoleMenuIds((prev) => {
      const next = new Set(prev);
      if (moduleDef.parentMenuId) next.add(moduleDef.parentMenuId);
      moduleDef.menus.forEach((m) => next.add(m.id));
      return next;
    });
    setRolePermissions((prev) => {
      const next = new Set(prev);
      moduleDef.permissions.forEach((p) => next.add(p.key));
      return next;
    });
  };

  // Clear all items in a specific module
  const clearModule = (moduleDef) => {
    setRoleMenuIds((prev) => {
      const next = new Set(prev);
      if (moduleDef.parentMenuId) next.delete(moduleDef.parentMenuId);
      moduleDef.menus.forEach((m) => next.delete(m.id));
      return next;
    });
    setRolePermissions((prev) => {
      const next = new Set(prev);
      moduleDef.permissions.forEach((p) => next.delete(p.key));
      return next;
    });
  };

  // Apply standard workflow defaults for currently selected role
  const handleApplyWorkflowDefaults = () => {
    if (!selectedRole) return;
    const defaults = workflowDefaults[selectedRole.code];
    if (!defaults) {
      setFeedback({ type: "error", message: `No standard workflow defaults found for role ${selectedRole.code}` });
      return;
    }

    setRolePermissions(new Set(defaults.permissions || []));
    setRoleMenuIds(new Set(defaults.menuIds || []));
    setFeedback({
      type: "success",
      message: `Standard workflow defaults loaded for "${selectedRole.name}"! Click "Save Role Defaults" to persist.`,
    });
  };

  // Revert unsaved changes for role
  const handleRevertRoleChanges = () => {
    setRolePermissions(new Set(initialRolePerms));
    setRoleMenuIds(new Set(initialRoleMenus));
    setFeedback({ type: "success", message: "Role permissions reverted to last saved state." });
  };

  // Grant all permissions across all modules
  const handleGrantAllGlobal = () => {
    const allP = new Set(catalog.map((p) => p.key));
    const allM = new Set(allMenus.map((m) => m.id));
    setRolePermissions(allP);
    setRoleMenuIds(allM);
  };

  // Clear all permissions across all modules
  const handleClearAllGlobal = () => {
    setRolePermissions(new Set());
    setRoleMenuIds(new Set());
  };

  // Save Role Permissions to Backend API
  const handleSaveRolePermissions = async () => {
    if (!selectedRoleId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        permissions: Array.from(rolePermissions),
        menuIds: Array.from(roleMenuIds),
      };
      const res = await api(`/permissions/roles/${selectedRoleId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setFeedback({ type: "success", message: res.message || "Role defaults saved successfully!" });
      setInitialRolePerms(new Set(rolePermissions));
      setInitialRoleMenus(new Set(roleMenuIds));
      setRoles((prev) =>
        prev.map((r) =>
          r.id === selectedRoleId
            ? { ...r, permissions: Array.from(rolePermissions), menuIds: Array.from(roleMenuIds) }
            : r
        )
      );
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Failed to save role permissions" });
    } finally {
      setSaving(false);
    }
  };

  // --- USER HANDLERS ---
  const getUserPermStatus = (key) => {
    if (Object.prototype.hasOwnProperty.call(userOverrides, key)) {
      return userOverrides[key] ? "allowed" : "denied";
    }
    const isRoleDefault = selectedUserDetail?.roleDefaults?.includes(key);
    return isRoleDefault ? "inherited_allow" : "inherited_deny";
  };

  const getUserMenuStatus = (menuId) => {
    if (Object.prototype.hasOwnProperty.call(userMenuOverrides, menuId)) {
      return userMenuOverrides[menuId] ? "allowed" : "denied";
    }
    const isRoleDefault = selectedUserDetail?.roleMenuDefaults?.includes(menuId);
    return isRoleDefault ? "inherited_allow" : "inherited_deny";
  };

  const toggleUserPermission = (key) => {
    const current = getUserPermStatus(key);
    setUserOverrides((prev) => {
      const next = { ...prev };
      if (current === "inherited_allow") next[key] = false;
      else if (current === "inherited_deny") next[key] = true;
      else if (current === "allowed") next[key] = false;
      else delete next[key];
      return next;
    });
  };

  const resetUserPermission = (key) => {
    setUserOverrides((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const toggleUserMenu = (menuId) => {
    const current = getUserMenuStatus(menuId);
    setUserMenuOverrides((prev) => {
      const next = { ...prev };
      if (current === "inherited_allow") next[menuId] = false;
      else if (current === "inherited_deny") next[menuId] = true;
      else if (current === "allowed") next[menuId] = false;
      else delete next[menuId];
      return next;
    });
  };

  const resetUserMenu = (menuId) => {
    setUserMenuOverrides((prev) => {
      const next = { ...prev };
      delete next[menuId];
      return next;
    });
  };

  const handleResetAllUserOverrides = () => {
    setUserOverrides({});
    setUserMenuOverrides({});
  };

  // Save User Overrides to Backend API
  const handleSaveUserPermissions = async () => {
    if (!selectedUserId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const overrides = Object.entries(userOverrides).map(([key, allowed]) => ({ key, allowed }));
      const menuOverrides = Object.entries(userMenuOverrides).map(([menuId, allowed]) => ({
        menuId: Number(menuId),
        allowed,
      }));

      const res = await api(`/permissions/users/${selectedUserId}`, {
        method: "PUT",
        body: JSON.stringify({ overrides, menuOverrides }),
      });

      setFeedback({ type: "success", message: res.message || "User permission overrides saved successfully!" });
      setInitialUserOverrides({ ...userOverrides });
      setInitialUserMenuOverrides({ ...userMenuOverrides });

      const refreshed = await api(`/permissions/users/${selectedUserId}`);
      setSelectedUserDetail(refreshed);
    } catch (err) {
      setFeedback({ type: "error", message: err.message || "Failed to save user permissions" });
    } finally {
      setSaving(false);
    }
  };

  // Filter modules and items by search query
  const searchLower = permSearch.toLowerCase().trim();
  const visibleModules = useMemo(() => {
    if (!searchLower) return SIDEBAR_MODULE_DEFINITIONS;
    return SIDEBAR_MODULE_DEFINITIONS.filter((mod) => {
      const matchTitle = mod.title.toLowerCase().includes(searchLower);
      const matchMenus = mod.menus.some((m) => m.label.toLowerCase().includes(searchLower) || m.route.toLowerCase().includes(searchLower));
      const matchPerms = mod.permissions.some((p) => p.label.toLowerCase().includes(searchLower) || p.key.toLowerCase().includes(searchLower) || p.desc.toLowerCase().includes(searchLower));
      return matchTitle || matchMenus || matchPerms;
    });
  }, [searchLower]);

  return (
    <section className="page">
      {/* Page Header */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Administration & Access Control</p>
          <h1>Role & Permission Control</h1>
          <p>
            Configure default permissions directly aligned with all <strong>Sidebar Modules</strong> and assign individual user overrides.
          </p>
        </div>

        {/* Action Buttons */}
        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          {mode === "role" && selectedRole?.code !== "ADMIN" && (
            <button
              type="button"
              className="secondary-button"
              onClick={handleApplyWorkflowDefaults}
              title="Click to load official solar workflow default permissions for this role"
              style={{
                background: "#ecfdf5",
                borderColor: "#a7f3d0",
                color: "#047857",
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                fontWeight: 700,
              }}
            >
              <Sparkles size={15} color="#059669" />
              <span>Apply Workflow Defaults</span>
            </button>
          )}

          {mode === "role" && hasRoleChanges && (
            <button
              type="button"
              className="secondary-button"
              onClick={handleRevertRoleChanges}
              title="Discard unsaved changes"
              style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}
            >
              <RotateCcw size={14} />
              <span>Revert</span>
            </button>
          )}

          {mode === "role" ? (
            <button
              type="button"
              className="primary-button"
              onClick={handleSaveRolePermissions}
              disabled={saving || !selectedRoleId || selectedRole?.code === "ADMIN"}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              {saving ? (
                <>
                  <span className="spinner" />
                  Saving…
                </>
              ) : (
                <>
                  <Check size={18} />
                  <span>Save Role Defaults</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              className="primary-button"
              onClick={handleSaveUserPermissions}
              disabled={saving || !selectedUserId}
              style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              {saving ? (
                <>
                  <span className="spinner" />
                  Saving…
                </>
              ) : (
                <>
                  <Check size={18} />
                  <span>Save User Overrides</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="stats-row">
        <div className="stat">
          <span><Shield size={20} /></span>
          <div>
            <strong>{roles.length}</strong>
            <small>System Roles</small>
          </div>
        </div>
        <div className="stat">
          <span className="green"><ShieldCheck size={20} /></span>
          <div>
            <strong>{catalog.length}</strong>
            <small>Module Permissions</small>
          </div>
        </div>
        <div className="stat">
          <span><Menu size={20} /></span>
          <div>
            <strong>{allMenus.length}</strong>
            <small>Sidebar Menus</small>
          </div>
        </div>
        <div className="stat">
          <span><UserCheck size={20} /></span>
          <div>
            <strong>{userList.length}</strong>
            <small>Active Users</small>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`alert ${feedback.type === "success" ? "success" : "error"}`}
          style={{ marginBottom: "16px", display: "flex", alignItems: "center", justifyContent: "space-between" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {feedback.type === "success" ? <CheckCheck size={16} /> : <AlertCircle size={16} />}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            style={{ background: "none", border: "none", cursor: "pointer", color: "inherit" }}
            onClick={() => setFeedback(null)}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="table-empty"><span className="spinner" /> Loading permissions catalog…</div>
      ) : (
        <div className="permission-layout">
          <style>{`
            @keyframes permSpin {
              from { transform: rotate(0deg); }
              to { transform: rotate(360deg); }
            }
            .perm-spin {
              animation: permSpin 0.75s linear infinite;
            }
            @keyframes permShimmerBar {
              0% { background-position: -200% 0; }
              100% { background-position: 200% 0; }
            }
            .perm-shimmer-bar {
              position: absolute;
              top: 0;
              left: 0;
              right: 0;
              height: 3px;
              z-index: 30;
              background: linear-gradient(90deg, #2563eb, #60a5fa, #818cf8, #2563eb);
              background-size: 200% 100%;
              animation: permShimmerBar 1.2s ease-in-out infinite;
            }
            @keyframes permFadeIn {
              0% {
                opacity: 0.55;
              }
              100% {
                opacity: 1;
              }
            }
            .perm-content-animated {
              animation: permFadeIn 0.18s ease-out forwards;
            }
            .picker-list button {
              border-left: 3px solid transparent !important;
              transition: background-color 0.15s ease, border-left-color 0.15s ease;
            }
            .picker-list button.active {
              border-left: 3px solid #2563eb !important;
              background: #eff6ff !important;
            }
          `}</style>
          {/* =========================================================================
              LEFT COLUMN: ROLE PICKER OR USER PICKER
             ========================================================================= */}
          <aside className="panel user-picker">
            {/* Segment Switcher */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "4px",
                paddingBottom: "10px",
                borderBottom: "1px solid var(--line)",
                marginBottom: "8px",
              }}
            >
              <button
                type="button"
                className={`${mode === "role" ? "primary-button" : "secondary-button"}`}
                style={{ height: "30px", padding: "0 6px", fontSize: "11px", borderRadius: "6px", gap: "4px" }}
                onClick={() => {
                  if (mode !== "role") {
                    setMode("role");
                    setFeedback(null);
                    setLoadingDetail(true);
                    setTimeout(() => setLoadingDetail(false), 220);
                  }
                }}
              >
                <Shield size={12} /> Roles ({roles.length})
              </button>
              <button
                type="button"
                className={`${mode === "user" ? "primary-button" : "secondary-button"}`}
                style={{ height: "30px", padding: "0 6px", fontSize: "11px", borderRadius: "6px", gap: "4px" }}
                onClick={() => {
                  if (mode !== "user") {
                    setMode("user");
                    setFeedback(null);
                    setLoadingDetail(true);
                    setTimeout(() => setLoadingDetail(false), 220);
                  }
                }}
              >
                <UserCheck size={12} /> Users ({userList.length})
              </button>
            </div>

            {mode === "role" ? (
              <>
                <div className="nav-label" style={{ padding: "2px 6px 6px" }}>
                  Select Role to Configure
                </div>

                <div className="picker-list">
                  {roles.map((r) => {
                    const isSelected = selectedRoleId === r.id;
                    const badgeRankClass =
                      r.rank === 0 ? "rank-0" : r.rank <= 2 ? "rank-1" : r.rank <= 3 ? "rank-3" : "rank-4";

                    return (
                      <button
                        key={r.id}
                        type="button"
                        className={isSelected ? "active" : ""}
                        onClick={() => handleSelectRole(r.id)}
                      >
                        <span className="avatar">{r.name[0]}</span>
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {r.name}
                            {isSelected && loadingDetail && (
                              <LoaderCircle size={11} className="perm-spin" style={{ color: "#2563eb" }} />
                            )}
                          </strong>
                          <small>{r.code} · Rank {r.rank}</small>
                        </span>
                        <span className={`role-badge ${badgeRankClass}`} style={{ fontSize: "9px", padding: "1px 5px" }}>
                          {r.userCount} users
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="search">
                  <Search size={16} />
                  <input
                    placeholder="Find user by name, phone…"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                  />
                </div>

                <div className="picker-list">
                  {filteredUsers.map((u) => {
                    const isSelected = selectedUserId === u.id;
                    return (
                      <button
                        key={u.id}
                        type="button"
                        className={isSelected ? "active" : ""}
                        onClick={() => handleSelectUser(u.id)}
                      >
                        <span className="avatar">{u.name?.[0] || "?"}</span>
                        <span style={{ minWidth: 0, flex: 1 }}>
                          <strong style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {u.name || "Unnamed user"}
                            {isSelected && loadingDetail && (
                              <LoaderCircle size={11} className="perm-spin" style={{ color: "#2563eb" }} />
                            )}
                          </strong>
                          <small>
                            {u.role?.name || "User"} {u.phone ? `· ${u.phone}` : ""}
                          </small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </aside>

          {/* =========================================================================
              RIGHT COLUMN: PERMISSIONS & MODULES ACCORDION PANEL
             ========================================================================= */}
          <div className="panel permission-panel" style={{ position: "relative", overflow: "hidden" }}>
            {/* Top Loading Shimmer Bar */}
            {loadingDetail && <div className="perm-shimmer-bar" />}

            <div
              key={mode === "role" ? `role-${selectedRoleId}` : `user-${selectedUserId}`}
              className="perm-content-animated"
              style={{
                transition: "opacity 0.18s ease",
                opacity: loadingDetail ? 0.65 : 1,
              }}
            >
              {/* Header */}
              {mode === "role" ? (
                <div className="permission-title">
                  <ShieldCheck size={28} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <h2>{selectedRole?.name || "Role"}</h2>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          background: "#eff6ff",
                          color: "#2563eb",
                          padding: "2px 8px",
                          borderRadius: "10px",
                          border: "1px solid #bfdbfe",
                        }}
                      >
                        {selectedRole?.code} (Rank {selectedRole?.rank})
                      </span>
                      {loadingDetail && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            fontSize: "11px",
                            fontWeight: 600,
                            color: "#2563eb",
                            background: "#eff6ff",
                            border: "1px solid #bfdbfe",
                            borderRadius: "12px",
                            padding: "2px 8px",
                            lineHeight: "14px",
                            whiteSpace: "nowrap",
                            flexShrink: 0,
                          }}
                        >
                          <LoaderCircle size={11} className="perm-spin" style={{ flexShrink: 0 }} /> Updating view…
                        </span>
                      )}
                      {hasRoleChanges && (
                        <span
                          style={{
                            fontSize: "10.5px",
                            fontWeight: 700,
                            background: "#fff7ed",
                            color: "#c2410c",
                            padding: "2px 6px",
                            borderRadius: "4px",
                            border: "1px solid #ffedd5",
                          }}
                        >
                          Unsaved Changes
                        </span>
                      )}
                    </div>
                    <p>
                      Default permissions & sidebar menus inherited by all {selectedRole?.userCount || 0} users in this role.
                    </p>
                  </div>

                  {selectedRole?.code !== "ADMIN" && (
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={handleGrantAllGlobal}
                        style={{ padding: "5px 10px", fontSize: "11px" }}
                      >
                        Grant All
                      </button>
                      <button
                        type="button"
                        className="secondary-button"
                        onClick={handleClearAllGlobal}
                        style={{ padding: "5px 10px", fontSize: "11px" }}
                      >
                        Clear All
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="permission-title">
                  <UserCheck size={28} />
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <h2>{selectedUserDetail?.user?.name || "User"}</h2>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          background: "#eff6ff",
                          color: "#2563eb",
                          padding: "2px 8px",
                          borderRadius: "10px",
                          border: "1px solid #bfdbfe",
                        }}
                      >
                        {selectedUserDetail?.user?.role_name}
                      </span>
                      {loadingDetail && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            fontSize: "11px",
                            fontWeight: 600,
                            color: "#2563eb",
                            background: "#eff6ff",
                            border: "1px solid #bfdbfe",
                            borderRadius: "12px",
                            padding: "2px 8px",
                            lineHeight: "14px",
                            whiteSpace: "nowrap",
                            flexShrink: 0,
                          }}
                        >
                          <LoaderCircle size={11} className="perm-spin" style={{ flexShrink: 0 }} /> Loading user permissions…
                        </span>
                      )}
                    </div>
                    <p>
                      {selectedUserDetail?.user?.role_name} defaults with individual user account overrides.
                    </p>
                  </div>
                  <div>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleResetAllUserOverrides}
                      style={{ padding: "5px 10px", fontSize: "11px" }}
                    >
                      Reset All to Defaults
                    </button>
                  </div>
                </div>
              )}

            {/* Quick Filter / Search Bar */}
            <div
              style={{
                marginTop: "16px",
                marginBottom: "12px",
                display: "flex",
                alignItems: "center",
                gap: "10px",
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "8px",
                padding: "8px 12px",
              }}
            >
              <Search size={16} color="#64748b" />
              <input
                type="text"
                placeholder="Quick search permissions or menus (e.g. approve, invoice, bank, serial, delete)..."
                value={permSearch}
                onChange={(e) => setPermSearch(e.target.value)}
                style={{
                  border: "none",
                  background: "transparent",
                  outline: "none",
                  fontSize: "12px",
                  width: "100%",
                  color: "#0f172a",
                }}
              />
              {permSearch && (
                <button
                  type="button"
                  onClick={() => setPermSearch("")}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#64748b" }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Modules List Aligned Directly with Sidebar */}
            <div style={{ display: "flex", flexDirection: "column", gap: "16px", marginTop: "14px" }}>
              {visibleModules.map((mod) => {
                const ModuleIcon = mod.icon;
                const isCollapsed = Boolean(collapsedModules[mod.id]);

                // Count active menus & permissions in this module
                const totalItems = mod.menus.length + mod.permissions.length;
                let activeCount = 0;

                if (mode === "role") {
                  const activeMenus = mod.menus.filter((m) => roleMenuIds.has(m.id) || selectedRole?.code === "ADMIN").length;
                  const activePerms = mod.permissions.filter((p) => rolePermissions.has(p.key) || selectedRole?.code === "ADMIN").length;
                  activeCount = activeMenus + activePerms;
                } else {
                  const activeMenus = mod.menus.filter((m) => {
                    const st = getUserMenuStatus(m.id);
                    return st === "allowed" || st === "inherited_allow";
                  }).length;
                  const activePerms = mod.permissions.filter((p) => {
                    const st = getUserPermStatus(p.key);
                    return st === "allowed" || st === "inherited_allow";
                  }).length;
                  activeCount = activeMenus + activePerms;
                }

                const allEnabled = activeCount === totalItems && totalItems > 0;

                return (
                  <section
                    key={mod.id}
                    style={{
                      border: "1px solid #e2e8f0",
                      borderRadius: "10px",
                      overflow: "hidden",
                      background: "#ffffff",
                      boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
                    }}
                  >
                    {/* Module Header Bar */}
                    <div
                      style={{
                        background: mod.bgColor,
                        borderBottom: isCollapsed ? "none" : `1px solid ${mod.borderColor}`,
                        padding: "10px 14px",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "8px",
                      }}
                    >
                      <div
                        style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", flex: 1 }}
                        onClick={() =>
                          setCollapsedModules((prev) => ({
                            ...prev,
                            [mod.id]: !isCollapsed,
                          }))
                        }
                      >
                        <div
                          style={{
                            width: "28px",
                            height: "28px",
                            borderRadius: "6px",
                            background: "white",
                            color: mod.color,
                            display: "grid",
                            placeItems: "center",
                            border: `1px solid ${mod.borderColor}`,
                          }}
                        >
                          <ModuleIcon size={15} />
                        </div>
                        <div>
                          <div style={{ fontSize: "13px", fontWeight: 800, color: "#0f172a", display: "flex", alignItems: "center", gap: "6px" }}>
                            <span>{mod.title}</span>
                            <span
                              style={{
                                fontSize: "10px",
                                fontWeight: 700,
                                background: "rgba(255,255,255,0.8)",
                                color: mod.color,
                                padding: "1px 6px",
                                borderRadius: "4px",
                                border: `1px solid ${mod.borderColor}`,
                              }}
                            >
                              {mod.badge}
                            </span>
                          </div>
                          <div style={{ fontSize: "11px", color: "#64748b" }}>
                            {activeCount} of {totalItems} items enabled
                          </div>
                        </div>
                      </div>

                      {/* Header Controls */}
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        {mode === "role" && selectedRole?.code !== "ADMIN" && (
                          <>
                            <button
                              type="button"
                              onClick={() => (allEnabled ? clearModule(mod) : selectAllInModule(mod))}
                              style={{
                                fontSize: "11px",
                                fontWeight: 700,
                                color: mod.color,
                                background: "white",
                                border: `1px solid ${mod.borderColor}`,
                                padding: "3px 8px",
                                borderRadius: "5px",
                                cursor: "pointer",
                              }}
                            >
                              {allEnabled ? "Clear Module" : "Enable All"}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setCollapsedModules((prev) => ({
                              ...prev,
                              [mod.id]: !isCollapsed,
                            }))
                          }
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            color: "#64748b",
                            display: "grid",
                            placeItems: "center",
                          }}
                        >
                          {isCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                        </button>
                      </div>
                    </div>

                    {/* Module Body Content */}
                    {!isCollapsed && (
                      <div style={{ padding: "10px 14px", display: "flex", flexDirection: "column", gap: "12px" }}>
                        {/* 1. Sidebar Menu Sub-Items (If applicable) */}
                        {mod.menus.length > 0 && (
                          <div style={{ background: "#f8fafc", padding: "10px 12px", borderRadius: "8px", border: "1px solid #e2e8f0" }}>
                            <div style={{ fontSize: "10.5px", fontWeight: 800, color: "#475569", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "8px", display: "flex", alignItems: "center", gap: "5px" }}>
                              <Menu size={12} color="#64748b" />
                              <span>Sidebar Submenus Visibility</span>
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                              {mod.menus.map((menuItem) => {
                                if ([205, 206].includes(menuItem.id)) {
                                  if (mode === "role" && !["ADMIN", "EMPLOYEE"].includes(selectedRole?.code)) {
                                    return null;
                                  }
                                  if (mode === "user" && selectedUser?.role?.code !== "ADMIN" && !(selectedUser?.role?.code === "EMPLOYEE" && (selectedUser?.hasGlobalScope || selectedUser?.isGlobalScope))) {
                                    return null;
                                  }
                                }
                                if (mode === "role") {
                                  const isChecked = roleMenuIds.has(menuItem.id) || selectedRole?.code === "ADMIN";
                                  const isDisabled = selectedRole?.code === "ADMIN";

                                  return (
                                    <div
                                      key={menuItem.id}
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        padding: "6px 8px",
                                        background: "white",
                                        borderRadius: "6px",
                                        border: "1px solid #edf2f7",
                                      }}
                                    >
                                      <div>
                                        <strong style={{ fontSize: "12px", color: "#1e293b", display: "block" }}>{menuItem.label}</strong>
                                        <small style={{ fontSize: "10px", color: "#64748b" }}>
                                          Route: <code>{menuItem.route}</code> · Menu #{menuItem.id}
                                        </small>
                                      </div>

                                      <div className="permission-control">
                                        <span style={{ fontSize: "10.5px", fontWeight: 600 }}>{isChecked ? "Visible" : "Hidden"}</span>
                                        <button
                                          type="button"
                                          className={`switch ${isChecked ? "on" : ""}`}
                                          onClick={() => !isDisabled && toggleRoleMenu(menuItem.id, mod.parentMenuId, menuItem.requiredPerm)}
                                          disabled={isDisabled}
                                          aria-label={`Toggle menu ${menuItem.label}`}
                                        >
                                          <i />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                } else {
                                  const status = getUserMenuStatus(menuItem.id);
                                  const isOverride = Object.prototype.hasOwnProperty.call(userMenuOverrides, menuItem.id);
                                  const isAllowed = status === "allowed" || status === "inherited_allow";

                                  return (
                                    <div
                                      key={menuItem.id}
                                      style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        padding: "6px 8px",
                                        background: "white",
                                        borderRadius: "6px",
                                        border: "1px solid #edf2f7",
                                      }}
                                    >
                                      <div>
                                        <strong style={{ fontSize: "12px", color: "#1e293b", display: "block" }}>{menuItem.label}</strong>
                                        <small style={{ fontSize: "10px", color: "#64748b" }}>
                                          Route: <code>{menuItem.route}</code> · Menu #{menuItem.id}
                                        </small>
                                      </div>

                                      <div className="permission-control">
                                        <span style={{ fontSize: "10px" }}>
                                          {isOverride ? (userMenuOverrides[menuItem.id] ? "Custom Allowed" : "Custom Denied") : "Role default"}
                                        </span>
                                        {isOverride && (
                                          <button className="reset-link" onClick={() => resetUserMenu(menuItem.id)}>
                                            Reset
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          className={`switch ${isAllowed ? "on" : ""}`}
                                          onClick={() => toggleUserMenu(menuItem.id)}
                                          aria-label={`Toggle menu ${menuItem.label}`}
                                        >
                                          <i />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                }
                              })}
                            </div>
                          </div>
                        )}

                        {/* 2. Action / Capability Permissions */}
                        <div>
                          <div style={{ fontSize: "10.5px", fontWeight: 800, color: "#475569", textTransform: "uppercase", letterSpacing: "0.5px", marginBottom: "6px", display: "flex", alignItems: "center", gap: "5px" }}>
                            <ShieldCheck size={12} color="#64748b" />
                            <span>Action & Capability Permissions</span>
                          </div>

                          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                            {mod.permissions.map((p) => {
                              if (mode === "role") {
                                const isChecked = rolePermissions.has(p.key) || selectedRole?.code === "ADMIN";
                                const isDisabled = selectedRole?.code === "ADMIN";

                                return (
                                  <div
                                    key={p.key}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      padding: "8px 10px",
                                      background: isChecked ? "#f0fdf4" : "#ffffff",
                                      borderRadius: "6px",
                                      border: isChecked ? "1px solid #bbf7d0" : "1px solid #f1f5f9",
                                      transition: "all 0.15s ease",
                                    }}
                                  >
                                    <div>
                                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                        {p.stageNum && (
                                          <span
                                            style={{
                                              fontSize: "9.5px",
                                              fontWeight: 800,
                                              background: "#7c3aed",
                                              color: "white",
                                              padding: "1px 5px",
                                              borderRadius: "4px",
                                            }}
                                          >
                                            Stage {p.stageNum}
                                          </span>
                                        )}
                                        <strong style={{ fontSize: "12.5px", color: "#0f172a" }}>{p.label}</strong>
                                      </div>
                                      <small style={{ fontSize: "11px", color: "#64748b", display: "block", marginTop: "2px" }}>
                                        {p.desc} · <code>{p.key}</code>
                                      </small>
                                    </div>

                                    <div className="permission-control">
                                      <span style={{ fontSize: "11px", fontWeight: 700, color: isChecked ? "#15803d" : "#94a3b8" }}>
                                        {isChecked ? "Allowed" : "Disabled"}
                                      </span>
                                      <button
                                        type="button"
                                        className={`switch ${isChecked ? "on" : ""}`}
                                        onClick={() => !isDisabled && toggleRolePermission(p.key)}
                                        disabled={isDisabled}
                                        aria-label={`Toggle ${p.key}`}
                                      >
                                        <i />
                                      </button>
                                    </div>
                                  </div>
                                );
                              } else {
                                const status = getUserPermStatus(p.key);
                                const isOverride = Object.prototype.hasOwnProperty.call(userOverrides, p.key);
                                const isAllowed = status === "allowed" || status === "inherited_allow";

                                return (
                                  <div
                                    key={p.key}
                                    style={{
                                      display: "flex",
                                      alignItems: "center",
                                      justifyContent: "space-between",
                                      padding: "8px 10px",
                                      background: isAllowed ? "#f0fdf4" : "#ffffff",
                                      borderRadius: "6px",
                                      border: isAllowed ? "1px solid #bbf7d0" : "1px solid #f1f5f9",
                                      transition: "all 0.15s ease",
                                    }}
                                  >
                                    <div>
                                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                        {p.stageNum && (
                                          <span
                                            style={{
                                              fontSize: "9.5px",
                                              fontWeight: 800,
                                              background: "#7c3aed",
                                              color: "white",
                                              padding: "1px 5px",
                                              borderRadius: "4px",
                                            }}
                                          >
                                            Stage {p.stageNum}
                                          </span>
                                        )}
                                        <strong style={{ fontSize: "12.5px", color: "#0f172a" }}>{p.label}</strong>
                                      </div>
                                      <small style={{ fontSize: "11px", color: "#64748b", display: "block", marginTop: "2px" }}>
                                        {p.desc} · <code>{p.key}</code>
                                      </small>
                                    </div>

                                    <div className="permission-control">
                                      <span style={{ fontSize: "10.5px" }}>
                                        {isOverride ? (userOverrides[p.key] ? "Custom Allowed" : "Custom Denied") : "Role default"}
                                      </span>
                                      {isOverride && (
                                        <button className="reset-link" onClick={() => resetUserPermission(p.key)}>
                                          Reset
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        className={`switch ${isAllowed ? "on" : ""}`}
                                        onClick={() => toggleUserPermission(p.key)}
                                        aria-label={`Toggle ${p.key}`}
                                      >
                                        <i />
                                      </button>
                                    </div>
                                  </div>
                                );
                              }
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
