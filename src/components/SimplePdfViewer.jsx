import React, { useState, useRef, useEffect } from 'react';
import PdfField from './PdfField';
import FieldWrapper from '../components/fields/FieldWrapper';
import './SimplePdfViewer.css';

const SimplePdfViewer = ({ activeTool, onFieldPlace, fields, setFields }) => {
  const [scale, setScale] = useState(1);
  const [pdfImage, setPdfImage] = useState(null);
  const [pdfDimensions, setPdfDimensions] = useState({ width: 595, height: 842 });
  const [status, setStatus] = useState('Initializing...');
  const containerRef = useRef(null);
  const canvasCreated = useRef(false);

  // Create PDF visualization AFTER component mounts
  useEffect(() => {
    console.log('Component mounted, creating PDF...');
    
    // Small delay to ensure DOM is ready
    const timer = setTimeout(() => {
      createPdfVisualization();
    }, 100);
    
    return () => clearTimeout(timer);
  }, []);

  const createPdfVisualization = () => {
    console.log('Creating PDF visualization...');
    
    // Create a new canvas element (not using ref)
    const canvas = document.createElement('canvas');
    const width = 595;  // A4 width in points
    const height = 842; // A4 height in points
    const displayScale = 1.5;
    
    canvas.width = width * displayScale;
    canvas.height = height * displayScale;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      console.error('Could not get canvas context');
      setStatus('Error: Canvas not supported');
      return;
    }
    
    // White background
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Border
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
    
    // Title
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 28px Arial';
    ctx.fillText('PDF SIGNATURE ENGINE', 50 * displayScale, 80 * displayScale);
    
    // Subtitle
    ctx.fillStyle = '#4f46e5';
    ctx.font = '18px Arial';
    ctx.fillText('Place signature fields precisely on PDFs', 50 * displayScale, 120 * displayScale);
    
    // Instructions
    ctx.fillStyle = '#64748b';
    ctx.font = '14px Arial';
    ctx.fillText('1. Select a tool from the left panel', 50 * displayScale, 180 * displayScale);
    ctx.fillText('2. Click anywhere on this document to place a field', 50 * displayScale, 210 * displayScale);
    ctx.fillText('3. Drag fields to move them', 50 * displayScale, 240 * displayScale);
    ctx.fillText('4. Use corners to resize', 50 * displayScale, 270 * displayScale);
    ctx.fillText('5. Double-click to remove', 50 * displayScale, 300 * displayScale);
    
    // Draw signature area
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(100 * displayScale, 350 * displayScale, 200 * displayScale, 100 * displayScale);
    ctx.strokeStyle = '#4f46e5';
    ctx.setLineDash([5, 3]);
    ctx.lineWidth = 2;
    ctx.strokeRect(100 * displayScale, 350 * displayScale, 200 * displayScale, 100 * displayScale);
    ctx.setLineDash([]);
    ctx.fillStyle = '#4f46e5';
    ctx.font = 'bold 16px Arial';
    ctx.fillText('SIGNATURE AREA', 120 * displayScale, 380 * displayScale);
    
    // Draw date area
    ctx.fillStyle = '#f0f9ff';
    ctx.fillRect(350 * displayScale, 350 * displayScale, 150 * displayScale, 60 * displayScale);
    ctx.strokeStyle = '#0ea5e9';
    ctx.setLineDash([5, 3]);
    ctx.strokeRect(350 * displayScale, 350 * displayScale, 150 * displayScale, 60 * displayScale);
    ctx.setLineDash([]);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillText('DATE FIELD', 370 * displayScale, 380 * displayScale);
    
    // Coordinate grid (optional)
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.5;
    
    // Horizontal lines every 50 points
    for (let y = 0; y < height; y += 50) {
      ctx.beginPath();
      ctx.moveTo(0, y * displayScale);
      ctx.lineTo(canvas.width, y * displayScale);
      ctx.stroke();
    }
    
    // Vertical lines every 50 points
    for (let x = 0; x < width; x += 50) {
      ctx.beginPath();
      ctx.moveTo(x * displayScale, 0);
      ctx.lineTo(x * displayScale, canvas.height);
      ctx.stroke();
    }
    
    // Store the image
    const imageUrl = canvas.toDataURL();
    setPdfImage(imageUrl);
    setPdfDimensions({ width, height });
    setStatus('Ready - Click to place fields');
    canvasCreated.current = true;
    
    console.log('PDF visualization created successfully');
    console.log('Image URL created:', imageUrl.substring(0, 50) + '...');
  };

  const handleCanvasClick = (e) => {
    console.log('\n=== CLICK EVENT ===');
    
    if (!activeTool) {
      setStatus('Please select a tool first');
      return;
    }
    
    if (!pdfImage) {
      setStatus('PDF not ready yet');
      return;
    }
    
    // Don't place field if clicking on existing field
    if (e.target.closest('.field-wrapper')) {
      console.log('Clicked on existing field - ignoring');
      return;
    }
    
    const container = containerRef.current;
    if (!container) {
      console.log('Container not ready');
      return;
    }
    
    const pdfImg = container.querySelector('.pdf-background img');
    if (!pdfImg) {
      console.log('PDF image element not found');
      return;
    }
    
    // Get click position relative to PDF image
    const rect = pdfImg.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    
    console.log('Click position (screen):', { x: e.clientX, y: e.clientY });
    console.log('Image position:', { left: rect.left, top: rect.top });
    console.log('Click relative to image:', { clickX, clickY });
    console.log('Image dimensions:', { width: rect.width, height: rect.height });
    
    // Check if click is within image bounds
    if (clickX < 0 || clickY < 0 || clickX > rect.width || clickY > rect.height) {
      console.log('Click outside image bounds');
      return;
    }
    
    // Convert to PDF coordinates (72 DPI)
    // displayScale = 1.5, scale = zoom level
    const pdfX = clickX / (1.5 * scale);
    const pdfY = clickY / (1.5 * scale);
    
    console.log('PDF coordinates (points):', { pdfX, pdfY });
    
    // Field size defaults in PDF points
    const defaults = {
      signature: { width: 150, height: 60 },
      text: { width: 120, height: 40 },
      image: { width: 100, height: 100 },
      date: { width: 100, height: 40 },
      radio: { width: 70, height: 40 }
    };
    
    const typeDefaults = defaults[activeTool] || { width: 100, height: 40 };
    
    // Create new field
    const newField = {
      id: `field-${Date.now()}`,
      type: activeTool,
      pdfX: pdfX - typeDefaults.width / 2, // Center the field
      pdfY: pdfY - typeDefaults.height / 2,
      pdfWidth: typeDefaults.width,
      pdfHeight: typeDefaults.height,
      data: getDefaultFieldData(activeTool),
      createdAt: new Date().toISOString()
    };
    
    console.log('Creating field:', newField);
    setStatus(`Placed ${activeTool} field`);
    
    // Update fields state
    setFields(prev => {
      const updated = [...prev, newField];
      console.log('Total fields:', updated.length);
      return updated;
    });
  };
  
