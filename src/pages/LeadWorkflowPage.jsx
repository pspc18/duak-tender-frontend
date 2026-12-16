import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  History,
  Lock,
  ShieldAlert,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  CircleDollarSign,
  ClipboardCheck,
  Copy,
  FileCheck2,
  FileText,
  GitBranch,
  IndianRupee,
  Landmark,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  UserRoundCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import LeadInformationForm from "../components/LeadInformationForm";
import DocumentStageForm from "../components/DocumentStageForm";
import QualifiedStageForm from "../components/QualifiedStageForm";
import ApplicationDocumentStageForm from "../components/ApplicationDocumentStageForm";
import BankLoanProcessStageForm from "../components/BankLoanProcessStageForm";
import PaymentStageForm from "../components/PaymentStageForm";
import DiscomStageForm from "../components/DiscomStageForm";
import InstallationStageForm from "../components/InstallationStageForm";
import ProjectCommissioningStageForm from "../components/ProjectCommissioningStageForm";
import SubsidyStageForm from "../components/SubsidyStageForm";
import DisbursedStageForm from "../components/DisbursedStageForm";
import UpdateParentModal from "../components/UpdateParentModal";
import FollowupsModal from "../components/FollowupsModal";
import ConvertClientModal from "../components/ConvertClientModal";
import LeadLostModal from "../components/LeadLostModal";
import ReactivateModal from "../components/ReactivateModal";
import HierarchyTreeModal from "../components/HierarchyTreeModal";
import LeadAssignmentHistoryModal from "../components/LeadAssignmentHistoryModal";
import WorkflowResponseModal from "../components/WorkflowResponseModal";

const icons = {
  lead: UserRoundCheck,
  document: FileText,
  qualified: ClipboardCheck,
  // Temporarily hidden stages (4, 5, 6, 7) - will reopen later
  // bank_documents: FileCheck2,
  // bank_loan_process: Landmark,
  // payment: CircleDollarSign,
  // discom: Building2,
  installation: Wrench,
  project_commissioning: Sparkles,
  subsidy: ShieldCheck,
  disbursed: CheckCircle2,
};

// Temporarily hidden workflow stages (4, 5, 6, 7) - remove from this Set to reopen later
const HIDDEN_WORKFLOW_STAGES = new Set([
  "bank_documents",     // Stage 4: Bank Documents
  "bank_loan_process",  // Stage 5: Bank Loan Process
  "payment",            // Stage 6: Payment
  "discom",             // Stage 7: Discom
]);
const labels = {
  new: "New",
  pending: "Pending",
  in_progress: "In Progress",
  completed: "Completed",
  rejected: "Rejected",
};
const statusesForStage = (stageKey) => {
  return ["pending", "in_progress", "completed", "rejected"];
};
const progressColor = (percent) => {
  if (percent <= 25) return "#dc2626";
  if (percent <= 50) return "#f97316";
  if (percent <= 75) return "#eab308";
  return "#16a34a";
};
const formatDate = (value) =>
  value
    ? new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(value))
    : "Not updated";

function StageRail({ stages, active, onSelect }) {
  return (
    <div
      className="workflow-rail"
      role="tablist"
      aria-label="Lead workflow stages"
    >
      {stages.map((stage, index) => {
        const Icon = icons[stage.key] || FileText;
        const isLocked = stage.isAllowed === false;
        return (
          <button
            key={stage.key}
            role="tab"
            aria-selected={active === stage.key}
            className={`${active === stage.key ? "active " : ""}${stage.status}${isLocked ? " locked" : ""}`}
            onClick={() => onSelect(stage.key)}
            title={isLocked ? `${stage.label} (Permission Required)` : stage.label}
          >
            <span className="workflow-step-icon">
              <Icon />
            </span>
            <span>
              <b>{stage.label}</b>
              <small>{isLocked ? "🔒 Restricted" : labels[stage.status] || stage.status}</small>
            </span>
            <i>{isLocked ? <Lock size={10} style={{ margin: 'auto' }} /> : index + 1}</i>
          </button>
        );
      })}
    </div>
  );
}

