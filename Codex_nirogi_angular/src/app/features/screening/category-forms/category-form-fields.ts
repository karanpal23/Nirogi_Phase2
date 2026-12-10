import { FormControl, FormGroup, Validators } from '@angular/forms';

import { CategoryFormPayload, ScreeningCategory, ScreeningDataView } from '../../../core/models/nirogi.models';

export interface CategoryFormSection {
  sectionName: string;
  fields: string[];
}

export interface CategoryFormDefinition {
  category: ScreeningCategory;
  /** Lab test checkboxes for this category — mirrors mandatory investigations (excluding "Relevant investigation"). */
  labTests: string[];
  sections: CategoryFormSection[];
}

type PayloadBucket = keyof CategoryFormPayload;

export const DIAGNOSIS_OPTIONS = [
  'Anemia',
  'Malnourishment',
  'Low Birth Weight',
  'Tuberculosis',
  'Carcinoma',
  'Diabetes Mellitus',
  'Hypertension',
  'Cardiac Disease',
  'Stroke',
  'None',
  'Other',
];

export const NATIONAL_HEALTH_PROGRAM_OPTIONS = ['NPCDCS', 'RBSK', 'RKSK', 'NTEP', 'NLEP', 'NACP', 'NVHCP', 'AMH'];

export const REASON_FOR_REFER_OPTIONS = ['For detailed evaluation', 'For treatment', 'Specialist consultation', 'Other'];

export const FACILITY_TYPE_CODE_OPTIONS = ['PHC', 'CHC', 'SDH', 'DH', 'Civil Hospital', 'Medical College', 'Polyclinic'];

export const REFER_SUB_FIELDS = new Set([
  'National health programs',
  'Refer district',
  'Refer facility type',
  'Refer facility name',
  'Reason for refer',
  'Reason for refer (other)',
]);

export const DIAGNOSIS_STATUS_OPTIONS = ['Already Known', 'New'];

export interface MultiSelectFieldConfig {
  kind: 'multiselect';
  options: string[];
  /** Selecting this option requires the paired free-text field below to be filled in. */
  otherOption: string;
  otherField: string;
  /**
   * Companion field (not listed in the section's own `fields`, built automatically):
   * holds an "Already Known / New" status per selected option, keyed by option label.
   * Rendered inline in the picked-options list rather than as its own grid tile.
   */
  statusField?: string;
  statusOptions?: string[];
  /**
   * Transient "pick one to add" controls behind the dropdown UI — not real submitted data,
   * stripped out before the form snapshot is saved. `pendingOptionField` holds the diagnosis
   * currently chosen in the add-dropdown; `pendingStatusField` holds its not-yet-confirmed status.
   */
  pendingOptionField?: string;
  pendingStatusField?: string;
}

export interface SelectFieldConfig {
  kind: 'select';
  options: string[];
}

export type FieldConfig = MultiSelectFieldConfig | SelectFieldConfig;

const YES_NO: SelectFieldConfig = { kind: 'select', options: ['No', 'Yes'] };
const YES_NO_REV: SelectFieldConfig = { kind: 'select', options: ['Yes', 'No'] };

