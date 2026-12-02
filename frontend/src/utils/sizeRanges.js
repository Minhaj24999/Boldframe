export const LETTER_SIZES = [
  '3XL', '4XL', '5XL', '6XL', '7XL', '8XL',
  '9XL', '10XL', '11XL', '12XL', '13XL', '14XL'
];

export const NUMERIC_SIZES = [
  '44', '46', '48', '50', '52', '54',
  '56', '58', '60', '62', '64', '66'
];

export const CHEST_MEASUREMENT_MAP = {
  '3XL': '50"',
  '4XL': '52"',
  '5XL': '54"',
  '6XL': '56"',
  '7XL': '58"',
  '8XL': '60"',
  '9XL': '62"',
  '10XL': '64"',
  '11XL': '66"',
  '12XL': '68"',
  '13XL': '70"',
  '14XL': '72"'
};

const NUMERIC_SUBCATEGORIES = new Set([
  'pants', 'pant', 'jeans', 'cargo', 'pajamas', 'pajama',
  'chino', 'chinos', 'trouser', 'trousers'
]);

export function normalizeSizeType(sizeType) {
  if (sizeType === undefined || sizeType === null || String(sizeType).trim() === '') {
    return null;
  }
  const normalized = String(sizeType).trim().toLowerCase();
  if (normalized === 'numeric' || normalized === 'waist') {
    return 'numeric';
  }
  if (normalized === 'letter' || normalized === 'chest') {
    return 'letter';
  }
  return null;
}

export function getScaleSizes(sizeType) {
  return normalizeSizeType(sizeType) === 'numeric' ? [...NUMERIC_SIZES] : [...LETTER_SIZES];
}

export function normalizeSizeToken(raw, sizeType = null) {
  if (raw === undefined || raw === null) return '';
  const trimmed = String(raw).trim();
  if (!trimmed) return '';
  const scale = normalizeSizeType(sizeType);
  if (scale === 'letter') return trimmed.toUpperCase();
  if (scale === 'numeric') return trimmed;
  const upper = trimmed.toUpperCase();
  return LETTER_SIZES.includes(upper) ? upper : trimmed;
}

export function getChestMeasurement(size) {
  const token = normalizeSizeToken(size, 'letter');
  return CHEST_MEASUREMENT_MAP[token] || null;
}

export function getWaistMeasurement(size) {
  const token = normalizeSizeToken(size, 'numeric');
  return NUMERIC_SIZES.includes(token) ? `${token}"` : null;
}

function extractSizeTokens(sizes) {
  if (!Array.isArray(sizes)) return [];
  const tokens = [];
  for (const item of sizes) {
    if (typeof item === 'string' || typeof item === 'number') {
      const tok = normalizeSizeToken(item);
      if (tok) tokens.push(tok);
    } else if (item && typeof item === 'object' && item.size !== undefined) {
      const tok = normalizeSizeToken(item.size);
      if (tok) tokens.push(tok);
    }
  }
  return tokens;
}

export function inferSizeType(sizes, fallbackSubCategory = '') {
  if (sizes && !Array.isArray(sizes) && typeof sizes === 'object') {
    const explicit = normalizeSizeType(sizes.sizeType);
    if (explicit) return explicit;
    const startTok = normalizeSizeToken(sizes.startSize);
    const endTok = normalizeSizeToken(sizes.endSize);
    if (NUMERIC_SIZES.includes(startTok) || NUMERIC_SIZES.includes(endTok)) {
      return 'numeric';
    }
    if (LETTER_SIZES.includes(startTok) || LETTER_SIZES.includes(endTok)) {
      return 'letter';
    }
    return inferSizeType(sizes.sizes || [], sizes.subCategory || fallbackSubCategory);
  }

  const tokens = extractSizeTokens(sizes);
  if (tokens.length > 0) {
    if (tokens.every((t) => NUMERIC_SIZES.includes(t))) return 'numeric';
    if (tokens.every((t) => LETTER_SIZES.includes(t))) return 'letter';
    if (NUMERIC_SIZES.includes(tokens[0])) return 'numeric';
    return 'letter';
  }

  const sub = String(fallbackSubCategory || '').trim().toLowerCase();
  return NUMERIC_SUBCATEGORIES.has(sub) ? 'numeric' : 'letter';
}

