import { useEffect, useState } from 'react'
import { ExternalLink, LoaderCircle, LocateFixed, MapPin, Save, UserRound } from 'lucide-react'
import { api } from '../api/client'
import { validateField, validateAllFields, FieldError } from '../utils/fieldValidation'

const empty={name:'',fatherName:'',consumerNo:'',newMeterNo:'',feederName:'',gender:'',email:'',address:'',clientStatus:'ACTIVE',stateId:'',districtId:'',subDistrict:'',cityId:'',zipCode:'',supportCapacity:'',discomId:'',bankLoanRequired:'',latitude:'',longitude:''}
export default function LeadInformationForm({ leadId, onSaved, readOnly = false }) {
  const [form, setForm] = useState(empty);
  const [fieldErrors, setFieldErrors] = useState({});
  const [states, setStates] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [cities, setCities] = useState([]);
  const [discoms, setDiscoms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const validateFieldLive = (name, val) => {
    const err = validateField(name, val);
    setFieldErrors((prev) => ({ ...prev, [name]: err }));
    return err;
  };

  const change = (name, value) => {
    if (readOnly) return;
    setForm((old) => ({ ...old, [name]: value }));
    if (fieldErrors[name]) validateFieldLive(name, value);
  };

  const handleAutoDetectLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setDetectingLocation(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude).toFixed(7);
        const lng = Number(pos.coords.longitude).toFixed(7);
        setForm((prev) => ({ ...prev, latitude: lat, longitude: lng }));
        setFieldErrors((prev) => ({ ...prev, latitude: null, longitude: null }));
        setDetectingLocation(false);
        setMessage(`Current location detected: ${lat}, ${lng}`);
      },
      (err) => {
        setDetectingLocation(false);
        let errMsg = 'Failed to get current location.';
        if (err.code === 1) errMsg = 'Location permission denied. Please allow location access in your browser settings.';
        else if (err.code === 2) errMsg = 'Location position unavailable. Please ensure GPS is enabled.';
        else if (err.code === 3) errMsg = 'Location request timed out. Please try again.';
        setError(errMsg);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handleOpenGoogleMaps = () => {
    const destLat = form.latitude;
    const destLng = form.longitude;
    if (destLat === '' || destLat === null || destLat === undefined || destLng === '' || destLng === null || destLng === undefined) {
      setError('Please enter or detect site Latitude and Longitude first.');
      return;
    }
    const url = `https://www.google.com/maps?q=${encodeURIComponent(destLat + ',' + destLng)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  useEffect(() => {
    Promise.all([api(`/leads/${leadId}/lead-information`), api('/form-options')])
      .then(([result, geo]) => {
        const x = result.item;
        setForm({
          name: x.name || '',
          fatherName: x.father_name || '',
          consumerNo: x.consumer_no || '',
          newMeterNo: x.new_meter_no || '',
          feederName: x.feeder_name || '',
          gender: (x.gender || '').toLowerCase(),
          email: x.email || '',
          address: x.address || '',
          clientStatus: (x.client_status || 'ACTIVE').toUpperCase() === 'DECEASED' ? 'DECEASED' : 'ACTIVE',
          stateId: x.state_id || '',
          districtId: x.district_id || '',
          subDistrict: x.sub_district || '',
          cityId: x.city_id || '',
          zipCode: x.zip_code || '',
          supportCapacity: x.support_capacity ?? '',
          discomId: x.discom_id || '',
          bankLoanRequired: (x.bank_loan_required || '').toLowerCase(),
          latitude: x.latitude ?? '',
          longitude: x.longitude ?? '',
        });
        setDiscoms(result.discoms || []);
        setStates(geo.states || []);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [leadId]);

  useEffect(() => {
    if (!form.stateId) {
      setDistricts([]);
      return;
    }
    api(`/form-options?stateIds=${form.stateId}`).then((x) => setDistricts(x.districts || []));
  }, [form.stateId]);

  useEffect(() => {
    if (!form.districtId) {
      setCities([]);
      return;
    }
    api(`/form-options?districtIds=${form.districtId}`).then((x) => setCities(x.cities || []));
  }, [form.districtId]);

  const save = async (e) => {
    e.preventDefault();
    if (readOnly) return;
    const errors = validateAllFields(form, ['name', 'consumerNo', 'email', 'zipCode', 'supportCapacity', 'latitude', 'longitude']);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError('Please fix the highlighted field errors before saving.');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const result = await api(`/leads/${leadId}/lead-information`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setMessage(result.message);
      onSaved?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <div className="lead-info-loading">
        <LoaderCircle className="spin" />
        Loading consumer information…
      </div>
    );

  return (
    <form className="lead-information-form" onSubmit={save}>
      <header>
        <UserRound />
        <div>
          <h3>Consumer Information</h3>
          <p>{readOnly ? 'View lead information (Read Only)' : 'Manage lead information'}</p>
        </div>
      </header>
      <div className="lead-info-fields">
        <label>
          Consumer Name
          <input
            required
            minLength="2"
            className={fieldErrors.name ? 'has-field-error' : ''}
            value={form.name}
            disabled={readOnly}
            onChange={(e) => change('name', e.target.value)}
            onBlur={(e) => validateFieldLive('name', e.target.value)}
          />
          <FieldError error={fieldErrors.name} />
        </label>
        <label>
          Father&apos;s Name
          <input
            maxLength="255"
            placeholder="Enter father's name"
            value={form.fatherName}
            disabled={readOnly}
            onChange={(e) => change('fatherName', e.target.value)}
          />
        </label>
        <label>
          Consumer No. (K No)
          <input
            className={fieldErrors.consumerNo ? 'has-field-error' : ''}
            value={form.consumerNo}
            disabled={readOnly}
            onChange={(e) => change('consumerNo', e.target.value)}
            onBlur={(e) => validateFieldLive('consumerNo', e.target.value)}
          />
          <FieldError error={fieldErrors.consumerNo} />
        </label>
        <label>
          New Meter No.
          <input
            value={form.newMeterNo}
            disabled={readOnly}
            placeholder="e.g. H1197922"
            onChange={(e) => change('newMeterNo', e.target.value)}
          />
        </label>
        <label>
          Feeder Name
          <input
            value={form.feederName}
            disabled={readOnly}
            placeholder="e.g. ISARDA CITY"
            onChange={(e) => change('feederName', e.target.value)}
          />
        </label>
        <label>
          Gender
          <select
            value={form.gender}
            disabled={readOnly}
            onChange={(e) => change('gender', e.target.value)}
          >
            <option value="">Select</option>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label>
          Email ID
          <input
            type="email"
            className={fieldErrors.email ? 'has-field-error' : ''}
            value={form.email}
            disabled={readOnly}
            onChange={(e) => change('email', e.target.value)}
            onBlur={(e) => validateFieldLive('email', e.target.value)}
          />
          <FieldError error={fieldErrors.email} />
        </label>
        <label className="span-2">
          Address
          <input
            value={form.address}
            disabled={readOnly}
            onChange={(e) => change('address', e.target.value)}
          />
        </label>
        <label>
          State
          <select
            value={form.stateId}
            disabled={readOnly}
            onChange={(e) =>
              setForm({ ...form, stateId: e.target.value, districtId: '', cityId: '' })
            }
          >
            <option value="">Select State</option>
            {states.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          District
          <select
            value={form.districtId}
            disabled={readOnly}
            onChange={(e) => setForm({ ...form, districtId: e.target.value, cityId: '' })}
          >
            <option value="">Select District</option>
            {districts.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tehsil
          <input
            value={form.subDistrict}
            disabled={readOnly}
            onChange={(e) => change('subDistrict', e.target.value)}
          />
        </label>
        <label>
          City
          <select
            value={form.cityId}
            disabled={readOnly}
            onChange={(e) => change('cityId', e.target.value)}
          >
            <option value="">Select City</option>
            {cities.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Pin Code
          <input
            inputMode="numeric"
            maxLength="6"
            pattern="\d{6}"
            placeholder="Enter 6-digit pin code"
            className={fieldErrors.zipCode ? 'has-field-error' : ''}
            value={form.zipCode}
            disabled={readOnly}
            onChange={(e) => change('zipCode', e.target.value.replace(/\D/g, '').slice(0, 6))}
            onBlur={(e) => validateFieldLive('zipCode', e.target.value)}
          />
          <FieldError error={fieldErrors.zipCode} />
        </label>
        <label>
          Applied Solar Plant
          <input
            type="number"
            min="0"
            step="0.001"
            className={fieldErrors.supportCapacity ? 'has-field-error' : ''}
            value={form.supportCapacity}
            disabled={readOnly}
            onChange={(e) => change('supportCapacity', e.target.value)}
            onBlur={(e) => validateFieldLive('supportCapacity', e.target.value)}
          />
          <FieldError error={fieldErrors.supportCapacity} />
        </label>
        <label className="span-2">
          DISCOM
          <select
            value={form.discomId}
            disabled={readOnly}
            onChange={(e) => change('discomId', e.target.value)}
          >
            <option value="">Select DISCOM</option>
            {discoms.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
                {x.short_name ? ` (${x.short_name})` : ''}
              </option>
            ))}
          </select>
        </label>
        <label>
          Bank Loan
          <select
            value={form.bankLoanRequired}
            disabled={readOnly}
            onChange={(e) => change('bankLoanRequired', e.target.value)}
          >
            <option value="">Select</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>Status</span>
          <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
            {[
              { value: 'ACTIVE', label: 'ACTIVE', dot: '#22c55e', activeBg: '#f0fdf4', activeBorder: '#16a34a', activeText: '#15803d' },
              { value: 'DECEASED', label: 'DECEASED', dot: '#ef4444', activeBg: '#fef2f2', activeBorder: '#dc2626', activeText: '#b91c1c' },
            ].map((opt) => {
              const selected = (form.clientStatus || 'ACTIVE') === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={readOnly}
                  onClick={() => change('clientStatus', opt.value)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: `1.5px solid ${selected ? opt.activeBorder : '#cbd5e1'}`,
                    backgroundColor: selected ? opt.activeBg : '#ffffff',
                    color: selected ? opt.activeText : '#475569',
                    fontWeight: selected ? 700 : 500,
                    fontSize: '13px',
                    cursor: readOnly ? 'not-allowed' : 'pointer',
                    opacity: readOnly && !selected ? 0.6 : 1,
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span
                    style={{
                      width: '10px',
                      height: '10px',
                      borderRadius: '999px',
                      backgroundColor: opt.dot,
                      display: 'inline-block',
                      boxShadow: selected ? `0 0 0 2px ${opt.activeBg}` : 'none',
                    }}
                  />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <section className="document-form-block" style={{ margin: '0 10px 10px' }}>
        <div className="document-block-title" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <strong>Site GPS Coordinates & Google Maps</strong>
            <span>Set site latitude and longitude manually or detect automatically via GPS</span>
          </div>
          {form.latitude !== '' && form.latitude !== null && form.longitude !== '' && form.longitude !== null ? (
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#0369a1', background: '#e0f2fe', padding: '4px 10px', borderRadius: '12px', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <MapPin size={13} />
              {form.latitude}, {form.longitude}
            </span>
          ) : null}
        </div>

        <div className="document-bank-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <label>
            Latitude (Lat)
            <input
              type="number"
              step="any"
              placeholder="e.g. 26.9124336"
              className={fieldErrors.latitude ? 'has-field-error' : ''}
              value={form.latitude ?? ''}
              disabled={readOnly}
              onChange={(e) => change('latitude', e.target.value)}
              onBlur={(e) => validateFieldLive('latitude', e.target.value)}
            />
            <FieldError error={fieldErrors.latitude} />
          </label>

          <label>
            Longitude (Lon)
            <input
              type="number"
              step="any"
              placeholder="e.g. 75.7872709"
              className={fieldErrors.longitude ? 'has-field-error' : ''}
              value={form.longitude ?? ''}
              disabled={readOnly}
              onChange={(e) => change('longitude', e.target.value)}
              onBlur={(e) => validateFieldLive('longitude', e.target.value)}
            />
            <FieldError error={fieldErrors.longitude} />
          </label>
        </div>

        <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {!readOnly && (
            <button
              type="button"
              className="secondary-button"
              disabled={detectingLocation}
              onClick={handleAutoDetectLocation}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              title="Detect current device GPS coordinates"
            >
              {detectingLocation ? <LoaderCircle size={14} className="spin" /> : <LocateFixed size={14} />}
              {detectingLocation ? 'Detecting GPS…' : 'Auto Detect Location'}
            </button>
          )}

          <button
            type="button"
            className="secondary-button"
            disabled={form.latitude === '' || form.latitude === null || form.longitude === '' || form.longitude === null}
            onClick={handleOpenGoogleMaps}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            title="Open site pin on Google Maps"
          >
            <MapPin size={14} />
            View on Google Maps
            <ExternalLink size={12} style={{ opacity: 0.7 }} />
          </button>
        </div>
      </section>
      {error && <div className="alert error">{error}</div>}
      {message && <div className="alert success">{message}</div>}
      {!readOnly && (
        <footer>
          <button className="primary-button" disabled={saving}>
            {saving ? <LoaderCircle className="spin" /> : <Save />}
            {saving ? 'Saving…' : 'Save Information'}
          </button>
        </footer>
      )}
    </form>
  );
}
