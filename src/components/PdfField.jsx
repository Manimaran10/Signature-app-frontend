import React, { useState } from 'react';
import './PdfField.css';

const PdfField = ({ field, scale, onUpdate, onRemove }) => {
  const [isDragging, setIsDragging] = useState(false);
  
  // Ensure field has required properties
  const safeField = {
    id: field.id,
    type: field.type || 'text',
    pdfX: field.pdfX || 0,
    pdfY: field.pdfY || 0,
    pdfWidth: field.pdfWidth || 100,
    pdfHeight: field.pdfHeight || 40
  };
  
  // Convert PDF points to screen pixels
  const pdfToScreen = (pdfValue) => {
    return pdfValue * 1.5 * scale;
  };
  
  const handleMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    
    const startX = e.clientX;
    const startY = e.clientY;
    const startPdfX = safeField.pdfX;
    const startPdfY = safeField.pdfY;
    
    setIsDragging(true);
    
    const handleMouseMove = (moveEvent) => {
      const deltaX = (moveEvent.clientX - startX) / (1.5 * scale);
      const deltaY = (moveEvent.clientY - startY) / (1.5 * scale);
      
      onUpdate({
        ...safeField,
        pdfX: startPdfX + deltaX,
        pdfY: startPdfY + deltaY
      });
    };
    
    const handleMouseUp = () => {
      setIsDragging(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };
  
  const handleDoubleClick = (e) => {
    e.stopPropagation();
    if (window.confirm('Remove this field?')) {
      onRemove(safeField.id);
    }
  };
  
  const screenX = pdfToScreen(safeField.pdfX);
  const screenY = pdfToScreen(safeField.pdfY);
  const screenWidth = pdfToScreen(safeField.pdfWidth);
  const screenHeight = pdfToScreen(safeField.pdfHeight);
  
  const colors = {
    signature: '#4f46e5',
    text: '#10b981',
    image: '#f59e0b',
    date: '#ef4444',
    radio: '#8b5cf6'
  };
  
  const color = colors[safeField.type] || '#64748b';
  
  return (
    <div
      className={`pdf-field ${safeField.type} ${isDragging ? 'dragging' : ''}`}
      style={{
        left: `${screenX}px`,
        top: `${screenY}px`,
        width: `${screenWidth}px`,
        height: `${screenHeight}px`,
        borderColor: color,
        backgroundColor: `${color}15`,
        position: 'absolute',
        border: '2px solid',
        borderRadius: '6px',
        cursor: 'move',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 100,
        transition: 'box-shadow 0.2s',
        boxShadow: isDragging ? '0 8px 25px rgba(0,0,0,0.2)' : 'none',
        opacity: isDragging ? 0.9 : 1
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      <div style={{
        textAlign: 'center',
        padding: '10px',
        pointerEvents: 'none'
      }}>
        <div style={{ fontSize: '1.5rem', marginBottom: '4px' }}>
          {safeField.type === 'signature' && '✍️'}
          {safeField.type === 'text' && '📝'}
          {safeField.type === 'image' && '🖼️'}
          {safeField.type === 'date' && '📅'}
          {safeField.type === 'radio' && '⭕'}
        </div>
        <div style={{
          fontSize: '0.75rem',
          fontWeight: 'bold',
          textTransform: 'uppercase',
          color: '#1e293b'
        }}>
          {safeField.type}
        </div>
        <div style={{
          fontSize: '0.65rem',
          color: '#64748b',
          marginTop: '4px',
          background: 'rgba(255,255,255,0.8)',
          padding: '2px 6px',
          borderRadius: '3px'
        }}>
          {Math.round(safeField.pdfX)},{Math.round(safeField.pdfY)}
        </div>
      </div>
    </div>
  );
};

export default PdfField;