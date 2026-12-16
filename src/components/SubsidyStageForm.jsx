import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  IndianRupee,
  LoaderCircle,
  Save,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

export default function SubsidyStageForm({ leadId, readOnly = false }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pmEligible, setPmEligible] = useState(true);
  const [cmEligible, setCmEligible] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api(`/leads/${leadId}/subsidy-stage`);
      setData(res);
      setPmEligible(res.financials?.pmSubsidyEligible === true);
      setCmEligible(res.financials?.cmSubsidyEligible === true);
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

  const handleSave = async (e) => {
    if (readOnly) return;
    if (e) e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await api(`/leads/${leadId}/subsidy-stage`, {
        method: 'PUT',
        body: JSON.stringify({
          pmSubsidyEligible: pmEligible,
          cmSubsidyEligible: cmEligible,
        }),
      });
      setMessage(res.message || 'Subsidy eligibility updated successfully');
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" />
        Loading subsidy details…
      </div>
    );
  }

  const lead = data?.lead || {};
  const fin = data?.financials || {};

  const pmAmount = Number(fin.pmSubsidyAmount ?? fin.pmSubsidy ?? 0);
  const cmAmount = Number(fin.cmSubsidyAmount ?? fin.cmSubsidy ?? 0);

  const currentTotalSubsidy =
    (pmEligible ? pmAmount : 0) + (cmEligible ? cmAmount : 0);

  return (
    <form className="document-stage-form subsidy-stage-form" onSubmit={handleSave}>
      <header>
        <ShieldCheck />
        <div>
          <h3>Subsidy Processing & Eligibility</h3>
          <p>National Portal & state subsidy status verification and eligibility management</p>
        </div>
      </header>

      <div className="document-sequence">
        {/* Consumer Reference */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Beneficiary & Portal Reference</strong>
            <span>Customer registration details</span>
          </div>
          <div className="document-bank-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            <label>
              Beneficiary Name
              <input type="text" readOnly value={lead.name || '-'} />
            </label>
            <label>
              Consumer No.
              <input type="text" readOnly value={lead.consumer_no || '-'} />
            </label>
            <label>
              Application No.
              <input type="text" readOnly value={lead.application_number || '-'} />
            </label>
          </div>
        </section>

        {/* Subsidy Eligibility & Actions */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Subsidy Eligibility Status</strong>
            <span>Mark PM (Central) or CM (State) subsidy as Eligible or Not Eligible</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px', padding: '6px 0' }}>
            {/* PM Subsidy Card */}
            <div
              style={{
                background: pmEligible ? '#f0fdf4' : '#f8fafc',
                border: `1px solid ${pmEligible ? '#86efac' : '#cbd5e1'}`,
                borderRadius: '8px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '10px',
                transition: 'all 0.2s ease',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: pmEligible ? '#15803d' : '#64748b', textTransform: 'uppercase' }}>
                    PM Subsidy (Central)
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '12px',
                      background: pmEligible ? '#dcfce7' : '#fee2e2',
                      color: pmEligible ? '#166534' : '#991b1b',
                    }}
                  >
                    {pmEligible ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                    {pmEligible ? 'Eligible' : 'Not Eligible'}
                  </span>
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: pmEligible ? '#166534' : '#94a3b8', textDecoration: pmEligible ? 'none' : 'line-through' }}>
                  {formatCurrency(pmAmount)}
                </div>
                <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '4px' }}>
                  Portal Doc: {fin.documentUpdatedPm ? 'Uploaded / Updated' : 'Not marked in qualification'}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid rgba(0,0,0,0.06)', paddingTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setPmEligible(true)}
                  style={{
                    flex: 1,
                    padding: '6px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    borderRadius: '4px',
                    cursor: 'pointer',
                    border: pmEligible ? '1px solid #16a34a' : '1px solid #d1d5db',
                    background: pmEligible ? '#16a34a' : '#ffffff',
                    color: pmEligible ? '#ffffff' : '#374151',
                    transition: 'all 0.15s ease',
                  }}
                >
                  ✓ Eligible
                </button>
                <button
                  type="button"
                  onClick={() => setPmEligible(false)}
                  style={{
                    flex: 1,
                    padding: '6px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    borderRadius: '4px',
                    cursor: 'pointer',
                    border: !pmEligible ? '1px solid #dc2626' : '1px solid #d1d5db',
                    background: !pmEligible ? '#dc2626' : '#ffffff',
                    color: !pmEligible ? '#ffffff' : '#374151',
                    transition: 'all 0.15s ease',
                  }}
                >
                  ✕ Not Eligible
                </button>
              </div>
            </div>

            {/* CM Subsidy Card */}
            <div
              style={{
                background: cmEligible ? '#faf5ff' : '#f8fafc',
                border: `1px solid ${cmEligible ? '#d8b4fe' : '#cbd5e1'}`,
                borderRadius: '8px',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: '10px',
                transition: 'all 0.2s ease',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, color: cmEligible ? '#7e22ce' : '#64748b', textTransform: 'uppercase' }}>
                    CM Subsidy (State)
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '11px',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '12px',
                      background: cmEligible ? '#f3e8ff' : '#fee2e2',
                      color: cmEligible ? '#6b21a8' : '#991b1b',
                    }}
                  >
                    {cmEligible ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                    {cmEligible ? 'Eligible' : 'Not Eligible'}
                  </span>
                </div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: cmEligible ? '#6b21a8' : '#94a3b8', textDecoration: cmEligible ? 'none' : 'line-through' }}>
                  {formatCurrency(cmAmount)}
                </div>
                <div style={{ fontSize: '10.5px', color: '#64748b', marginTop: '4px' }}>
                  Portal Doc: {fin.documentUpdatedCm ? 'Uploaded / Updated' : 'Not marked in qualification'}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid rgba(0,0,0,0.06)', paddingTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setCmEligible(true)}
                  style={{
                    flex: 1,
                    padding: '6px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    borderRadius: '4px',
                    cursor: 'pointer',
                    border: cmEligible ? '1px solid #9333ea' : '1px solid #d1d5db',
                    background: cmEligible ? '#9333ea' : '#ffffff',
                    color: cmEligible ? '#ffffff' : '#374151',
                    transition: 'all 0.15s ease',
                  }}
                >
                  ✓ Eligible
                </button>
                <button
                  type="button"
                  onClick={() => setCmEligible(false)}
                  style={{
                    flex: 1,
                    padding: '6px 10px',
                    fontSize: '11px',
                    fontWeight: 700,
                    borderRadius: '4px',
                    cursor: 'pointer',
                    border: !cmEligible ? '1px solid #dc2626' : '1px solid #d1d5db',
                    background: !cmEligible ? '#dc2626' : '#ffffff',
                    color: !cmEligible ? '#ffffff' : '#374151',
                    transition: 'all 0.15s ease',
                  }}
                >
                  ✕ Not Eligible
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Subsidy Breakdown Summary */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Financial Calculation Summary</strong>
            <span>Effective calculation after applying eligibility status</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px', padding: '6px 0' }}>
            <div style={{ background: '#fff', border: '1px solid #dfe5ed', borderRadius: '4px', padding: '8px' }}>
              <span style={{ fontSize: '8px', color: 'var(--muted)', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>
                Project Total Cost
              </span>
              <strong style={{ fontSize: '12px', color: '#173a66' }}>
                {formatCurrency(fin.projectCost)}
              </strong>
            </div>

            <div style={{ background: pmEligible ? '#f0fdf4' : '#f8fafc', border: `1px solid ${pmEligible ? '#bbf7d0' : '#e2e8f0'}`, borderRadius: '4px', padding: '8px' }}>
              <span style={{ fontSize: '8px', color: pmEligible ? '#15803d' : '#64748b', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>
                Effective PM Subsidy
              </span>
              <strong style={{ fontSize: '12px', color: pmEligible ? '#166534' : '#94a3b8' }}>
                {pmEligible ? formatCurrency(pmAmount) : '₹0.00 (Not Eligible)'}
              </strong>
            </div>

            <div style={{ background: cmEligible ? '#faf5ff' : '#f8fafc', border: `1px solid ${cmEligible ? '#e9d5ff' : '#e2e8f0'}`, borderRadius: '4px', padding: '8px' }}>
              <span style={{ fontSize: '8px', color: cmEligible ? '#7e22ce' : '#64748b', display: 'block', textTransform: 'uppercase', fontWeight: 700 }}>
                Effective CM Subsidy
              </span>
              <strong style={{ fontSize: '12px', color: cmEligible ? '#6b21a8' : '#94a3b8' }}>
                {cmEligible ? formatCurrency(cmAmount) : '₹0.00 (Not Eligible)'}
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '4px', padding: '8px 12px', marginTop: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <IndianRupee style={{ width: '15px', height: '15px', color: '#1d4ed8' }} />
              <strong style={{ fontSize: '11px', color: '#1e40af' }}>Total Claimable Subsidy:</strong>
            </div>
            <strong style={{ fontSize: '13px', color: '#1e40af' }}>
              {formatCurrency(currentTotalSubsidy)}
            </strong>
          </div>
        </section>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '14px' }}>
        <button
          type="submit"
          disabled={saving}
          className="primary-button"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: '150px', justifyContent: 'center' }}
        >
          {saving ? <LoaderCircle className="spin" size={14} /> : <Save size={14} />}
          {saving ? 'Saving...' : 'Save Subsidy Status'}
        </button>
      </div>

      {message && (
        <div className="alert success" style={{ marginTop: '10px' }}>
          <CheckCircle2 size={14} /> {message}
        </div>
      )}
      {error && (
        <div className="alert error" style={{ marginTop: '10px' }}>
          <AlertCircle size={14} /> {error}
        </div>
      )}

      {!readOnly && (<footer>
        <small>Update the step status in the right sidebar to track application progress on the national portal</small>
      </footer>)}
    </form>
  );
}
