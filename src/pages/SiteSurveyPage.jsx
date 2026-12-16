import { useEffect, useState, useRef, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Download,
  Eye,
  FileCheck,
  FileText,
  HelpCircle,
  IndianRupee,
  Info,
  Landmark,
  Layers,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Printer,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserCheck,
  Wrench,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { api, resolveMediaUrl } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import DocumentPreviewModal from '../components/DocumentPreviewModal';

const initialData = {
  // General & Site Position
  surveyType: 'post_installation_audit', // 'pre_installation_feasibility', 'post_installation_audit', 'routine_maintenance'
  surveyDate: new Date().toISOString().slice(0, 10),
  inspectorName: '',
  inspectorPhone: '',
  installerId: '',
  installerName: '',
  installerPhone: '',
  latitude: '',
  longitude: '',
  roofType: 'rcc_flat', // 'rcc_flat', 'tin_shed', 'asbestos', 'clay_tile', 'gazebo_elevated', 'ground'
  roofCondition: 'good', // 'good', 'minor_cracks', 'needs_waterproofing', 'weak_structure'
  roofAreaSqFt: '',
  arrayOrientation: 'true_south', // 'true_south', 'south_east', 'south_west', 'east_west'
  tiltAngleDeg: '20',
  shadowObstacles: [], // ['parapet_wall', 'water_tank', 'trees', 'chimney', 'neighboring_building', 'dish_antenna']
  positioningChoice: 'optimal', // 'optimal', 'sub_optimal', 'poor_excess_wiring'
  positioningNotes: '',

  // Civil & Mounting Hardware
  structureMaterial: 'hdg_galvanized', // 'hdg_galvanized', 'pre_galvanized', 'anodized_aluminum', 'mild_steel'
  fastenersMaterial: 'ss_304', // 'ss_304', 'galvanized', 'mild_steel_iron'
  fastenersTightness: 'all_tight_torqued', // 'all_tight_torqued', 'some_loose_bolts', 'missing_washers'
  groutingAnchoringQuality: 'proper_chemical_anchor', // 'proper_chemical_anchor', 'standard_fastener', 'weight_ballast', 'slab_chipping_damage'
  windLoadBracing: 'adequate_bracing', // 'adequate_bracing', 'moderate_shake', 'no_bracing'
  purlinAlignment: 'levelled_straight', // 'levelled_straight', 'uneven_sagging'
  clampGripType: 'proper_epdm_clamps', // 'proper_epdm_clamps', 'over_tightened_bending', 'under_tightened'
  cutEdgeRustProtection: 'zinc_spray_applied', // 'zinc_spray_applied', 'raw_unprotected_rusting'
  hardwareRemarks: '',

  // PV Modules
  totalModulesCount: '',
  moduleWattageWp: '',
  moduleMake: '',
  moduleTech: 'mono_perc', // 'mono_perc', 'bifacial', 'topcon', 'polycrystalline'
  noBrokenGlass: true,
  noMicroCracks: true,
  noSnailTrails: true,
  noFrameScratches: true,
  thermalGapProvided: true,
  adequateWaterDrainageSlope: true,
  mc4ConnectorsQuality: 'ip68_crimped_properly', // 'ip68_crimped_properly', 'loose_unsealed', 'taped'
  moduleRemarks: '',

  // Cabling & Routing
  dcCableSpec: '4sqmm_solar_uv', // '4sqmm_solar_uv', '6sqmm_solar_uv', 'standard_wire'
  acCableSpec: 'copper_armored', // 'copper_armored', 'aluminum_armored', 'flexible_3core'
  cableProtectionConduit: 'uv_pvc_pipe', // 'uv_pvc_pipe', 'gi_conduit', 'flexible_pipe', 'exposed_bare'
  cableRouteEfficiency: 'shortest_safe_path', // 'shortest_safe_path', 'excessive_coiled_wiring', 'messy_zigzag'
  cableTiesQuality: 'uv_nylon_or_ss', // 'uv_nylon_or_ss', 'hanging_unclipped', 'no_ties'
  dripLoopProvided: true,
  wallPenetrationSealed: true,
  wiringMistakesNotes: '',

  // Inverter & Distribution Boxes
  inverterMake: '',
  inverterCapacityKw: '',
  inverterSerialNo: '',
  inverterLocation: 'shaded_ventilated_wall', // 'shaded_ventilated_wall', 'indoor_room', 'direct_sun_rain', 'poor_ventilation'
  inverterMountingHeight: 'eye_level', // 'eye_level', 'too_high', 'too_low_ground'
  inverterHeatsinkClearance: 'adequate_clearance', // 'adequate_clearance', 'congested_blocked'
  dcdbInstalledWithSpd: true,
  acdbInstalledWithSpd: true,
  crimpingLugsUsed: true,
  polarityTestedCorrect: true,
  vocWithinMpptRange: true,
  inverterBodyEarthed: true,
  inverterStatusCheck: 'normal_generation', // 'normal_generation', 'grid_fault', 'error_code_active'
  inverterRemarks: '',

  // Earthing & Lightning
  earthPitsCount: '3_dedicated_pits', // '3_dedicated_pits', '2_pits', '1_pit', 'common_house_earthing'
  earthPitType: 'chemical_gel_compound', // 'chemical_gel_compound', 'traditional_charcoal_salt', 'pipe'
  earthChamberCoversInstalled: true,
  earthConductorType: 'gi_strip_25x3', // 'gi_strip_25x3', 'copper_wire', 'green_insulated_wire'
  earthContinuityVerified: true,
  measuredEarthResistanceOhm: '2.5',
  lightningArresterInstalled: true,
  laApexCoverageAdequate: true,
  safetyWarningStickersPasted: true,
  earthingRemarks: '',

  // Net Meter & Grid
  netMeterInstalled: true,
  generationMeterInstalled: true,
  antiIslandingTestPass: true,
  gridSyncRemarks: '',

  // Installer Mistakes Checklist
  commonInstallerMistakes: [],
  installerDefectsNotes: '',
  punchListForInstaller: '',
  auditDecision: 'passed', // 'passed', 'conditional_pass', 'failed_rectification_needed'
  overallRating: 5,
  supervisorSummaryNotes: '',
  supervisorSignatureText: '',
};

export default function SiteSurveyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [lead, setLead] = useState(null);
  const [formData, setFormData] = useState(initialData);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('form'); // 'form' | 'report'
  const [previewDoc, setPreviewDoc] = useState(null);

  const fileInputRef = useRef(null);
  const [photoCategory, setPhotoCategory] = useState('structure');
  const [photoCaption, setPhotoCaption] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await api(`/leads/${id}/survey`);
      setLead(res.lead);
      if (res.survey && res.survey.data) {
        setFormData({
          ...initialData,
          ...res.survey.data,
          surveyType: res.survey.survey_type || initialData.surveyType,
          surveyDate: res.survey.survey_date ? res.survey.survey_date.slice(0, 10) : initialData.surveyDate,
          overallRating: res.survey.overall_rating ?? initialData.overallRating,
          auditStatus: res.survey.audit_status || initialData.auditStatus,
          supervisorSignatureText: res.survey.supervisor_signature || user?.name || '',
        });
        setPhotos(Array.isArray(res.survey.photos) ? res.survey.photos : []);
      } else {
        // Prepopulate from lead details
        setFormData((prev) => ({
          ...prev,
          inspectorName: user?.name || '',
          inspectorPhone: user?.phone || '',
          installerName: res.lead.installer_name || '',
          installerPhone: res.lead.installer_phone || '',
          latitude: res.lead.latitude || '',
          longitude: res.lead.longitude || '',
          inverterMake: res.lead.inverter_manufacturer || '',
          inverterCapacityKw: res.lead.inverter_capacity || res.lead.applied_capacity || '',
          moduleMake: res.lead.pv_manufacturer || '',
          moduleWattageWp: res.lead.pv_capacity || '',
          totalModulesCount: res.lead.pv_quantity || '',
          supervisorSignatureText: user?.name || '',
        }));
      }
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const toggleArrayItem = (field, item) => {
    setFormData((prev) => {
      const arr = prev[field] || [];
      return {
        ...prev,
        [field]: arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item],
      };
    });
  };

  const detectLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setDetectingGps(false);
        updateField('latitude', pos.coords.latitude.toFixed(6));
        updateField('longitude', pos.coords.longitude.toFixed(6));
      },
      (err) => {
        setDetectingGps(false);
        setError(`Failed to get location: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const handlePhotoUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingPhotos(true);
    setError('');
    setMessage('');
    try {
      const body = new FormData();
      body.append('category', photoCategory);
      body.append('caption', photoCaption);
      files.forEach((f) => body.append('photos', f));

      const res = await api(`/leads/${id}/survey/photos`, {
        method: 'POST',
        body,
      });

      setPhotos((prev) => [...prev, ...(res.items || [])]);
      setPhotoCaption('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setMessage(res.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploadingPhotos(false);
    }
  };

  const deletePhoto = (photoId) => {
    setPhotos((prev) => prev.filter((p) => p.id !== photoId));
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await api(`/leads/${id}/survey`, {
        method: 'PUT',
        body: JSON.stringify({
          survey_type: formData.surveyType,
          survey_date: formData.surveyDate,
          overall_rating: Number(formData.overallRating || 5),
          audit_status: formData.auditDecision,
          data: formData,
          photos: photos,
          supervisor_signature: formData.supervisorSignatureText,
        }),
      });
      setMessage(res.message);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const [generatingPdf, setGeneratingPdf] = useState(false);

  const handleOpenPdf = async () => {
    setGeneratingPdf(true);
    setError('');
    setMessage('');
    try {
      // First save current form data so latest inputs are in database
      await api(`/leads/${id}/survey`, {
        method: 'PUT',
        body: JSON.stringify({
          survey_type: formData.surveyType,
          survey_date: formData.surveyDate,
          overall_rating: Number(formData.overallRating || 5),
          audit_status: formData.auditDecision || 'passed',
          data: formData,
          photos: photos,
          supervisor_signature: formData.supervisorSignatureText,
        }),
      });

      const token = localStorage.getItem('duak_token');
      const response = await fetch(`/api/leads/${id}/survey/pdf`, {
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        credentials: 'include'
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.message || 'Failed to generate survey PDF report');
      }

      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err.message || 'Failed to generate and open PDF report');
    } finally {
      setGeneratingPdf(false);
    }
  };

  // Calculated Audit Score percentage
  const auditScore = useMemo(() => {
    let score = 100;
    if (formData.positioningChoice === 'poor_excess_wiring') score -= 15;
    else if (formData.positioningChoice === 'sub_optimal') score -= 8;

    if (formData.fastenersMaterial !== 'ss_304') score -= 5;
    if (formData.fastenersTightness !== 'all_tight_torqued') score -= 10;
    if (formData.groutingAnchoringQuality === 'slab_chipping_damage') score -= 12;
    if (formData.clampGripType === 'over_tightened_bending') score -= 8;
    if (formData.cutEdgeRustProtection !== 'zinc_spray_applied') score -= 5;

    if (!formData.noBrokenGlass) score -= 25;
    if (!formData.noMicroCracks) score -= 15;
    if (!formData.thermalGapProvided) score -= 5;
    if (formData.mc4ConnectorsQuality !== 'ip68_crimped_properly') score -= 8;

    if (formData.cableProtectionConduit === 'exposed_bare') score -= 15;
    else if (formData.cableProtectionConduit === 'flexible_pipe') score -= 5;
    if (formData.cableRouteEfficiency === 'excessive_coiled_wiring') score -= 10;
    if (!formData.dripLoopProvided) score -= 5;
    if (!formData.wallPenetrationSealed) score -= 5;

    if (formData.inverterLocation === 'direct_sun_rain') score -= 15;
    if (formData.inverterLocation === 'poor_ventilation') score -= 8;
    if (!formData.dcdbInstalledWithSpd) score -= 10;
    if (!formData.acdbInstalledWithSpd) score -= 10;
    if (!formData.crimpingLugsUsed) score -= 8;
    if (!formData.inverterBodyEarthed) score -= 15;

    if (formData.earthPitsCount === '1_pit' || formData.earthPitsCount === 'common_house_earthing') score -= 15;
    if (!formData.earthContinuityVerified) score -= 12;
    if (!formData.lightningArresterInstalled) score -= 10;

    const mistakeDeduction = (formData.commonInstallerMistakes?.length || 0) * 4;
    score -= mistakeDeduction;

    return Math.max(10, Math.min(100, score));
  }, [formData]);

  const auditGrade = useMemo(() => {
    if (auditScore >= 90) return { grade: 'A+', label: 'Excellent QA Compliance', color: '#16a34a' };
    if (auditScore >= 80) return { grade: 'A', label: 'Good Quality Standards', color: '#059669' };
    if (auditScore >= 70) return { grade: 'B', label: 'Satisfactory (Minor Polish)', color: '#d97706' };
    if (auditScore >= 55) return { grade: 'C', label: 'Needs Rectification', color: '#ea580c' };
    return { grade: 'D', label: 'Critical Defects Found', color: '#dc2626' };
  }, [auditScore]);

  if (loading && !lead) {
    return (
      <section className="page workflow-loading">
        <LoaderCircle className="spin" /> Loading Site Survey & Audit details…
      </section>
    );
  }

  return (
    <section className="page workflow-page site-survey-page">
      {/* Top Header */}
      <div className="page-heading">
        <div className="page-heading-info">
          <p className="eyebrow">Quality Assurance & Audit / Site Survey</p>
          <div className="survey-heading-title">
            <h1>{lead?.name || 'Customer Site'} · 1–10 kW Solar Site Inspection</h1>
            <span className={`audit-badge badge-${formData.auditDecision}`}>
              {formData.auditDecision === 'passed'
                ? '✅ Passed'
                : formData.auditDecision === 'conditional_pass'
                ? '⚠️ Conditional Pass'
                : '❌ Rectification Required'}
            </span>
          </div>
          <p className="workflow-heading-meta">
            <span>Lead #{lead?.id}</span>
            <i>·</i>
            <span>{lead?.phone || 'No phone'}</span>
            <i>·</i>
            <span>Capacity: {lead?.applied_capacity || 'N/A'} kWp</span>
            <i>·</i>
            <span>Location: {[lead?.city_name, lead?.district_name, lead?.state_name].filter(Boolean).join(', ') || 'N/A'}</span>
          </p>
        </div>

        <div className="workflow-header-actions">
          <div className="survey-view-toggle">
            <button
              type="button"
              className={viewMode === 'form' ? 'active' : ''}
              onClick={() => setViewMode('form')}
            >
              <FileText size={15} /> Survey Form
            </button>
            <button
              type="button"
              className={viewMode === 'report' ? 'active' : ''}
              onClick={() => setViewMode('report')}
            >
              <ClipboardCheck size={15} /> Audit Report
            </button>
          </div>

          <button
            type="button"
            className="primary-button"
            onClick={handleOpenPdf}
            disabled={generatingPdf}
            title="Generate and open official vector PDF in a new tab"
          >
            {generatingPdf ? <LoaderCircle className="spin" size={15} /> : <Download size={15} />}
            <span>{generatingPdf ? 'Generating PDF…' : 'Open / Export PDF'}</span>
          </button>

          <Link to={`/leads/${id}/workflow`} className="secondary-button">
            <ArrowLeft size={16} />
            <span>Back to Workflow</span>
          </Link>
        </div>
      </div>

      {/* Summary Score Bar */}
      <div className="panel survey-score-banner">
        <div className="score-metric-box">
          <div className="metric-badge" style={{ backgroundColor: auditGrade.color }}>
            {auditGrade.grade}
          </div>
          <div>
            <h3>Overall QA Quality Score: <strong>{auditScore}%</strong></h3>
            <p>{auditGrade.label} · Evaluated by {formData.inspectorName || user?.name || 'Supervisor'}</p>
          </div>
        </div>
        <div className="score-stats-grid">
          <div>
            <span>Audit Date</span>
            <strong>{formData.surveyDate || 'Today'}</strong>
          </div>
          <div>
            <span>Total Photos</span>
            <strong>{photos.length} Captured</strong>
          </div>
          <div>
            <span>Installer Errors</span>
            <strong style={{ color: formData.commonInstallerMistakes.length ? '#dc2626' : '#16a34a' }}>
              {formData.commonInstallerMistakes.length ? `${formData.commonInstallerMistakes.length} Detected` : 'Zero Faults'}
            </strong>
          </div>
        </div>
      </div>

      {message && <div className="alert success">{message}</div>}
      {error && <div className="alert error">{error}</div>}

      {/* =========================================================================
          VIEW MODE 1: INTERACTIVE SURVEY FORM
          ========================================================================= */}
      {viewMode === 'form' && (
        <form className="site-survey-form" onSubmit={handleSave}>
          
          {/* Section 1: General & Survey Information */}
          <div className="survey-section panel">
            <header className="survey-section-header">
              <Info className="section-icon" />
              <div>
                <h3>1. General & Site Position Details</h3>
                <p>Basic parameters, survey type and location verification</p>
              </div>
            </header>
            <div className="survey-grid-3">
              <label>
                Survey / Audit Type
                <select
                  value={formData.surveyType}
                  onChange={(e) => updateField('surveyType', e.target.value)}
                >
                  <option value="post_installation_audit">Post-Installation Quality Audit (QA)</option>
                  <option value="pre_installation_feasibility">Pre-Installation Site Feasibility Survey</option>
                  <option value="routine_maintenance">Routine O&M / Performance Audit</option>
                </select>
              </label>

              <label>
                Inspection Date
                <input
                  type="date"
                  value={formData.surveyDate}
                  onChange={(e) => updateField('surveyDate', e.target.value)}
                />
              </label>

              <label>
                Inspector / Supervisor Name
                <input
                  type="text"
                  placeholder="Supervisor name"
                  value={formData.inspectorName}
                  onChange={(e) => updateField('inspectorName', e.target.value)}
                />
              </label>

              <label>
                Inspector Phone
                <input
                  type="text"
                  placeholder="Contact number"
                  value={formData.inspectorPhone}
                  onChange={(e) => updateField('inspectorPhone', e.target.value)}
                />
              </label>

              <label>
                Installer / EPC Partner
                <input
                  type="text"
                  placeholder="Assigned installer name"
                  value={formData.installerName}
                  onChange={(e) => updateField('installerName', e.target.value)}
                />
              </label>

              <label>
                Installer Contact
                <input
                  type="text"
                  placeholder="Installer phone"
                  value={formData.installerPhone}
                  onChange={(e) => updateField('installerPhone', e.target.value)}
                />
              </label>
            </div>

            <div className="survey-geo-row">
              <label>
                Site Latitude (GPS)
                <input
                  type="text"
                  placeholder="e.g. 28.6139"
                  value={formData.latitude}
                  onChange={(e) => updateField('latitude', e.target.value)}
                />
              </label>
              <label>
                Site Longitude (GPS)
                <input
                  type="text"
                  placeholder="e.g. 77.2090"
                  value={formData.longitude}
                  onChange={(e) => updateField('longitude', e.target.value)}
                />
              </label>
              <button
                type="button"
                className="secondary-button btn-detect-gps"
                disabled={detectingGps}
                onClick={detectLocation}
              >
                {detectingGps ? <LoaderCircle className="spin" size={15} /> : <LocateFixed size={15} />}
                <span>Auto-Detect Current Location</span>
              </button>
            </div>
          </div>

          {/* Section 2: Roof & Array Positioning Assessment */}
          <div className="survey-section panel">
            <header className="survey-section-header">
              <Layers className="section-icon" />
              <div>
                <h3>2. Rooftop, Orientation & Array Positioning Optimization</h3>
                <p>Check if structure positioning was chosen smartly to prevent excess DC cable length</p>
              </div>
            </header>
            <div className="survey-grid-3">
              <label>
                Rooftop Civil Type
                <select
                  value={formData.roofType}
                  onChange={(e) => updateField('roofType', e.target.value)}
                >
                  <option value="rcc_flat">RCC Flat Roof</option>
                  <option value="tin_shed">Industrial / Metal Tin Shed</option>
                  <option value="asbestos">Asbestos Cement Sheet</option>
                  <option value="clay_tile">Slanted Clay Tile Roof</option>
                  <option value="gazebo_elevated">Elevated Gazebo / Pergola</option>
                  <option value="ground">Ground Mounted Array</option>
                </select>
              </label>

              <label>
                Roof Physical Condition
                <select
                  value={formData.roofCondition}
                  onChange={(e) => updateField('roofCondition', e.target.value)}
                >
                  <option value="good">Good / Structurally Sound</option>
                  <option value="minor_cracks">Minor Surface Cracks Observed</option>
                  <option value="needs_waterproofing">Waterproofing Treatment Required</option>
                  <option value="weak_structure">Weak / High Risk Structure</option>
                </select>
              </label>

              <label>
                Available Shadow-Free Area (Sq. Ft)
                <input
                  type="number"
                  placeholder="e.g. 500"
                  value={formData.roofAreaSqFt}
                  onChange={(e) => updateField('roofAreaSqFt', e.target.value)}
                />
              </label>

              <label>
                Array Azimuth / True South Orientation
                <select
                  value={formData.arrayOrientation}
                  onChange={(e) => updateField('arrayOrientation', e.target.value)}
                >
                  <option value="true_south">True South (Optimal 180° Azimuth)</option>
                  <option value="south_east">South-East Orientation</option>
                  <option value="south_west">South-West Orientation</option>
                  <option value="east_west">East-West Dual Tilt</option>
                </select>
              </label>

              <label>
                Structure Tilt Angle (Degrees)
                <select
                  value={formData.tiltAngleDeg}
                  onChange={(e) => updateField('tiltAngleDeg', e.target.value)}
                >
                  <option value="10">10° (Flush/Wind Shed)</option>
                  <option value="15">15° Tilt</option>
                  <option value="20">20° Tilt</option>
                  <option value="25">25° Optimal Tilt</option>
                  <option value="30">30° Tilt</option>
                </select>
              </label>

              <label>
                Array Positioning Selection Quality
                <select
                  value={formData.positioningChoice}
                  onChange={(e) => updateField('positioningChoice', e.target.value)}
                >
                  <option value="optimal">Optimal Placement (Shortest DC run, zero shadow)</option>
                  <option value="sub_optimal">Sub-Optimal (Moderate DC run increase)</option>
                  <option value="poor_excess_wiring">Poor Positioning (Caused Excessive Wiring & Losses)</option>
                </select>
              </label>
            </div>

            <div className="survey-checkboxes-block">
              <label className="block-title">Shading Obstacles Near PV Array:</label>
              <div className="checkbox-chips-grid">
                {[
                  ['parapet_wall', 'High Parapet Wall'],
                  ['water_tank', 'Overhead Water Tank'],
                  ['trees', 'Adjacent Trees / Foliage'],
                  ['chimney', 'Chimney / Vent Pipe'],
                  ['neighboring_building', 'Tall Neighboring Building'],
                  ['dish_antenna', 'Dish Antenna / Cable'],
                  ['staircase_mumty', 'Staircase Mumty Shadow'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={`chip-button ${formData.shadowObstacles.includes(val) ? 'selected' : ''}`}
                    onClick={() => toggleArrayItem('shadowObstacles', val)}
                  >
                    <CheckCircle2 size={14} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="full-width-field">
              Array Positioning & Roof Assessment Remarks
              <textarea
                rows={2}
                placeholder="Details regarding array location choice, cable distance impact, shading notes..."
                value={formData.positioningNotes}
                onChange={(e) => updateField('positioningNotes', e.target.value)}
              />
            </label>
          </div>

          {/* Section 3: Civil & Mounting Structure Hardware */}
          <div className="survey-section panel">
            <header className="survey-section-header">
              <Wrench className="section-icon" />
              <div>
                <h3>3. Structure Hardware, Fasteners & Nut-Bolt Tightness</h3>
                <p>Inspection of mechanical fabrication, torque, anchor bolts and corrosion resistance</p>
              </div>
            </header>
            <div className="survey-grid-3">
              <label>
                Mounting Structure (MMS) Material
                <select
                  value={formData.structureMaterial}
                  onChange={(e) => updateField('structureMaterial', e.target.value)}
                >
                  <option value="hdg_galvanized">Hot Dip Galvanized (HDG 80+ Microns)</option>
                  <option value="pre_galvanized">Pre-Galvanized (GP 120-275 GSM)</option>
                  <option value="anodized_aluminum">Anodized Extruded Aluminum</option>
                  <option value="mild_steel">Painted Mild Steel (MS)</option>
                </select>
              </label>

              <label>
                Nut, Bolt & Washer Material Grade
                <select
                  value={formData.fastenersMaterial}
                  onChange={(e) => updateField('fastenersMaterial', e.target.value)}
                >
                  <option value="ss_304">Stainless Steel (SS 304 Grade - Anti Rust)</option>
                  <option value="galvanized">High Tensile Galvanized Steel (8.8 Grade)</option>
                  <option value="mild_steel_iron">Standard Iron / MS Bolts (Rust Hazard)</option>
                </select>
              </label>

              <label>
                Fasteners Tightness & Torque Quality
                <select
                  value={formData.fastenersTightness}
                  onChange={(e) => updateField('fastenersTightness', e.target.value)}
                >
                  <option value="all_tight_torqued">All Fasteners Properly Tightened with Spring Washers</option>
                  <option value="some_loose_bolts">Some Loose Bolts Found (Tightening Required)</option>
                  <option value="missing_washers">Missing Spring/Flat Washers on Array</option>
                </select>
              </label>

              <label>
                Base Plate Anchoring / Grouting Quality
                <select
                  value={formData.groutingAnchoringQuality}
                  onChange={(e) => updateField('groutingAnchoringQuality', e.target.value)}
                >
                  <option value="proper_chemical_anchor">Proper Chemical Anchor / Fastener Grouting</option>
                  <option value="standard_fastener">Mechanical Expansion Fasteners</option>
                  <option value="weight_ballast">Heavy Pre-Cast Concrete Ballast Blocks</option>
                  <option value="slab_chipping_damage">Slab Chipping / Damaged Waterproofing</option>
                </select>
              </label>

              <label>
                Wind Load Bracing & Stability
                <select
                  value={formData.windLoadBracing}
                  onChange={(e) => updateField('windLoadBracing', e.target.value)}
                >
                  <option value="adequate_bracing">Adequate Cross-Bracing (Firm against 150 km/h wind)</option>
                  <option value="moderate_shake">Moderate Vibration / Sway under hand pressure</option>
                  <option value="no_bracing">No Diagonal Bracing Installed</option>
                </select>
              </label>

              <label>
                Module End & Mid Clamps Grip
                <select
                  value={formData.clampGripType}
                  onChange={(e) => updateField('clampGripType', e.target.value)}
                >
                  <option value="proper_epdm_clamps">Proper Anodized Clamps with EPDM Rubber</option>
                  <option value="over_tightened_bending">Over-tightened (Module Frame Bent/Pinched)</option>
                  <option value="under_tightened">Under-tightened / Loose Module Grip</option>
                </select>
              </label>
            </div>

            <label className="full-width-field">
              Structure & Hardware Findings / Notes
              <textarea
                rows={2}
                placeholder="Observations regarding structural stability, purlin levelling, fastener quality..."
                value={formData.hardwareRemarks}
                onChange={(e) => updateField('hardwareRemarks', e.target.value)}
              />
            </label>
          </div>

          {/* Section 4: Solar PV Modules (Panels) Quality */}
          <div className="survey-section panel">
            <header className="survey-section-header">
              <Sparkles className="section-icon" />
              <div>
                <h3>4. Solar PV Modules (Panels) Physical & Electrical Integrity</h3>
                <p>Verification of panels condition, glass cracks, cell hotspots, and MC4 connectors</p>
              </div>
            </header>
            <div className="survey-grid-3">
              <label>
                Total Modules Count (Nos)
                <input
                  type="number"
                  placeholder="e.g. 8"
                  value={formData.totalModulesCount}
                  onChange={(e) => updateField('totalModulesCount', e.target.value)}
                />
              </label>

              <label>
                Wattage per Module (Wp)
                <input
                  type="number"
                  placeholder="e.g. 540"
                  value={formData.moduleWattageWp}
                  onChange={(e) => updateField('moduleWattageWp', e.target.value)}
                />
              </label>

              <label>
                Module Brand / Make
                <input
                  type="text"
                  placeholder="e.g. Duak Energy / Waaree / Vikram"
                  value={formData.moduleMake}
                  onChange={(e) => updateField('moduleMake', e.target.value)}
                />
              </label>

              <label>
                Module Cell Technology
                <select
                  value={formData.moduleTech}
                  onChange={(e) => updateField('moduleTech', e.target.value)}
                >
                  <option value="mono_perc">Mono PERC Half-Cut</option>
                  <option value="bifacial">Bifacial Dual-Glass</option>
                  <option value="topcon">N-Type TOPCon High Efficiency</option>
                  <option value="polycrystalline">Polycrystalline</option>
                </select>
              </label>

              <label>
                MC4 Connector Quality
                <select
                  value={formData.mc4ConnectorsQuality}
                  onChange={(e) => updateField('mc4ConnectorsQuality', e.target.value)}
                >
                  <option value="ip68_crimped_properly">Original IP68 Crimped with Tool (Waterproof)</option>
                  <option value="loose_unsealed">Hand Twisted / Loose Connection</option>
                  <option value="taped">Taped Joint without MC4 Connectors</option>
                </select>
              </label>
            </div>

            <div className="survey-checkboxes-block">
              <label className="block-title">PV Module Physical Verification Checkpoints:</label>
              <div className="checkbox-toggle-grid">
                {[
                  ['noBrokenGlass', 'No Broken / Chipped / Shattered Glass'],
                  ['noMicroCracks', 'No Visible Hotspots / Cell Discoloration'],
                  ['noSnailTrails', 'No Snail Trails / Delamination in EVA Sheet'],
                  ['noFrameScratches', 'Module Anodized Frames Scratch-Free & Straight'],
                  ['thermalGapProvided', '10–15mm Thermal Expansion Gap Provided Between Panels'],
                  ['adequateWaterDrainageSlope', 'Adequate Slope to Prevent Water/Dust Puddles at Bottom'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`toggle-check-btn ${formData[key] ? 'is-checked' : 'is-unchecked'}`}
                    onClick={() => updateField(key, !formData[key])}
                  >
                    {formData[key] ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="full-width-field">
              Module Condition Notes
              <textarea
                rows={2}
                placeholder="Any observations regarding panel cleanliness, serial barcode matching, or physical damages..."
                value={formData.moduleRemarks}
                onChange={(e) => updateField('moduleRemarks', e.target.value)}
              />
            </label>
          </div>

          {/* Section 5: DC & AC Cabling and Routing Optimization */}
          <div className="survey-section panel">
            <header className="survey-section-header">
              <Zap className="section-icon" />
              <div>
                <h3>5. DC / AC Cabling, Conduit Protection & Routing Quality</h3>
                <p>Inspect cable sizes, UV protection, neat clamping and excess wiring wastage</p>
              </div>
            </header>
            <div className="survey-grid-3">
              <label>
                DC Solar Cable Specification
                <select
                  value={formData.dcCableSpec}
                  onChange={(e) => updateField('dcCableSpec', e.target.value)}
                >
                  <option value="4sqmm_solar_uv">4 sq mm UV-Resistant Copper Solar Cable</option>
                  <option value="6sqmm_solar_uv">6 sq mm UV-Resistant Copper Solar Cable</option>
                  <option value="standard_wire">Standard Non-Solar Wire (Non-Compliant)</option>
                </select>
              </label>

              <label>
                Cable Protection & Conduit Type
                <select
                  value={formData.cableProtectionConduit}
                  onChange={(e) => updateField('cableProtectionConduit', e.target.value)}
                >
                  <option value="uv_pvc_pipe">Rigid Heavy-Duty UV PVC Conduit Pipes</option>
                  <option value="gi_conduit">Galvanized Iron (GI) Conduit</option>
                  <option value="flexible_pipe">Flexible Corrugated PVC Conduit</option>
                  <option value="exposed_bare">Exposed Bare Wires (UV Degradation Hazard)</option>
                </select>
              </label>

              <label>
                Cable Routing Efficiency (Length Optimization)
                <select
                  value={formData.cableRouteEfficiency}
                  onChange={(e) => updateField('cableRouteEfficiency', e.target.value)}
                >
                  <option value="shortest_safe_path">Shortest Neat Path (Minimal Voltage Drop)</option>
                  <option value="excessive_coiled_wiring">Excess Cable Left Coiled Up on Roof</option>
                  <option value="messy_zigzag">Messy Zig-Zag / Hanging Unsecured Routing</option>
                </select>
              </label>

              <label>
                Cable Ties & Fastening Quality
                <select
                  value={formData.cableTiesQuality}
                  onChange={(e) => updateField('cableTiesQuality', e.target.value)}
                >
                  <option value="uv_nylon_or_ss">UV-Stabilized Nylon / SS Cable Ties (Every 50cm)</option>
                  <option value="hanging_unclipped">Cables Sagging / Touching Roof Floor</option>
                  <option value="no_ties">No Cable Ties Used</option>
                </select>
              </label>
            </div>

            <div className="survey-checkboxes-block">
              <div className="checkbox-toggle-grid">
                <button
                  type="button"
                  className={`toggle-check-btn ${formData.dripLoopProvided ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('dripLoopProvided', !formData.dripLoopProvided)}
                >
                  {formData.dripLoopProvided ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>Drip Loop Provided Before Building / Inverter Entry (Prevents Rainwater Ingress)</span>
                </button>

                <button
                  type="button"
                  className={`toggle-check-btn ${formData.wallPenetrationSealed ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('wallPenetrationSealed', !formData.wallPenetrationSealed)}
                >
                  {formData.wallPenetrationSealed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>Wall / Roof Hole Penetrations Sealed with Silicone / Foam Sealant</span>
                </button>
              </div>
            </div>

            <label className="full-width-field">
              Cabling & Routing Remarks (Installer Mistakes / Excess Cable Details)
              <textarea
                rows={2}
                placeholder="Mention if installer wasted cable length, left bare wires exposed, or routing could be improved..."
                value={formData.wiringMistakesNotes}
                onChange={(e) => updateField('wiringMistakesNotes', e.target.value)}
              />
            </label>
          </div>

          {/* Section 6: Inverter & Distribution Boxes */}
          <div className="survey-section panel">
            <header className="survey-section-header">
              <Landmark className="section-icon" />
              <div>
                <h3>6. Solar Inverter, DCDB & ACDB Installation</h3>
                <p>Verify inverter placement, ventilation, SPD protections, crimping and polarity</p>
              </div>
            </header>
            <div className="survey-grid-3">
              <label>
                Inverter Brand & Model
                <input
                  type="text"
                  placeholder="e.g. Growatt / Deye / Solis"
                  value={formData.inverterMake}
                  onChange={(e) => updateField('inverterMake', e.target.value)}
                />
              </label>

              <label>
                Inverter Rated Capacity (kW)
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 5.0"
                  value={formData.inverterCapacityKw}
                  onChange={(e) => updateField('inverterCapacityKw', e.target.value)}
                />
              </label>

              <label>
                Inverter Mounting Location
                <select
                  value={formData.inverterLocation}
                  onChange={(e) => updateField('inverterLocation', e.target.value)}
                >
                  <option value="shaded_ventilated_wall">Shaded, Covered & Well-Ventilated Wall</option>
                  <option value="indoor_room">Indoor Dedicated Utility Room</option>
                  <option value="direct_sun_rain">Exposed to Direct Sunlight / Rain (Overheating Hazard)</option>
                  <option value="poor_ventilation">Poor Ventilation / Congested Nook</option>
                </select>
              </label>

              <label>
                Inverter Height & Ergonomics
                <select
                  value={formData.inverterMountingHeight}
                  onChange={(e) => updateField('inverterMountingHeight', e.target.value)}
                >
                  <option value="eye_level">Eye-Level (1.2m – 1.5m from ground)</option>
                  <option value="too_high">Too High (Requires ladder to read screen)</option>
                  <option value="too_low_ground">Too Low Near Floor (Water Splash Risk)</option>
                </select>
              </label>

              <label>
                Heatsink Natural Ventilation Clearance
                <select
                  value={formData.inverterHeatsinkClearance}
                  onChange={(e) => updateField('inverterHeatsinkClearance', e.target.value)}
                >
                  <option value="adequate_clearance">Adequate 20cm+ Clearance on All Sides</option>
                  <option value="congested_blocked">Congested / Obstacles Blocking Airflow</option>
                </select>
              </label>

              <label>
                Inverter Operating Status
                <select
                  value={formData.inverterStatusCheck}
                  onChange={(e) => updateField('inverterStatusCheck', e.target.value)}
                >
                  <option value="normal_generation">Normal Grid-Tied Generation (Green LED)</option>
                  <option value="grid_fault">Grid Fault / Waiting for Voltage Stability</option>
                  <option value="error_code_active">Error Code Active on Display</option>
                </select>
              </label>
            </div>

            <div className="survey-checkboxes-block">
              <div className="checkbox-toggle-grid">
                <button
                  type="button"
                  className={`toggle-check-btn ${formData.dcdbInstalledWithSpd ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('dcdbInstalledWithSpd', !formData.dcdbInstalledWithSpd)}
                >
                  {formData.dcdbInstalledWithSpd ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>DCDB Installed with 1000V DC Surge Protector (SPD) & Fuses</span>
                </button>

                <button
                  type="button"
                  className={`toggle-check-btn ${formData.acdbInstalledWithSpd ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('acdbInstalledWithSpd', !formData.acdbInstalledWithSpd)}
                >
                  {formData.acdbInstalledWithSpd ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>ACDB Installed with MCB/Isolator & AC Surge Protector (SPD)</span>
                </button>

                <button
                  type="button"
                  className={`toggle-check-btn ${formData.crimpingLugsUsed ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('crimpingLugsUsed', !formData.crimpingLugsUsed)}
                >
                  {formData.crimpingLugsUsed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>Proper Copper Lugs / Thimbles Crimped (No Bare Wire Clamping)</span>
                </button>

                <button
                  type="button"
                  className={`toggle-check-btn ${formData.inverterBodyEarthed ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('inverterBodyEarthed', !formData.inverterBodyEarthed)}
                >
                  {formData.inverterBodyEarthed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>Dedicated Inverter Metallic Body Earthing Connected</span>
                </button>
              </div>
            </div>

            <label className="full-width-field">
              Inverter & DBs Observations
              <textarea
                rows={2}
                placeholder="Inverter serial number, AC/DC distribution box quality, wiring terminations..."
                value={formData.inverterRemarks}
                onChange={(e) => updateField('inverterRemarks', e.target.value)}
              />
            </label>
          </div>

          {/* Section 7: Earthing & Lightning Protection */}
          <div className="survey-section panel">
            <header className="survey-section-header">
              <ShieldCheck className="section-icon" />
              <div>
                <h3>7. Earthing, Grounding Continuity & Lightning Protection (Safety Compliance)</h3>
                <p>Inspection of dedicated earth pits, resistance value, and Lightning Arrester (LA)</p>
              </div>
            </header>
            <div className="survey-grid-3">
              <label>
                Total Number of Dedicated Earth Pits
                <select
                  value={formData.earthPitsCount}
                  onChange={(e) => updateField('earthPitsCount', e.target.value)}
                >
                  <option value="3_dedicated_pits">3 Separate Pits (Inverter AC, PV Structure, Lightning Arrester)</option>
                  <option value="2_pits">2 Pits (Combined Structure & Inverter)</option>
                  <option value="1_pit">1 Pit Only (Under-Protected)</option>
                  <option value="common_house_earthing">Connected to Household Earthing (Non-Compliant)</option>
                </select>
              </label>

              <label>
                Earth Pit Chemical Type
                <select
                  value={formData.earthPitType}
                  onChange={(e) => updateField('earthPitType', e.target.value)}
                >
                  <option value="chemical_gel_compound">Chemical Gel Earthing Electrode with BFC Compound</option>
                  <option value="traditional_charcoal_salt">Traditional Charcoal & Salt Pit</option>
                  <option value="pipe">Standard GI Pipe Earthing</option>
                </select>
              </label>

              <label>
                Measured Earth Resistance (Ohms Ω)
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 2.4 (Must be < 5.0 Ω)"
                  value={formData.measuredEarthResistanceOhm}
                  onChange={(e) => updateField('measuredEarthResistanceOhm', e.target.value)}
                />
              </label>

              <label>
                Earth Conductor Strip / Wire
                <select
                  value={formData.earthConductorType}
                  onChange={(e) => updateField('earthConductorType', e.target.value)}
                >
                  <option value="gi_strip_25x3">25x3 mm Galvanized Iron (GI) Strip</option>
                  <option value="copper_wire">8–10 AWG Solid Copper Wire</option>
                  <option value="green_insulated_wire">Green Insulated Copper Earth Cable</option>
                </select>
              </label>
            </div>

            <div className="survey-checkboxes-block">
              <div className="checkbox-toggle-grid">
                <button
                  type="button"
                  className={`toggle-check-btn ${formData.earthChamberCoversInstalled ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('earthChamberCoversInstalled', !formData.earthChamberCoversInstalled)}
                >
                  {formData.earthChamberCoversInstalled ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>Heavy-Duty Earth Chamber Inspection Covers Installed on All Pits</span>
                </button>

                <button
                  type="button"
                  className={`toggle-check-btn ${formData.earthContinuityVerified ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('earthContinuityVerified', !formData.earthContinuityVerified)}
                >
                  {formData.earthContinuityVerified ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>Structural Bonding Jumper Installed Between Rail Channels (Continuity Verified)</span>
                </button>

                <button
                  type="button"
                  className={`toggle-check-btn ${formData.lightningArresterInstalled ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('lightningArresterInstalled', !formData.lightningArresterInstalled)}
                >
                  {formData.lightningArresterInstalled ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>Lightning Arrester (LA) Installed at Highest Roof Point with 45° Cone Coverage</span>
                </button>

                <button
                  type="button"
                  className={`toggle-check-btn ${formData.safetyWarningStickersPasted ? 'is-checked' : 'is-unchecked'}`}
                  onClick={() => updateField('safetyWarningStickersPasted', !formData.safetyWarningStickersPasted)}
                >
                  {formData.safetyWarningStickersPasted ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                  <span>Solar Danger Warning Stickers & Emergency Shutoff Guide Pasted</span>
                </button>
              </div>
            </div>

            <label className="full-width-field">
              Earthing & Safety Remarks
              <textarea
                rows={2}
                placeholder="Earth pit locations, measured resistance values, LA grounding notes..."
                value={formData.earthingRemarks}
                onChange={(e) => updateField('earthingRemarks', e.target.value)}
              />
            </label>
          </div>

          {/* Section 8: Installer Mistakes Checklist & Rectification Punch List */}
          <div className="survey-section panel">
            <header className="survey-section-header">
              <ShieldAlert className="section-icon" />
              <div>
                <h3>8. Installer Workmanship Errors & Punch List for Rectification</h3>
                <p>Pinpoint exact installer mistakes and define required action items before sign-off</p>
              </div>
            </header>

            <div className="survey-checkboxes-block">
              <label className="block-title">Common Installer Workmanship Faults Observed:</label>
              <div className="checkbox-chips-grid mistakes-grid">
                {[
                  ['loose_nut_bolts', 'Loose Nut-Bolts / Un-torqued Clamps'],
                  ['unclipped_cables', 'Sagging / Unclipped Cables Touching Roof'],
                  ['excess_cable_waste', 'Excess Cable Length Wasted due to Bad Array Position'],
                  ['missing_spring_washers', 'Missing Spring/Flat Washers (Vibration Loosening Hazard)'],
                  ['damaged_roof_slab', 'Damaged Roof Slab / Chipped Waterproofing During Grouting'],
                  ['inverter_rain_sun_exposed', 'Inverter Mounted Directly in Rain / Sunlight (No Canopy)'],
                  ['missing_earthing_jumper', 'Missing Bonding Earthing Jumper on Structure'],
                  ['messy_db_wiring', 'Messy ACDB/DCDB Wiring (No Lugs / Ferrules Used)'],
                  ['site_debris_left', 'Packaging Debris / Metal Scraps Left on Rooftop'],
                  ['missing_danger_stickers', 'Missing Solar Warning Stickers'],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    className={`chip-button chip-mistake ${formData.commonInstallerMistakes.includes(val) ? 'selected' : ''}`}
                    onClick={() => toggleArrayItem('commonInstallerMistakes', val)}
                  >
                    <AlertTriangle size={14} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            <label className="full-width-field">
              Required Rectification Action Items (Punch List for Installer)
              <textarea
                rows={3}
                placeholder="List specific action items the installer must fix before final commissioning..."
                value={formData.punchListForInstaller}
                onChange={(e) => updateField('punchListForInstaller', e.target.value)}
              />
            </label>

            <div className="survey-grid-3">
              <label>
                Final Audit Decision
                <select
                  value={formData.auditDecision}
                  onChange={(e) => updateField('auditDecision', e.target.value)}
                  style={{ fontWeight: 'bold' }}
                >
                  <option value="passed">✅ APPROVED / PASSED (Meets Duak Energy Standards)</option>
                  <option value="conditional_pass">⚠️ CONDITIONAL PASS (Minor Fixes, No Safety Risk)</option>
                  <option value="failed_rectification_needed">❌ RECTIFICATION REQUIRED (Major Errors - Do Not Commission)</option>
                </select>
              </label>

              <label>
                Overall Workmanship Rating (1 to 5 Stars)
                <select
                  value={formData.overallRating}
                  onChange={(e) => updateField('overallRating', e.target.value)}
                >
                  <option value="5">⭐⭐⭐⭐⭐ 5 Stars (Flawless Installation)</option>
                  <option value="4">⭐⭐⭐⭐ 4 Stars (Good Quality)</option>
                  <option value="3">⭐⭐⭐ 3 Stars (Average - Needs Minor Attention)</option>
                  <option value="2">⭐⭐ 2 Stars (Below Standard)</option>
                  <option value="1">⭐ 1 Star (Substandard Workmanship)</option>
                </select>
              </label>

              <label>
                Supervisor Digital Signature / Approval
                <input
                  type="text"
                  placeholder="Type supervisor full name"
                  value={formData.supervisorSignatureText}
                  onChange={(e) => updateField('supervisorSignatureText', e.target.value)}
                />
              </label>
            </div>

            <label className="full-width-field">
              Overall Supervisor Summary & Closing Remarks
              <textarea
                rows={2}
                placeholder="Final summary of the rooftop solar site inspection..."
                value={formData.supervisorSummaryNotes}
                onChange={(e) => updateField('supervisorSummaryNotes', e.target.value)}
              />
            </label>
          </div>

          {/* Section 9: Site Photos Upload & Gallery */}
          <div className="survey-section panel">
            <header className="survey-section-header">
              <Camera className="section-icon" />
              <div>
                <h3>9. Site Photographic Evidence & Audit Gallery</h3>
                <p>Upload timestamped photos of mounting structure, array, inverters, earthing, and any installer errors</p>
              </div>
            </header>

            <div className="survey-photo-upload-controls">
              <div className="photo-category-select">
                <label>Photo Tag / Category</label>
                <select
                  value={photoCategory}
                  onChange={(e) => setPhotoCategory(e.target.value)}
                >
                  <option value="structure">Mounting Structure & Base Grouting</option>
                  <option value="nut_bolts">Fasteners & Nut-Bolts Tightness</option>
                  <option value="module_array">Solar PV Array Full View</option>
                  <option value="inverter_db">Inverter, DCDB & ACDB</option>
                  <option value="cable_routing">Cable Trays & Conduit Routing</option>
                  <option value="earthing_pits">Earth Pits & Lightning Arrester</option>
                  <option value="installer_mistake">Identified Installer Defect / Error</option>
                  <option value="general">General Site View</option>
                </select>
              </div>

              <div className="photo-caption-input">
                <label>Photo Caption / Remark</label>
                <input
                  type="text"
                  placeholder="e.g. Loose mid-clamp on Panel #3"
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                />
              </div>

              <div className="photo-file-btn">
                <label className="primary-button btn-upload-photo">
                  <Upload size={15} />
                  <span>{uploadingPhotos ? 'Uploading…' : 'Choose Photos to Upload'}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/*"
                    disabled={uploadingPhotos}
                    onChange={handlePhotoUpload}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </div>

            {/* Photo Gallery Grid */}
            <div className="survey-photos-grid">
              {!photos.length ? (
                <div className="empty-photos-box">
                  <Camera size={32} />
                  <p>No site inspection photos uploaded yet. Upload structure, inverter, earthing and defect photos above.</p>
                </div>
              ) : (
                photos.map((p) => {
                  const mediaUrl = resolveMediaUrl(p.storedName || p.filename);
                  return (
                    <article key={p.id} className="survey-photo-card">
                      <div className="photo-img-wrap" onClick={() => setPreviewDoc({ url: mediaUrl, originalName: p.originalName || p.caption || 'Site Photo' })}>
                        <img src={mediaUrl} alt={p.caption || p.category} />
                        <span className="photo-badge">{p.category?.replace(/_/g, ' ')}</span>
                      </div>
                      <div className="photo-meta">
                        <strong>{p.caption || p.originalName || 'Inspection Photo'}</strong>
                        <small>{p.uploadedAt ? new Date(p.uploadedAt).toLocaleDateString('en-GB') : 'Uploaded'}</small>
                      </div>
                      <div className="photo-card-actions">
                        <button
                          type="button"
                          className="action-btn view-btn"
                          title="Preview"
                          onClick={() => setPreviewDoc({ url: mediaUrl, originalName: p.originalName || 'Site Photo' })}
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          type="button"
                          className="action-btn danger delete-btn"
                          title="Delete Photo"
                          onClick={() => deletePhoto(p.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </div>

          {/* Form Bottom Actions */}
          <div className="survey-form-footer">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setViewMode('report')}
              >
                <ClipboardCheck size={16} />
                <span>Preview Audit Report</span>
              </button>
              <button
                type="button"
                className="secondary-button"
                onClick={handleOpenPdf}
                disabled={generatingPdf}
                title="Generate and open official PDF report in new tab"
              >
                {generatingPdf ? <LoaderCircle className="spin" size={15} /> : <Download size={15} />}
                <span>{generatingPdf ? 'Generating PDF…' : 'Open / Export PDF'}</span>
              </button>
            </div>

            <button
              type="submit"
              className="primary-button btn-save-survey"
              disabled={saving}
            >
              {saving ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />}
              <span>{saving ? 'Saving Report…' : 'Save Site Survey & Audit Report'}</span>
            </button>
          </div>
        </form>
      )}

      {/* =========================================================================
          VIEW MODE 2: PROFESSIONAL PRINTABLE SITE AUDIT REPORT
          ========================================================================= */}
      {viewMode === 'report' && (
        <article className="panel site-audit-report-document print-target">
          {/* Report Header */}
          <header className="report-header">
            <div className="report-brand">
              <h2>DUAK ENERGY PVT LTD</h2>
              <p>Rooftop Solar EPC Quality Assurance & Technical Inspection Division</p>
              <small>Standard: IEC 62446 / MNRE Guidelines / PM-Surya Ghar QA Benchmark</small>
            </div>
            <div className="report-badge-box">
              <div className="report-score-box" style={{ borderColor: auditGrade.color }}>
                <span className="score-grade" style={{ color: auditGrade.color }}>{auditGrade.grade}</span>
                <span className="score-num">{auditScore} / 100</span>
                <small>{auditGrade.label}</small>
              </div>
            </div>
          </header>

          <div className="report-title-strip">
            <h3>OFFICIAL SITE INSPECTION & AUDIT REPORT</h3>
            <span>Report Ref: DUK-SRV-{lead?.id}-{formData.surveyDate?.replace(/-/g, '') || '001'}</span>
          </div>

          {/* Site Overview Matrix */}
          <table className="report-table site-details-table">
            <tbody>
              <tr>
                <th>Consumer Name</th>
                <td><b>{lead?.name || 'N/A'}</b></td>
                <th>Lead ID / Consumer No.</th>
                <td>#{lead?.id} / {lead?.consumer_no || 'N/A'}</td>
              </tr>
              <tr>
                <th>Site Address</th>
                <td>{lead?.address || 'N/A'}, {lead?.city_name}, {lead?.district_name}, {lead?.state_name} - {lead?.zip_code}</td>
                <th>Contact Phone</th>
                <td>{lead?.phone || 'N/A'}</td>
              </tr>
              <tr>
                <th>System Capacity</th>
                <td><b>{lead?.applied_capacity || formData.inverterCapacityKw || 'N/A'} kWp</b></td>
                <th>DISCOM Name</th>
                <td>{lead?.discom_name || 'N/A'}</td>
              </tr>
              <tr>
                <th>Inspection Date</th>
                <td>{formData.surveyDate || 'N/A'}</td>
                <th>GPS Coordinates</th>
                <td>{formData.latitude && formData.longitude ? `${formData.latitude}° N, ${formData.longitude}° E` : 'Not recorded'}</td>
              </tr>
              <tr>
                <th>Supervisor / Inspector</th>
                <td>{formData.inspectorName || user?.name || 'N/A'} ({formData.inspectorPhone || 'N/A'})</td>
                <th>Assigned Installer</th>
                <td>{formData.installerName || 'N/A'} ({formData.installerPhone || 'N/A'})</td>
              </tr>
            </tbody>
          </table>

          {/* Section A: Comprehensive Checklist Matrix */}
          <h4 className="report-section-title">A. Technical Quality & Installation Checklist</h4>
          <table className="report-table checklist-table">
            <thead>
              <tr>
                <th>Inspection Parameter</th>
                <th>Standard / Specification</th>
                <th>Observed Site Status</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>Roof Civil & Orientation</b></td>
                <td>True South (180° Azimuth) / Sound RCC or Tin Shed</td>
                <td>{formData.roofType?.replace(/_/g, ' ')} · {formData.arrayOrientation?.replace(/_/g, ' ')} ({formData.tiltAngleDeg}° Tilt)</td>
                <td><span className="status-tag pass">PASS</span></td>
              </tr>
              <tr>
                <td><b>Array Placement & Wiring Run</b></td>
                <td>Optimized distance to inverter, minimal DC cable loss</td>
                <td>{formData.positioningChoice === 'optimal' ? 'Optimal placement chosen' : formData.positioningChoice === 'sub_optimal' ? 'Sub-optimal positioning' : 'Poor Placement (Excessive Wiring)'}</td>
                <td><span className={`status-tag ${formData.positioningChoice === 'optimal' ? 'pass' : 'warn'}`}>{formData.positioningChoice === 'optimal' ? 'PASS' : 'WARN'}</span></td>
              </tr>
              <tr>
                <td><b>Mounting Structure (MMS)</b></td>
                <td>Hot Dip Galvanized (HDG) 80µm / SS304 Fasteners</td>
                <td>{formData.structureMaterial?.replace(/_/g, ' ')} with {formData.fastenersMaterial?.replace(/_/g, ' ')}</td>
                <td><span className={`status-tag ${formData.fastenersMaterial === 'ss_304' ? 'pass' : 'warn'}`}>{formData.fastenersMaterial === 'ss_304' ? 'PASS' : 'WARN'}</span></td>
              </tr>
              <tr>
                <td><b>Fasteners Torque & Tightness</b></td>
                <td>All bolts torqued with spring & flat washers</td>
                <td>{formData.fastenersTightness?.replace(/_/g, ' ')}</td>
                <td><span className={`status-tag ${formData.fastenersTightness === 'all_tight_torqued' ? 'pass' : 'fail'}`}>{formData.fastenersTightness === 'all_tight_torqued' ? 'PASS' : 'FAIL'}</span></td>
              </tr>
              <tr>
                <td><b>Solar PV Modules Integrity</b></td>
                <td>Zero glass chips, no cell microcracks / hotspots</td>
                <td>{formData.totalModulesCount || 'N/A'} Modules ({formData.moduleWattageWp || 'N/A'}Wp {formData.moduleMake}) · {formData.noBrokenGlass ? 'Glass intact' : 'Broken Glass Detected'}</td>
                <td><span className={`status-tag ${formData.noBrokenGlass && formData.noMicroCracks ? 'pass' : 'fail'}`}>{formData.noBrokenGlass && formData.noMicroCracks ? 'PASS' : 'FAIL'}</span></td>
              </tr>
              <tr>
                <td><b>DC Solar Cabling & Conduits</b></td>
                <td>UV-resistant solar cable in rigid UV PVC/GI conduit</td>
                <td>{formData.dcCableSpec?.replace(/_/g, ' ')} in {formData.cableProtectionConduit?.replace(/_/g, ' ')}</td>
                <td><span className={`status-tag ${formData.cableProtectionConduit !== 'exposed_bare' ? 'pass' : 'fail'}`}>{formData.cableProtectionConduit !== 'exposed_bare' ? 'PASS' : 'FAIL'}</span></td>
              </tr>
              <tr>
                <td><b>Drip Loop & Wall Sealing</b></td>
                <td>Drip loop before inverter; wall entries sealed</td>
                <td>{formData.dripLoopProvided ? 'Drip loop present' : 'Drip loop missing'} · {formData.wallPenetrationSealed ? 'Sealed' : 'Unsealed'}</td>
                <td><span className={`status-tag ${formData.dripLoopProvided && formData.wallPenetrationSealed ? 'pass' : 'warn'}`}>{formData.dripLoopProvided && formData.wallPenetrationSealed ? 'PASS' : 'WARN'}</span></td>
              </tr>
              <tr>
                <td><b>Inverter & SPD Protection</b></td>
                <td>Ventilated shaded mounting; DCDB/ACDB with SPDs</td>
                <td>{formData.inverterMake} ({formData.inverterCapacityKw} kW) · {formData.inverterLocation?.replace(/_/g, ' ')}</td>
                <td><span className={`status-tag ${formData.dcdbInstalledWithSpd && formData.acdbInstalledWithSpd ? 'pass' : 'warn'}`}>{formData.dcdbInstalledWithSpd && formData.acdbInstalledWithSpd ? 'PASS' : 'WARN'}</span></td>
              </tr>
              <tr>
                <td><b>Earthing & Lightning Arrester</b></td>
                <td>3 Dedicated chemical earth pits (R &lt; 5Ω); LA apex cone</td>
                <td>{formData.earthPitsCount?.replace(/_/g, ' ')} · Measured R = {formData.measuredEarthResistanceOhm || 'N/A'} Ω</td>
                <td><span className={`status-tag ${Number(formData.measuredEarthResistanceOhm || 3) <= 5.0 ? 'pass' : 'fail'}`}>{Number(formData.measuredEarthResistanceOhm || 3) <= 5.0 ? 'PASS' : 'FAIL'}</span></td>
              </tr>
            </tbody>
          </table>

          {/* Section B: Installer Defects & Punch List */}
          <h4 className="report-section-title">B. Installer Mistakes Identified & Rectification Punch List</h4>
          <div className="report-punchlist-box">
            {formData.commonInstallerMistakes?.length ? (
              <div className="defects-summary-list">
                <strong>Defects / Workmanship Errors Detected:</strong>
                <ul>
                  {formData.commonInstallerMistakes.map((m) => (
                    <li key={m}>❌ {m.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="clean-install-note">✅ No critical installer workmanship mistakes detected. All basic quality parameters satisfied.</p>
            )}

            {formData.punchListForInstaller && (
              <div className="action-punch-list">
                <strong>Mandatory Rectification Tasks for Installer:</strong>
                <p>{formData.punchListForInstaller}</p>
              </div>
            )}
          </div>

          {/* Section C: Photographic Evidence */}
          {photos.length > 0 && (
            <>
              <h4 className="report-section-title">C. Site Inspection Photo Evidence</h4>
              <div className="report-photos-grid">
                {photos.map((p) => {
                  const mediaUrl = resolveMediaUrl(p.storedName || p.filename);
                  return (
                    <div key={p.id} className="report-photo-item">
                      <img src={mediaUrl} alt={p.caption || p.category} />
                      <p>
                        <b>{p.category?.replace(/_/g, ' ').toUpperCase()}</b>
                        <span>{p.caption || p.originalName}</span>
                      </p>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* Section D: Final Audit Sign-Off */}
          <footer className="report-footer-signoff">
            <div className="signoff-decision">
              <span>Audit Final Outcome:</span>
              <strong className={`decision-${formData.auditDecision}`}>
                {formData.auditDecision === 'passed'
                  ? 'PASSED & APPROVED FOR COMMISSIONING'
                  : formData.auditDecision === 'conditional_pass'
                  ? 'CONDITIONAL PASS (Rectify Minor Items)'
                  : 'FAILED - RECTIFICATION REQUIRED BEFORE COMMISSIONING'}
              </strong>
            </div>

            <div className="signoff-signatures">
              <div className="signature-box">
                <div className="sig-line" />
                <span>Audited & Signed by Supervisor</span>
                <strong>{formData.supervisorSignatureText || formData.inspectorName || user?.name || 'Authorized Supervisor'}</strong>
                <small>Duak Energy Quality Inspector</small>
              </div>

              <div className="signature-box">
                <div className="sig-line" />
                <span>Acknowledged by Installer / EPC</span>
                <strong>{formData.installerName || 'Assigned EPC Partner'}</strong>
                <small>Installer Signature & Date</small>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '24px', paddingTop: '16px', borderTop: '1px solid #cbd5e1' }}>
              <button
                type="button"
                className="secondary-button"
                onClick={() => setViewMode('form')}
              >
                <ArrowLeft size={16} />
                <span>Back to Survey Form</span>
              </button>

              <button
                type="button"
                className="primary-button"
                onClick={handleOpenPdf}
                disabled={generatingPdf}
                title="Generate and open official PDF in new tab"
              >
                {generatingPdf ? <LoaderCircle className="spin" size={16} /> : <Download size={16} />}
                <span>{generatingPdf ? 'Generating PDF…' : 'Open PDF in New Tab'}</span>
              </button>
            </div>
          </footer>
        </article>
      )}

      {/* Document/Photo Preview Modal */}
      {previewDoc && <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />}
    </section>
  );
}
