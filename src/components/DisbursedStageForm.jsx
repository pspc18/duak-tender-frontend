import { useEffect, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
  IndianRupee,
  LoaderCircle,
  Save,
} from 'lucide-react';
import { api } from '../api/client';
import { validateField, FieldError } from '../utils/fieldValidation';

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

export default function DisbursedStageForm({ leadId, readOnly = false }) {
  const [data, setData] = useState(null);
  const [pmDate, setPmDate] = useState('');
  const [cmDate, setCmDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingPm, setSavingPm] = useState(false);
  const [savingCm, setSavingCm] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pmFieldError, setPmFieldError] = useState(null);
  const [cmFieldError, setCmFieldError] = useState(null);

  const validatePm = (val) => {
    const err = validateField('pmSubsidyApprovalDate', val);
    setPmFieldError(err);
    return err;
  };

  const validateCm = (val) => {
    const err = validateField('cmSubsidyApprovalDate', val);
    setCmFieldError(err);
    return err;
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await api(`/leads/${leadId}/disbursed-stage`);
      setData(res);
      setPmDate(res.pmSubsidyApprovalDate || res.subsidyApprovalDate || '');
      setCmDate(res.cmSubsidyApprovalDate || '');
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [leadId]);

  const savePmDate = async (e) => {
    if (e) e.preventDefault();
    if (readOnly) return;
    const err = validatePm(pmDate);
    if (err) {
      setError('Please fix the validation error before saving PM subsidy date.');
      return;
    }
    setSavingPm(true);
    setError('');
    setMessage('');
    try {
      const result = await api(`/leads/${leadId}/disbursed-stage`, {
        method: 'PUT',
        body: JSON.stringify({ type: 'pm', pmSubsidyApprovalDate: pmDate || null }),
      });
      setMessage(result.message || 'PM subsidy approval date saved successfully');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingPm(false);
    }
  };

  const saveCmDate = async (e) => {
    if (e) e.preventDefault();
    if (readOnly) return;
    const err = validateCm(cmDate);
    if (err) {
      setError('Please fix the validation error before saving CM subsidy date.');
      return;
    }
    setSavingCm(true);
    setError('');
    setMessage('');
    try {
      const result = await api(`/leads/${leadId}/disbursed-stage`, {
        method: 'PUT',
        body: JSON.stringify({ type: 'cm', cmSubsidyApprovalDate: cmDate || null }),
      });
      setMessage(result.message || 'CM subsidy approval date saved successfully');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingCm(false);
    }
  };

  if (loading) {
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" />
        Loading disbursement details…
      </div>
    );
  }

  const fin = data?.financials || {};
  const isPmDisbursed = Boolean(data?.pmSubsidyApprovalDate || (data?.subsidyApprovalDate && !data?.cmSubsidyApprovalDate));
  const isCmDisbursed = Boolean(data?.cmSubsidyApprovalDate);

  return (
    <div className="document-stage-form disbursed-stage-form">
      <header>
        <CheckCircle2 />
        <div>
          <h3>Disbursed & Final Clearance</h3>
          <p>PM & CM subsidy approval dates and final disbursement release confirmation</p>
        </div>
      </header>

      <div className="document-sequence">
        {/* PM Subsidy Approval Date Block */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>PM Subsidy Approval Date</strong>
            <span>Enter the official date when PM Surya Ghar subsidy was approved / disbursed</span>
          </div>

          <div className="document-bank-grid" style={{ gridTemplateColumns: '220px auto', alignItems: 'flex-end', gap: '12px' }}>
            <label>
              PM Approval Date
              <input
                type="date"
                className={pmFieldError ? 'has-field-error' : ''}
                value={pmDate || ''}
                disabled={readOnly}
                onChange={(e) => {
                  setPmDate(e.target.value);
                  if (pmFieldError) validatePm(e.target.value);
                }}
                onBlur={(e) => validatePm(e.target.value)}
              />
              <FieldError error={pmFieldError} />
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingBottom: '2px' }}>
              {!readOnly && (
                <button
                  type="button"
                  className="primary-button small"
                  disabled={savingPm}
                  onClick={savePmDate}
                  style={{
                    height: '32px',
                    fontSize: '11px',
                    backgroundColor: '#16a34a',
                    borderColor: '#16a34a',
                    color: '#fff',
                    boxShadow: '0 2px 6px rgba(22, 163, 74, 0.25)',
                    cursor: 'pointer'
                  }}
                >
                  {savingPm ? <LoaderCircle className="spin" size={13} /> : <CheckCircle2 size={13} />}
                  {savingPm ? 'Saving…' : 'PM Subsidy Disbursed'}
                </button>
              )}
              {data?.pmSubsidyApprovalDate && (
                <span style={{ fontSize: '11px', color: '#166534', background: '#dcfce7', border: '1px solid #bbf7d0', padding: '4px 8px', borderRadius: '4px', fontWeight: 600 }}>
                  ✓ Disbursed: {data.pmSubsidyApprovalDate}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* CM Subsidy Approval Date Block */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>CM Subsidy Approval Date</strong>
            <span>Enter the official date when State CM Portal subsidy was approved / disbursed</span>
          </div>

          <div className="document-bank-grid" style={{ gridTemplateColumns: '220px auto', alignItems: 'flex-end', gap: '12px' }}>
            <label>
              CM Approval Date
              <input
                type="date"
                className={cmFieldError ? 'has-field-error' : ''}
                value={cmDate || ''}
                disabled={readOnly}
                onChange={(e) => {
                  setCmDate(e.target.value);
                  if (cmFieldError) validateCm(e.target.value);
                }}
                onBlur={(e) => validateCm(e.target.value)}
              />
              <FieldError error={cmFieldError} />
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingBottom: '2px' }}>
              {!readOnly && (
                <button
                  type="button"
                  className="primary-button small"
                  disabled={savingCm}
                  onClick={saveCmDate}
                  style={{
                    height: '32px',
                    fontSize: '11px',
                    backgroundColor: '#16a34a',
                    borderColor: '#16a34a',
                    color: '#fff',
                    boxShadow: '0 2px 6px rgba(22, 163, 74, 0.25)',
                    cursor: 'pointer'
                  }}
                >
                  {savingCm ? <LoaderCircle className="spin" size={13} /> : <CheckCircle2 size={13} />}
                  {savingCm ? 'Saving…' : 'CM Subsidy Disbursed'}
                </button>
              )}
              {data?.cmSubsidyApprovalDate && (
                <span style={{ fontSize: '11px', color: '#166534', background: '#dcfce7', border: '1px solid #bbf7d0', padding: '4px 8px', borderRadius: '4px', fontWeight: 600 }}>
                  ✓ Disbursed: {data.cmSubsidyApprovalDate}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Financial Summary */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Disbursement Summary</strong>
            <span>Active subsidy release status & amounts</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '10px', padding: '6px 0' }}>
            {/* PM Subsidy Card */}
            <div style={{
              background: isPmDisbursed ? '#f0fdf4' : '#fff',
              border: isPmDisbursed ? '1px solid #86efac' : '1px solid #dfe5ed',
              borderRadius: '6px',
              padding: '10px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontSize: '9px', color: isPmDisbursed ? '#15803d' : 'var(--muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  PM Subsidy
                </span>
                {isPmDisbursed ? (
                  <span style={{ fontSize: '9px', background: '#dcfce7', color: '#166534', padding: '1px 5px', borderRadius: '3px', fontWeight: 600 }}>
                    Disbursed
                  </span>
                ) : (
                  <span style={{ fontSize: '9px', background: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: '3px', fontWeight: 600 }}>
                    Pending
                  </span>
                )}
              </div>
              <strong style={{ fontSize: '14px', color: isPmDisbursed ? '#15803d' : '#1e293b', display: 'block' }}>
                {formatCurrency(fin.pmSubsidy)}
              </strong>
              {data?.pmSubsidyApprovalDate && (
                <small style={{ fontSize: '9px', color: '#16a34a' }}>Disbursed: {data.pmSubsidyApprovalDate}</small>
              )}
            </div>

            {/* CM Subsidy Card */}
            <div style={{
              background: isCmDisbursed ? '#f0fdf4' : '#fff',
              border: isCmDisbursed ? '1px solid #86efac' : '1px solid #dfe5ed',
              borderRadius: '6px',
              padding: '10px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontSize: '9px', color: isCmDisbursed ? '#15803d' : 'var(--muted)', textTransform: 'uppercase', fontWeight: 700 }}>
                  CM Subsidy
                </span>
                {isCmDisbursed ? (
                  <span style={{ fontSize: '9px', background: '#dcfce7', color: '#166534', padding: '1px 5px', borderRadius: '3px', fontWeight: 600 }}>
                    Disbursed
                  </span>
                ) : (
                  <span style={{ fontSize: '9px', background: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: '3px', fontWeight: 600 }}>
                    Pending
                  </span>
                )}
              </div>
              <strong style={{ fontSize: '14px', color: isCmDisbursed ? '#15803d' : '#1e293b', display: 'block' }}>
                {formatCurrency(fin.cmSubsidy)}
              </strong>
              {data?.cmSubsidyApprovalDate && (
                <small style={{ fontSize: '9px', color: '#16a34a' }}>Disbursed: {data.cmSubsidyApprovalDate}</small>
              )}
            </div>

            {/* Total Disbursed Card */}
            <div style={{
              background: fin.totalDisbursed > 0 ? '#ecfdf5' : '#f8fafc',
              border: fin.totalDisbursed > 0 ? '1px solid #6ee7b7' : '1px solid #cbd5e1',
              borderRadius: '6px',
              padding: '10px'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <span style={{ fontSize: '9px', color: fin.totalDisbursed > 0 ? '#047857' : '#64748b', textTransform: 'uppercase', fontWeight: 700 }}>
                  Total Disbursed Amount
                </span>
                <span style={{ fontSize: '9px', background: fin.totalDisbursed > 0 ? '#d1fae5' : '#e2e8f0', color: fin.totalDisbursed > 0 ? '#065f46' : '#475569', padding: '1px 5px', borderRadius: '3px', fontWeight: 600 }}>
                  Eligible: {formatCurrency(fin.totalSubsidy)}
                </span>
              </div>
              <strong style={{ fontSize: '15px', color: fin.totalDisbursed > 0 ? '#047857' : '#0f172a', display: 'block' }}>
                {formatCurrency(fin.totalDisbursed)}
              </strong>
              <small style={{ fontSize: '9px', color: '#64748b' }}>
                {fin.totalDisbursed === fin.totalSubsidy && fin.totalSubsidy > 0
                  ? '✓ 100% Fully Disbursed'
                  : fin.totalDisbursed > 0
                    ? `Remaining: ${formatCurrency(Math.max(0, fin.totalSubsidy - fin.totalDisbursed))}`
                    : 'Awaiting subsidy disbursement'}
              </small>
            </div>
          </div>
        </section>
      </div>

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}

      {!readOnly && (
        <footer>
          <small>Mark status as Completed in sidebar when bank transfer is confirmed</small>
        </footer>
      )}
    </div>
  );
}