export function validateSizeRange(sizeType, startSize, endSize) {
  const hasExplicitType =
    sizeType !== undefined && sizeType !== null && String(sizeType).trim() !== '';
  const explicitScale = normalizeSizeType(sizeType);

  if (hasExplicitType && !explicitScale) {
    return {
      valid: false,
      error: `Invalid size type "${sizeType}". Must be "letter" or "numeric".`,
      sizeType: null,
      startSize: normalizeSizeToken(startSize),
      endSize: normalizeSizeToken(endSize),
      sizes: []
    };
  }

  const hasStart =
    startSize !== undefined && startSize !== null && String(startSize).trim() !== '';
  const hasEnd =
    endSize !== undefined && endSize !== null && String(endSize).trim() !== '';

  if (!hasStart || !hasEnd) {
    return {
      valid: false,
      error: 'Both Start Size and End Size are required.',
      sizeType: explicitScale,
      startSize: normalizeSizeToken(startSize, explicitScale),
      endSize: normalizeSizeToken(endSize, explicitScale),
      sizes: []
    };
  }

  let scale = explicitScale;
  if (!scale) {
    const startUpper = String(startSize).trim().toUpperCase();
    const startTrim = String(startSize).trim();
    if (LETTER_SIZES.includes(startUpper)) {
      scale = 'letter';
    } else if (NUMERIC_SIZES.includes(startTrim)) {
      scale = 'numeric';
    } else {
      return {
        valid: false,
        error: `Invalid Start Size "${startSize}".`,
        sizeType: null,
        startSize: startTrim,
        endSize: normalizeSizeToken(endSize),
        sizes: []
      };
    }
  }

  const list = getScaleSizes(scale);
  const normStart = normalizeSizeToken(startSize, scale);
  const normEnd = normalizeSizeToken(endSize, scale);
  const startIdx = list.indexOf(normStart);
  const endIdx = list.indexOf(normEnd);

  if (startIdx === -1 || endIdx === -1) {
    return {
      valid: false,
      error: `Start Size (${normStart}) and End Size (${normEnd}) must both belong to the ${
        scale === 'numeric' ? 'numeric (44–66)' : 'letter (3XL–14XL)'
      } scale.`,
      sizeType: scale,
      startSize: normStart,
      endSize: normEnd,
      sizes: []
    };
  }

  if (startIdx > endIdx) {
    return {
      valid: false,
      error: `Start Size (${normStart}) cannot exceed End Size (${normEnd}).`,
      sizeType: scale,
      startSize: normStart,
      endSize: normEnd,
      sizes: []
    };
  }

  return {
    valid: true,
    error: null,
    sizeType: scale,
    startSize: normStart,
    endSize: normEnd,
    sizes: list.slice(startIdx, endIdx + 1)
  };
}

export function isValidSizeRange(sizeType, startSize, endSize) {
  return validateSizeRange(sizeType, startSize, endSize).valid;
}

export function buildSizeRange(sizeType, startSize, endSize) {
  const result = validateSizeRange(sizeType, startSize, endSize);
  return result.valid ? result.sizes : [];
}

export function getProductSizeRangeLabel(product) {
  if (!product) return '';
  const tokens = extractSizeTokens(product.sizes || []);
  const start = normalizeSizeToken(product.startSize) || tokens[0] || '';
  const end = normalizeSizeToken(product.endSize) || tokens[tokens.length - 1] || '';
  if (!start && !end) return '';
  if (start && end) return `${start} – ${end}`;
  return start || end;
}
