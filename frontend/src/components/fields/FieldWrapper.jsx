import React, { useState, useRef, useEffect } from 'react';
import './FieldWrapper.css';

const FieldWrapper = ({ field, scale, onUpdate, onRemove, onSign }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isSelected, setIsSelected] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const fieldRef = useRef(null);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const clickTimerRef = useRef(null);
  
  // Convert PDF points to screen pixels
  const pdfToScreen = (pdfValue) => {
    return pdfValue * 1.5 * scale;
  };
  
  // Get field position in screen pixels
  const screenX = pdfToScreen(field.pdfX);
  const screenY = pdfToScreen(field.pdfY);
  const screenWidth = pdfToScreen(field.pdfWidth);
  const screenHeight = pdfToScreen(field.pdfHeight);
  
  const getFieldColor = () => {
    const colors = {
      signature: '#4f46e5',
      text: '#10b981',
      image: '#f59e0b',
      date: '#ef4444',
      radio: '#8b5cf6'
    };
    return colors[field.type] || '#64748b';
  };
  
  // Handle single click (for selection)
  const handleSingleClick = (e) => {
    if (e.target.classList.contains('delete-btn') || 
        e.target.classList.contains('resize-handle')) {
      return;
    }
    
    setIsSelected(true);
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
    }
    clickTimerRef.current = setTimeout(() => {
      setIsSelected(false);
    }, 2000);
  };
  const handleDoubleClick = (e) => {
    if (!e.target.classList.contains('delete-btn') && 
        !e.target.classList.contains('resize-handle')) {
      setShowEditor(true);
      setIsSelected(true);
    }
  };
  const handleDragStart = (e) => {
    if (e.target.classList.contains('delete-btn') || 
        e.target.classList.contains('resize-handle') ||
        e.target.classList.contains('field-editor')) {
      return;
    }
    
    e.preventDefault();
    setIsDragging(true);
    setIsSelected(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      pdfX: field.pdfX,
      pdfY: field.pdfY
    };
    
    const handleMouseMove = (moveEvent) => {
      const deltaX = (moveEvent.clientX - dragStartRef.current.x) / (1.5 * scale);
      const deltaY = (moveEvent.clientY - dragStartRef.current.y) / (1.5 * scale);
      
      onUpdate({
        ...field,
        pdfX: dragStartRef.current.pdfX + deltaX,
        pdfY: dragStartRef.current.pdfY + deltaY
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
  const handleResizeStart = (e, direction) => {
    e.preventDefault();
    e.stopPropagation();
    
    setIsResizing(true);
    setIsSelected(true);
    const startX = e.clientX;
    const startY = e.clientY;
    const startPdfX = field.pdfX;
    const startPdfY = field.pdfY;
    const startWidth = field.pdfWidth;
    const startHeight = field.pdfHeight;
    
    const handleMouseMove = (moveEvent) => {
      const deltaX = (moveEvent.clientX - startX) / (1.5 * scale);
      const deltaY = (moveEvent.clientY - startY) / (1.5 * scale);
      
      let newX = startPdfX;
      let newY = startPdfY;
      let newWidth = startWidth;
      let newHeight = startHeight;

      switch(direction) {
        case 'se': // bottom-right
          newWidth = Math.max(30, startWidth + deltaX);
          newHeight = Math.max(20, startHeight + deltaY);
          break;
        case 'sw': // bottom-left
          newX = startPdfX + deltaX;
          newWidth = Math.max(30, startWidth - deltaX);
          newHeight = Math.max(20, startHeight + deltaY);
          break;
        case 'ne': // top-right
          newY = startPdfY + deltaY;
          newWidth = Math.max(30, startWidth + deltaX);
          newHeight = Math.max(20, startHeight - deltaY);
          break;
        case 'nw': // top-left
          newX = startPdfX + deltaX;
          newY = startPdfY + deltaY;
          newWidth = Math.max(30, startWidth - deltaX);
          newHeight = Math.max(20, startHeight - deltaY);
          break;
        default:
          newWidth = Math.max(30, startWidth + deltaX);
          newHeight = Math.max(20, startHeight + deltaY);
      }
      
      onUpdate({
        ...field,
        pdfX: newX,
        pdfY: newY,
        pdfWidth: newWidth,
        pdfHeight: newHeight
      });
    };
    
    const handleMouseUp = () => {
      setIsResizing(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
    
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };
  const handleDelete = (e) => {
    e.stopPropagation();
    if (window.confirm(`Delete ${field.type} field?`)) {
      onRemove(field.id);
    }
  };
  useEffect(() => {
    return () => {
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
      }
    };
  }, []);
  
  const color = getFieldColor();
  const borderStyle = isSelected ? `2px solid ${color}` : '1px dashed rgba(100, 116, 139, 0.3)';
  
  return (
    <div
      ref={fieldRef}
      className={`field-wrapper ${field.type} ${isDragging ? 'dragging' : ''} ${isResizing ? 'resizing' : ''} ${isSelected ? 'selected' : ''}`}
      style={{
        left: `${screenX}px`,
        top: `${screenY}px`,
        width: `${screenWidth}px`,
        height: `${screenHeight}px`,
        // border: borderStyle,
        backgroundColor: isSelected ? `${color}08` : 'transparent'
      }}
      onMouseDown={handleDragStart}
      onClick={handleSingleClick}
      onDoubleClick={handleDoubleClick}
    >
      {/* Field content based on type */}
      <div className="field-content">
        {field.type === 'signature' && (
          <div className="signature-field">
            {field.data?.signatureImage ? (
              <img src={field.data.signatureImage} alt="Signature" className="signature-image" />
            ) : (
              <>
                <div className="signature-icon">✍️</div>
                <div className="signature-label">Click to Sign</div>
              </>
            )}
          </div>
        )}
        
        {field.type === 'text' && (
          <div className="text-field">
            {field.data?.value ? (
              <div className="text-value">{field.data.value}</div>
            ) : (
              <div className="text-placeholder">Double-click to edit text</div>
            )}
          </div>
        )}
        
        {field.type === 'image' && (
          <div className="image-field">
            {field.data?.imageUrl ? (
              <img src={field.data.imageUrl} alt="Uploaded" className="uploaded-image" />
            ) : (
              <div className="image-placeholder">
                <div className="image-icon">🖼️</div>
                <div className="image-label">Click to upload</div>
              </div>
            )}
          </div>
        )}
        
        {field.type === 'date' && (
          <div className="date-field">
            {field.data?.value ? (
              <div className="date-value">{field.data.value}</div>
            ) : (
              <div className="date-placeholder">Double-click for date</div>
            )}
          </div>
        )}
        
        {field.type === 'radio' && (
          <div className="radio-field">
            <div className={`radio-button ${field.data?.checked ? 'checked' : ''}`}>
              {field.data?.checked ? '✓' : ''}
            </div>
            <div className="radio-label">
              {field.data?.label || 'Option'}
            </div>
          </div>
        )}
        
        {/* Field type label*/}
        {isSelected && (
          <div className="field-type-label">
            {field.type.toUpperCase()}
          </div>
        )}
      </div>
      
      {/* DELETE BUTTON*/}
      {isSelected && (
        <button 
          className="delete-btn"
          onClick={handleDelete}
          title="Delete field"
        >
          ×
        </button>
      )}
      
      {/* RESIZE HANDLES*/}
      {isSelected && (
        <>
          <div className="resize-handle nw" onMouseDown={(e) => handleResizeStart(e, 'nw')}></div>
          <div className="resize-handle ne" onMouseDown={(e) => handleResizeStart(e, 'ne')}></div>
          <div className="resize-handle sw" onMouseDown={(e) => handleResizeStart(e, 'sw')}></div>
          <div className="resize-handle se" onMouseDown={(e) => handleResizeStart(e, 'se')}></div>
        </>
      )}
      
      {/* SIZE INDICATOR */}
      {isSelected && (
        <div className="size-indicator">
          {Math.round(field.pdfWidth)}×{Math.round(field.pdfHeight)}
        </div>
      )}
      
      {/* COORDINATES */}
      {isSelected && (
        <div className="coordinate-indicator">
          {Math.round(field.pdfX)},{Math.round(field.pdfY)}
        </div>
      )}
      
      {/* EDITOR MODAL */}
      {showEditor && (
        <div className="field-editor-overlay" onClick={() => setShowEditor(false)}>
          <div className="field-editor" onClick={(e) => e.stopPropagation()}>
            <div className="editor-header">
              <h3>Edit {field.type} Field</h3>
              <button className="close-editor" onClick={() => setShowEditor(false)}>×</button>
            </div>
            
            <div className="editor-content">
              {field.type === 'signature' && (
  <div className="signature-editor">
    <h4>Add Signature</h4>
    <div className="signature-options">
      <button 
  className="draw-signature-btn"
  onClick={() => {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 150;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 40px "Brush Script MT", cursive';
    ctx.fillStyle = '#1e293b';
    ctx.fillText('Signature', 50, 90);
    
    ctx.beginPath();
    ctx.moveTo(50, 100);
    ctx.lineTo(350, 100);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // Use JPEG format
    const signatureData = canvas.toDataURL('image/jpeg', 0.9);
    
    onUpdate({
      ...field,
      data: { 
        ...field.data, 
        signatureImage: signatureData,
        value: signatureData
      }
    });
    setShowEditor(false);
  }}
>
  Create Signature
</button>
      <button 
  className="upload-signature-btn"
  onClick={() => {
    // Create file input for upload
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          // Convert to JPEG
          const img = new Image();
          img.onload = function() {
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0);
            
            // Convert to JPEG
            const jpegData = canvas.toDataURL('image/jpeg', 0.85);
            
            onUpdate({
              ...field,
              data: { 
                ...field.data, 
                signatureImage: jpegData,
                value: jpegData
              }
            });
            setShowEditor(false);
            console.log('✅ Signature uploaded and converted to JPEG');
          };
          
          // If image fails to load, use original data
          img.onerror = () => {
            console.warn('Image failed to load, using original data');
            onUpdate({
              ...field,
              data: { 
                ...field.data, 
                signatureImage: event.target.result,
                value: event.target.result
              }
            });
            setShowEditor(false);
          };
          
          img.src = event.target.result;
        };
        reader.readAsDataURL(file);
      }
    };
    input.click();
  }}
>
  Upload Signature
</button>
    </div>
    {field.data?.signatureImage && (
      <div className="current-signature">
        <p>Current Signature:</p>
        <img 
          src={field.data.signatureImage} 
          alt="Current Signature" 
          style={{
            maxWidth: '200px', 
            border: '1px solid #ccc',
            backgroundColor: 'white'
          }} 
        />
        <button
          style={{
            marginTop: '10px',
            padding: '5px 10px',
            background: '#ef4444',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
          onClick={() => {
            onUpdate({
              ...field,
              data: { 
                ...field.data, 
                signatureImage: null,
                value: null
              }
            });
          }}
        >
          Clear Signature
        </button>
      </div>
    )}
  </div>
)}
              
              {field.type === 'text' && (
                <div className="text-editor">
                  <h4>Enter Text</h4>
                  <textarea
                    value={field.data?.value || ''}
                    onChange={(e) => {
                      onUpdate({
                        ...field,
                        data: { ...field.data, value: e.target.value }
                      });
                    }}
                    placeholder="Enter text here..."
                    rows="4"
                    autoFocus
                  />
                  <div className="text-preview">
                    <strong>Preview:</strong> {field.data?.value || '(No text yet)'}
                  </div>
                </div>
              )}
              
              {field.type === 'image' && (
  <div className="image-editor">
    <h4>Upload Image</h4>
    <input
      type="file"
      accept="image/*"
      onChange={(e) => {
        const file = e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (event) => {
            // Convert to JPEG
            const img = new Image();
            img.onload = function() {
              const canvas = document.createElement('canvas');
              canvas.width = img.width;
              canvas.height = img.height;
              const ctx = canvas.getContext('2d');
              
              ctx.fillStyle = 'white';
              ctx.fillRect(0, 0, canvas.width, canvas.height);
              ctx.drawImage(img, 0, 0);
              
              const jpegData = canvas.toDataURL('image/jpeg', 0.85);
              
              onUpdate({
                ...field,
                data: { 
                  ...field.data, 
                  imageUrl: jpegData,
                  value: jpegData
                }
              });
              setShowEditor(false);
            };
            img.src = event.target.result;
          };
          reader.readAsDataURL(file);
        }
      }}
    />
    {field.data?.imageUrl && (
      <div className="current-image">
        <p>Current Image:</p>
        <img 
          src={field.data.imageUrl} 
          alt="Current" 
          style={{
            maxWidth: '200px', 
            maxHeight: '150px',
            border: '1px solid #ccc'
          }} 
        />
      </div>
    )}
  </div>
)}
              
              {field.type === 'date' && (
                <div className="date-editor">
                  <h4>Select Date</h4>
                  <input
                    type="date"
                    value={field.data?.value || ''}
                    onChange={(e) => {
                      onUpdate({
                        ...field,
                        data: { ...field.data, value: e.target.value }
                      });
                      setShowEditor(false);
                    }}
                  />
                  <div className="date-preview">
                    Selected: {field.data?.value || 'No date selected'}
                  </div>
                </div>
              )}
              
              {field.type === 'radio' && (
                <div className="radio-editor">
                  <h4>Radio Button</h4>
                  <div className="radio-input-group">
                    <label>
                      Button Label:
                      <input
                        type="text"
                        value={field.data?.label || 'Option'}
                        onChange={(e) => {
                          onUpdate({
                            ...field,
                            data: { ...field.data, label: e.target.value }
                          });
                        }}
                        placeholder="Button label"
                      />
                    </label>
                  </div>
                  <div className="checkbox-group">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={field.data?.checked || false}
                        onChange={(e) => {
                          onUpdate({
                            ...field,
                            data: { ...field.data, checked: e.target.checked }
                          });
                        }}
                      />
                      Checked by default
                    </label>
                  </div>
                  <div className="radio-preview">
                    <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                      <div className={`preview-radio ${field.data?.checked ? 'checked' : ''}`}>
                        {field.data?.checked ? '✓' : ''}
                      </div>
                      <span>{field.data?.label || 'Option'}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
            
            <div className="editor-footer">
              <button className="btn-save" onClick={() => setShowEditor(false)}>
                Done
              </button>
              <button className="btn-clear" onClick={() => {
                onUpdate({
                  ...field,
                  data: getDefaultFieldData(field.type)
                });
                setShowEditor(false);
              }}>
                Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Helper function for default field data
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

export default FieldWrapper;