export default function LeadWorkflowPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab') || searchParams.get('stage');

  const { user } = useAuth();
  const isSuperAdmin = Boolean(
    user?.role_code === "ADMIN" ||
    user?.role?.code === "ADMIN" ||
    user?.hasGlobalScope ||
    user?.isGlobalScope ||
    (user?.role_code === "EMPLOYEE" && (user?.parent_id === 1 || user?.parentId === 1 || user?.parentRoleCode === "ADMIN" || user?.parent_role_code === "ADMIN")) ||
    (Array.isArray(user?.permissions) && (user.permissions.includes("*") || user.permissions.includes("workflow.manage_all")))
  );
  const isSupervisor =
    user?.role_code === "SUPERVISOR" ||
    user?.role?.code === "SUPERVISOR";

  const [data, setData] = useState(null);
  const [active, setActive] = useState(() => requestedTab || "lead");
  // Feeder (Supervisor) follows /permissions: read-only only for stages it has no permission for
  const userPerms = Array.isArray(user?.permissions) ? user.permissions : [];
  const isReadOnly = !isSuperAdmin && isSupervisor &&
    !(userPerms.includes(`workflow.stage.${active}`) || userPerms.includes("leads.edit"));
  const [status, setStatus] = useState("pending");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showParentModal, setShowParentModal] = useState(false);
  const [showFollowupsModal, setShowFollowupsModal] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [requestConversion, setRequestConversion] = useState(false);
  const [showLostModal, setShowLostModal] = useState(false);
  const [showReactivateModal, setShowReactivateModal] = useState(false);
  const [showHierarchyModal, setShowHierarchyModal] = useState(false);
  const [showAssignmentHistoryModal, setShowAssignmentHistoryModal] = useState(false);
  const [copiedField, setCopiedField] = useState("");
  const [responseFeedback, setResponseFeedback] = useState(null);
  const copyToClipboard = async (field, value) => {
    if (!value || value === "N/A") return;
    await navigator.clipboard.writeText(String(value));
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(""), 1500);
  };
  const load = useCallback(async (bypassCache = false) => {
    setLoading(true);
    try {
      const cacheBust = bypassCache ? `?_t=${Date.now()}` : "";
      const result = await api(`/leads/${id}/workflow${cacheBust}`);
      setData(result);
      const allStages = (Array.isArray(result?.stages) ? result.stages : []).filter(
        (x) => !HIDDEN_WORKFLOW_STAGES.has(x.key),
      );
      const visibleStages = isSuperAdmin
        ? allStages
        : allStages.filter((x) => x.isAllowed !== false);
      const paramTab = searchParams.get('tab') || searchParams.get('stage');
      if (paramTab && visibleStages.some(x => x.key === paramTab)) {
        setActive(paramTab);
      } else {
        setActive((current) =>
          visibleStages.some((x) => x.key === current)
            ? current
            : (visibleStages[0]?.key || (allStages[0]?.key || "lead")),
        );
      }
      setError("");
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id, searchParams, isSuperAdmin]);
  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (data?.lead?.name) {
      document.title = `${data.lead.name} · Lead Workflow | Duak Energy`;
    }
  }, [data?.lead?.name]);
  useEffect(() => {
    const handleMutation = (event) => {
      const detail = event.detail || {};
      const leadPath = `/leads/${id}`;
      const requestPath = String(detail.path || "");
      if (requestPath !== leadPath && !requestPath.startsWith(`${leadPath}/`)) return;
      // When PUT /leads/:id/workflow/:stageKey is fired, save() already updates state & reloads,
      // so skip calling redundant load() here to prevent race conditions.
      if (requestPath.startsWith(`${leadPath}/workflow/`) && detail.method === "PUT") return;
      setResponseFeedback(detail);
      if (detail.ok) load();
    };
    window.addEventListener("duak:api-mutation", handleMutation);
    return () => window.removeEventListener("duak:api-mutation", handleMutation);
  }, [id, load]);
  useEffect(() => {
    const handleRealtimeLeadChange = () => load();
    window.addEventListener("duak:leads-changed", handleRealtimeLeadChange);
    return () => window.removeEventListener("duak:leads-changed", handleRealtimeLeadChange);
  }, [load]);
  useEffect(() => {
    // Permission WebSocket updates refresh the auth session first and then
    // emit this event. Reloading the workflow recalculates every stage's
    // isAllowed flag without requiring navigation or a browser refresh.
    const handlePermissionRefresh = () => load();
    window.addEventListener("duak:auth-changed", handlePermissionRefresh);
    return () => window.removeEventListener("duak:auth-changed", handlePermissionRefresh);
  }, [load]);

  const isPassedStage = (stageKey, stageStatus) => {
    if (stageStatus === "completed") return true;
    if (stageKey === "payment" && stageStatus === "in_progress") return true;
    return false;
  };

  const computedStages = useMemo(() => {
    if (!data?.stages) return [];
    let isSeqUnlocked = true;
    const allComputed = data.stages
      .filter((stg) => !HIDDEN_WORKFLOW_STAGES.has(stg.key))
      .map((stg) => {
      const isPermissionDenied = stg.isAllowed === false;
      const isSequentiallyUnlocked = isSuperAdmin ? true : isSeqUnlocked;
      if (!isPassedStage(stg.key, stg.status)) {
        isSeqUnlocked = false;
      }
      return {
        ...stg,
        isSequentiallyUnlocked,
        isUnlocked: isSequentiallyUnlocked && !isPermissionDenied,
      };
    });

    if (isSuperAdmin) {
      return allComputed;
    }
    return allComputed.filter((stg) => stg.isAllowed !== false);
  }, [data?.stages, isSuperAdmin]);

  useEffect(() => {
    setSuccess("");
    setError("");
  }, [active]);

  useEffect(() => {
    if (!data) return;
    const item = computedStages.find((x) => x.key === active) || data.stages.find((x) => x.key === active);
    if (item) {
      const allowedStatuses = statusesForStage(item.key);
      setStatus(allowedStatuses.includes(item.status) ? item.status : "pending");
      setNote(item.note || "");
    }
  }, [active, data, computedStages]);
  const stage = useMemo(
    () => computedStages.find((item) => item.key === active) || data?.stages?.find((item) => item.key === active),
    [computedStages, data?.stages, active],
  );
  const stageHistory = useMemo(
    () => (data?.history || []).filter((item) => item.stage_key === active),
    [data?.history, active],
  );
  const save = async () => {
    setSaving(true);
    setError("");
    setSuccess("");
    const targetStatus = status;
    const targetNote = note;
    try {
      const result = await api(`/leads/${id}/workflow/${active}`, {
        method: "PUT",
        body: JSON.stringify({ status: targetStatus, note: targetNote }),
      });
      const updatedStatus = result?.status || targetStatus;
      setStatus(updatedStatus);
      setSuccess(result?.message || "Stage updated successfully");
      setData((prev) => {
        if (!prev || !prev.stages) return prev;
        const nextStages = prev.stages.map((s) => (s.key === active ? { ...s, status: updatedStatus, note: targetNote } : s));
        const nextCompleted = nextStages.filter((s) => s.status === "completed").length;
        const nextHistory = [
          {
            id: Date.now(),
            stage_key: active,
            stageLabel: stage?.label || active,
            old_status: stage?.status || "pending",
            new_status: updatedStatus,
            note: targetNote || null,
            changed_by_name: user?.name || "User",
            created_at: new Date().toISOString()
          },
          ...(prev.history || [])
        ];
        return {
          ...prev,
          stages: nextStages,
          history: nextHistory,
          summary: {
            ...prev.summary,
            completed: nextCompleted,
            percent: Math.round((nextCompleted / nextStages.length) * 100),
            updates: nextHistory.length
          },
        };
      });
      await load(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };
  if (loading && !data)
    return (
      <section className="page workflow-loading">
        <LoaderCircle className="spin" />
        Loading workflow…
      </section>
    );
  if (!data)
    return (
      <section className="page">
        <div className="alert error">{error || "Workflow not found"}</div>
      </section>
    );
  const nextPending = computedStages.find((item) => !isPassedStage(item.key, item.status)) || computedStages.find((item) => item.status !== "completed");
  const visibleCompletedCount = computedStages.filter((s) => s.status === "completed").length;
  const visibleTotalCount = computedStages.length;
  const visiblePercent = visibleTotalCount ? Math.round((visibleCompletedCount / visibleTotalCount) * 100) : 0;
  const Icon = (stage && icons[stage.key]) || FileText;
  const leadLocation = [
    data.lead.subDistrict,
    data.lead.city,
    data.lead.district,
    data.lead.state,
  ].filter(Boolean).join(", ") || "N/A";
  const leadCapacity = data.lead.appliedCapacity
    ? `${data.lead.appliedCapacity} kWp`
    : "N/A";
  const projectCost = data.lead.projectCost
    ? `₹ ${Number(data.lead.projectCost).toLocaleString("en-IN")}`
    : "N/A";
  const createdAt = formatDate(data.lead.createdAt);
  const actions = data.actions || {};
  const isClient = data.lead.conversionStatus === "client";
  return (
    <section className="page workflow-page">
      <div className="page-heading">
        <div className="page-heading-info">
          <p className="eyebrow">Lead management / Workflow</p>
          <div className="workflow-title-row">
            <h1>{data.lead.name}</h1>
            <button
              type="button"
              className="workflow-title-hierarchy"
              title="View hierarchy"
              aria-label={`View hierarchy for ${data.lead.name}`}
              onClick={() => setShowHierarchyModal(true)}
            >
              <GitBranch />
            </button>
            <button
              type="button"
              className="workflow-title-hierarchy"
              title="View Assignment History"
              aria-label={`View assignment history for ${data.lead.name}`}
              onClick={() => setShowAssignmentHistoryModal(true)}
              style={{ marginLeft: "4px" }}
            >
              <History />
            </button>
          </div>
          <p className="workflow-heading-meta">
            <span>#{data.lead.id}</span>
            <button type="button" className="workflow-copy-button" title="Copy lead ID" onClick={() => copyToClipboard("lead-id", data.lead.id)}>{copiedField === "lead-id" ? <Check /> : <Copy />}</button>
            <i>·</i>
            <span>{data.lead.phone}</span>
            <button type="button" className="workflow-copy-button" title="Copy mobile number" onClick={() => copyToClipboard("heading-phone", data.lead.phone)}>{copiedField === "heading-phone" ? <Check /> : <Copy />}</button>
            <i>·</i>
            <span>Owner: {data.lead.owner.name}</span>
            <button type="button" className="workflow-copy-button" title="Copy lead owner" onClick={() => copyToClipboard("owner", data.lead.owner.name)}>{copiedField === "owner" ? <Check /> : <Copy />}</button>
          </p>
        </div>
        <div className="workflow-header-actions">
          {actions.canUpdateParent && <button
            type="button"
            className="icon-button workflow-action btn-parent"
            title="Update Parent / Assign Dealer"
            onClick={() => setShowParentModal(true)}
          >
            <Users />
          </button>}
          <button
            type="button"
            className="icon-button workflow-action btn-followups"
            title="Follow-ups History & Add"
            onClick={() => setShowFollowupsModal(true)}
          >
            <CalendarCheck />
          </button>
          {(actions.canConvertDirect || actions.canRevert || actions.canRequestConversion || actions.conversionRequestPending) && <button
            type="button"
            className={`icon-button workflow-action ${isClient ? "btn-revert" : "btn-convert"}`}
            title={actions.conversionRequestPending ? "Client conversion request pending" : actions.canRequestConversion ? "Request for Make Client" : isClient ? "Revert to Lead" : "Convert to Client"}
            disabled={actions.conversionRequestPending}
            onClick={() => { setRequestConversion(Boolean(actions.canRequestConversion)); setShowConvertModal(true); }}
          >
            {isClient ? <UserMinus /> : actions.canRequestConversion || actions.conversionRequestPending ? <UserPlus /> : <UserCheck />}
          </button>}
          {actions.canReactivate ? (
            <button
              type="button"
              className="icon-button workflow-action btn-reactivate"
              title="Reactivate Lead"
              onClick={() => setShowReactivateModal(true)}
            >
              <RotateCcw />
            </button>
          ) : actions.canMarkLost ? (
            <button
              type="button"
              className="icon-button workflow-action btn-lost"
              title="Mark as Lost"
              onClick={() => setShowLostModal(true)}
            >
              <X />
            </button>
          ) : null}
          {actions.canCreateLead && <Link
            to="/leads/add"
            className="primary-button"
            title="Create New Lead"
          >
            <Plus />
            <span>NEW LEAD</span>
          </Link>}
          {/* Site Survey Report hidden for now as requested */}
          {/* <Link
            to={`/leads/${id}/survey`}
            className="secondary-button"
            title="Site Survey & Quality Audit Report"
            style={{ display: "inline-flex", alignItems: "center", gap: "6px", backgroundColor: "#f0fdf4", color: "#15803d", borderColor: "#bbf7d0", fontWeight: 600 }}
          >
            <ClipboardCheck size={16} />
            <span>Site Survey Report</span>
          </Link> */}
          <Link className="secondary-button" to="/leads" title="Back to Lead List">
            <ArrowLeft />
            <span>Lead List</span>
          </Link>
        </div>
      </div>
      <div className="panel workflow-progress-overview">
        <div className="workflow-progress-heading">
          <div>
            <span>Workflow progress</span>
            <strong>{visibleCompletedCount} of {visibleTotalCount} stages completed</strong>
          </div>
          <b>{visiblePercent}%</b>
        </div>
        <div
          className="workflow-progress-bar"
          role="progressbar"
          aria-label="Workflow completion"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={visiblePercent}
          style={{
            "--workflow-progress": `${visiblePercent}%`,
            "--workflow-progress-color": progressColor(visiblePercent),
          }}
        >
          <i />
        </div>
        <div className="workflow-progress-meta">
          <span>Current stage</span>
          <strong>{nextPending?.label || "Workflow completed"}</strong>
        </div>
        <div className="workflow-lead-summary">
          <div><Phone /><span>Phone<strong title={data.lead.phone || "N/A"}>{data.lead.phone || "N/A"}</strong></span><button type="button" className="workflow-copy-button" title="Copy mobile number" onClick={() => copyToClipboard("phone", data.lead.phone)}>{copiedField === "phone" ? <Check /> : <Copy />}</button></div>
          <div><Mail /><span>Email<strong title={data.lead.email || "N/A"}>{data.lead.email || "N/A"}</strong></span><button type="button" className="workflow-copy-button" title="Copy email" onClick={() => copyToClipboard("email", data.lead.email)} disabled={!data.lead.email}>{copiedField === "email" ? <Check /> : <Copy />}</button></div>
          <div><MapPin /><span>Location<strong title={leadLocation}>{leadLocation}</strong></span></div>
          <div><Building2 /><span>DISCOM<strong title={data.lead.discomName || "N/A"}>{data.lead.discomName || "N/A"}</strong></span></div>
          <div><Sparkles /><span>Capacity<strong title={leadCapacity}>{leadCapacity}</strong></span></div>
          <div><FileText /><span>Application No.<strong title={data.lead.applicationNumber || "N/A"}>{data.lead.applicationNumber || "N/A"}</strong></span><button type="button" className="workflow-copy-button" title="Copy application number" onClick={() => copyToClipboard("application-number", data.lead.applicationNumber)} disabled={!data.lead.applicationNumber}>{copiedField === "application-number" ? <Check /> : <Copy />}</button></div>
          <div><IndianRupee /><span>Project Cost<strong title={projectCost}>{projectCost}</strong></span></div>
          <div><CalendarCheck /><span>Created<strong title={createdAt}>{createdAt}</strong></span></div>
        </div>
      </div>
      <div className="panel workflow-panel">
        <StageRail
          stages={computedStages}
          active={active}
          onSelect={(stageKey) => {
            setActive(stageKey);
            setSearchParams(prev => {
              const next = new URLSearchParams(prev);
              next.set('tab', stageKey);
              return next;
            }, { replace: true });
          }}
        />
        <div className={`workflow-layout ${isReadOnly ? 'no-sidebar' : ''}`}>
        <article className="panel workflow-editor">
          {computedStages.length === 0 ? (
            <div className="stage-access-denied">
              <div className="access-denied-icon-wrap">
                <ShieldAlert size={28} />
              </div>
              <h3>No Stages Accessible</h3>
              <h4>You do not have permission to view or manage any workflow stages for this lead.</h4>
              <p>
                To request access, please contact an Administrator to enable stage permissions in <strong>User Management ➔ Roles & Permissions</strong>.
              </p>
            </div>
          ) : stage?.isAllowed === false ? (
            <div className="stage-access-denied">
              <div className="access-denied-icon-wrap">
                <ShieldAlert size={28} />
              </div>
              <h3>Access Restricted</h3>
              <h4>You do not have permission to view or manage the "{stage?.label}" stage.</h4>
              <p>
                Access to this stage requires the <code>workflow.stage.{stage?.key}</code> capability permission granted to your role or user account.
              </p>
              <div className="access-denied-info-box">
                <div className="info-row">
                  <span>Logged-in User:</span>
                  <strong>{user?.name} ({user?.role?.name || user?.roleCode || "User"})</strong>
                </div>
                <div className="info-row">
                  <span>Selected Stage:</span>
                  <strong>{stage?.label} (Stage {computedStages.findIndex(s => s.key === stage?.key) + 1} of {computedStages.length})</strong>
                </div>
                <div className="info-row">
                  <span>Required Permission:</span>
                  <code>workflow.stage.{stage?.key}</code>
                </div>
              </div>
              <p className="access-denied-help">
                To request access, please contact an Administrator to enable this stage in <strong>User Management ➔ Role & Permission Control</strong>.
              </p>
            </div>
          ) : active === "lead" ? (
            <LeadInformationForm leadId={id} onSaved={load} readOnly={isReadOnly} />
          ) : active === "document" ? (
            <DocumentStageForm leadId={id} readOnly={isReadOnly} />
          ) : active === "qualified" ? (
            <QualifiedStageForm leadId={id} readOnly={isReadOnly} />
          /* Temporarily commented out stages 4, 5, 6, 7 - will reopen later
          ) : active === "bank_documents" ? (
            <ApplicationDocumentStageForm leadId={id} readOnly={isReadOnly} />
          ) : active === "bank_loan_process" ? (
            <BankLoanProcessStageForm leadId={id} readOnly={isReadOnly} />
          ) : active === "payment" ? (
            <PaymentStageForm leadId={id} readOnly={isReadOnly} />
          ) : active === "discom" ? (
            <DiscomStageForm leadId={id} readOnly={isReadOnly} />
          */
          ) : active === "installation" ? (
            <InstallationStageForm leadId={id} readOnly={isReadOnly} />
          ) : active === "project_commissioning" ? (
            <ProjectCommissioningStageForm leadId={id} readOnly={isReadOnly} />
          ) : active === "subsidy" ? (
            <SubsidyStageForm leadId={id} readOnly={isReadOnly} />
          ) : active === "disbursed" ? (
            <DisbursedStageForm leadId={id} readOnly={isReadOnly} />
          ) : (
            <div className="stage-form-placeholder">
              <Icon />
              <h3>{stage?.label} Form Area</h3>
              <p>Stage-specific form fields will be added here.</p>
            </div>
          )}
        </article>
        {!isReadOnly && (
          <aside className="workflow-side-column">
            <section className="panel workflow-update-panel">
              <header>
                <div>
                  <h3>Update stage</h3>
                  <p>Set the current status and leave an internal note.</p>
                </div>
              </header>
              {!stage || stage?.isAllowed === false ? (
                <div className="workflow-side-locked-notice">
                  <Lock size={20} />
                  <strong>Stage Access Locked</strong>
                  <p>Status updates and remarks are disabled for this stage due to role permission restrictions.</p>
                </div>
              ) : (
                <div className="workflow-form">
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "12px", fontWeight: "600", color: "#334155" }}>
                    <span>Status</span>
                    <div className={`status-options status-options-${statusesForStage(stage.key).length}`}>
                      {statusesForStage(stage.key).map((option) => (
                        <button
                          type="button"
                          key={option}
                          className={`${status === option ? "selected " : ""}${option}`}
                          onClick={() => setStatus(option)}
                        >
                          <i />
                          {labels[option] || option}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label>
                    Admin message <small>Saved with this status update</small>
                    <textarea
                      rows="5"
                      maxLength="1000"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder={`Add an update for ${stage.label}…`}
                    />
                    <span>{note.length}/1000</span>
                  </label>
                  {error && <div className="alert error">{error}</div>}
                  {success && <div className="alert success">{success}</div>}
                </div>
              )}
              <footer>
                <p>
                  Will be updated by: <b>{user?.name || "User"}</b>
                </p>
                <button
                  className="primary-button"
                  disabled={
                    saving ||
                    !stage ||
                    stage?.isAllowed === false ||
                    (status === stage?.status && note === (stage?.note || ""))
                  }
                  onClick={save}
                >
                  {saving ? <LoaderCircle className="spin" /> : <Save />}
                  {saving
                    ? "Saving…"
                    : !stage || stage?.isAllowed === false
                    ? "Permission Required"
                    : "Update Status"}
                </button>
              </footer>
            </section>
            <section className="panel workflow-history">
              <header>
                <div>
                  <h3>Status History</h3>
                  <p>{stage?.label || "Stage"} status updates</p>
                </div>
                <strong>{stageHistory.length}</strong>
              </header>
              <div className="workflow-history-list">
                {!stageHistory.length ? (
                  <p className="history-empty">No status updates for {stage?.label || "this stage"} yet.</p>
                ) : (
                  stageHistory.map((item) => (
                    <article
                      key={item.id}
                      className="current"
                    >
                      <div>
                        <b>{item.stageLabel}</b>
                        <time>{formatDate(item.created_at)}</time>
                      </div>
                      <p>
                        <span className={`workflow-status ${item.old_status}`}>
                          {labels[item.old_status] || "Initial"}
                        </span>
                        <i>→</i>
                        <span className={`workflow-status ${item.new_status}`}>
                          {labels[item.new_status] || item.new_status}
                        </span>
                      </p>
                      {item.note && <blockquote>{item.note}</blockquote>}
                      <small>
                        Updated by <b>{item.changed_by_name}</b>
                      </small>
                    </article>
                  ))
                )}
              </div>
            </section>
          </aside>
        )}
        </div>
      </div>
      {showParentModal && (
        <UpdateParentModal
          lead={data.lead}
          onClose={() => setShowParentModal(false)}
          onUpdated={load}
        />
      )}
      {showFollowupsModal && (
        <FollowupsModal
          lead={data.lead}
          onClose={() => setShowFollowupsModal(false)}
          onUpdated={load}
        />
      )}
      {showConvertModal && (
        <ConvertClientModal
          lead={data.lead}
          isClient={isClient}
          requestOnly={requestConversion}
          onClose={() => setShowConvertModal(false)}
          onUpdated={load}
        />
      )}
      {showLostModal && (
        <LeadLostModal
          lead={data.lead}
          onClose={() => setShowLostModal(false)}
          onUpdated={load}
        />
      )}
      {showReactivateModal && (
        <ReactivateModal
          lead={data.lead}
          onClose={() => setShowReactivateModal(false)}
          onUpdated={load}
        />
      )}
      {showAssignmentHistoryModal && (
        <LeadAssignmentHistoryModal
          lead={data.lead}
          onClose={() => setShowAssignmentHistoryModal(false)}
        />
      )}
      {showHierarchyModal && (
        <HierarchyTreeModal
          member={{
            id: (isClient && data.lead.clientId) ? data.lead.clientId : data.lead.owner.id,
            name: (isClient && data.lead.clientId) ? data.lead.name : data.lead.owner.name,
            phone: (isClient && data.lead.clientId) ? data.lead.phone : data.lead.owner.phone,
          }}
          subjectName={(isClient && data.lead.clientId) ? data.lead.name : data.lead.owner.name}
          onClose={() => setShowHierarchyModal(false)}
        />
      )}
      <WorkflowResponseModal
        feedback={responseFeedback}
        onClose={() => setResponseFeedback(null)}
      />
    </section>
  );
}
