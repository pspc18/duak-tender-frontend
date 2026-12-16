import { useEffect, useMemo, useState, useCallback } from "react";
import { Building2, FileText, MapPin, Upload, UserRound, ShieldCheck, Clock, CheckCircle2, AlertCircle, XCircle, RotateCcw, LoaderCircle } from "lucide-react";
import { api, resolveMediaUrl } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import Modal from "./Modal";
import UserDocumentActions from "./UserDocumentActions";
import ParentSelect from "./ParentSelect";

const groupRoles = {
  employee: ["EMPLOYEE"],
  stockist: ["STATE_DISTRIBUTOR", "DISTRICT_DISTRIBUTOR"],
  dealer: ["DEALER"],
  rm: ["RM"],
  supervisor: ["SUPERVISOR"],
  installer: ["INSTALLER"],
  "loan-person": ["BANKER"],
  client: ["CLIENT"],
};
const roleLabels = {
  EMPLOYEE: "Employee",
  STATE_DISTRIBUTOR: "Circle State",
  DISTRICT_DISTRIBUTOR: "Circle District",
  DEALER: "Division",
  RM: "Sub Division",
  SUPERVISOR: "Feeder",
  INSTALLER: "Installer",
  BANKER: "Loan Person",
  CLIENT: "Client",
};
const businessGroups = new Set(["stockist", "dealer"]);
const employmentGroups = new Set([
  "employee",
  "rm",
  "supervisor",
  "installer",
  "loan-person",
]);
const blank = {
  name: "",
  email: "",
  phone: "",
  alternateMobile: "",
  password: "",
  username: "",
  parentId: "",
  roleCode: "",
  status: "active",
  personalDetails: {},
  employmentDetails: {},
  businessDetails: {},
  geography: { stateIds: [], districtIds: [], cityIds: [] },
};
const normalizeGeography = (geo) => ({
  stateIds: Array.isArray(geo?.stateIds) ? geo.stateIds : [],
  districtIds: Array.isArray(geo?.districtIds) ? geo.districtIds : [],
  cityIds: Array.isArray(geo?.cityIds) ? geo.cityIds : [],
});
const sanitizeMobile = (val) => {
  if (!val) return "";
  let digits = String(val).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits.slice(0, 10);
};
const field = (
  key,
  label,
  type = "text",
  placeholder = "",
  disabled = false,
) => ({ key, label, type, placeholder, disabled });
const personalFields = {
  employee: [
    field("officialEmail", "Official email", "email"),
    field("dob", "Date of birth", "date"),
    field("gender", "Gender", "lookup:gender"),
    field("fatherName", "Father's name"),
    field("motherName", "Mother's name"),
    field("maritalStatus", "Marital status", "lookup:marital_status"),
    field("marriageDate", "Marriage date", "date"),
    field("bloodGroup", "Blood group", "lookup:blood_group"),
    field("address", "Address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("aadhar", "Aadhar number"),
    field("pan", "PAN number"),
  ],
  rm: [
    field("dob", "Date of birth", "date"),
    field("gender", "Gender", "lookup:gender"),
    field("address", "Address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("aadhar", "Aadhar number"),
    field("pan", "PAN number"),
  ],
  supervisor: [
    field("dob", "Date of birth", "date"),
    field("gender", "Gender", "lookup:gender"),
    field("address", "Address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("aadhar", "Aadhar number"),
    field("pan", "PAN number"),
  ],
  installer: [
    field("dob", "Date of birth", "date"),
    field("gender", "Gender", "lookup:gender"),
    field("address", "Address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("aadhar", "Aadhar number"),
    field("pan", "PAN number"),
  ],
  "loan-person": [
    field("dob", "Date of birth", "date"),
    field("gender", "Gender", "lookup:gender"),
    field("address", "Address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("aadhar", "Aadhar number"),
    field("pan", "PAN number"),
  ],
  client: [
    field("dob", "Date of birth", "date"),
    field("gender", "Gender", "lookup:gender"),
    field("address", "Address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("aadhar", "Aadhar number"),
    field("pan", "PAN number"),
  ],
  stockist: [
    field("address", "Address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("pan", "PAN number")
  ],
  dealer: [
    field("address", "Address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("pan", "PAN number")
  ],
};
const employmentFields = {
  employee: [
    field("employeeRole", "Employee role", "lookup:employee_role"),
    field("department", "Department", "lookup:department"),
    field("designation", "Designation", "lookup:designation"),
    field("joiningDate", "Joining date", "date"),
    field("resignationDate", "Resignation date", "date"),
    field("salaryCtc", "Salary / CTC", "number"),
    field("emergencyContactPerson", "Emergency contact person"),
    field("emergencyContactNumber", "Emergency contact number"),
    field("pfEsiNumber", "PF / ESI number"),
    field("ifscCode", "Bank IFSC code"),
    field("bankAccount", "Bank account number"),
  ],
  rm: [
    field("designation", "Designation", "lookup:designation"),
    field("joiningDate", "Joining date", "date"),
    field("emergencyContactNumber", "Emergency contact number"),
    field("ifscCode", "Bank IFSC code"),
    field("bankAccount", "Bank account number"),
  ],
  supervisor: [
    field("designation", "Designation", "lookup:designation"),
    field("joiningDate", "Joining date", "date"),
    field("emergencyContactNumber", "Emergency contact number"),
    field("ifscCode", "Bank IFSC code"),
    field("bankAccount", "Bank account number"),
  ],
  installer: [
    field("joiningDate", "Joining date", "date"),
    field("emergencyContactNumber", "Emergency contact number"),
    field("ifscCode", "Bank IFSC code"),
    field("bankAccount", "Bank account number"),
  ],
  "loan-person": [
    field("joiningDate", "Joining date", "date"),
    field("emergencyContactNumber", "Emergency contact number"),
    field("ifscCode", "Bank IFSC code"),
    field("bankAccount", "Bank account number"),
  ],
};
const businessFields = {
  stockist: [
    field("firmName", "Firm name"),
    field("businessType", "Business type", "lookup:business_type"),
    field("gstin", "GSTIN number"),
    field("firmAddress", "Firm address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("bankName", "Bank name"),
    field("accountHolderName", "Account holder name"),
    field("accountNumber", "Account number"),
    field("ifscCode", "Bank IFSC code"),
    field("branchName", "Branch name"),
  ],
  dealer: [
    field("firmName", "Firm name"),
    field("businessType", "Business type", "lookup:business_type"),
    field("gstin", "GSTIN number"),
    field("firmAddress", "Firm address"),
    field("pincode", "Pincode", "text", "6-digit pincode"),
    field("bankName", "Bank name"),
    field("accountHolderName", "Account holder name"),
    field("accountNumber", "Account number"),
    field("ifscCode", "Bank IFSC code"),
    field("branchName", "Branch name"),
  ],
};

const verificationStatusConfig = {
  verified: {
    label: "Verified",
    icon: CheckCircle2,
    badgeBg: "#ecfdf5",
    badgeColor: "#065f46",
    badgeBorder: "#a7f3d0",
    dotColor: "#10b981",
    desc: "User KYC & Profile details have been verified and approved."
  },
  pending: {
    label: "Pending",
    icon: Clock,
    badgeBg: "#fffbeb",
    badgeColor: "#92400e",
    badgeBorder: "#fde68a",
    dotColor: "#f59e0b",
    desc: "Verification is awaiting administrative review."
  },
  revision_required: {
    label: "Revision Required",
    icon: AlertCircle,
    badgeBg: "#eff6ff",
    badgeColor: "#1e40af",
    badgeBorder: "#bfdbfe",
    dotColor: "#2563eb",
    desc: "Admin requested modifications in submitted profile or documents."
  },
  revised_required: {
    label: "Revision Required",
    icon: AlertCircle,
    badgeBg: "#eff6ff",
    badgeColor: "#1e40af",
    badgeBorder: "#bfdbfe",
    dotColor: "#2563eb",
    desc: "Admin requested modifications in submitted profile or documents."
  },
  rejected: {
    label: "Rejected",
    icon: XCircle,
    badgeBg: "#fef2f2",
    badgeColor: "#991b1b",
    badgeBorder: "#fecaca",
    dotColor: "#ef4444",
    desc: "User verification has been rejected by administration."
  }
};

const snake = (s) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

const getFieldValue = (formObj, key) => {
  const aliases = {
    firmName: ['firmName', 'dealerFirmName', 'firm_name', 'dealer_firm_name'],
    firmAddress: ['firmAddress', 'firm_address', 'address'],
    pincode: ['pincode', 'pin_code', 'zipCode', 'zip_code'],
    gstin: ['gstin', 'gst', 'gst_number'],
    bankAccount: ['bankAccount', 'bank_account', 'accountNumber', 'account_number'],
    accountNumber: ['accountNumber', 'account_number', 'bankAccount', 'bank_account'],
    alternateMobile: ['alternateMobile', 'alternate_mobile'],
    emergencyContactPerson: ['emergencyContactPerson', 'emergency_contact_person'],
    emergencyContactNumber: ['emergencyContactNumber', 'emergency_contact_number'],
    joiningDate: ['joiningDate', 'joining_date'],
    resignationDate: ['resignationDate', 'resignation_date'],
    salaryCtc: ['salaryCtc', 'salary_ctc'],
    pfEsiNumber: ['pfEsiNumber', 'pf_esi_number'],
    ifscCode: ['ifscCode', 'ifsc_code'],
    branchName: ['branchName', 'branch_name'],
    bankName: ['bankName', 'bank_name'],
    maritalStatus: ['maritalStatus', 'marital_status'],
    bloodGroup: ['bloodGroup', 'blood_group'],
    fatherName: ['fatherName', 'father_name'],
    motherName: ['motherName', 'mother_name'],
    marriageDate: ['marriageDate', 'marriage_date'],
    officialEmail: ['officialEmail', 'official_email'],
    employeeRole: ['employeeRole', 'employee_role'],
  };
  const checkKeys = aliases[key] || [key, snake(key)];
  for (const k of checkKeys) {
    const val =
      formObj.businessDetails?.[k] ??
      formObj.employmentDetails?.[k] ??
      formObj.personalDetails?.[k];
    if (val !== undefined && val !== null && val !== '') return val;
  }
  return '';
};

export const validateSingleField = (key, rawValue, formObj = {}, isNewUser = false) => {
  const value = rawValue !== undefined && rawValue !== null ? String(rawValue).trim() : "";

  // Basic required fields (only when empty or invalid)
  if (key === "name") {
    if (!value) return "Full name is required.";
    if (value.length < 2) return "Full name must be at least 2 characters.";
    return null;
  }
  if (key === "email") {
    if (!value) return "Email address is required.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) return "Please enter a valid email address.";
    return null;
  }
  if (key === "phone") {
    if (isNewUser && !value) return "Mobile number is required.";
    if (value) {
      const clean = value.replace(/\D/g, "");
      if (clean.length !== 10) return "Mobile number must be exactly 10 digits.";
    }
    return null;
  }

  // All other fields: strictly optional if left blank
  if (!value) return null;

  // Mobile / Phone Category
  if (key === "alternateMobile" || key === "alternate_mobile") {
    const clean = value.replace(/\D/g, "");
    if (clean.length !== 10) return "Alternate mobile must be exactly 10 digits.";
    return null;
  }
  if (key === "emergencyContactNumber" || key === "emergency_contact_number") {
    const clean = value.replace(/\D/g, "");
    if (clean.length !== 10) return "Emergency contact number must be exactly 10 digits.";
    return null;
  }

  // Email Category
  if (key === "officialEmail" || key === "official_email") {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) return "Please enter a valid official email address.";
    return null;
  }

  // Pincode Category
  if (key === "pincode" || key === "pin_code" || key === "zipCode" || key === "zip_code") {
    const clean = value.replace(/\D/g, "");
    if (clean.length !== 6) return "Pincode must be exactly 6 digits.";
    return null;
  }

  // Aadhar Category
  if (key === "aadhar" || key === "aadhar_number") {
    const clean = value.replace(/\D/g, "");
    if (clean.length !== 12) return "Aadhar number must be exactly 12 digits.";
    return null;
  }

  // PAN Category
  if (key === "pan" || key === "pan_number") {
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    if (!panRegex.test(value.toUpperCase())) return "Invalid PAN format (e.g. ABCDE1234F).";
    return null;
  }

  // GSTIN Category
  if (key === "gstin" || key === "gst" || key === "gst_number") {
    const upper = value.toUpperCase();
    if (upper.length !== 15 || !/^[0-9A-Z]{15}$/.test(upper)) {
      return "GSTIN must be 15 alphanumeric characters (e.g. 07AAAAA0000A1Z5).";
    }
    return null;
  }

  // Bank Account Number Category
  if (key === "accountNumber" || key === "bankAccount" || key === "account_number" || key === "bank_account") {
    const clean = value.replace(/\s+/g, "");
    if (!/^\d+$/.test(clean)) return "Account number must contain only numbers.";
    if (clean.length < 9 || clean.length > 18) return "Account number must be between 9 and 18 digits.";
    return null;
  }

  // IFSC Category
  if (key === "ifscCode" || key === "ifsc_code") {
    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    if (!ifscRegex.test(value.toUpperCase())) return "Invalid IFSC code format (e.g. SBIN0001234).";
    return null;
  }

  // Salary Category
  if (key === "salaryCtc" || key === "salary_ctc") {
    const num = Number(value);
    if (isNaN(num) || num < 0) return "Salary / CTC must be a positive number.";
    return null;
  }

  // PF / ESI Category
  if (key === "pfEsiNumber" || key === "pf_esi_number") {
    if (!/^[A-Za-z0-9\/\-]{7,26}$/.test(value)) return "Invalid PF/ESI number format.";
    return null;
  }

  // Date Categories
  if (key === "dob") {
    const d = new Date(value);
    if (isNaN(d.getTime())) return "Please select a valid date.";
    if (d > new Date()) return "Date of birth cannot be in the future.";
    return null;
  }
  if (key === "marriageDate") {
    const d = new Date(value);
    if (isNaN(d.getTime())) return "Please select a valid date.";
    if (d > new Date()) return "Marriage date cannot be in the future.";
    return null;
  }
  if (key === "resignationDate") {
    const jd = getFieldValue(formObj, "joiningDate");
    if (jd && value < jd) return "Resignation date cannot be earlier than joining date.";
    return null;
  }

  return null;
};

export default function DetailedUserForm({
  user,
  group,
  roles,
  parents,
  onClose,
  onSaved,
}) {
  const { user: authUser } = useAuth();
  const isAdmin = authUser?.roleCode === 'ADMIN' || authUser?.role?.code === 'ADMIN';

  const allowedRoles = groupRoles[group] || roles.map((r) => r.code);
  const initialRole =
    user?.role?.code || (allowedRoles.length === 1 ? allowedRoles[0] : "");
  const initialParentId =
    user?.parentId ||
    user?.parent_id ||
    user?.parent?.id ||
    user?.leadOwner?.id ||
    user?.lead_owner_id ||
    "";
  const [form, setForm] = useState({
    ...blank,
    roleCode: initialRole,
    parentId: initialParentId ? String(initialParentId) : "",
    name: user?.name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    status: user?.status || "active",
    geography: normalizeGeography(user?.geography || blank.geography),
  });
  const [tab, setTab] = useState("basic");
  const [options, setOptions] = useState({});
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [cities, setCities] = useState([]);
  const [photo, setPhoto] = useState(null);
  const [savedPhotoUrl, setSavedPhotoUrl] = useState(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [documents, setDocuments] = useState([]);
  const [savedDocuments, setSavedDocuments] = useState([]);
  const [deletingDocumentId, setDeletingDocumentId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const validateAndSetFieldError = (key, value) => {
    const err = validateSingleField(key, value, form, !user);
    setFieldErrors((prev) => {
      if (err) {
        return { ...prev, [key]: err };
      } else if (prev[key]) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return prev;
    });
    return err;
  };

  const renderFieldError = (key) => {
    if (!fieldErrors[key]) return null;
    return (
      <span
        style={{
          color: "#dc2626",
          fontSize: "11px",
          marginTop: "3px",
          display: "block",
          fontWeight: 600,
          lineHeight: 1.3,
        }}
      >
        {fieldErrors[key]}
      </span>
    );
  };

  const photoPreviewUrl = useMemo(() => {
    if (photo) {
      try {
        return URL.createObjectURL(photo);
      } catch (e) {
        return null;
      }
    }
    if (!removePhoto && savedPhotoUrl) {
      return resolveMediaUrl(savedPhotoUrl);
    }
    return null;
  }, [photo, removePhoto, savedPhotoUrl]);

  // Verification Status Management
  const [currentVerificationStatus, setCurrentVerificationStatus] = useState(user?.verificationStatus || "pending");
  const [selectedVerificationStatus, setSelectedVerificationStatus] = useState(user?.verificationStatus || "pending");
  const [adminNote, setAdminNote] = useState("");
  const [verificationHistory, setVerificationHistory] = useState([]);
  const [verificationLoading, setVerificationLoading] = useState(false);
  const [verificationBusy, setVerificationBusy] = useState(false);
  const [verificationError, setVerificationError] = useState("");
  const [verificationSuccess, setVerificationSuccess] = useState("");

  const fetchVerificationHistory = useCallback(async () => {
    if (!user?.id) return;
    setVerificationLoading(true);
    try {
      const res = await api(`/users/${user.id}/verification-history`);
      setVerificationHistory(res.history || []);
    } catch (e) {
      console.error("Failed to load verification history:", e);
    } finally {
      setVerificationLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (tab === "verification" && user?.id) {
      fetchVerificationHistory();
    }
  }, [tab, user?.id, fetchVerificationHistory]);

  const handleUpdateVerificationStatus = async (e) => {
    if (e) e.preventDefault();
    if (!user?.id) return;
    setVerificationBusy(true);
    setVerificationError("");
    setVerificationSuccess("");
    try {
      const res = await api(`/users/${user.id}/verification-status`, {
        method: "PUT",
        body: JSON.stringify({
          status: selectedVerificationStatus,
          adminMessage: adminNote,
        }),
      });
      setVerificationSuccess(res.message || "Status updated successfully.");
      setCurrentVerificationStatus(res.verificationStatus || selectedVerificationStatus);
      setAdminNote("");
      fetchVerificationHistory();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("duak:users-changed", { detail: { userId: user.id } }));
      }
      if (onSaved) onSaved();
    } catch (err) {
      setVerificationError(err.message || "Failed to update status.");
    } finally {
      setVerificationBusy(false);
    }
  };

  useEffect(() => {
    api("/form-options").then((d) => {
      setOptions(d.lookups);
      setStates(d.states);
    });
    if (user)
      api(`/users/${user.id}/profile`).then((d) => {
        setSavedDocuments(d.documents || []);
        if (d.profile?.profilePhotoUrl || d.profile?.profile_photo) {
          setSavedPhotoUrl(d.profile.profilePhotoUrl || `/api/users/${user.id}/photo`);
        }
        if (!d.profile) return;
        const p = d.profile;
        setForm((old) => ({
          ...old,
          username: p.username || "",
          alternateMobile: p.personal_details?.alternateMobile || p.personal_details?.alternate_mobile || "",
          personalDetails: p.personal_details || {},
          employmentDetails: p.employment_details || {},
          businessDetails: p.business_details || {},
          geography: normalizeGeography(p.geography || old.geography),
        }));
      });
  }, [user]);

  const removeSavedDocument = async (documentId) => {
    if (!user?.id || deletingDocumentId) return;
    setDeletingDocumentId(documentId);
    setError("");
    try {
      await api(`/users/${user.id}/documents/${documentId}`, { method: "DELETE" });
      setSavedDocuments((current) => current.filter((item) => item.id !== documentId));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("duak:users-changed", { detail: { userId: user.id } }));
      }
      if (onSaved) onSaved();
    } catch (e) {
      setError(e.message || "Document could not be removed.");
    } finally {
      setDeletingDocumentId(null);
    }
  };

  useEffect(() => {
    const sIds = form.geography?.stateIds || [];
    if (!sIds.length) {
      setDistricts([]);
      return;
    }
    api(`/form-options?stateIds=${sIds.join(",")}`).then(
      (d) => setDistricts(d?.districts || []),
    );
  }, [form.geography?.stateIds]);

  useEffect(() => {
    const dIds = form.geography?.districtIds || [];
    if (!dIds.length) {
      setCities([]);
      return;
    }
    api(
      `/form-options?districtIds=${dIds.join(",")}`,
    ).then((d) => setCities(d?.cities || []));
  }, [form.geography?.districtIds]);

  const tabs = useMemo(
    () => [
      { id: "basic", label: "Basic", icon: UserRound },
      {
        id: "details",
        label: businessGroups.has(group) ? "Business" : "Details",
        icon: Building2,
      },
      { id: "location", label: "Location", icon: MapPin },
      { id: "documents", label: "Documents", icon: FileText },
      ...(user ? [{ id: "verification", label: "Verifying Status", icon: ShieldCheck }] : []),
    ],
    [group, user],
  );

  const updateSection = (section, key, value) =>
    setForm((old) => {
      const updatedSection = {
        ...old[section],
        [key]: value,
        [snake(key)]: value,
      };
      if (key === "firmName") {
        updatedSection.dealerFirmName = value;
        updatedSection.dealer_firm_name = value;
        updatedSection.firm_name = value;
      }
      if (key === "gstin") {
        updatedSection.gst = value;
      }
      if (key === "pincode") {
        updatedSection.pin_code = value;
        updatedSection.zipCode = value;
        updatedSection.zip_code = value;
      }
      if (key === "accountNumber" || key === "bankAccount") {
        updatedSection.accountNumber = value;
        updatedSection.account_number = value;
        updatedSection.bankAccount = value;
        updatedSection.bank_account = value;
      }
      return {
        ...old,
        [section]: updatedSection,
      };
    });

  const selected = (event) =>
    [...event.target.selectedOptions].map((x) => Number(x.value));

  const submit = async (event) => {
    event.preventDefault();
    if (tab === "verification") {
      onClose();
      return;
    }
    setBusy(true);
    setError("");

    // Validate all fields across Basic and Details tabs
    const errors = {};
    let firstErrorTab = null;

    const basicKeys = ["name", "email", "phone", "alternateMobile"];
    basicKeys.forEach((k) => {
      const err = validateSingleField(k, form[k], form, !user);
      if (err) {
        errors[k] = err;
        if (!firstErrorTab) firstErrorTab = "basic";
      }
    });

    const activeDetailsFields = businessGroups.has(group)
      ? businessFields[group] || []
      : employmentGroups.has(group)
        ? [
            ...(personalFields[group] || []),
            ...(employmentFields[group] || []),
          ]
        : personalFields[group] || [];

    activeDetailsFields.forEach((f) => {
      const val = getFieldValue(form, f.key);
      const err = validateSingleField(f.key, val, form, false);
      if (err) {
        errors[f.key] = err;
        if (!firstErrorTab) firstErrorTab = "details";
      }
    });

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError("Please fix the highlighted errors below before submitting.");
      if (firstErrorTab) setTab(firstErrorTab);
      setBusy(false);
      return;
    }

    const cleanPhone = sanitizeMobile(form.phone);
    const cleanAlt = sanitizeMobile(form.alternateMobile);

    try {
      let id = user?.id;
      const basic = {
        name: form.name,
        email: form.email,
        phone: cleanPhone || null,
        password: form.password || undefined,
        username: form.username,
        roleCode: form.roleCode,
        parentId: Number(form.parentId),
        status: form.status,
      };
      if (!basic.password) delete basic.password;
      if (user && group !== "stockist") delete basic.roleCode;
      if (user)
        await api(`/users/${id}`, {
          method: "PUT",
          body: JSON.stringify(basic),
        });
      else {
        id = (
          await api("/users", { method: "POST", body: JSON.stringify(basic) })
        ).id;
      }

      const pDetails = {
        ...form.personalDetails,
        alternateMobile: cleanAlt ? cleanAlt : "",
        alternate_mobile: cleanAlt ? cleanAlt : "",
      };
      const bDetails = {
        ...form.businessDetails,
      };

      const pinVal = getFieldValue(form, "pincode");
      if (pinVal) {
        pDetails.pincode = pinVal;
        pDetails.pin_code = pinVal;
        bDetails.pincode = pinVal;
        bDetails.pin_code = pinVal;
      }
      const aadharVal = getFieldValue(form, "aadhar");
      if (aadharVal) {
        pDetails.aadhar = aadharVal;
        pDetails.aadhar_number = aadharVal;
      }
      const panVal = getFieldValue(form, "pan");
      if (panVal) {
        pDetails.pan = panVal;
        pDetails.pan_number = panVal;
        bDetails.pan = panVal;
        bDetails.pan_number = panVal;
      }
      const accVal = getFieldValue(form, "accountNumber") || getFieldValue(form, "bankAccount");
      if (accVal) {
        bDetails.accountNumber = accVal;
        bDetails.account_number = accVal;
        bDetails.bankAccount = accVal;
        bDetails.bank_account = accVal;
        form.employmentDetails.bankAccount = accVal;
        form.employmentDetails.bank_account = accVal;
      }
      const ifscVal = getFieldValue(form, "ifscCode");
      if (ifscVal) {
        bDetails.ifscCode = ifscVal;
        bDetails.ifsc_code = ifscVal;
        form.employmentDetails.ifscCode = ifscVal;
        form.employmentDetails.ifsc_code = ifscVal;
      }
      const firmNameVal = getFieldValue(form, "firmName");
      if (firmNameVal) {
        bDetails.firmName = firmNameVal;
        bDetails.firm_name = firmNameVal;
        bDetails.dealerFirmName = firmNameVal;
        bDetails.dealer_firm_name = firmNameVal;
      }
      const gstVal = getFieldValue(form, "gstin");
      if (gstVal) {
        bDetails.gstin = gstVal;
        bDetails.gst = gstVal;
      }

      await api(`/users/${id}/profile`, {
        method: "PUT",
        body: JSON.stringify({
          username: form.username,
          personalDetails: pDetails,
          employmentDetails: form.employmentDetails,
          businessDetails: bDetails,
          geography: normalizeGeography(form.geography),
        }),
      });

      if (photo || documents.length) {
        const files = new FormData();
        if (photo) files.append("profilePhoto", photo);
        documents.forEach((doc) => {
          files.append("documents", doc.file);
          files.append("categories", doc.category || "Other");
        });
        await api(`/users/${id}/files`, { method: "POST", body: files });
      }
      if (removePhoto && !photo && user?.id) {
        await api(`/users/${id}/photo`, { method: "DELETE" });
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("duak:users-changed", { detail: { userId: id } }));
      }
      if (onSaved) onSaved();
    } catch (e) {
      if (Array.isArray(e.details) && e.details.length > 0) {
        const backendErrors = {};
        e.details.forEach((item) => {
          if (item.field) {
            backendErrors[item.field] = item.message;
          }
        });
        setFieldErrors((prev) => ({ ...prev, ...backendErrors }));
      }
      setError(e.details?.[0]?.message || e.message);
    } finally {
      setBusy(false);
    }
  };

  const currentConfig = verificationStatusConfig[currentVerificationStatus] || verificationStatusConfig.pending;
  const CurrentIcon = currentConfig.icon;

  return (
    <Modal
      wide
      title={
        user
          ? `Edit ${roleLabels[form.roleCode] || "user"}`
          : `Add ${group === "loan-person" ? "Loan Person" : group?.replace("-", " ") || "user"}`
      }
      subtitle="Reviewed fields from the existing Duak Energy Pvt Ltd role form."
      onClose={onClose}
      width="900px"
    >
      <form className="detailed-user-form" onSubmit={submit}>
        <div className="form-tabs">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              type="button"
              key={id}
              className={tab === id ? "active" : ""}
              onClick={() => setTab(id)}
            >
              <Icon />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {error && <div className="form-error alert error">{error}</div>}

        <div className="role-form-body">
          {tab === "basic" && (
            <div className="detail-grid">
              <label>
                Role
                <select
                  value={form.roleCode}
                  disabled={Boolean(user && group !== "stockist")}
                  onChange={(e) =>
                    setForm({ ...form, roleCode: e.target.value })
                  }
                >
                  <option value="">Select role</option>
                  {allowedRoles.map((rCode) => {
                    const matchedRole = roles.find((r) => r.code === rCode);
                    const label = matchedRole?.name || roleLabels[rCode] || rCode;
                    return (
                      <option key={rCode} value={rCode}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label style={{ position: "relative", zIndex: 10 }}>
                Parent
                <ParentSelect
                  parents={parents}
                  value={form.parentId}
                  fallbackParent={user?.parent || user?.leadOwner}
                  currentUserId={user?.id}
                  onChange={(val) =>
                    setForm({ ...form, parentId: val })
                  }
                />
              </label>
              <label>
                Full name
                <input
                  required
                  value={form.name}
                  style={{ borderColor: fieldErrors.name ? '#dc2626' : undefined }}
                  onChange={(e) => {
                    setForm({ ...form, name: e.target.value });
                    if (fieldErrors.name) validateAndSetFieldError("name", e.target.value);
                  }}
                  onBlur={(e) => validateAndSetFieldError("name", e.target.value)}
                />
                {renderFieldError("name")}
              </label>
              <label>
                Email
                <input
                  type="email"
                  required
                  value={form.email}
                  style={{ borderColor: fieldErrors.email ? '#dc2626' : undefined }}
                  onChange={(e) => {
                    setForm({ ...form, email: e.target.value });
                    if (fieldErrors.email) validateAndSetFieldError("email", e.target.value);
                  }}
                  onBlur={(e) => validateAndSetFieldError("email", e.target.value)}
                />
                {renderFieldError("email")}
              </label>
              <label>
                Mobile number
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  required={!user}
                  value={form.phone}
                  style={{ borderColor: fieldErrors.phone ? '#dc2626' : undefined }}
                  onChange={(e) => {
                    const v = sanitizeMobile(e.target.value);
                    setForm({ ...form, phone: v });
                    if (fieldErrors.phone) validateAndSetFieldError("phone", v);
                  }}
                  onBlur={(e) => validateAndSetFieldError("phone", e.target.value)}
                />
                {renderFieldError("phone")}
              </label>
              <label>
                Alternate mobile
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit alternate mobile (optional)"
                  value={form.alternateMobile}
                  style={{ borderColor: fieldErrors.alternateMobile ? '#dc2626' : undefined }}
                  onChange={(e) => {
                    const v = sanitizeMobile(e.target.value);
                    setForm({ ...form, alternateMobile: v });
                    if (fieldErrors.alternateMobile) validateAndSetFieldError("alternateMobile", v);
                  }}
                  onBlur={(e) => validateAndSetFieldError("alternateMobile", e.target.value)}
                />
                {renderFieldError("alternateMobile")}
              </label>
              <label>
                Username
                <input
                  value={form.username}
                  onChange={(e) =>
                    setForm({ ...form, username: e.target.value })
                  }
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  placeholder={
                    user
                      ? "Leave blank to keep current password"
                      : "Enter any password"
                  }
                  value={form.password}
                  onChange={(e) =>
                    setForm({ ...form, password: e.target.value })
                  }
                />
              </label>
              <label>
                Status
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value })
                  }
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </label>
              <div className="detail-upload-field">
                <span>Profile photo</span>
                {photoPreviewUrl ? (
                  <div
                    className="photo-preview-card"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "12px",
                      padding: "8px 12px",
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: "6px",
                      minHeight: "48px"
                    }}
                  >
                    <img
                      src={photoPreviewUrl}
                      alt="Profile preview"
                      style={{
                        width: "44px",
                        height: "44px",
                        borderRadius: "6px",
                        objectFit: "cover",
                        border: "1px solid #cbd5e1"
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: "12px",
                          fontWeight: 600,
                          color: "#334155",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap"
                        }}
                      >
                        {photo ? photo.name : "Current profile photo"}
                      </div>
                      {photo ? (
                        <div style={{ fontSize: "10px", color: "#64748b" }}>
                          {(photo.size / 1024).toFixed(1)} KB
                        </div>
                      ) : (
                        <div style={{ fontSize: "10px", color: "#10b981", fontWeight: 600 }}>
                          Saved photo
                        </div>
                      )}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <label
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "5px 10px",
                          fontSize: "11px",
                          fontWeight: 600,
                          color: "#2563eb",
                          backgroundColor: "#eff6ff",
                          border: "1px solid #bfdbfe",
                          borderRadius: "4px",
                          cursor: "pointer",
                          marginBottom: 0
                        }}
                      >
                        <span>Change</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          style={{ display: "none" }}
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              setPhoto(e.target.files[0]);
                              setRemovePhoto(false);
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "5px 10px",
                          fontSize: "11px",
                          fontWeight: 600,
                          color: "#dc2626",
                          backgroundColor: "#fef2f2",
                          border: "1px solid #fecaca",
                          borderRadius: "4px",
                          cursor: "pointer"
                        }}
                        onClick={() => {
                          setPhoto(null);
                          setSavedPhotoUrl(null);
                          setRemovePhoto(true);
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="detail-file-picker">
                    <Upload />
                    <span>Browse photo</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          setPhoto(e.target.files[0]);
                          setRemovePhoto(false);
                        }
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          )}

          {tab === "details" && (
            <div className="detail-grid">
              {(businessGroups.has(group)
                ? businessFields[group] || []
                : employmentGroups.has(group)
                  ? [
                      ...(personalFields[group] || []),
                      ...(employmentFields[group] || []),
                    ]
                  : personalFields[group] || []
              ).map((f) => {
                const section = businessGroups.has(group)
                  ? "businessDetails"
                  : employmentFields[group]?.some((x) => x.key === f.key)
                    ? "employmentDetails"
                    : "personalDetails";

                return (
                  <label key={f.key}>
                    {f.label}
                    {f.type?.startsWith("lookup:") ? (
                      <>
                        <select
                          value={getFieldValue(form, f.key)}
                          style={{ borderColor: fieldErrors[f.key] ? '#dc2626' : undefined }}
                          onChange={(e) => {
                            updateSection(section, f.key, e.target.value);
                            if (fieldErrors[f.key]) validateAndSetFieldError(f.key, e.target.value);
                          }}
                          onBlur={(e) => validateAndSetFieldError(f.key, e.target.value)}
                        >
                          <option value="">Select {f.label.toLowerCase()}</option>
                          {(options[f.type.split(":")[1]] || []).map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.name}
                            </option>
                          ))}
                        </select>
                        {renderFieldError(f.key)}
                      </>
                    ) : (() => {
                      const isPhoneField = f.key?.toLowerCase().includes("phone") || 
                                           f.key?.toLowerCase().includes("mobile") || 
                                           f.key?.toLowerCase().includes("contactnumber");
                      const isPincode = f.key === "pincode" || f.key === "pin_code";
                      const isAadhar = f.key === "aadhar" || f.key === "aadhar_number";
                      const isAccount = f.key === "accountNumber" || f.key === "bankAccount";
                      const isPan = f.key === "pan" || f.key === "pan_number";
                      const isGst = f.key === "gstin" || f.key === "gst";
                      const isIfsc = f.key === "ifscCode" || f.key === "ifsc_code";

                      const formatFieldValue = (raw) => {
                        if (isPhoneField) return sanitizeMobile(raw);
                        if (isPincode) return raw.replace(/\D/g, "").slice(0, 6);
                        if (isAadhar) return raw.replace(/\D/g, "").slice(0, 12);
                        if (isAccount) return raw.replace(/\D/g, "").slice(0, 18);
                        if (isPan) return raw.toUpperCase().slice(0, 10);
                        if (isIfsc) return raw.toUpperCase().slice(0, 11);
                        if (isGst) return raw.toUpperCase().slice(0, 15);
                        return raw;
                      };

                      return (
                        <>
                          <input
                            type={isPhoneField ? "tel" : (f.type || "text")}
                            inputMode={
                              isPhoneField || isPincode || isAadhar || isAccount
                                ? "numeric"
                                : undefined
                            }
                            maxLength={
                              isPhoneField ? 10 :
                              isPincode ? 6 :
                              isAadhar ? 12 :
                              isPan ? 10 :
                              isIfsc ? 11 :
                              isGst ? 15 :
                              isAccount ? 18 :
                              undefined
                            }
                            placeholder={
                              f.placeholder ||
                              (isPhoneField ? "10-digit number (optional)" :
                               isPincode ? "6-digit pincode" :
                               isAadhar ? "12-digit aadhar" :
                               isAccount ? "Bank account number" :
                               isPan ? "e.g. ABCDE1234F" :
                               isIfsc ? "e.g. SBIN0001234" :
                               isGst ? "15-character GSTIN" : "")
                            }
                            disabled={f.disabled}
                            value={getFieldValue(form, f.key) || ""}
                            style={{ borderColor: fieldErrors[f.key] ? '#dc2626' : undefined }}
                            onChange={(e) => {
                              const val = formatFieldValue(e.target.value);
                              updateSection(section, f.key, val);
                              if (fieldErrors[f.key]) validateAndSetFieldError(f.key, val);
                            }}
                            onBlur={(e) => validateAndSetFieldError(f.key, e.target.value)}
                          />
                          {renderFieldError(f.key)}
                        </>
                      );
                    })()}
                  </label>
                );
              })}
            </div>
          )}

          {tab === "location" && (
            <div className="detail-grid geo-fields">
              <label>
                Assigned states
                <select
                  multiple
                  value={form.geography?.stateIds || []}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      geography: {
                        ...(form.geography || {}),
                        stateIds: selected(e),
                        districtIds: [],
                        cityIds: [],
                      },
                    })
                  }
                >
                  {states.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <small>Ctrl/Cmd click for multiple</small>
              </label>
              <label>
                Assigned districts
                <select
                  multiple
                  value={form.geography?.districtIds || []}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      geography: {
                        ...(form.geography || {}),
                        districtIds: selected(e),
                        cityIds: [],
                      },
                    })
                  }
                >
                  {districts.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Assigned cities
                <select
                  multiple
                  value={form.geography?.cityIds || []}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      geography: {
                        ...(form.geography || {}),
                        cityIds: selected(e),
                      },
                    })
                  }
                >
                  {cities.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {tab === "documents" && (
            <div className="documents-form">
              <label>
                Document category
                <select id="newDocCategory">
                  <option value="Other">Other</option>
                  {(options.document_category || []).map((x) => (
                    <option key={x.id} value={x.name}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="detail-upload-field">
                <span>Choose documents</span>
                <label className="detail-file-picker">
                  <Upload />
                  <span>{documents.length ? `${documents.length} document(s) selected` : "Browse documents"}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={(e) => {
                      const category =
                        document.getElementById("newDocCategory").value;
                      setDocuments([
                        ...documents,
                        ...[...e.target.files].map((file) => ({
                          file,
                          category,
                        })),
                      ]);
                    }}
                  />
                </label>
              </div>
              {documents.map((doc, index) => (
                <div
                  className="queued-document"
                  key={`${doc.file.name}-${index}`}
                >
                  <FileText />
                  <span>
                    {doc.file.name}
                    <small>{doc.category}</small>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDocuments(documents.filter((_, i) => i !== index))
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              {savedDocuments.length > 0 && (
                <div className="saved-documents-heading">Saved documents</div>
              )}
              {savedDocuments.map((doc) => (
                <div className="queued-document saved-document" key={doc.id}>
                  <FileText />
                  <span title={doc.original_name}>
                    {doc.original_name}
                    <small>{doc.category} · {(Number(doc.size_bytes || 0) / 1024).toFixed(1)} KB</small>
                  </span>
                  <div className="saved-document-actions">
                    <UserDocumentActions userId={user.id} document={doc} />
                    <button type="button" disabled={deletingDocumentId === doc.id} onClick={() => removeSavedDocument(doc.id)}>
                      {deletingDocumentId === doc.id ? "Removing…" : "Remove"}
                    </button>
                  </div>
                </div>
              ))}
              {user && !savedDocuments.length && !documents.length && (
                <p className="documents-empty">No documents saved for this user.</p>
              )}
            </div>
          )}

          {tab === "verification" && user && (
            <div style={{ display: "grid", gap: "9px" }}>
              {/* 1. Status Overview Banner */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "7px 10px",
                  borderRadius: "2px",
                  backgroundColor: currentConfig.badgeBg,
                  border: `1px solid ${currentConfig.badgeBorder}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <CurrentIcon style={{ width: "16px", height: "16px", color: currentConfig.dotColor, flexShrink: 0 }} />
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ fontSize: "8.5px", color: "#64748b", fontWeight: 700 }}>CURRENT VERIFICATION:</span>
                      <strong style={{ fontSize: "10px", color: currentConfig.badgeColor }}>{currentConfig.label}</strong>
                    </div>
                    <small style={{ color: "#475569", fontSize: "8px", display: "block", marginTop: "1px" }}>
                      {currentConfig.desc}
                    </small>
                  </div>
                </div>
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "4px",
                    padding: "2px 7px",
                    borderRadius: "10px",
                    fontSize: "8.5px",
                    fontWeight: 700,
                    backgroundColor: "#ffffff",
                    color: currentConfig.badgeColor,
                    border: `1px solid ${currentConfig.badgeBorder}`,
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      width: "5px",
                      height: "5px",
                      borderRadius: "50%",
                      backgroundColor: currentConfig.dotColor,
                    }}
                  />
                  {currentConfig.label}
                </span>
              </div>

              {/* 2. Admin Status Management Block */}
              {isAdmin ? (
                <div
                  style={{
                    padding: "8px 10px",
                    border: "1px solid #dfe5ed",
                    borderRadius: "2px",
                    backgroundColor: "#ffffff",
                    display: "grid",
                    gap: "8px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <strong style={{ fontSize: "9.5px", color: "#202b3c" }}>Admin Status Management</strong>
                    <span style={{ fontSize: "7.5px", color: "#7b8697" }}>Admin Only Permission</span>
                  </div>

                  {verificationError && (
                    <div className="alert error" style={{ margin: 0, padding: "5px 8px", fontSize: "8.5px" }}>
                      {verificationError}
                    </div>
                  )}
                  {verificationSuccess && (
                    <div className="alert success" style={{ margin: 0, padding: "5px 8px", fontSize: "8.5px" }}>
                      {verificationSuccess}
                    </div>
                  )}

                  <div style={{ display: "grid", gridTemplateColumns: "180px 1fr", gap: "9px 10px", alignItems: "start" }}>
                    <label style={{ display: "grid", gap: "4px", fontSize: "9px", fontWeight: 700, color: "#394458" }}>
                      New Verification Status
                      <select
                        value={selectedVerificationStatus}
                        onChange={(e) => setSelectedVerificationStatus(e.target.value)}
                        style={{
                          height: "31px",
                          padding: "5px 8px",
                          borderRadius: "2px",
                          border: "1px solid #cbd5e1",
                          backgroundColor: "#ffffff",
                          fontSize: "10px",
                          color: "#172033",
                        }}
                      >
                        <option value="pending">🟡 Pending</option>
                        <option value="revision_required">🔵 Revision Required</option>
                        <option value="rejected">🔴 Rejected</option>
                        <option value="verified">🟢 Verified</option>
                      </select>
                    </label>

                    <label style={{ display: "grid", gap: "4px", fontSize: "9px", fontWeight: 700, color: "#394458" }}>
                      Admin Note / Message
                      <textarea
                        rows={2}
                        value={adminNote}
                        onChange={(e) => setAdminNote(e.target.value)}
                        placeholder="Add remarks or reasons for this status update…"
                        style={{
                          padding: "5px 8px",
                          borderRadius: "2px",
                          border: "1px solid #cbd5e1",
                          backgroundColor: "#ffffff",
                          fontSize: "10px",
                          fontFamily: "inherit",
                          resize: "vertical",
                          minHeight: "31px",
                        }}
                      />
                    </label>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button
                      type="button"
                      className="primary-button"
                      disabled={verificationBusy}
                      onClick={handleUpdateVerificationStatus}
                      style={{
                        minHeight: "28px",
                        padding: "4px 10px",
                        fontSize: "9px",
                        fontWeight: 700,
                        borderRadius: "2px",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      {verificationBusy ? <LoaderCircle size={11} className="spin" /> : <ShieldCheck size={12} />}
                      <span>{verificationBusy ? "Updating…" : "Update Verification Status"}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ padding: "8px 10px", background: "#ffffff", border: "1px solid #dfe5ed", borderRadius: "2px", fontSize: "8.5px", color: "#64748b" }}>
                  ℹ️ Only administrative users have permission to update verification statuses.
                </div>
              )}

              {/* 3. Verification History Section */}
              <div
                style={{
                  padding: "8px 10px",
                  border: "1px solid #dfe5ed",
                  borderRadius: "2px",
                  backgroundColor: "#ffffff",
                  display: "grid",
                  gap: "7px",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <strong style={{ fontSize: "9.5px", color: "#202b3c" }}>Verification Status History</strong>
                  <button
                    type="button"
                    onClick={fetchVerificationHistory}
                    title="Refresh History"
                    style={{
                      background: "none",
                      border: "none",
                      color: "#2456ac",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: "3px",
                      fontSize: "8px",
                      fontWeight: 700,
                      padding: 0,
                    }}
                  >
                    <RotateCcw size={10} />
                    <span>Refresh</span>
                  </button>
                </div>

                {verificationLoading ? (
                  <div style={{ padding: "18px", textAlign: "center", color: "#7b8697", fontSize: "8.5px" }}>
                    <LoaderCircle size={14} className="spin" style={{ display: "inline-block", marginRight: "4px" }} /> Loading history…
                  </div>
                ) : verificationHistory.length === 0 ? (
                  <div
                    style={{
                      padding: "16px",
                      textAlign: "center",
                      background: "#f7f9fc",
                      border: "1px dashed #cbd5e1",
                      borderRadius: "2px",
                      color: "#7b8697",
                      fontSize: "8.5px",
                    }}
                  >
                    No verification status history recorded yet.
                  </div>
                ) : (
                  <div style={{ display: "grid", gap: "6px", maxHeight: "180px", overflowY: "auto", scrollbarWidth: "thin" }}>
                    {verificationHistory.map((item) => {
                      const cfg = verificationStatusConfig[item.status] || verificationStatusConfig.pending;
                      const formattedDate = item.created_at
                        ? new Date(item.created_at).toLocaleString("en-IN", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "—";

                      return (
                        <div
                          key={item.id}
                          style={{
                            padding: "6px 8px",
                            borderRadius: "2px",
                            border: "1px solid #dfe5ed",
                            backgroundColor: "#fbfcfe",
                            display: "grid",
                            gap: "3px",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                padding: "1.5px 6px",
                                borderRadius: "8px",
                                fontSize: "8px",
                                fontWeight: 700,
                                backgroundColor: cfg.badgeBg,
                                color: cfg.badgeColor,
                                border: `1px solid ${cfg.badgeBorder}`,
                              }}
                            >
                              <span
                                style={{
                                  width: "4px",
                                  height: "4px",
                                  borderRadius: "50%",
                                  backgroundColor: cfg.dotColor,
                                }}
                              />
                              {cfg.label}
                            </span>
                            <span style={{ fontSize: "8px", color: "#7b8697" }}>{formattedDate}</span>
                          </div>

                          {item.admin_message && (
                            <div
                              style={{
                                fontSize: "9px",
                                color: "#2c384c",
                                backgroundColor: "#ffffff",
                                padding: "4px 6px",
                                borderRadius: "2px",
                                borderLeft: `2px solid ${cfg.dotColor}`,
                                borderTop: "1px solid #edf0f4",
                                borderRight: "1px solid #edf0f4",
                                borderBottom: "1px solid #edf0f4",
                                marginTop: "1px",
                              }}
                            >
                              {item.admin_message}
                            </div>
                          )}

                          <div style={{ fontSize: "7.5px", color: "#8c97a8" }}>
                            Updated by: <strong style={{ color: "#475569" }}>{item.updated_by_name || "Admin"}</strong>
                            {item.updated_by_role ? ` (${item.updated_by_role})` : ""}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <footer className="role-form-actions">
          <span>
            {tab === "verification"
              ? "Verification status and audit logs are recorded per update."
              : busy
                ? "Saving all details…"
                : "All role-specific details are saved together."}
          </span>
          <div>
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
            >
              {tab === "verification" ? "Close" : "Cancel"}
            </button>
            {tab !== "verification" && (
              <button className="primary-button" disabled={busy}>
                {busy
                  ? "Saving…"
                  : user
                    ? "Save changes"
                    : `Add ${roleLabels[form.roleCode] || "user"}`}
              </button>
            )}
          </div>
        </footer>
      </form>
    </Modal>
  );
}
