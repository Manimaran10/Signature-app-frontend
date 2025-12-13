import React, { useState, useRef, useEffect } from 'react';
import FieldWrapper from './fields/FieldWrapper';
import './SimplePdfViewer.css';

const SimplePdfViewer = ({ activeTool, onFieldPlace, fields, setFields, onLoad, pdfFile }) => {
  const [scale, setScale] = useState(1);
  const [pdfImage, setPdfImage] = useState(null);
  const [pdfDimensions, setPdfDimensions] = useState({ width: 595, height: 842 });
  const [status, setStatus] = useState('Initializing...');
  const containerRef = useRef(null);
  const pdfCanvasRef = useRef(null);
  const [isRendering, setIsRendering] = useState(false);
  const [pdfUrl, setPdfUrl] = useState(null);

  const DISPLAY_SCALE = 1.5;

const getDisplayDimensions = () => {
  return {
    width: pdfDimensions.width * DISPLAY_SCALE * scale,
    height: pdfDimensions.height * DISPLAY_SCALE * scale
  };
};

// Handle PDF upload and render
useEffect(() => {
  const renderUploadedPDF = async () => {
    if (!pdfFile) return;
    
    try {
      console.log('📄 Rendering uploaded PDF:', pdfFile.name);
      setIsRendering(true);
      setStatus('Rendering PDF content...');
      const pdfjsLib = await import('pdfjs-dist');
      
      pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
        'pdfjs-dist/build/pdf.worker.min.js',
        import.meta.url
      ).toString();
      
      const arrayBuffer = await pdfFile.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 1 });
      const actualPdfWidth = viewport.width;
      const actualPdfHeight = viewport.height;
      
      console.log('📏 Actual PDF dimensions:', { 
        width: actualPdfWidth, 
        height: actualPdfHeight,
        scale: scale
      });
      setPdfDimensions({ 
        width: actualPdfWidth, 
        height: actualPdfHeight 
      });
      
      // Calculate display scale
      // PDF points to pixels: 1 point = 1/72 inch, assume 96 DPI screen
      const pixelsPerPoint = 96 / 72;
      const displayScale = scale * DISPLAY_SCALE * pixelsPerPoint;
      
      const displayViewport = page.getViewport({ scale: displayScale });

      const canvas = pdfCanvasRef.current;
      if (!canvas) {
        console.error('Canvas not available');
        return;
      }
      
      const context = canvas.getContext('2d');
      const devicePixelRatio = window.devicePixelRatio || 1;
      canvas.width = displayViewport.width * devicePixelRatio;
      canvas.height = displayViewport.height * devicePixelRatio;
      context.scale(devicePixelRatio, devicePixelRatio);
      context.clearRect(0, 0, canvas.width, canvas.height);
      const renderContext = {
        canvasContext: context,
        viewport: displayViewport
      };
      
      await page.render(renderContext).promise;
      
      setStatus(`Ready - ${pdfFile.name} (${(pdfFile.size / 1024).toFixed(1)} KB)`);
      console.log('✅ PDF rendered successfully to canvas');
      
    } catch (error) {
      console.error('PDF rendering failed:', error);
      setStatus('Error: Could not render PDF');

      setPdfDimensions({ width: 595, height: 842 });
    } finally {
      setIsRendering(false);
    }
  };
  
  renderUploadedPDF();
}, [pdfFile, scale]);
  useEffect(() => {
    if (!pdfFile && !pdfImage) {
      console.log('Creating fallback PDF visualization...');
      createPdfVisualization();
    }
  }, [pdfFile]);

  useEffect(() => {
  if (pdfFile) {
    const url = URL.createObjectURL(pdfFile);
    setPdfUrl(url);
    
    return () => {
      URL.revokeObjectURL(url);
      setPdfUrl(null);
    };
  } else {
    setPdfUrl(null);
  }
}, [pdfFile]);

useEffect(() => {
  if (!onLoad || !containerRef.current) return;
  
  let mounted = true;
  let called = false;
  
  const updateDimensionsOnce = () => {
    if (!mounted || called) return;
    
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width > 100 && rect.height > 100) {
      onLoad({
        width: rect.width,
        height: rect.height,
        scale: scale
      });
      called = true;
      console.log('📐 Initial dimensions sent to parent');
    }
  };
  
  const timer = setTimeout(updateDimensionsOnce, 300);
  
  // Only update on window resize (debounced)
  let resizeTimer;
  const handleResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (mounted) {
        const rect = containerRef.current.getBoundingClientRect();
        onLoad({
          width: rect.width,
          height: rect.height,
          scale: scale
        });
      }
    }, 500);
  };
  
  window.addEventListener('resize', handleResize);
  
  return () => {
    mounted = false;
    clearTimeout(timer);
    clearTimeout(resizeTimer);
    window.removeEventListener('resize', handleResize);
  };
}, [onLoad, scale]);

  const createPdfVisualization = () => {
    console.log('Creating PDF visualization...');
    
    const canvas = document.createElement('canvas');
    const width = 595;
    const height = 842;
    const displayScale = 1.5;
    
    canvas.width = width * displayScale;
    canvas.height = height * displayScale;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      console.error('Could not get canvas context');
      setStatus('Error: Canvas not supported');
      return;
    }
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 28px Arial';
    ctx.fillText('PDF SIGNATURE ENGINE', 50 * displayScale, 80 * displayScale);
    ctx.fillStyle = '#4f46e5';
    ctx.font = '18px Arial';
    ctx.fillText('Place signature fields precisely on PDFs', 50 * displayScale, 120 * displayScale);
    const imageUrl = canvas.toDataURL();
    setPdfImage(imageUrl);
    setPdfDimensions({ width, height });
    setStatus('Ready - Click to place fields');
    
    console.log('PDF visualization created');
  };