/** Drives special rendering (checkboxes / dropdowns) for specific field names, shared by every category. */
export const FIELD_CONFIG: Record<string, FieldConfig> = {
  Diagnosis: {
    kind: 'multiselect',
    options: DIAGNOSIS_OPTIONS,
    otherOption: 'Other',
    otherField: 'Other disease / diagnosis notes',
    statusField: 'Diagnosis – Already Known',
    statusOptions: DIAGNOSIS_STATUS_OPTIONS,
    pendingOptionField: 'Diagnosis – Pending Option',
    pendingStatusField: 'Diagnosis – Pending Status',
  },
  'Need for refer': YES_NO,
  'National health programs': { kind: 'select', options: NATIONAL_HEALTH_PROGRAM_OPTIONS },
  'Refer district': { kind: 'select', options: [] },
  'Refer facility type': { kind: 'select', options: FACILITY_TYPE_CODE_OPTIONS },
  'Refer facility name': { kind: 'select', options: [] },
  'Reason for refer': { kind: 'select', options: REASON_FOR_REFER_OPTIONS },

  /* ── History / Symptoms dropdowns ─── */
  'Mode of delivery (NVD/LSCS)': { kind: 'select', options: ['NVD', 'LSCS'] },
  'Cry after birth (Immediate/Delayed)': { kind: 'select', options: ['Immediate', 'Delayed'] },
  'Any history of previous admission in hospital or physical illness': YES_NO,
  'Any significant family history': YES_NO,
  'Immunization status': YES_NO,
  'History of feeding (Breast feed/Top feed)': { kind: 'select', options: ['Breast Feed', 'Top feed'] },
  'History of feeding (Breast feed/Top feed/Semi solid/Solid)': { kind: 'select', options: ['Breast Feed', 'Top feed'] },
  'History of contact with TB patient': YES_NO,
  'History of deworming': YES_NO,

  /* ── Milestones dropdowns (Yes/No) ─── */
  'Neck holding': YES_NO_REV,
  'Social smile': YES_NO_REV,
  'Sitting with support': YES_NO_REV,
  'Sitting without support': YES_NO_REV,
  'Standing without support': YES_NO_REV,
  'Standing with support': YES_NO_REV,
  'Pincer grasp': YES_NO_REV,
  'Stranger anxiety': YES_NO_REV,
  'Bisyllable speech like Ba, Ma, Pa': YES_NO_REV,
  'Walking without support': YES_NO_REV,
  'Speaks 5 to 10 words': YES_NO_REV,
  'Follow simple directions': YES_NO_REV,
  'Walks up & down stairs with support': YES_NO_REV,
  'Jumps with both feet': YES_NO_REV,
  'Scrabbling': YES_NO_REV,
  'Speaks at least 50 words': YES_NO_REV,

  /* ── General Physical Examination dropdowns ─── */
  'Pallor': YES_NO,
  'Jaundice': YES_NO,
  'Cyanosis': YES_NO,
  'Jaundice/Cyanosis': YES_NO,
  'Clubbing': YES_NO,
  'Lymphadenopathy': YES_NO,
  'Pedal oedema': YES_NO,
  'Any skin lesions': YES_NO,
  'Congenital anomalies': { kind: 'select', options: ['None', 'Cleft lip/palate', 'Clubfoot', 'Ear anomaly', 'Digital anomaly', 'Spine anomaly', 'Others'] },
  'Anterior fontanelle': { kind: 'select', options: ['Normal', 'Depressed', 'Just Depressed', 'Bulging'] },
  'Hair texture': { kind: 'select', options: ['Normal', 'Frizzy', 'De-pigmented'] },
  'Skin texture': { kind: 'select', options: ['Smooth', 'Rough'] },
  'Skin turgor': { kind: 'select', options: ['Normal', 'Decreased'] },
  'Wrist widening': YES_NO,
  'Signs of Vit-A deficiency (Night blindness, Bitot spots, Dryness)': { kind: 'select', options: ['No', 'Night blindness', 'Bitot spots', 'Dryness'] },
  'Gonadal examination': { kind: 'select', options: ['Normal', 'Abnormal'] },
  'History of ear discharge': YES_NO,
  'Speech (Normal/Stammer)': { kind: 'select', options: ['Normal', 'Stammering'] },
  'IQ': { kind: 'select', options: ['Normal', 'Decline in academic performance', 'Increased agitation', 'Increased Sleep', 'Decreased eye to eye contact of child', 'Inability to sit in one place', 'Decreased interaction with friends', 'Inability to wait for own turn'] },

  /* ── Systemic Examination dropdowns ─── */
  'Chest': { kind: 'select', options: ['Normal', 'Wheeze', 'Abnormal Sound'] },
  'CVS': { kind: 'select', options: ['Normal', 'Abnormal Sound'] },
  'Per abdomen': { kind: 'select', options: ['Normal', 'No abnormality', 'Any distension', 'Organomegaly', 'Dilated veins', 'Umbilicus'] },
  'CNS': { kind: 'select', options: ['Normal', 'Conscious', 'Altered sensorium', 'Abnormal movements'] },
  'Hearing': { kind: 'select', options: ['Normal', 'Decreased'] },
  'Eye – Congenital cataract': YES_NO,
  'Movement of eye ball with light': YES_NO,
  'Colour blindness': YES_NO,
  'Dental examination': { kind: 'select', options: ['Normal', 'Caries', 'Loose denture', 'Malocclusion'] },
  'Genital examination': { kind: 'select', options: ['Normal', 'Abnormal'] },
  'Joint examination': { kind: 'select', options: ['Normal', 'Abnormal'] },
  'Oral examination': { kind: 'select', options: ['Normal', 'Any white patch', 'Abnormality'] },
};

