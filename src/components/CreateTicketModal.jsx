import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  Building,
  Check,
  ChevronDown,
  Clock,
  FileText,
  Headphones,
  Image as ImageIcon,
  LoaderCircle,
  MapPin,
  Paperclip,
  Phone,
  PlusCircle,
  Search,
  Send,
  Trash2,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { api } from "../api/client";
import Modal from "./Modal";
import { fromDateTimeLocalToUtcIso } from "../utils/dateTime";
import { compressImageUnderLimit, isImageFile, MAX_UPLOAD_IMAGE_BYTES } from "../utils/fileCompression";

const priorityOptions = [
  {
    value: "Low",
    label: "Low",
    activeBg: "#ecfdf5",
    activeColor: "#065f46",
    activeBorder: "#059669",
    inactiveBg: "#ffffff",
    inactiveColor: "#047857",
    inactiveBorder: "#a7f3d0",
  },
  {
    value: "Medium",
    label: "Medium",
    activeBg: "#fffbeb",
    activeColor: "#92400e",
    activeBorder: "#d97706",
    inactiveBg: "#ffffff",
    inactiveColor: "#b45309",
    inactiveBorder: "#fde68a",
  },
  {
    value: "High",
    label: "High",
    activeBg: "#fef2f2",
    activeColor: "#991b1b",
    activeBorder: "#dc2626",
    inactiveBg: "#ffffff",
    inactiveColor: "#b91c1c",
    inactiveBorder: "#fecaca",
  },
  {
    value: "Urgent",
    label: "Urgent",
    activeBg: "#991b1b",
    activeColor: "#ffffff",
    activeBorder: "#7f1d1d",
    inactiveBg: "#fff1f2",
    inactiveColor: "#9f1239",
    inactiveBorder: "#fecdd3",
  },
];