const handleCanvasClick = (e) => {
  console.log('\n=== CLICK EVENT ===');
  
  if (!activeTool) {
    setStatus('Please select a tool first');
    return;
  }
  if (e.target.closest('.field-wrapper') || e.target.closest('.field')) {
    console.log('Clicked on existing field, ignoring');
    return;
  }
  
  const container = containerRef.current;
  if (!container) {
    console.log('Container not ready');
    return;
  }
  
  const pdfContainer = container.querySelector('.pdf-background');
  if (!pdfContainer) {
    console.log('PDF container not found');
    return;
  }
  
  const containerRect = pdfContainer.getBoundingClientRect();
  const clickX = e.clientX - containerRect.left;
  const clickY = e.clientY - containerRect.top;
  
  console.log('Click position (pixels):', { clickX, clickY });
  console.log('Container dimensions:', {
    width: containerRect.width,
    height: containerRect.height
  });
  
  // Convert click position (screen pixels) to PDF points
  const pdfX = (clickX / containerRect.width) * pdfDimensions.width;
  const pdfY = (clickY / containerRect.height) * pdfDimensions.height;
  
  console.log('PDF coordinates (points):', { pdfX, pdfY });
  console.log('PDF dimensions:', pdfDimensions);
  // Field size defaults (IN PDF POINTS)
  const defaults = {
    signature: { width: 150, height: 60 },
    text: { width: 120, height: 40 },
    image: { width: 100, height: 100 },
    date: { width: 100, height: 40 },
    radio: { width: 70, height: 40 }
  };
  
  const typeDefaults = defaults[activeTool] || { width: 100, height: 40 };
  
  // Center the field on click position
  const newField = {
    id: `field-${Date.now()}`,
    type: activeTool,
    pdfX: pdfX - (typeDefaults.width / 2),
    pdfY: pdfY - (typeDefaults.height / 2),
    pdfWidth: typeDefaults.width,
    pdfHeight: typeDefaults.height,
    data: getDefaultFieldData(activeTool),
    createdAt: new Date().toISOString()
  };
  
  console.log('Creating field:', newField);
  setStatus(`Placed ${activeTool} field at (${Math.round(pdfX)}, ${Math.round(pdfY)})`);
  
  // Update fields state
  setFields(prev => {
    const updated = [...prev, newField];
    console.log('Total fields:', updated.length);
    return updated;
  });

  if (onFieldPlace) {
    onFieldPlace(newField);
  }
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

const renderPDFContent = () => {
  if (pdfFile) {
    return (
      <div className="uploaded-pdf-container">
        <div 
          className="pdf-canvas-wrapper"
          style={{
            width: `${pdfDimensions.width * 1.5 * scale}px`,
            height: `${pdfDimensions.height * 1.5 * scale}px`,
            position: 'relative',
            background: '#f9fafb',
            border: '1px solid #e2e8f0',
            overflow: 'hidden'
          }}
        >
          {/* PDF Canvas will be rendered here */}
          <canvas
            ref={pdfCanvasRef}
            className="pdf-canvas"
            style={{
              width: '100%',
              height: '100%',
              display: 'block'
            }}
          />
          
          {/* Fields overlay */}
          <div 
            className="fields-layer"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none'
            }}
          >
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
        </div>
      </div>
    );
  } else if (pdfImage) {
    return (
      <div className="pdf-image-container">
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
      </div>
    );
  } else {
    // Loading state
    return (
      <div className="loading-state">
        <div className="spinner"></div>
        <p>Loading PDF...</p>
        <button 
          className="retry-btn"
          onClick={createPdfVisualization}
          style={{ marginTop: '20px' }}
        >
          Generate Sample PDF
        </button>
      </div>
    );
  }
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
          {renderPDFContent()}
        </div>
      </div>

      <div className="pdf-footer">
        <div className="pdf-info">
          <span>PDF: {pdfDimensions.width}×{pdfDimensions.height} pts</span>
          <span className="separator">|</span>
          <span>Fields: {fields.length}</span>
          <span className="separator">|</span>
          <span>Zoom: {scale.toFixed(2)}x</span>
          {pdfFile && (
            <>
              <span className="separator">|</span>
              <span>File: {pdfFile.name}</span>
            </>
          )}
        </div>
        <div className="coordinate-info">
          {pdfFile ? 'Working with uploaded PDF' : 'Working with sample PDF'} • Click to place fields
        </div>
      </div>
    </div>
  );
};

export default SimplePdfViewer;