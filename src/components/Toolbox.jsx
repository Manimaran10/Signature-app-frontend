import React from 'react';
import { 
  FaSignature, 
  FaFont, 
  FaImage, 
  FaCalendarAlt, 
  FaDotCircle,
  FaTimes 
} from 'react-icons/fa';
import './Toolbox.css';

const Toolbox = ({ onFieldSelect, activeTool }) => {
  const tools = [
    { 
      id: 'signature',
      icon: <FaSignature />,
      label: 'Signature',
      color: '#4f46e5',
      description: 'Digital signature field'
    },
    { 
      id: 'text',
      icon: <FaFont />,
      label: 'Text Box',
      color: '#10b981',
      description: 'Text input field'
    },
    { 
      id: 'image',
      icon: <FaImage />,
      label: 'Image',
      color: '#f59e0b',
      description: 'Image upload field'
    },
    { 
      id: 'date',
      icon: <FaCalendarAlt />,
      label: 'Date',
      color: '#ef4444',
      description: 'Date selector'
    },
    { 
      id: 'radio',
      icon: <FaDotCircle />,
      label: 'Radio',
      color: '#8b5cf6',
      description: 'Radio button'
    },
  ];

  const handleToolClick = (toolId) => {
    const newActiveTool = activeTool === toolId ? null : toolId;
    onFieldSelect(newActiveTool);
  };

  return (
    <div className="toolbox">
      <div className="toolbox-header">
        <h3>🛠️ Form Tools</h3>
        <p>Click to select, then click on PDF</p>
      </div>

      <div className="tools-grid">
        {tools.map((tool) => (
          <button
            key={tool.id}
            className={`tool-item ${activeTool === tool.id ? 'active' : ''}`}
            onClick={() => handleToolClick(tool.id)}
            style={{ '--tool-color': tool.color }}
          >
            <div className="tool-icon" style={{ color: tool.color }}>
              {tool.icon}
            </div>
            <div className="tool-content">
              <span className="tool-label">{tool.label}</span>
              <span className="tool-desc">{tool.description}</span>
            </div>
          </button>
        ))}
      </div>

      {activeTool && (
        <div className="active-tool-info">
          <div className="active-tool-header">
            <span>Active Tool:</span>
            <button 
              className="clear-tool-btn"
              onClick={() => onFieldSelect(null)}
            >
              <FaTimes /> Clear
            </button>
          </div>
          <div className="active-tool-details">
            <strong>{tools.find(t => t.id === activeTool)?.label}</strong> selected
            <p>Click on PDF to place this field</p>
          </div>
        </div>
      )}

      <div className="toolbox-footer">
        <div className="usage-tips">
          <h4>💡 How to Use</h4>
          <ul>
            <li>1. Select a tool</li>
            <li>2. Click PDF to place field</li>
            <li>3. Drag to move</li>
            <li>4. Drag corners to resize</li>
            <li>5. Double-click to remove</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default Toolbox;