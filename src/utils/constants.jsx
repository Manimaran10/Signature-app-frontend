// PDF Constants
export const PDF_DPI = 72; // PDF uses 72 DPI (points per inch)
export const CSS_DPI = 96; // CSS uses 96 DPI (pixels per inch)
export const POINTS_TO_PIXELS = CSS_DPI / PDF_DPI; // ~1.333

// Field Types
export const FIELD_TYPES = {
  SIGNATURE: 'signature',
  TEXT: 'text',
  IMAGE: 'image',
  DATE: 'date',
  RADIO: 'radio'
};

// Default field dimensions in pixels (will be converted to points)
export const FIELD_DEFAULTS = {
  [FIELD_TYPES.SIGNATURE]: {
    width: 200,
    height: 80,
    label: 'Signature'
  },
  [FIELD_TYPES.TEXT]: {
    width: 150,
    height: 40,
    label: 'Text Field'
  },
  [FIELD_TYPES.IMAGE]: {
    width: 120,
    height: 120,
    label: 'Image'
  },
  [FIELD_TYPES.DATE]: {
    width: 120,
    height: 40,
    label: 'Date'
  },
  [FIELD_TYPES.RADIO]: {
    width: 80,
    height: 40,
    label: 'Radio Button'
  }
};