/** Per-category overrides for fields whose dropdown options differ across categories. */
const CATEGORY_FIELD_OVERRIDES: Partial<Record<ScreeningCategory, Record<string, SelectFieldConfig>>> = {
  CAT1: {
    'CNS': { kind: 'select', options: ['Conscious', 'Altered sensorium', 'Abnormal movements'] },
  },
  CAT2: {
    'Anterior fontanelle': { kind: 'select', options: ['Open', 'Closed'] },
    'Dental examination': { kind: 'select', options: ['Normal', 'Any abnormality'] },
  },
  CAT3: {
    'CVS': { kind: 'select', options: ['Normal', 'Abnormal'] },
    'Congenital anomalies': { kind: 'select', options: ['None', 'Cleft lip/palate', 'Clubfoot', 'Ear anomaly', 'Digital anomaly', 'Spine anomaly', 'Any others'] },
  },
  CAT4: {
    'CVS': { kind: 'select', options: ['Normal', 'Abnormal Sound', 'Palpitations', 'Murmur'] },
    'Per abdomen': { kind: 'select', options: ['Normal', 'Any distension', 'Organomegaly', 'Dilated veins'] },
    'CNS': { kind: 'select', options: ['Normal', 'Conscious', 'Altered sensorium', 'Abnormal movements', 'Power in all 4 limbs', 'Sensation in all 4 limbs'] },
  },
  CAT5: {
    'CVS': { kind: 'select', options: ['Normal', 'Abnormal Sound', 'Palpitations', 'Murmur'] },
    'Per abdomen': { kind: 'select', options: ['Normal', 'Any distension', 'Organomegaly', 'Dilated veins'] },
  },
  CAT6: {
    'CVS': { kind: 'select', options: ['Normal', 'Abnormal Sound', 'Palpitations', 'Murmur'] },
    'Per abdomen': { kind: 'select', options: ['Normal', 'Any distension', 'Organomegaly', 'Dilated veins'] },
  },
};

export function buildFieldConfigForCategory(category: ScreeningCategory): Record<string, FieldConfig> {
  return { ...FIELD_CONFIG, ...(CATEGORY_FIELD_OVERRIDES[category] ?? {}) };
}

const isReferTriggered = (value: unknown) => value === 'Yes';

const CONDITIONAL_REQUIRED: Record<string, { triggerField: string; isTriggered: (value: unknown) => boolean }> = {
  'National health programs': { triggerField: 'Need for refer', isTriggered: isReferTriggered },
  'Refer district': { triggerField: 'Need for refer', isTriggered: isReferTriggered },
  'Refer facility type': { triggerField: 'Need for refer', isTriggered: isReferTriggered },
  'Refer facility name': { triggerField: 'Need for refer', isTriggered: isReferTriggered },
  'Reason for refer': { triggerField: 'Need for refer', isTriggered: isReferTriggered },
  'Reason for refer (other)': { triggerField: 'Reason for refer', isTriggered: (value: unknown) => value === 'Other' },
  'Other disease / diagnosis notes': {
    triggerField: 'Diagnosis',
    isTriggered: (value) => Array.isArray(value) && value.includes('Other'),
  },
};

