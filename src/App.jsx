import React, { useState } from 'react';
import Toolbox from './components/Toolbox';
// import PdfViewer from './components/PdfViewer';
import './App.css';
import SimplePdfViewer from './components/SimplePdfViewer';

function App() {
  const [activeTool, setActiveTool] = useState(null);
  const [fields, setFields] = useState([]);

  const handleFieldPlace = (field) => {
    setFields([...fields, field]);
  };

  const handleClearAll = () => {
    if (fields.length > 0 && window.confirm('Clear all fields?')) {
      setFields([]);
      setActiveTool(null);
    }
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div className="logo">
            <span className="logo-icon">✍️</span>
            <h1>PDF Signature Engine</h1>
          </div>
          <div className="header-subtitle">
            Place signature fields precisely on PDFs • Drag & Drop • Resize
          </div>
        </div>
        <div className="header-actions">
          <button className="btn btn-primary">Sign Document</button>
          <button 
            className="btn btn-secondary"
            onClick={handleClearAll}
            disabled={fields.length === 0}
          >
            Clear All ({fields.length})
          </button>
        </div>
      </header>

      <main className="main-content">
        <aside className="sidebar">
          <Toolbox 
            onFieldSelect={setActiveTool}
            activeTool={activeTool}
          />
        </aside>

<section className="pdf-section">
  <SimplePdfViewer 
    activeTool={activeTool}
    onFieldPlace={handleFieldPlace}
    fields={fields}
    setFields={setFields}
  />
</section>
      </main>

      <footer className="app-footer">
        <div className="footer-info">
          <span>Fields placed: {fields.length}</span>
          <span className="separator">•</span>
          <span>Active tool: {activeTool || 'None'}</span>
        </div>
        <div className="footer-status">
          <span className="status-dot online"></span>
          <span>System Ready</span>
        </div>
      </footer>
    </div>
  );
}

export default App;