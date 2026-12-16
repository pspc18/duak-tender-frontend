import { AlertTriangle, CheckCircle2 } from "lucide-react";
import Modal from "./Modal";

const fieldLabels = {
  name: "Consumer Name", consumerNo: "Consumer Number", gender: "Gender", email: "Email ID",
  address: "Address", stateId: "State", districtId: "District", cityId: "City",
  subDistrict: "Tehsil", zipCode: "ZIP Code", supportCapacity: "Applied Solar Plant Capacity",
  discomId: "DISCOM", bankLoanRequired: "Bank Loan", status: "Stage Status", note: "Stage Note",
  sanctionedLoad: "Sanctioned Load", approvedCapacity: "Approved Capacity",
  applicationNumber: "Application Number", feasibilityApprovalDate: "Feasibility Approval Date",
};
const humanizeField = (field) => fieldLabels[field] || String(field || "Field").replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());
const friendlyValidation = (item) => {
  const field = item?.field || item?.path;
  const label = humanizeField(field);
  const raw = String(item?.message || item || "Invalid value");
  if (/expected number to be >0|too small/i.test(raw)) return `${label} is required. Please select a valid ${label.toLowerCase()}.`;
  if (/invalid email/i.test(raw)) return `Enter a valid Email ID.`;
  if (/invalid string|regex|pattern/i.test(raw) && field === "zipCode") return `Enter a valid 6-digit ZIP Code.`;
  if (/required|expected/i.test(raw)) return `${label} is required.`;
  return `${label}: ${raw}`;
};

export default function WorkflowResponseModal({ feedback, onClose }) {
  if (!feedback) return null;
  const success = feedback.ok;
  const validationErrors = Array.isArray(feedback.errors)
    ? [...new Set(feedback.errors.map(friendlyValidation))]
    : [];

  return (
    <Modal
      title={success ? "Process Completed" : "Process Failed"}
      subtitle={success ? "The latest workflow information is now updated." : "The requested action could not be completed."}
      onClose={onClose}
      width="430px"
      className="workflow-response-dialog"
    >
      <div className={`workflow-response-modal ${success ? "success" : "error"}`}>
        <div className="workflow-response-icon">
          {success ? <CheckCircle2 /> : <AlertTriangle />}
        </div>
        <div>
          <span>{success ? "SUCCESS" : "ERROR"}</span>
          <h3>{!success && validationErrors.length ? "Please correct the following information" : feedback.message}</h3>
          {validationErrors.length > 0 && (
            <ul>
              {validationErrors.map((message, index) => (
                <li key={`${message}-${index}`}>{message}</li>
              ))}
            </ul>
          )}
          {!success && (feedback.errorCode || feedback.requestId) && (
            <p className="workflow-error-reference">
              {feedback.errorCode && <span>Error code: {feedback.errorCode}</span>}
              {feedback.requestId && <span>Reference: {feedback.requestId}</span>}
            </p>
          )}
        </div>
      </div>
      <footer className="modal-actions workflow-response-actions">
        <button type="button" className="primary-button" onClick={onClose}>Okay</button>
      </footer>
    </Modal>
  );
}