export const CATEGORY_FORM_DEFINITIONS: Record<ScreeningCategory, CategoryFormDefinition> = {
  CAT1: {
    category: 'CAT1',
    labTests: ['Hb'],
    sections: [
      {
        sectionName: 'History / Symptoms / Complaints',
        fields: [
          'Mode of delivery (NVD/LSCS)',
          'Cry after birth (Immediate/Delayed)',
          'Any history of previous admission in hospital or physical illness',
          'Any significant family history',
          'Immunization status',
          'History of feeding (Breast feed/Top feed)',
          'History of contact with TB patient',
        ],
      },
      {
        sectionName: 'Milestones',
        fields: ['Neck holding', 'Social smile', 'Sitting with support'],
      },
      {
        sectionName: 'General Physical Examination',
        fields: [
          'Weight (in kg)',
          'Length (in cm)',
          'Head circumference (in cm)',
          'Pallor',
          'Jaundice',
          'Cyanosis',
          'Heart rate (per min)',
          'Respiratory rate (per min)',
          'Capillary refill time (< 3 sec)',
          'Oxygen saturation (> 93%)',
          'Congenital anomalies',
          'Anterior fontanelle',
          'Any skin lesions',
        ],
      },
      {
        sectionName: 'Systemic Examination',
        fields: [
          'Chest',
          'CVS',
          'Per abdomen',
          'CNS',
          'Hearing',
          'Eye – Congenital cataract',
          'Movement of eye ball with light',
        ],
      },
      {
        sectionName: 'Mandatory Investigations',
        fields: ['Hb (in g/dl)', 'Relevant investigation if advised by specialist'],
      },
      {
        sectionName: 'Diagnosis',
        fields: [
          'Diagnosis',
          'Other disease / diagnosis notes',
          'Need for refer',
          'National health programs',
          'Refer district',
          'Refer facility type',
          'Refer facility name',
          'Reason for refer',
          'Reason for refer (other)',
        ],
      },
      { sectionName: 'Prescription', fields: ['Prescription (if any)'] },
    ],
  },

  CAT2: {
    category: 'CAT2',
    labTests: ['Hb'],
    sections: [
      {
        sectionName: 'History / Symptoms / Complaints',
        fields: [
          'Mode of delivery (NVD/LSCS)',
          'Cry after birth (Immediate/Delayed)',
          'Any history of previous admission in hospital or physical illness',
          'Any significant family history',
          'Immunization status',
          'History of feeding (Breast feed/Top feed/Semi solid/Solid)',
          'History of contact with TB patient',
          'History of deworming',
        ],
      },
      {
        sectionName: 'Milestones – 6 Months to 1 Year',
        fields: [
          'Sitting without support',
          'Standing without support',
          'Standing with support',
          'Pincer grasp',
          'Stranger anxiety',
          'Bisyllable speech like Ba, Ma, Pa',
        ],
      },
      {
        sectionName: 'Milestones – 1 to 2 Years',
        fields: ['Walking without support', 'Speaks 5 to 10 words', 'Follow simple directions'],
      },
      {
        sectionName: 'Milestones – 2 to 5 Years',
        fields: [
          'Walks up & down stairs with support',
          'Jumps with both feet',
          'Scrabbling',
          'Speaks at least 50 words',
        ],
      },
      {
        sectionName: 'General Physical Examination',
        fields: [
          'Weight (in kg)',
          'Length/Height (in cm)',
          'Head circumference (in cm)',
          'Mid-arm circumference (in cm)',
          'Pallor',
          'Jaundice',
          'Cyanosis',
          'Heart rate/Pulse rate (per min)',
          'Respiratory rate (per min)',
          'Oxygen saturation (> 93%)',
          'Pedal oedema',
          'Congenital anomalies',
          'Anterior fontanelle',
          'Hair texture',
          'Skin texture',
          'Skin turgor',
          'Any skin lesions',
        ],
      },
      {
        sectionName: 'Systemic Examination',
        fields: [
          'Chest',
          'CVS',
          'Per abdomen',
          'CNS',
          'Hearing',
          'Right eye',
          'Left eye',
          'Colour blindness',
          'Dental examination',
        ],
      },
      {
        sectionName: 'Mandatory Investigations',
        fields: ['Hb (in g/dl)', 'Relevant investigation if advised by specialist'],
      },
      {
        sectionName: 'Diagnosis',
        fields: [
          'Diagnosis',
          'Other disease / diagnosis notes',
          'Need for refer',
          'National health programs',
          'Refer district',
          'Refer facility type',
          'Refer facility name',
          'Reason for refer',
          'Reason for refer (other)',
        ],
      },
      { sectionName: 'Prescription', fields: ['Prescription (if any)'] },
    ],
  },

  CAT3: {
    category: 'CAT3',
    labTests: [
      'Hb', 'TLC', 'DLC', 'Packed Cell Volume', 'MCV', 'MCH', 'MCHC',
      'Platelet count', 'RDW-CV', 'RDW-SD', 'RBC count', 'RBS', 'Urine routine',
    ],
    sections: [
      {
        sectionName: 'History / Symptoms / Complaints',
        fields: [
          'Any history of previous admission in hospital or physical illness',
          'Any significant family history',
          'Immunization status',
          'History of contact with TB patient',
          'History of deworming',
        ],
      },
      {
        sectionName: 'General Physical Examination',
        fields: [
          'Weight (in kg)',
          'Height (in cm)',
          'BMI (kg/m²)',
          'Pallor',
          'Jaundice',
          'Cyanosis',
          'Pulse rate (per min)',
          'Respiratory rate (per min)',
          'Blood pressure (mmHg)',
          'Pedal oedema',
          'Congenital anomalies',
          'Skin turgor',
          'Any skin lesions',
          'Wrist widening',
          'Signs of Vit-A deficiency (Night blindness, Bitot spots, Dryness)',
          'Gonadal examination',
          'History of ear discharge',
          'Speech (Normal/Stammer)',
          'IQ',
        ],
      },
      {
        sectionName: 'Systemic Examination',
        fields: [
          'Chest',
          'CVS',
          'Per abdomen',
          'CNS',
          'Hearing',
          'Right eye',
          'Left eye',
          'Colour blindness',
          'Genital examination',
          'Dental examination',
        ],
      },
      {
        sectionName: 'Mandatory Investigations',
        fields: [
          'Hb (in g/dl)',
          'TLC (/cumm)',
          'DLC – Neutrophils (in %)',
          'DLC – Lymphocytes (in %)',
          'DLC – Monocytes (in %)',
          'DLC – Eosinophils (in %)',
          'DLC – Basophils (in %)',
          'Packed Cell Volume (in L/L)',
          'Mean Corpuscular Volume (in fL)',
          'Mean Corpuscular Hemoglobin (in pg)',
          'Mean Corpuscular Hemoglobin Concentration (in g/L)',
          'Platelet count (per mm³)',
          'RDW-CV (in %)',
          'RDW-SD (in %)',
          'RBC count (in ul)',
          'RBS (in mg/dL)',
          'Urine routine examination',
          'Relevant investigation if advised by specialist',
        ],
      },
      {
        sectionName: 'Diagnosis',
        fields: [
          'Diagnosis',
          'Other disease / diagnosis notes',
          'Need for refer',
          'National health programs',
          'Refer district',
          'Refer facility type',
          'Refer facility name',
          'Reason for refer',
          'Reason for refer (other)',
        ],
      },
      { sectionName: 'Prescription', fields: ['Prescription (if any)'] },
    ],
  },

  CAT4: {
    category: 'CAT4',
    labTests: [
      'Hb', 'TLC', 'DLC', 'Packed Cell Volume', 'MCV', 'MCH', 'MCHC',
      'Platelet count', 'RDW-CV', 'RDW-SD', 'RBC count', 'RBS',
      'Serum cholesterol', 'Blood urea', 'Serum creatinine', 'Urine routine',
    ],
    sections: [
      {
        sectionName: 'General Physical Examination',
        fields: [
          'Weight (in kg)',
          'Height (in cm)',
          'BMI (kg/m²)',
          'Pulse (per min)',
          'BP (mmHg)',
          'Pallor',
          'Jaundice/Cyanosis',
          'Clubbing',
          'Lymphadenopathy',
          'Pedal oedema',
        ],
      },
      {
        sectionName: 'Systemic Examination',
        fields: [
          'Chest',
          'CVS',
          'Per abdomen',
          'CNS',
          'Hearing',
          'Right eye',
          'Left eye',
          'Colour blindness',
          'Dental examination',
          'Genital examination',
          'Breast examination (for females)',
        ],
      },
      {
        sectionName: 'Mandatory Investigations',
        fields: [
          'Hb (in g/dl)',
          'TLC (/cumm)',
          'DLC – Neutrophils (in %)',
          'DLC – Lymphocytes (in %)',
          'DLC – Monocytes (in %)',
          'DLC – Eosinophils (in %)',
          'DLC – Basophils (in %)',
          'Packed Cell Volume (in L/L)',
          'Mean Corpuscular Volume (in fL)',
          'Mean Corpuscular Hemoglobin (in pg)',
          'Mean Corpuscular Hemoglobin Concentration (in g/L)',
          'Platelet count (per mm³)',
          'RDW-CV (in %)',
          'RDW-SD (in %)',
          'RBC count (in ul)',
          'RBS (in mg/dL)',
          'Serum cholesterol (in mg/dL)',
          'Blood urea (in mg/dL)',
          'Serum creatinine (in mg/dL)',
          'Urine routine examination',
          'Relevant investigation if advised by specialist',
        ],
      },
      {
        sectionName: 'Diagnosis',
        fields: [
          'Diagnosis',
          'Other disease / diagnosis notes',
          'Need for refer',
          'National health programs',
          'Refer district',
          'Refer facility type',
          'Refer facility name',
          'Reason for refer',
          'Reason for refer (other)',
        ],
      },
      { sectionName: 'Prescription', fields: ['Prescription (if any)'] },
    ],
  },

  CAT5: {
    category: 'CAT5',
    labTests: [
      'Hb', 'TLC', 'DLC', 'Packed Cell Volume', 'MCV', 'MCH', 'MCHC',
      'Platelet count', 'RDW-CV', 'RDW-SD', 'RBC count', 'RBS',
      'Serum cholesterol', 'Blood urea', 'Serum creatinine',
      'TSH', 'Urine routine', 'VIA/PAP smear (females)',
    ],
    sections: [
      {
        sectionName: 'General Physical Examination',
        fields: [
          'Weight (in kg)',
          'Height (in cm)',
          'BMI (kg/m²)',
          'Pulse (per min)',
          'BP (mmHg)',
          'Pallor',
          'Jaundice/Cyanosis',
          'Clubbing',
          'Lymphadenopathy',
          'Pedal oedema',
        ],
      },
      {
        sectionName: 'Systemic Examination',
        fields: [
          'Chest',
          'CVS',
          'Per abdomen',
          'CNS',
          'Hearing',
          'Right eye',
          'Left eye',
          'Colour blindness',
          'Dental examination',
          'Genital examination',
          'Breast examination (for females)',
          'Joint examination',
          'Oral examination',
        ],
      },
      {
        sectionName: 'Mandatory Investigations',
        fields: [
          'Hb (in g/dl)',
          'TLC (/cumm)',
          'DLC – Neutrophils (in %)',
          'DLC – Lymphocytes (in %)',
          'DLC – Monocytes (in %)',
          'DLC – Eosinophils (in %)',
          'DLC – Basophils (in %)',
          'Packed Cell Volume (in L/L)',
          'Mean Corpuscular Volume (in fL)',
          'Mean Corpuscular Hemoglobin (in pg)',
          'Mean Corpuscular Hemoglobin Concentration (in g/L)',
          'Platelet count (per mm³)',
          'RDW-CV (in %)',
          'RDW-SD (in %)',
          'RBC count (in ul)',
          'RBS (in mg/dL)',
          'Serum cholesterol (in mg/dL)',
          'Blood urea (in mg/dL)',
          'Serum creatinine (in mg/dL)',
          'TSH (in mU/L)',
          'Urine routine examination',
          'VIA/PAP smear (for females)',
          'Relevant investigation if advised by specialist',
        ],
      },
      {
        sectionName: 'Diagnosis',
        fields: [
          'Diagnosis',
          'Other disease / diagnosis notes',
          'Need for refer',
          'National health programs',
          'Refer district',
          'Refer facility type',
          'Refer facility name',
          'Reason for refer',
          'Reason for refer (other)',
        ],
      },
      { sectionName: 'Prescription', fields: ['Prescription (if any)'] },
    ],
  },

  CAT6: {
    category: 'CAT6',
    labTests: [
      'Hb', 'TLC', 'DLC', 'Packed Cell Volume', 'MCV', 'MCH', 'MCHC',
      'Platelet count', 'RDW-CV', 'RDW-SD', 'RBC count', 'RBS',
      'Serum cholesterol', 'Blood urea', 'Serum creatinine',
      'TSH', 'Urine routine',
    ],
    sections: [
      {
        sectionName: 'General Physical Examination',
        fields: [
          'Weight (in kg)',
          'Height (in cm)',
          'BMI (kg/m²)',
          'Pulse (per min)',
          'Respiratory rate (per min)',
          'BP (mmHg)',
        ],
      },
      {
        sectionName: 'Symptoms/Complaints',
        fields: ['Pallor', 'Jaundice/Cyanosis', 'Clubbing', 'Lymphadenopathy', 'Pedal oedema'],
      },
      {
        sectionName: 'Systemic Examination',
        fields: [
          'Chest',
          'CVS',
          'Per abdomen',
          'CNS',
          'Hearing',
          'Right eye',
          'Left eye',
          'Colour blindness',
          'Dental examination',
          'Genital examination',
          'Breast examination (for females)',
          'Joint examination',
          'Oral examination',
        ],
      },
      {
        sectionName: 'Mandatory Investigations',
        fields: [
          'Hb (in g/dl)',
          'TLC (/cumm)',
          'DLC – Neutrophils (in %)',
          'DLC – Lymphocytes (in %)',
          'DLC – Monocytes (in %)',
          'DLC – Eosinophils (in %)',
          'DLC – Basophils (in %)',
          'Packed Cell Volume (in L/L)',
          'Mean Corpuscular Volume (in fL)',
          'Mean Corpuscular Hemoglobin (in pg)',
          'Mean Corpuscular Hemoglobin Concentration (in g/L)',
          'Platelet count (per mm³)',
          'RDW-CV (in %)',
          'RDW-SD (in %)',
          'RBC count (in ul)',
          'RBS (in mg/dL)',
          'Serum cholesterol (in mg/dL)',
          'Blood urea (in mg/dL)',
          'Serum creatinine (in mg/dL)',
          'TSH (in mU/L)',
          'Urine routine examination',
          'Relevant investigation if advised by specialist',
        ],
      },
      {
        sectionName: 'Diagnosis',
        fields: [
          'Diagnosis',
          'Other disease / diagnosis notes',
          'Need for refer',
          'National health programs',
          'Refer district',
          'Refer facility type',
          'Refer facility name',
          'Reason for refer',
          'Reason for refer (other)',
        ],
      },
      { sectionName: 'Prescription', fields: ['Prescription (if any)'] },
    ],
  },
};

