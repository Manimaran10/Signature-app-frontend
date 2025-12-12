import React, { useState, useRef } from 'react';
import './Field.css';

const Field = ({ field, scale, onUpdate, onRemove }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const fieldRef = useRef(null);
  console.log('Field rendered:', field.id, 'at', field.x, field.y);
  const getFieldIcon = (type) => {
    switch(type) {
      case 'signature': return '✍️';
      case 'text': return '📝';
      case 'image': return '🖼️';
      case 'date': return '📅';
      case 'radio': return '⭕';
      default: return '📌';
    }
  };

  const getFieldColor = (type) => {
    switch(type) {
      case 'signature': return '#4f46e5';
      case 'text': return '#10b981';
      case 'image': return '#f59e0b';
      case 'date': return '#ef4444';
      case 'radio': return '#8b5cf6';
      default: return '#64748b';
    }
  };

  const handleMouseDown = (e) => {
  e.preventDefault();
  e.stopPropagation();
  
  const startX = e.clientX;
  const startY = e.clientY;
  const startFieldX = field.x;
  const startFieldY = field.y;
  
  const isResizeHandle = e.target.classList.contains('resize-handle');
  const isBottomRight = e.target.classList.contains('bottom-right');
  
  if (isResizeHandle && isBottomRight) {
    // Handle resize from bottom-right corner
    const startWidth = field.width;
    const startHeight = field.height;
    
    const handleMouseMove = (moveEvent) => {
      const deltaX = (moveEvent.clientX - startX) / scale;
      const deltaY = (moveEvent.clientY - startY) / scale;
      
      onUpdate({
        ...field,
        width: Math.max(30, startWidth + deltaX),
        height: Math.max(20, startHeight + deltaY)
      });
    };
    
    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  } else {
    // Handle drag
    const handleMouseMove = (moveEvent) => {
      const deltaX = (moveEvent.clientX - startX) / scale;
      const deltaY = (moveEvent.clientY - startY) / scale;
      
      onUpdate({
        ...field,
        x: startFieldX + deltaX,
        y: startFieldY + deltaY
      });
    };
    
    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }
};

  const handleDoubleClick = (e) => {
    e.stopPropagation();
    if (window.confirm('Remove this field?')) {
      onRemove(field.id);
    }
  };

  const color = getFieldColor(field.type);

  return (
    <div
      ref={fieldRef}
      className={`field ${isDragging ? 'dragging' : ''}`}
      style={{
        left: `${field.x * scale}px`,
        top: `${field.y * scale}px`,
        width: `${field.width * scale}px`,
        height: `${field.height * scale}px`,
        borderColor: color,
        backgroundColor: `${color}15`,
        pointerEvents: 'auto'
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={handleDoubleClick}
    >
      <div className="field-content">
        <span className="field-icon">{getFieldIcon(field.type)}</span>
        <span className="field-label">{field.type}</span>
      </div>
      
      {/* Resize handles */}
      <div className="resize-handle top-left"></div>
      <div className="resize-handle top-right"></div>
      <div className="resize-handle bottom-left"></div>
      <div className="resize-handle bottom-right"></div>
      
      {/* Size info */}
      <div className="field-size">
        {Math.round(field.width)}×{Math.round(field.height)}
      </div>
    </div>
  );
};

export default Field;