export default function CreateTicketModal({ meta = {}, onClose, onCreated }) {
  const [clientSearch, setClientSearch] = useState("");
  const [clientResults, setClientResults] = useState([]);
  const [searchingClients, setSearchingClients] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [showClientDropdown, setShowClientDropdown] = useState(false);

  const [form, setForm] = useState({
    subject: "",
    category: "",
    subCategory: "",
    priority: "Medium",
    assignedTo: "",
    stateId: "",
    districtId: "",
    nextFollowUp: "",
    description: "",
  });

  const [attachmentFile, setAttachmentFile] = useState(null); // File object
  const [attachedFile, setAttachedFile] = useState(null); // { name, size, type, isPdf }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const searchDebounceRef = useRef(null);
  const dropdownRef = useRef(null);
  const fileInputRef = useRef(null);

  // Close customer dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowClientDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Search clients
  useEffect(() => {
    if (!clientSearch.trim()) {
      setClientResults([]);
      return;
    }
    clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(async () => {
      setSearchingClients(true);
      try {
        const res = await api(`/tickets/clients?search=${encodeURIComponent(clientSearch.trim())}&limit=20`);
        setClientResults(res.clients || []);
        setShowClientDropdown(true);
      } catch (err) {
        console.error("Failed to search clients", err);
      } finally {
        setSearchingClients(false);
      }
    }, 250);

    return () => clearTimeout(searchDebounceRef.current);
  }, [clientSearch]);

  // Handle client selection
  const handleSelectClient = (client) => {
    setSelectedClient(client);
    setShowClientDropdown(false);
    setClientSearch("");
    setForm((prev) => ({
      ...prev,
      stateId: client.stateId || prev.stateId,
      districtId: client.districtId || prev.districtId,
    }));
  };

  const handleClearClient = () => {
    setSelectedClient(null);
    setClientSearch("");
  };

  // Filter districts based on selected state
  const availableDistricts = useMemo(() => {
    if (!form.stateId) return meta.districts || [];
    return (meta.districts || []).filter(
      (d) => String(d.state_id) === String(form.stateId)
    );
  }, [form.stateId, meta.districts]);

  // Categories and Subcategories
  const categories = meta.categories || [];
  const selectedCategoryObj = categories.find((c) => c.category === form.category);
  const subCategories = selectedCategoryObj?.subCategories || [];

  // File selection handler
  const handleFileChange = async (e) => {
    const rawFile = e.target.files?.[0];
    if (!rawFile) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'application/pdf'];
    if (rawFile.type && !allowedTypes.includes(rawFile.type.toLowerCase())) {
      setError("Only PDF, JPG, PNG or WEBP documents are allowed");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const isImg = isImageFile(rawFile);
    const file = isImg ? await compressImageUnderLimit(rawFile, MAX_UPLOAD_IMAGE_BYTES) : rawFile;
    if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
      setError("File size must be under 2MB limit");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setError("");
    setAttachmentFile(file);
    setAttachedFile({
      name: file.name,
      size: file.size < 1024 * 1024
        ? `${(file.size / 1024).toFixed(1)} KB`
        : `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      isPdf: file.type?.toLowerCase().includes('pdf') || file.name?.toLowerCase().endsWith('.pdf'),
    });
  };

  const removeAttachment = () => {
    setAttachmentFile(null);
    setAttachedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Submit Handler using multipart/form-data
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.subject.trim()) {
      return setError("Please enter a ticket subject/title");
    }

    setSaving(true);
    setError("");

    try {
      const body = new FormData();
      body.append("subject", form.subject.trim());
      if (selectedClient?.id) body.append("clientId", String(selectedClient.id));
      if (form.category) body.append("category", form.category);
      if (form.subCategory) body.append("subCategory", form.subCategory);
      body.append("priority", form.priority || "Medium");
      if (form.assignedTo) body.append("assignedTo", String(form.assignedTo));
      if (form.stateId) body.append("roleStateId", String(form.stateId));
      if (form.districtId) body.append("roleDistrictId", String(form.districtId));
      if (form.nextFollowUp) body.append("nextFollowUp", fromDateTimeLocalToUtcIso(form.nextFollowUp));
      if (form.description.trim()) body.append("description", form.description.trim());
      if (attachmentFile) {
        body.append("file", attachmentFile);
      }

      const res = await api("/tickets", {
        method: "POST",
        body,
      });

      setSuccessMsg(res.message || "Ticket created successfully");
      setTimeout(() => {
        onCreated?.(res.ticket);
        onClose();
      }, 500);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Raise Support Ticket"
      subtitle="Customer Support – Create a ticket on behalf of a customer"
      onClose={() => !saving && onClose()}
    >
      <form className="modal-body" onSubmit={handleSubmit} style={{ maxWidth: "720px", width: "100%" }}>
        {error && (
          <div className="alert error" style={{ marginBottom: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="alert success" style={{ marginBottom: "12px", display: "flex", alignItems: "center", gap: "6px" }}>
            <Check size={15} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* 1. Customer Selection */}
        <div style={{
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: "6px",
          padding: "12px",
          marginBottom: "14px",
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <label style={{ margin: 0, fontWeight: 700, fontSize: "11px", color: "#1e293b", display: "flex", alignItems: "center", gap: "5px" }}>
              <User size={13} style={{ color: "#0e62ab" }} />
              Customer / Client Selection
            </label>
            {selectedClient && (
              <button
                type="button"
                onClick={handleClearClient}
                style={{
                  background: "none",
                  border: "none",
                  color: "#dc2626",
                  fontSize: "10px",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  fontWeight: 600,
                }}
              >
                <X size={12} /> Change Customer
              </button>
            )}
          </div>

          {!selectedClient ? (
            <div style={{ position: "relative" }} ref={dropdownRef}>
              <div className="search" style={{ width: "100%", height: "34px" }}>
                <Search size={14} />
                <input
                  type="text"
                  placeholder="Search customer by name, mobile number, or consumer no…"
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  onFocus={() => {
                    if (clientResults.length > 0) setShowClientDropdown(true);
                  }}
                  style={{ fontSize: "11px" }}
                />
                {searchingClients && <LoaderCircle size={14} className="spin" style={{ marginRight: "8px" }} />}
              </div>

              {showClientDropdown && clientResults.length > 0 && (
                <div style={{
                  position: "absolute",
                  top: "100%",
                  left: 0,
                  right: 0,
                  background: "#ffffff",
                  border: "1px solid #cbd5e1",
                  borderRadius: "4px",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.12)",
                  maxHeight: "220px",
                  overflowY: "auto",
                  zIndex: 100,
                  marginTop: "3px",
                }}>
                  {clientResults.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => handleSelectClient(c)}
                      style={{
                        padding: "8px 12px",
                        borderBottom: "1px solid #f1f5f9",
                        cursor: "pointer",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "10.5px",
                        transition: "background 0.15s",
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.background = "#f0f9ff")}
                      onMouseLeave={(e) => (e.currentTarget.style.background = "#ffffff")}
                    >
                      <div>
                        <strong style={{ color: "#0e62ab", display: "block" }}>{c.name}</strong>
                        <span style={{ color: "#64748b", fontSize: "9px" }}>
                          <Phone size={10} style={{ display: "inline", verticalAlign: "middle", marginRight: "3px" }} />
                          {c.phone || "No phone"}
                          {c.consumerNo && ` · Consumer: ${c.consumerNo}`}
                          {c.applicationNumber && ` · App: ${c.applicationNumber}`}
                        </span>
                      </div>
                      <div style={{ textAlign: "right", fontSize: "9px", color: "#64748b" }}>
                        {c.stateName ? `${c.stateName}${c.districtName ? ` · ${c.districtName}` : ""}` : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {clientSearch.trim().length > 1 && !searchingClients && clientResults.length === 0 && (
                <div style={{
                  padding: "8px 12px",
                  background: "#fff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "4px",
                  marginTop: "3px",
                  fontSize: "10px",
                  color: "#94a3b8",
                  fontStyle: "italic",
                }}>
                  No matching customers found. You can still raise a general ticket or search by mobile number.
                </div>
              )}
            </div>
          ) : (
            <div style={{
              background: "#ffffff",
              border: "1px solid #bfdbfe",
              borderRadius: "4px",
              padding: "10px 12px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "10px",
            }}>
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{
                    background: "#0e62ab",
                    color: "#fff",
                    fontSize: "8.5px",
                    fontWeight: 700,
                    padding: "2px 5px",
                    borderRadius: "2px",
                  }}>
                    CUSTOMER
                  </span>
                  <strong style={{ color: "#0f172a", fontSize: "12px" }}>{selectedClient.name}</strong>
                  <span style={{ color: "#475569", fontSize: "10.5px", fontWeight: 600 }}>
                    ({selectedClient.phone})
                  </span>
                </div>
                <div style={{ fontSize: "9.5px", color: "#64748b", marginTop: "3px", display: "flex", gap: "10px" }}>
                  {selectedClient.consumerNo && <span>Consumer: <b>{selectedClient.consumerNo}</b></span>}
                  {selectedClient.applicationNumber && <span>Application: <b>{selectedClient.applicationNumber}</b></span>}
                  {selectedClient.stateName && (
                    <span>Location: <b>{selectedClient.stateName}{selectedClient.districtName ? `, ${selectedClient.districtName}` : ""}</b></span>
                  )}
                </div>
              </div>
              <Check size={18} style={{ color: "#16a34a", flexShrink: 0 }} />
            </div>
          )}
        </div>

        {/* 2. Ticket Core Fields */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "10px", marginBottom: "12px" }}>
          <label style={{ display: "grid", gap: "3px" }}>
            <span style={{ fontWeight: 600, fontSize: "10.5px" }}>
              Ticket Subject / Issue Title <span style={{ color: "#dc2626" }}>*</span>
            </span>
            <input
              type="text"
              required
              placeholder="e.g. Inverter displaying error code E04, Net meter installation delay, Subsidy query…"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              style={{ fontSize: "11px", height: "34px" }}
            />
          </label>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" }}>
          <label style={{ display: "grid", gap: "3px" }}>
            <span style={{ fontWeight: 600, fontSize: "10.5px" }}>Category</span>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value, subCategory: "" })}
              style={{ fontSize: "11px", height: "34px" }}
            >
              <option value="">Select Issue Category</option>
              {categories.map((cat) => (
                <option key={cat.category} value={cat.category}>
                  {cat.category}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: "3px" }}>
            <span style={{ fontWeight: 600, fontSize: "10.5px" }}>Sub-Category</span>
            {subCategories.length > 0 ? (
              <select
                value={form.subCategory}
                onChange={(e) => setForm({ ...form, subCategory: e.target.value })}
                style={{ fontSize: "11px", height: "34px" }}
              >
                <option value="">Select Sub-Category</option>
                {subCategories.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                placeholder="Specific issue / subcategory"
                value={form.subCategory}
                onChange={(e) => setForm({ ...form, subCategory: e.target.value })}
                style={{ fontSize: "11px", height: "34px" }}
              />
            )}
          </label>
        </div>

        {/* 3. Priority & Assignment */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginBottom: "12px" }}>
          <label style={{ display: "grid", gap: "3px" }}>
            <span style={{ fontWeight: 600, fontSize: "10.5px" }}>Priority</span>
            <div style={{ display: "flex", gap: "6px" }}>
              {priorityOptions.map((p) => {
                const active = form.priority === p.value;
                return (
                  <button
                    key={p.value}
                    type="button"
                    onClick={() => setForm({ ...form, priority: p.value })}
                    style={{
                      flex: 1,
                      height: "32px",
                      borderRadius: "4px",
                      fontSize: "10.5px",
                      fontWeight: 700,
                      cursor: "pointer",
                      border: active ? `2px solid ${p.activeBorder}` : `1px solid ${p.inactiveBorder}`,
                      background: active ? p.activeBg : p.inactiveBg,
                      color: active ? p.activeColor : p.inactiveColor,
                      boxShadow: active ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
                      transition: "all 0.15s ease",
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </label>

          <label style={{ display: "grid", gap: "3px" }}>
            <span style={{ fontWeight: 600, fontSize: "10.5px" }}>Assign To Team Member</span>
            <select
              value={form.assignedTo}
              onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
              style={{ fontSize: "11px", height: "34px" }}
            >
              <option value="">Unassigned (Open Pool)</option>
              {meta.users?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} · {u.role_name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* 4. Geography & Follow-up */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "10px", marginBottom: "12px" }}>
          <label style={{ display: "grid", gap: "3px" }}>
            <span style={{ fontWeight: 600, fontSize: "10.5px" }}>State</span>
            <select
              value={form.stateId}
              onChange={(e) => setForm({ ...form, stateId: e.target.value, districtId: "" })}
              style={{ fontSize: "11px", height: "34px" }}
            >
              <option value="">All States / National</option>
              {meta.states?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: "3px" }}>
            <span style={{ fontWeight: 600, fontSize: "10.5px" }}>District</span>
            <select
              value={form.districtId}
              onChange={(e) => setForm({ ...form, districtId: e.target.value })}
              style={{ fontSize: "11px", height: "34px" }}
            >
              <option value="">All Districts</option>
              {availableDistricts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: "3px" }}>
            <span style={{ fontWeight: 600, fontSize: "10.5px" }}>Schedule Follow Up</span>
            <input
              type="datetime-local"
              value={form.nextFollowUp}
              onChange={(e) => setForm({ ...form, nextFollowUp: e.target.value })}
              style={{ fontSize: "10.5px", height: "34px" }}
            />
          </label>
        </div>

        {/* 5. Issue Description */}
        <div style={{ display: "grid", gap: "3px", marginBottom: "12px" }}>
          <span style={{ fontWeight: 600, fontSize: "10.5px" }}>Detailed Description & Customer Remarks</span>
          <textarea
            rows="3"
            placeholder="Provide customer issue background, caller details, inverter symptoms, inverter serial number, site observations, or immediate actions needed…"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            style={{ fontSize: "11px", padding: "8px", resize: "vertical", minHeight: "65px" }}
          />
        </div>

        {/* 6. Attachment */}
        <div style={{
          border: "1px dashed #cbd5e1",
          borderRadius: "4px",
          padding: "10px 12px",
          background: "#fafbfc",
          marginBottom: "16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "8px",
        }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "10.5px", fontWeight: 600, color: "#334155" }}>
              <Paperclip size={13} style={{ color: "#0e62ab" }} />
              Attachment (Photo, Screenshot, PDF, Invoice, Error Display)
            </div>
            <small style={{ color: "#64748b", fontSize: "9px" }}>Max file size: 10MB (JPG, PNG, WEBP, PDF)</small>
          </div>

          <div>
            {attachedFile ? (
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={{
                  fontSize: "10px",
                  color: "#0e62ab",
                  fontWeight: 600,
                  background: "#e0f2fe",
                  padding: "4px 8px",
                  borderRadius: "4px",
                  maxWidth: "240px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "5px"
                }}>
                  {attachedFile.isPdf ? (
                    <FileText size={12} color="#dc2626" />
                  ) : (
                    <ImageIcon size={12} color="#0284c7" />
                  )}
                  <span>{attachedFile.name}</span>
                  <span style={{ color: "#64748b", fontSize: "9px" }}>({attachedFile.size})</span>
                </span>
                <button
                  type="button"
                  onClick={removeAttachment}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#dc2626", padding: "2px" }}
                  title="Remove attachment"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ) : (
              <label style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                background: "#f1f5f9",
                border: "1px solid #cbd5e1",
                padding: "4px 10px",
                borderRadius: "3px",
                fontSize: "10px",
                fontWeight: 600,
                color: "#334155",
                cursor: "pointer",
                margin: 0,
              }}>
                <ImageIcon size={12} />
                <span>Browse File</span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/jpg,application/pdf"
                  onChange={handleFileChange}
                  style={{ display: "none" }}
                />
              </label>
            )}
          </div>
        </div>

        {/* Modal Actions */}
        <footer className="delete-modal-actions" style={{ marginTop: "10px" }}>
          <button
            type="button"
            className="secondary-button"
            disabled={saving}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="primary-button"
            disabled={saving}
            style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            {saving ? (
              <>
                <LoaderCircle size={14} className="spin" />
                Creating Ticket…
              </>
            ) : (
              <>
                <PlusCircle size={14} />
                Raise Ticket
              </>
            )}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