export function buildCategoryForm(definition: CategoryFormDefinition): FormGroup {
  const sectionGroups: Record<string, FormGroup> = {};

  for (const section of definition.sections) {
    const controls: Record<string, FormControl<any>> = {};
    for (const field of section.fields) {
      const config = FIELD_CONFIG[field];
      if (config?.kind === 'multiselect') {
        controls[field] = new FormControl<string[]>([], { nonNullable: true });
        if (config.statusField) {
          controls[config.statusField] = new FormControl<Record<string, string>>({}, { nonNullable: true });
        }
        if (config.pendingOptionField) {
          controls[config.pendingOptionField] = new FormControl('', { nonNullable: true });
        }
        if (config.pendingStatusField) {
          controls[config.pendingStatusField] = new FormControl('', { nonNullable: true });
        }
      } else {
        controls[field] = new FormControl('', { nonNullable: true });
      }
    }
    sectionGroups[section.sectionName] = new FormGroup(controls);
  }

  wireConditionalValidators(sectionGroups);

  return new FormGroup(sectionGroups);
}

/**
 * Wires the CONDITIONAL_REQUIRED rules onto the Diagnosis section's own controls
 * (both the trigger and the dependent field always live in that one section).
 */
function wireConditionalValidators(sectionGroups: Record<string, FormGroup>): void {
  const diagnosisGroup = sectionGroups['Diagnosis'];
  if (!diagnosisGroup) {
    return;
  }

  for (const [dependentField, rule] of Object.entries(CONDITIONAL_REQUIRED)) {
    const dependent = diagnosisGroup.get(dependentField);
    const trigger = diagnosisGroup.get(rule.triggerField);
    if (!dependent || !trigger) {
      continue;
    }

    const applyValidity = (value: unknown) => {
      if (rule.isTriggered(value)) {
        dependent.addValidators(Validators.required);
      } else {
        dependent.removeValidators(Validators.required);
      }
      dependent.updateValueAndValidity({ emitEvent: false });
    };

    applyValidity(trigger.value);
    trigger.valueChanges.subscribe(applyValidity);
  }
}

