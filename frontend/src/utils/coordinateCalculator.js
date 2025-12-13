/**Convert field coordinates from PDF points to screen pixels (and vice versa)
 * PDF: Points (72 DPI), Bottom-Left origin
 * Screen: CSS Pixels, Top-Left origin
 */

/*Convert field from PDF coordinates to screen coordinates*/
export const pdfToScreenCoordinates = (field, pdfInfo, containerRect, scale = 1) => {
  const DISPLAY_SCALE = 1.5;

  // PDF points to screen pixels
  const screenX = (field.pdfX * DISPLAY_SCALE * scale);
  const screenY = (field.pdfY * DISPLAY_SCALE * scale);
  const screenWidth = (field.pdfWidth * DISPLAY_SCALE * scale);
  const screenHeight = (field.pdfHeight * DISPLAY_SCALE * scale);
  
  return {
    id: field.id,
    type: field.type,
    x: screenX,
    y: screenY,
    width: screenWidth,
    height: screenHeight,
    value: field.data?.value || '',
    label: field.type
  };
};

/*Convert screen click to PDF coordinates (for backend)*/
export const screenToPdfCoordinates = (screenX, screenY, screenWidth, screenHeight, pdfInfo, containerRect, scale = 1) => {
  const DISPLAY_SCALE = 1.5;
  
  // Convert screen pixels to PDF points
  const pdfWidth = (screenWidth / (DISPLAY_SCALE * scale));
  const pdfHeight = (screenHeight / (DISPLAY_SCALE * scale));
  
  // X coordinate: same in both systems (left to right)
  const pdfX = (screenX / (DISPLAY_SCALE * scale));
  
  // Y coordinate: PDF uses BOTTOM-LEFT origin, screen uses TOP-LEFT
  // Invert Y axis and subtract from PDF height
  const pdfY = pdfInfo.height - ((screenY / (DISPLAY_SCALE * scale)) + pdfHeight);
  
  return {
    x: Math.max(0, Math.min(pdfX, pdfInfo.width - pdfWidth)),
    y: Math.max(0, Math.min(pdfY, pdfInfo.height - pdfHeight)),
    width: Math.max(10, pdfWidth),
    height: Math.max(10, pdfHeight)
  };
};

/* Calculate all field coordinates for backend processing*/

export const calculateAllFieldCoordinates = (fields, pdfInfo, viewerRect, currentScale) => {
  return fields.map(field => {
    let fieldValue = '';
    
    switch(field.type) {
      case 'text':
        fieldValue = field.data?.value || '';
        break;
      case 'date':
        fieldValue = field.data?.value || new Date().toISOString().split('T')[0];
        break;
      case 'signature':
        fieldValue = field.data?.signatureImage || '';
        break;
      case 'image':
        fieldValue = field.data?.imageUrl || '';
        break;
      case 'radio':
        fieldValue = field.data?.checked || false;
        break;
    }
    
    // Convert from top-based Y to bottom-based Y (PDF coordinate system)
    const pdfX = field.pdfX;
    const fieldHeight = field.pdfHeight;
    
    const pdfYFromBottom = Math.max(0, pdfInfo.height - (field.pdfY + fieldHeight));
    
    console.log(`📝 Field ${field.type} data:`, {
      hasData: !!fieldValue,
      valueType: typeof fieldValue,
      yPosition: pdfYFromBottom
    });
    
    return {
      type: field.type,
      pageNumber: 1,
      x: Math.round(pdfX),
      y: Math.round(pdfYFromBottom),
      width: Math.round(field.pdfWidth),
      height: Math.round(fieldHeight),
      value: fieldValue,
      label: field.type,
      fieldId: field.id,
    };
  });
};

/*Calculate SHA-256 hash of PDF file*/
export const calculatePdfHash = async (pdfFile) => {
  try {
    const arrayBuffer = await pdfFile.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (error) {
    console.error('Hash calculation error:', error);
    return 'hash-error-' + Date.now();
  }
};

export const convertFieldCoordinates = (fields) => {
  return fields.map(field => {
    const DISPLAY_SCALE = 1.5;
    
    return {
      id: field.id,
      type: field.type,
      x: field.pdfX * DISPLAY_SCALE,
      y: field.pdfY * DISPLAY_SCALE,
      width: field.pdfWidth * DISPLAY_SCALE,
      height: field.pdfHeight * DISPLAY_SCALE,
      value: field.data?.value || '',
      label: field.type
    };
  });
};