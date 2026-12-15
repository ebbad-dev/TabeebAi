import nadiaPortrait from '../assets/images/doctor_nadia_portrait_1797318284595.jpg';
import kashifPortrait from '../assets/images/doctor_kashif_portrait_1797318284806.jpg';
import amnaPortrait from '../assets/images/doctor_amna_portrait_1797318291312.jpg';

export type AnatomyFocusKey = 'overview' | 'nadia-rehman' | 'kashif-mir' | 'amna-farooq';

export interface DoctorVisualMeta {
  slug: string;
  portraitUrl: string;
  focusKey: AnatomyFocusKey;
  focusLabel: string;
  clinicalScope: string;
  initials: string;
  accentHex: string;
}

export const DOCTOR_VISUALS: Record<string, DoctorVisualMeta> = {
  'nadia-rehman': {
    slug: 'nadia-rehman',
    portraitUrl: nadiaPortrait,
    focusKey: 'nadia-rehman',
    focusLabel: 'Thoracic & General Care',
    clinicalScope: 'Preventive checkups, fever & respiratory consults, blood pressure review',
    initials: 'NR',
    accentHex: '#2FA5FF',
  },
  'kashif-mir': {
    slug: 'kashif-mir',
    portraitUrl: kashifPortrait,
    focusKey: 'kashif-mir',
    focusLabel: 'Dental & Cranial Care',
    clinicalScope: 'Oral diagnostics, restorative care, jaw & dental alignment checkups',
    initials: 'KM',
    accentHex: '#0F7AE5',
  },
  'amna-farooq': {
    slug: 'amna-farooq',
    portraitUrl: amnaPortrait,
    focusKey: 'amna-farooq',
    focusLabel: 'Paediatrics & Vitality',
    clinicalScope: 'Child wellness exams, growth checkups, seasonal paediatric care',
    initials: 'AF',
    accentHex: '#16A34A',
  },
};

export function getDoctorVisualByNameOrSlug(
  slugOrName: string,
): DoctorVisualMeta {
  const lower = slugOrName.toLowerCase();
  if (lower.includes('nadia')) return DOCTOR_VISUALS['nadia-rehman'];
  if (lower.includes('kashif') || lower.includes('dent')) {
    return DOCTOR_VISUALS['kashif-mir'];
  }
  if (lower.includes('amna') || lower.includes('paed')) {
    return DOCTOR_VISUALS['amna-farooq'];
  }
  return DOCTOR_VISUALS['nadia-rehman'];
}