/** Whether `option` is currently selected in a multiselect field's control value. */
export function isOptionSelected(form: FormGroup, sectionName: string, field: string, option: string): boolean {
  const value = form.get([sectionName, field])?.value;
  return Array.isArray(value) && value.includes(option);
}

/**
 * Toggles `option` in a multiselect field's array value. Selecting "None" clears every
 * other selection, and selecting anything else clears "None" — the two are mutually exclusive.
 * Any per-option status (see `getOptionStatus`/`setOptionStatus`) is dropped for options that
 * get deselected, so a stale "Already Known" tag can't linger on an unchecked diagnosis.
 */
export function toggleMultiSelectOption(form: FormGroup, sectionName: string, field: string, option: string): void {
  const control = form.get([sectionName, field]);
  if (!control) {
    return;
  }

  const config = FIELD_CONFIG[field];
  const current: string[] = Array.isArray(control.value) ? control.value : [];
  const isSelected = current.includes(option);

  let next: string[];
  let removedOptions: string[];
  if (isSelected) {
    next = current.filter((v) => v !== option);
    removedOptions = [option];
  } else if (option === 'None') {
    next = ['None'];
    removedOptions = current;
  } else {
    next = [...current.filter((v) => v !== 'None'), option];
    removedOptions = current.includes('None') ? ['None'] : [];
  }

  control.setValue(next);
  control.markAsTouched();

  if (config?.kind === 'multiselect' && config.statusField && removedOptions.length) {
    const statusControl = form.get([sectionName, config.statusField]);
    const currentStatus =
      statusControl?.value && typeof statusControl.value === 'object' ? { ...statusControl.value } : {};
    for (const removed of removedOptions) {
      delete currentStatus[removed];
    }
    statusControl?.setValue(currentStatus);
  }
}

