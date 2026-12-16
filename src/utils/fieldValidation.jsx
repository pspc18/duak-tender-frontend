import React from 'react';

/**
 * Validates a workflow field value against its category.
 * Strictly checks format only when a value is provided,
 * preserving existing required/optional field definitions.
 */
export const validateField = (key, rawValue) => {
  if (rawValue === undefined || rawValue === null) return null;
  const value = String(rawValue).trim();
  if (!value) return null; // Only validate format if a value is actually entered

  // Mobile / Phone Category
  if (/^(phone|mobile|alternateMobile|alternate_mobile|contact_number|emergencyContactNumber)$/i.test(key)) {
    const clean = value.replace(/\D/g, '');
    if (clean.length !== 10) return 'Mobile number must be exactly 10 digits.';
    if (!/^[6-9]/.test(clean)) return 'Mobile number must start with 6, 7, 8, or 9.';
    return null;
  }

  // Pincode / Zip Code Category
  if (/^(zipCode|zip_code|pincode|pin_code|zip)$/i.test(key)) {
    const clean = value.replace(/\D/g, '');
    if (clean.length !== 6) return 'Pincode must be exactly 6 digits.';
    return null;
  }

  // Tehsil / Sub-district (alphabets and spaces only)
  if (/^(tehsil|sub_district|sub_district_id|subDistrict|subDistrictId)$/i.test(key)) {
    if (!/^[a-zA-Z\s]+$/.test(value)) return 'Tehsil must contain only letters.';
    if (value.length < 2) return 'Tehsil must be at least 2 characters.';
    if (value.length > 50) return 'Tehsil cannot exceed 50 characters.';
    return null;
  }

  // Aadhaar Number Category
  if (/^(aadhar|aadharNumber|aadhaar|aadhaarNumber|aadhaar_number)$/i.test(key)) {
    const clean = value.replace(/\D/g, '');
    if (clean.length !== 12) return 'Aadhaar must be exactly 12 digits.';
    return null;
  }

  // PAN Number Category
  if (/^(pan|panNumber|pan_number)$/i.test(key)) {
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
    if (!panRegex.test(value.toUpperCase())) return 'Invalid PAN format (e.g. ABCDE1234F).';
    return null;
  }

  // Email Category
  if (/^(email|officialEmail|official_email)$/i.test(key)) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(value)) return 'Please enter a valid email address.';
    return null;
  }

  // Names (Consumer Name, Account Holder Name, etc.)
  if (/^(name|consumerName|consumer_name|fatherName|father_name|motherName|mother_name|subsidyAccountHolder|loanAccountHolder)$/i.test(key)) {
    if (!/^[a-zA-Z\s.]+$/.test(value)) return 'Name must contain only letters.';
    if (value.length < 2) return 'Name must be at least 2 characters.';
    if (value.length > 100) return 'Name cannot exceed 100 characters.';
    return null;
  }

  // Bank Account Number Category
  if (/^(accountNo|accountNumber|account_no|bankAccount|subsidyAccountNo|loanAccountNo|subsidy_account_no|loan_account_no)$/i.test(key)) {
    const clean = value.replace(/\s+/g, '');
    if (!/^\d+$/.test(clean)) return 'Account number must contain only numbers.';
    if (clean.length < 9 || clean.length > 20) return 'Account number must be between 9 and 20 digits.';
    return null;
  }

  // Bank IFSC Code Category
  if (/^(ifscCode|ifsc_code|ifsc|janSamarthIfsc|subsidyIfsc|loanIfsc|jan_samarth_ifsc|subsidy_ifsc|loan_ifsc)$/i.test(key)) {
    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    if (!ifscRegex.test(value.toUpperCase())) return 'Invalid IFSC format (e.g. SBIN0001234).';
    return null;
  }

  // Bank & Branch Names
  if (/^(janSamarthBank|subsidyBank|loanBank|janSamarthBranch|subsidyBranch|loanBranch)$/i.test(key)) {
    if (!/^[a-zA-Z\s.&'-]+$/.test(value)) return 'Bank/branch name must contain letters only.';
    if (value.length < 2) return 'Must be at least 2 characters.';
    return null;
  }

  // Electricity / Consumer Number
  if (/^(electricityNumber|electricity_number)$/i.test(key)) {
    const clean = value.replace(/\s+/g, '');
    if (!/^\d+$/.test(clean)) return 'Electricity number must contain only numbers.';
    if (clean.length < 8 || clean.length > 15) return 'Electricity number must be 8 to 15 digits.';
    return null;
  }

  // Consumer Number (K Number) - Strictly digits only
  if (/^(consumerNo|consumer_no|consumerNumber|consumer_number)$/i.test(key)) {
    const clean = value.replace(/\s+/g, '');
    if (!/^\d+$/.test(clean)) return 'Consumer number must contain only numbers.';
    if (clean.length < 3) return 'Consumer number must be at least 3 digits.';
    if (clean.length > 20) return 'Consumer number cannot exceed 20 digits.';
    return null;
  }

  // Meter Numbers
  if (/^(netMeterNo|solarMeterNo|meterNo|meter_no)$/i.test(key)) {
    if (value.length < 3) return 'Meter number must be at least 3 characters.';
    if (value.length > 50) return 'Meter number cannot exceed 50 characters.';
    return null;
  }

  // Latitude
  if (key === 'latitude') {
    const num = Number(value);
    if (isNaN(num) || num < -90 || num > 90) return 'Latitude must be between -90 and 90.';
    return null;
  }

  // Longitude
  if (key === 'longitude') {
    const num = Number(value);
    if (isNaN(num) || num < -180 || num > 180) return 'Longitude must be between -180 and 180.';
    return null;
  }

  // Existing Installed Capacity (Optional: allows blank, null, 0, or any positive number)
  if (/^(existingInstalledCapacity|existing_installed_capacity|existing_capacity)$/i.test(key)) {
    if (value === '' || value === null || value === undefined) return null;
    const num = Number(value);
    if (isNaN(num) || num < 0) return 'Must be 0 or a valid positive number.';
    return null;
  }

  // Capacities / Loads
  if (/^(supportCapacity|sanctionedLoad|approvedCapacity|appliedCapacity|pvCapacity|inverterCapacity)$/i.test(key)) {
    const num = Number(value);
    if (isNaN(num) || num < 0) return 'Must be a valid positive number.';
    return null;
  }

  // Financial Amounts / Costs
  if (/^(projectCost|pmSubsidyAmount|cmSubsidyAmount|amount|salaryCtc)$/i.test(key)) {
    const num = Number(value);
    if (isNaN(num) || num < 0) return 'Must be a valid amount (0 or positive).';
    return null;
  }

  // Quantities
  if (/^(pvQuantity|inverterQuantity)$/i.test(key)) {
    const num = Number(value);
    if (isNaN(num) || !Number.isInteger(num) || num < 0) return 'Must be a whole number (0 or positive).';
    return null;
  }

  // Dates
  if (/^(dob|feasibilityApprovalDate|installationDate|paymentDate|subsidyApprovalDate|pmSubsidyApprovalDate|cmSubsidyApprovalDate|marriageDate)$/i.test(key)) {
    const d = new Date(value);
    if (isNaN(d.getTime())) return 'Please select a valid date.';
    return null;
  }

  return null;
};

/**
 * Validates an entire object of field values, returning an error dictionary { [key]: errorString }.
 */
export const validateAllFields = (formObj, keysToValidate) => {
  const errors = {};
  const keys = keysToValidate || Object.keys(formObj);
  for (const k of keys) {
    const err = validateField(k, formObj[k]);
    if (err) errors[k] = err;
  }
  return errors;
};

/**
 * Reusable error message component rendered right below form fields.
 */
export const FieldError = ({ error }) => {
  if (!error) return null;
  return (
    <span
      className="field-validation-error"
      style={{
        color: '#dc2626',
        fontSize: '11px',
        marginTop: '3px',
        display: 'block',
        fontWeight: 500,
        lineHeight: 1.3,
      }}
    >
      {error}
    </span>
  );
};
