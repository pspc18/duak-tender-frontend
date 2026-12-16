import { useEffect, useState } from 'react';
import {
  CircleDollarSign,
  CreditCard,
  IndianRupee,
  LoaderCircle,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { validateField, FieldError } from '../utils/fieldValidation';

const formatCurrency = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));

export default function PaymentStageForm({ leadId, readOnly = false }) {
  const [payments, setPayments] = useState([]);
  const [paymentModes, setPaymentModes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const validateRowField = (idx, field, value) => {
    let err = null;
    if (value !== '' && value !== null && value !== undefined) {
      if (field === 'amount') {
        const num = Number(value);
        if (isNaN(num) || num <= 0) {
          err = 'Amount must be greater than 0.';
        }
      } else if (field === 'paymentDate') {
        const d = new Date(value);
        if (isNaN(d.getTime())) {
          err = 'Please select a valid date.';
        }
      }
    }
    setFieldErrors((prev) => ({
      ...prev,
      [`${idx}_${field}`]: err,
    }));
    return err;
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await api(`/leads/${leadId}/payments`);
      setPaymentModes(data.paymentModes || []);
      if (data.payments && data.payments.length > 0) {
        setPayments(data.payments);
      } else {
        setPayments([
          {
            paymentModeId: '',
            amount: '',
            transactionId: '',
            paymentDate: new Date().toISOString().split('T')[0],
            description: '',
          },
        ]);
      }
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

  const addRow = () => {
    if (readOnly) return;
    setPayments((prev) => [
      ...prev,
      {
        paymentModeId: '',
        amount: '',
        transactionId: '',
        paymentDate: new Date().toISOString().split('T')[0],
        description: '',
      },
    ]);
  };

  const removeRow = (index) => {
    if (readOnly) return;
    setPayments((prev) => prev.filter((_, i) => i !== index));
    setFieldErrors((prev) => {
      const next = {};
      Object.entries(prev).forEach(([key, err]) => {
        const [rowIdxStr, field] = key.split('_');
        const rowIdx = Number(rowIdxStr);
        if (rowIdx < index) {
          next[key] = err;
        } else if (rowIdx > index) {
          next[`${rowIdx - 1}_${field}`] = err;
        }
      });
      return next;
    });
  };

  const updateRow = (index, field, value) => {
    if (readOnly) return;
    setPayments((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
    if (fieldErrors[`${index}_${field}`]) {
      validateRowField(index, field, value);
    }
  };

  const totalAmount = payments.reduce(
    (sum, p) => sum + Number(p.amount || 0),
    0
  );

  const save = async (e) => {
    if (readOnly) return;
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');

    let hasErr = false;
    const errors = {};
    payments.forEach((p, idx) => {
      if (p.amount !== '' && p.amount !== null && p.amount !== undefined) {
        const num = Number(p.amount);
        if (isNaN(num) || num <= 0) {
          errors[`${idx}_amount`] = 'Amount must be greater than 0.';
          hasErr = true;
        }
      }
      if (p.paymentDate) {
        const d = new Date(p.paymentDate);
        if (isNaN(d.getTime())) {
          errors[`${idx}_paymentDate`] = 'Please select a valid date.';
          hasErr = true;
        }
      }
    });

    if (hasErr) {
      setFieldErrors(errors);
      setSaving(false);
      setError('Please fix the validation errors in the form before saving.');
      return;
    }

    try {
      const payload = {
        payments: payments.map((p) => ({
          id: p.id,
          paymentModeId: p.paymentModeId ? Number(p.paymentModeId) : null,
          amount: Number(p.amount || 0),
          transactionId: p.transactionId || null,
          paymentDate: p.paymentDate || null,
          description: p.description || null,
        })),
      };
      const result = await api(`/leads/${leadId}/payments`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setMessage(result.message);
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
        Loading payment details…
      </div>
    );
  }

  return (
    <form className="document-stage-form payment-stage-form" onSubmit={save}>
      <header>
        <CircleDollarSign />
        <div>
          <h3>Payment Collected</h3>
          <p>Bank loan, cash, subsidy or other payment records</p>
        </div>
      </header>

      <div className="document-sequence">
        {/* Total Summary Block */}
        <section className="document-form-block">
          <div className="document-block-title">
            <strong>Payment Summary</strong>
            <span>Total collected from customer</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <IndianRupee style={{ width: '18px', height: '18px', color: '#155faa' }} />
              <span style={{ fontSize: '13px', fontWeight: 800, color: '#173a66' }}>
                Total: {formatCurrency(totalAmount)}
              </span>
            </div>
            <span style={{ fontSize: '8px', color: 'var(--muted)', fontWeight: 600 }}>
              {payments.length} payment record(s)
            </span>
          </div>
        </section>

        {/* Payment Records */}
        {payments.map((payment, idx) => (
          <section className="document-form-block" key={idx}>
            <div className="document-block-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <CreditCard style={{ width: '13px', height: '13px', color: '#1b67b3' }} />
                <strong>Payment Entry #{idx + 1}</strong>
              </div>
              {payments.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  className="danger-button small"
                  style={{ height: '22px', padding: '0 6px', fontSize: '8px', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                  title="Remove this payment"
                >
                  <Trash2 style={{ width: '11px', height: '11px' }} /> Delete
                </button>
              )}
            </div>

            <div className="document-bank-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
              <label>
                Payment Mode
                <select
                  value={payment.paymentModeId || ''}
                  onChange={(e) => updateRow(idx, 'paymentModeId', e.target.value)}
                  required
                >
                  <option value="">Select Mode</option>
                  {paymentModes.map((mode) => (
                    <option key={mode.id} value={mode.id}>
                      {mode.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Amount (₹)
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className={fieldErrors[`${idx}_amount`] ? 'has-field-error' : ''}
                  placeholder="Enter amount"
                  value={payment.amount ?? ''}
                  onChange={(e) => updateRow(idx, 'amount', e.target.value)}
                  onBlur={(e) => validateRowField(idx, 'amount', e.target.value)}
                  required
                />
                <FieldError error={fieldErrors[`${idx}_amount`]} />
              </label>

              <label>
                Transaction ID
                <input
                  type="text"
                  maxLength="500"
                  placeholder="e.g. UPI/Txn Ref"
                  value={payment.transactionId || ''}
                  onChange={(e) => updateRow(idx, 'transactionId', e.target.value)}
                />
              </label>

              <label>
                Payment Date
                <input
                  type="date"
                  className={fieldErrors[`${idx}_paymentDate`] ? 'has-field-error' : ''}
                  value={payment.paymentDate || ''}
                  onChange={(e) => updateRow(idx, 'paymentDate', e.target.value)}
                  onBlur={(e) => validateRowField(idx, 'paymentDate', e.target.value)}
                />
                <FieldError error={fieldErrors[`${idx}_paymentDate`]} />
              </label>

              <label style={{ gridColumn: '1 / -1' }}>
                Description / Notes
                <input
                  type="text"
                  placeholder="Optional payment notes or reference details"
                  value={payment.description || ''}
                  onChange={(e) => updateRow(idx, 'description', e.target.value)}
                />
              </label>
            </div>
          </section>
        ))}

        <div style={{ display: 'flex', justifyContent: 'flex-start', padding: '4px 0' }}>
          <button
            type="button"
            className="secondary-button small"
            onClick={addRow}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', height: '28px', fontSize: '9px', fontWeight: 700 }}
          >
            <Plus style={{ width: '13px', height: '13px' }} /> Add Another Payment
          </button>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}

      {!readOnly && (<footer>
        <small>Keep transaction references updated for financial auditing</small>
        <button className="primary-button" disabled={saving}>
          {saving ? <LoaderCircle className="spin" /> : <Save />}
          {saving ? 'Saving…' : 'Save Payment Details'}
        </button>
      </footer>)}
    </form>
  );
}
