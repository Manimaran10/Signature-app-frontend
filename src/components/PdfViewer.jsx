import React, { useState, useRef } from 'react';
import { Worker, Viewer } from '@react-pdf-viewer/core';
import { defaultLayoutPlugin } from '@react-pdf-viewer/default-layout';
import Field from './Field';
import '@react-pdf-viewer/core/lib/styles/index.css';
import '@react-pdf-viewer/default-layout/lib/styles/index.css';
import './PdfViewer.css';

const PdfViewer = ({ activeTool, onFieldPlace, fields, setFields }) => {
  const [scale, setScale] = useState(1);
  const pdfContainerRef = useRef(null);
  const defaultLayoutPluginInstance = defaultLayoutPlugin();
  console.log('PdfViewer - Active tool:', activeTool);
console.log('PdfViewer - Fields count:', fields.length);

  const getFieldDefaults = (type) => {
    const defaults = {
      signature: { width: 150, height: 60 },
      text: { width: 120, height: 40 },
      image: { width: 100, height: 100 },
      date: { width: 100, height: 40 },
      radio: { width: 70, height: 40 }
    };
    return defaults[type] || { width: 100, height: 40 };
  };

const handlePdfClick = (e) => {
  if (!activeTool || !pdfContainerRef.current) return;
  
  // Check if clicking on a field element
  if (e.target.closest('.field')) {
    return;
  }
  
  const rect = pdfContainerRef.current.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;

  const defaults = getFieldDefaults(activeTool);
  const newField = {
    id: `field-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type: activeTool,
    x: (x - defaults.width * scale / 2) / scale,
    y: (y - defaults.height * scale / 2) / scale,
    width: defaults.width,
    height: defaults.height,
    createdAt: new Date().toISOString()
  };

  const updatedFields = [...fields, newField];
  setFields(updatedFields);
  onFieldPlace?.(newField);
  
  console.log('Field placed:', newField);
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
    }
  };

  return (
    <div className="pdf-viewer-container">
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
            {activeTool ? `Ready: ${activeTool}` : 'Select a tool'}
          </div>
        </div>
        
        <div className="controls-right">
          <button 
            className="control-btn clear-btn"
            onClick={clearAllFields}
            disabled={fields.length === 0}
            title="Clear all fields"
          >
            Clear All
          </button>
        </div>
      </div>

      <div 
        ref={pdfContainerRef}
        className="pdf-wrapper"
        onClick={handlePdfClick}
        style={{ cursor: activeTool ? 'crosshair' : 'default' }}
      >
        <Worker workerUrl={`https://unpkg.com/pdfjs-dist@latest/build/pdf.worker.min.js`}>
          <Viewer
            fileUrl="/sample.pdf"
            defaultScale={scale}
            plugins={[defaultLayoutPluginInstance]}
            onDocumentLoad={() => console.log('PDF loaded')}
          />
        </Worker>
        
        <div className="fields-layer">
          {fields.map((field) => (
            <Field
              key={field.id}
              field={field}
              scale={scale}
              onUpdate={updateField}
              onRemove={removeField}
            />
          ))}
        </div>
      </div>

      <div className="pdf-footer">
        <div className="field-stats">
          <span className="stat-label">Fields:</span>
          <span className="stat-value">{fields.length}</span>
        </div>
        <div className="instructions">
          Click to place • Drag to move • Corners to resize • Double-click to remove
        </div>
      </div>
    </div>
  );
};

export default PdfViewer;