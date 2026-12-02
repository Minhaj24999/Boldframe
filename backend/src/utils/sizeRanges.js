const LETTER_SIZES = ['3XL', '4XL', '5XL', '6XL', '7XL', '8XL', '9XL', '10XL', '11XL', '12XL', '13XL', '14XL'];
const NUMERIC_SIZES = ['44', '46', '48', '50', '52', '54', '56', '58', '60', '62', '64', '66'];

function validationError(message) {
  const err = new Error(message);
  err.status = 400;
  return err;
}

function normalizeSizeType(sizeType) {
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
  throw validationError(`Invalid sizeType "${sizeType}". Must be "letter" or "numeric".`);
}

function getScaleList(scale) {
  return scale === 'numeric' ? NUMERIC_SIZES : LETTER_SIZES;
}

function normalizeSizeToken(raw, scale) {
  const trimmed = String(raw).trim();
  if (scale === 'letter') return trimmed.toUpperCase();
  if (scale === 'numeric') return trimmed;
  const upper = trimmed.toUpperCase();
  return LETTER_SIZES.includes(upper) ? upper : trimmed;
}

function resolveProductSizes({ sizeType, startSize, endSize, sizes } = {}) {
  const explicitScale = normalizeSizeType(sizeType);
  const hasStart = startSize !== undefined && startSize !== null && String(startSize).trim() !== '';
  const hasEnd = endSize !== undefined && endSize !== null && String(endSize).trim() !== '';

  if (hasStart || hasEnd) {
    if (!hasStart || !hasEnd) {
      throw validationError('Both startSize and endSize are required when specifying a size range');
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
        throw validationError(`Invalid startSize "${startSize}"`);
      }
    }

    const list = getScaleList(scale);
    const normStart = normalizeSizeToken(startSize, scale);
    const normEnd = normalizeSizeToken(endSize, scale);
    const startIdx = list.indexOf(normStart);
    const endIdx = list.indexOf(normEnd);

    if (startIdx === -1 || endIdx === -1) {
      throw validationError(
        `startSize (${startSize}) and endSize (${endSize}) must both belong to the ${scale} scale (${list[0]}–${list[list.length - 1]})`
      );
    }

    if (startIdx > endIdx) {
      throw validationError(`startSize (${normStart}) cannot exceed endSize (${normEnd})`);
    }

    return {
      sizeType: scale,
      startSize: normStart,
      endSize: normEnd,
      sizes: list.slice(startIdx, endIdx + 1),
      stockOverrides: null
    };
  }

  if (Array.isArray(sizes) && sizes.length > 0) {
    const extracted = [];
    const stockOverrides = {};
    let hasOverrides = false;

    for (const entry of sizes) {
      if (typeof entry === 'string' || typeof entry === 'number') {
        const token = normalizeSizeToken(entry);
        if (token && !extracted.includes(token)) {
          extracted.push(token);
        }
      } else if (entry && typeof entry === 'object' && entry.size !== undefined) {
        const token = normalizeSizeToken(entry.size);
        if (token) {
          if (!extracted.includes(token)) {
            extracted.push(token);
          }
          if (entry.inStock !== undefined) {
            stockOverrides[token] = Boolean(entry.inStock);
            hasOverrides = true;
          }
        }
      }
    }

    if (extracted.length > 0) {
      const allNumeric = extracted.every(s => NUMERIC_SIZES.includes(s));
      const allLetter = extracted.every(s => LETTER_SIZES.includes(s));
      if (explicitScale === 'numeric' && !allNumeric) {
        throw validationError('All provided sizes must belong to the numeric scale (44–66)');
      }
      if (explicitScale === 'letter' && !allLetter) {
        throw validationError('All provided sizes must belong to the letter scale (3XL–14XL)');
      }
      if (!explicitScale && !allNumeric && !allLetter) {
        throw validationError(
          'All provided sizes must belong consistently to either the letter (3XL–14XL) or numeric (44–66) scale'
        );
      }
      const inferredScale = explicitScale || (allNumeric ? 'numeric' : 'letter');
      return {
        sizeType: inferredScale,
        startSize: extracted[0],
        endSize: extracted[extracted.length - 1],
        sizes: extracted,
        stockOverrides: hasOverrides ? stockOverrides : null
      };
    }
  }

  const defaultScale = explicitScale || 'letter';
  const defaultList = getScaleList(defaultScale);
  return {
    sizeType: defaultScale,
    startSize: defaultList[0],
    endSize: defaultList[defaultList.length - 1],
    sizes: [...defaultList],
    stockOverrides: null
  };
}

module.exports = {
  LETTER_SIZES,
  NUMERIC_SIZES,
  normalizeSizeType,
  resolveProductSizes
};