/** Current "Already Known / New" status recorded for a selected option, if any. */
export function getOptionStatus(form: FormGroup, sectionName: string, field: string, option: string): string {
  const config = FIELD_CONFIG[field];
  if (config?.kind !== 'multiselect' || !config.statusField) {
    return '';
  }
  const value = form.get([sectionName, config.statusField])?.value;
  return value && typeof value === 'object' ? (value[option] ?? '') : '';
}

/** Records the "Already Known / New" status for a selected option. */
export function setOptionStatus(
  form: FormGroup,
  sectionName: string,
  field: string,
  option: string,
  status: string,
): void {
  const config = FIELD_CONFIG[field];
  if (config?.kind !== 'multiselect' || !config.statusField) {
    return;
  }
  const statusControl = form.get([sectionName, config.statusField]);
  if (!statusControl) {
    return;
  }
  const current = statusControl.value && typeof statusControl.value === 'object' ? { ...statusControl.value } : {};
  current[option] = status;
  statusControl.setValue(current);
}

/** The options currently picked for a multiselect field, in selection order. */
export function selectedOptions(form: FormGroup, sectionName: string, field: string): string[] {
  const value = form.get([sectionName, field])?.value;
  return Array.isArray(value) ? value : [];
}

/**
 * Commits whatever is chosen in the "pick a diagnosis to add" dropdown (and its paired
 * status dropdown) onto the multiselect's real value, then clears the pending controls.
 * No-op if nothing is picked in the add-dropdown.
 */
export function addPendingDiagnosis(form: FormGroup, sectionName: string, field: string): void {
  const config = FIELD_CONFIG[field];
  if (config?.kind !== 'multiselect' || !config.pendingOptionField) {
    return;
  }

  const optionControl = form.get([sectionName, config.pendingOptionField]);
  const statusControl = config.pendingStatusField ? form.get([sectionName, config.pendingStatusField]) : null;
  const option = optionControl?.value as string | undefined;
  if (!option) {
    return;
  }

  if (!isOptionSelected(form, sectionName, field, option)) {
    toggleMultiSelectOption(form, sectionName, field, option);
  }

  const status = statusControl?.value as string | undefined;
  if (option !== 'None' && status) {
    setOptionStatus(form, sectionName, field, option, status);
  }

  optionControl?.setValue('');
  statusControl?.setValue('');
}

export function snapshotCategoryForm(definition: CategoryFormDefinition, form: FormGroup): CategoryFormPayload {
  const payload: CategoryFormPayload = {
    historySection: {},
    generalExamSection: {},
    systemicSection: {},
    mandatorySection: {},
    diagnosisSection: {},
    prescriptionSection: {},
  };
  const value = form.getRawValue() as Record<string, Record<string, unknown>>;

  for (const section of definition.sections) {
    const bucket = bucketForSection(section.sectionName);
    const sectionValue = { ...(value[section.sectionName] ?? {}) };

    // Pending add-dropdown scratch controls are UI-only; never persist them.
    for (const field of section.fields) {
      const config = FIELD_CONFIG[field];
      if (config?.kind === 'multiselect') {
        if (config.pendingOptionField) delete sectionValue[config.pendingOptionField];
        if (config.pendingStatusField) delete sectionValue[config.pendingStatusField];
      }
    }

    payload[bucket][section.sectionName] = sectionValue;
  }

  return payload;
}