const getDefaultFieldData = (type) => {
  const defaults = {
    signature: { signatureImage: null },
    text: { value: '' },
    image: { imageUrl: null },
    date: { value: '' },
    radio: { label: 'Option', checked: false }
  };
  return defaults[type] || {};
};
  const updateField = (updatedField) => {
    setFields(prev => 
      prev.map(field => 
        field.id === updatedField.id ? updatedField : field
      )
    );
  };

  const removeField = (fieldId) => {
    setFields(prev => prev.filter(field => field.id !== fieldId));
  };

  const clearAllFields = () => {
    if (fields.length > 0 && window.confirm('Remove all fields?')) {
      setFields([]);
      setStatus('All fields cleared');
    }
  };

  // Test function - manually add a field
  const addTestField = () => {
    const testField = {
      id: `test-${Date.now()}`,
      type: activeTool || 'text',
      pdfX: 100,
      pdfY: 100,
      pdfWidth: 150,
      pdfHeight: 60
    };
    
    setFields(prev => [...prev, testField]);
    setStatus('Test field added at 100,100');
    console.log('Test field added:', testField);
  };

  return (
    <div className="simple-pdf-viewer">
      <div className="pdf-controls">
        <div className="controls-left">
          <span className="scale-label">Zoom:</span>
          <button 
            className="control-btn" 
            onClick={() => setScale(s => Math.min(s + 0.25, 3))}
            title="Zoom In"
          >
            +
          </button>
          <span className="scale-value">{(scale * 100).toFixed(0)}%</span>
          <button 
            className="control-btn" 
            onClick={() => setScale(s => Math.max(s - 0.25, 0.5))}
            title="Zoom Out"
          >
            −
          </button>
          <button 
            className="control-btn" 
            onClick={() => setScale(1)}
            title="Reset Zoom"
          >
            Reset
          </button>
          
          {/* <button 
            className="control-btn test-btn"
            onClick={addTestField}
            title="Add test field at position 100,100"
          >
            Add Test Field
          </button> */}
        </div>
        
        <div className="controls-center">
          <div className={`tool-indicator ${activeTool ? 'active' : ''}`}>
            {activeTool ? `Place: ${activeTool}` : 'Select a tool'}
          </div>
          <div className="status-info">
            {status}
          </div>
        </div>
        
        <div className="controls-right">
          <button 
            className="control-btn clear-btn" 
            onClick={clearAllFields}
            disabled={fields.length === 0}
            title="Clear all fields"
          >
            Clear All ({fields.length})
          </button>
        </div>
      </div>

      <div 
        ref={containerRef}
        className="pdf-container"
        onClick={handleCanvasClick}
        style={{ cursor: activeTool ? 'crosshair' : 'default' }}
      >
        <div className="pdf-background">
          {pdfImage ? (
            <>
              <img 
                src={pdfImage} 
                alt="PDF Document"
                className="pdf-image"
                style={{
                  width: `${pdfDimensions.width * 1.5 * scale}px`,
                  height: `${pdfDimensions.height * 1.5 * scale}px`,
                  display: 'block'
                }}
              />
              
              {/* Fields overlay */}
<div className="fields-layer">
  {fields.map((field) => (
    <FieldWrapper
      key={field.id}
      field={field}
      scale={scale}
      onUpdate={updateField}
      onRemove={removeField}
    />
  ))}
</div>
            </>
          ) : (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Creating PDF document...</p>
              <button 
                className="retry-btn"
                onClick={createPdfVisualization}
                style={{ marginTop: '20px' }}
              >
                Retry Creating PDF
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="pdf-footer">
        <div className="pdf-info">
          <span>PDF: {pdfDimensions.width}×{pdfDimensions.height} pts (A4)</span>
          <span className="separator">|</span>
          <span>Fields: {fields.length}</span>
          <span className="separator">|</span>
          <span>Zoom: {scale.toFixed(2)}x</span>
        </div>
        <div className="coordinate-info">
          Click PDF to place • Drag to move • Double-click to remove
        </div>
      </div>
    </div>
  );
};

export default SimplePdfViewer;