export function patchCategoryForm(
  definition: CategoryFormDefinition,
  form: FormGroup,
  payload: CategoryFormPayload,
): void {
  for (const section of definition.sections) {
    const group = form.get(section.sectionName) as FormGroup | null;
    if (!group) {
      continue;
    }

    const bucket = toRecord(payload[bucketForSection(section.sectionName)]);
    const sectionValue = toRecord(bucket[section.sectionName]);
    const patch: Record<string, unknown> = {};

    for (const field of section.fields) {
      const raw = sectionValue[field] ?? bucket[field];
      const config = FIELD_CONFIG[field];
      if (config?.kind === 'multiselect') {
        patch[field] = Array.isArray(raw) ? raw : [];
        if (config.statusField) {
          const statusRaw = sectionValue[config.statusField] ?? bucket[config.statusField];
          patch[config.statusField] = statusRaw && typeof statusRaw === 'object' ? statusRaw : {};
        }
      } else {
        patch[field] = raw === null || raw === undefined ? '' : String(raw);
      }
    }

    group.patchValue(patch, { emitEvent: false });
  }
}

export function screeningDataViewToPayload(record: ScreeningDataView): CategoryFormPayload {
  return {
    historySection: parseSection(record.historySection),
    generalExamSection: parseSection(record.generalExamSection),
    systemicSection: parseSection(record.systemicSection),
    mandatorySection: parseSection(record.mandatorySection),
    diagnosisSection: parseSection(record.diagnosisSection),
    prescriptionSection: parseSection(record.prescriptionSection),
  };
}

/**
 * Maps each lab test checkbox label to the form field names it covers.
 * DLC maps to the 5 DLC sub-fields in the DLC section.
 * All other entries are 1-to-1 with the Mandatory Investigations form fields.
 */
export const LAB_TEST_FIELD_MAP: Record<string, string[]> = {
  Hb: ['Hb (in g/dl)'],
  TLC: ['TLC (/cumm)'],
  DLC: [
    'DLC – Neutrophils (in %)',
    'DLC – Lymphocytes (in %)',
    'DLC – Monocytes (in %)',
    'DLC – Eosinophils (in %)',
    'DLC – Basophils (in %)',
  ],
  'Packed Cell Volume': ['Packed Cell Volume (in L/L)'],
  MCV: ['Mean Corpuscular Volume (in fL)'],
  MCH: ['Mean Corpuscular Hemoglobin (in pg)'],
  MCHC: ['Mean Corpuscular Hemoglobin Concentration (in g/L)'],
  'Platelet count': ['Platelet count (per mm³)'],
  'RDW-CV': ['RDW-CV (in %)'],
  'RDW-SD': ['RDW-SD (in %)'],
  'RBC count': ['RBC count (in ul)'],
  RBS: ['RBS (in mg/dL)'],
  'Urine routine': ['Urine routine examination'],
  'Serum cholesterol': ['Serum cholesterol (in mg/dL)'],
  'Blood urea': ['Blood urea (in mg/dL)'],
  'Serum creatinine': ['Serum creatinine (in mg/dL)'],
  TSH: ['TSH (in mU/L)'],
  'VIA/PAP smear (females)': ['VIA/PAP smear (for females)'],
};

export function isLongTextField(sectionName: string, fieldName: string): boolean {
  const value = `${sectionName} ${fieldName}`.toLowerCase();
  return (
    value.includes('history') ||
    value.includes('symptoms') ||
    value.includes('notes') ||
    value.includes('prescription') ||
    value.includes('relevant investigation') ||
    value.includes('family history') ||
    value.includes('iq')
  );
}

function bucketForSection(sectionName: string): PayloadBucket {
  const normalized = sectionName.toLowerCase();

  if (normalized.includes('history') || normalized.includes('symptoms') || normalized.includes('milestones')) {
    return 'historySection';
  }

  if (normalized.includes('general physical')) {
    return 'generalExamSection';
  }

  if (normalized.includes('mandatory')) {
    return 'mandatorySection';
  }

  if (normalized.includes('diagnosis')) {
    return 'diagnosisSection';
  }

  if (normalized.includes('prescription')) {
    return 'prescriptionSection';
  }

  return 'systemicSection';
}

function parseSection(value: string | Record<string, unknown> | undefined): Record<string, unknown> {
  if (!value) {
    return {};
  }

  if (typeof value !== 'string') {
    return value;
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    return toRecord(parsed);
  } catch {
    return {};
  }
}

function toRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
