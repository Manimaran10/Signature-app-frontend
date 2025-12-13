import React, { useState,useEffect  } from 'react';
import Toolbox from './components/Toolbox';
import './App.css';
import SimplePdfViewer from './components/SimplePdfViewer';
import { calculateAllFieldCoordinates, calculatePdfHash } from './utils/coordinateCalculator';

function App() {
  const [activeTool, setActiveTool] = useState(null);
  const [fields, setFields] = useState([]);
  const [isSigning, setIsSigning] = useState(false);
  const [signStatus, setSignStatus] = useState('');
  const [pdfInfo, setPdfInfo] = useState({ width: 595, height: 842 });
  const [viewerRect, setViewerRect] = useState({ width: 800, height: 1132 });
  const [currentScale, setCurrentScale] = useState(1);
  const [pdfHash, setPdfHash] = useState('');
  
  const handleFieldPlace = (field) => {
    setFields([...fields, field]);
  };

  const handleClearAll = () => {
    if (fields.length > 0 && window.confirm('Clear all fields?')) {
      setFields([]);
      setActiveTool(null);
    }
  };

  const handleFileUpload = (event) => {
  const file = event.target.files[0];
  if (!file) return;
  
  if (!file.type.includes('pdf')) {
    alert('Please upload a PDF file');
    return;
  }
  
  console.log('📤 Uploading PDF:', file.name, file.size);
  
  setPdfFile(file);
  setFields([]); 

  // Calculate hash for uploaded PDF
  calculatePdfHash(file).then(hash => {
    setPdfHash(hash);
    console.log('🔐 New PDF Hash:', hash.substring(0, 16) + '...');
    alert(`✅ PDF uploaded successfully!\n\nFile: ${file.name}\nSize: ${(file.size / 1024).toFixed(2)} KB\nHash: ${hash.substring(0, 16)}...`);
  }).catch(error => {
    console.error('Hash calculation error:', error);
    setPdfHash('upload-hash-' + Date.now());
  });
};

const [pdfFile, setPdfFile] = useState(null);

useEffect(() => {
  const loadDefaultPDF = async () => {
    try {
      console.log('📄 Loading default PDF...');
      const response = await fetch('/sample.pdf');
      if (!response.ok) throw new Error('Failed to fetch sample PDF');
      
      const pdfBlob = await response.blob();
      const file = new File([pdfBlob], 'sample.pdf', { 
        type: 'application/pdf',
        lastModified: Date.now()
      });
      
      setPdfFile(file);
      console.log('✅ Default PDF loaded');
      
      const hash = await calculatePdfHash(file);
      setPdfHash(hash);
      console.log('🔐 PDF Hash:', hash.substring(0, 16) + '...');
      
    } catch (error) {
      console.error('Error loading default PDF:', error);
      const emptyFile = new File([''], 'empty.pdf', { type: 'application/pdf' });
      setPdfFile(emptyFile);
      setPdfHash('error-hash-' + Date.now());
    }
  };
  
  loadDefaultPDF();
}, []);

const handleSignDocument = async () => {
  if (fields.length === 0) {
    alert('Please add at least one field to the document before signing.');
    return;
  }

  setIsSigning(true);
  setSignStatus('Calculating coordinates...');

  try {
    const fieldCoordinates = calculateAllFieldCoordinates(
      fields,
      pdfInfo,
      viewerRect,
      currentScale
    );
    
    console.log('📐 Calculated Coordinates:', fieldCoordinates);

    // Prepare signature data (replace with real signature from SignaturePad)
    const signatureData = {
      imageBase64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      timestamp: new Date().toISOString(),
      signerName: 'John Doe',
      signerEmail: 'john@example.com'
    };

    // Calculate REAL PDF hash (using the pdfFile from state)
    let originalPdfHash = 'demo-hash-' + Date.now();
    
    if (pdfFile && pdfFile.size > 0) {
      try {
        originalPdfHash = await calculatePdfHash(pdfFile);
        console.log('🔐 Using actual PDF hash:', originalPdfHash.substring(0, 16) + '...');
      } catch (hashError) {
        console.warn('Could not calculate PDF hash:', hashError);
        originalPdfHash = 'error-hash-' + Date.now();
      }
    } else {
      console.warn('⚠️ No PDF file available for hash calculation');
    }

    // Prepare payload with REAL data
const formData = new FormData();
formData.append('documentId', `doc-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`);
formData.append('originalPdfHash', originalPdfHash);
formData.append('fields', JSON.stringify(fieldCoordinates));
formData.append('signature', JSON.stringify(signatureData));
formData.append('metadata', JSON.stringify({
  signedAt: new Date().toISOString(),
  documentName: 'Signed Agreement',
  version: '1.0',
  pdfFileName: pdfFile?.name || 'sample.pdf'
}));

if (pdfFile && pdfFile.size > 0) {
  formData.append('pdfFile', pdfFile);
  console.log('📤 Attaching PDF file:', pdfFile.name, pdfFile.size);
}
    console.log('📤 Sending payload to backend with hash verification');
    console.log('📊 Hash:', originalPdfHash.substring(0, 16) + '...');
    console.log('📊 Fields:', fieldCoordinates.length);
  
    
    setSignStatus('Sending to backend for signing...');
    
    // Send to backend
    const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:10000/api';
    
    const response = await fetch(`${API_URL}/sign-pdf`, {
      method: 'POST',
      // headers: { 
      //   'Content-Type': 'application/json',
      //   'Accept': 'application/json'
      // },
      body: formData  
    });

    console.log('📨 Response status:', response.status);
    
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || `Server error: ${response.status}`);
    }

    setSignStatus('✓ Document signed with audit trail!');
    
    // Verify hash match between frontend and backend
    if (result.verification?.originalHashMatch === false) {
      console.warn('⚠️ Hash verification mismatch between frontend and backend');
      alert('⚠️ Hash verification mismatch detected. Audit trail may be affected.');
    }
    
    // Handle signed PDF
    if (result.signedPdfUrl) {
      // Open in new tab
      window.open(result.signedPdfUrl, '_blank');
    }
    console.log('✅ Backend Response:', {
      documentId: result.documentId,
      auditTrail: result.auditTrail,
      processing: result.processing,
      verification: result.verification
    });
    
    //Show success with hash verification details
    const successMessage = `✅ PDF Successfully Signed!\n\n` +
          `Document ID: ${result.documentId}\n` +
          `Original PDF: ${pdfFile?.name || 'sample.pdf'}\n` +
          `Original Hash: ${originalPdfHash.substring(0, 16)}...\n` +
          `Signed Hash: ${result.auditTrail?.signedHash?.substring(0, 16) || 'N/A'}...\n` +
          `Fields Processed: ${result.processing?.fieldsProcessed || fields.length}\n` +
          `Processing Time: ${result.processing?.totalTime || 'N/A'}ms\n` +
          `Audit Trail: ${result.auditTrail?.mongoId ? '✓ Stored in MongoDB' : '✗ Failed'}\n\n` +
          `Signed PDF has been opened in a new tab.`;
    
    alert(successMessage);

  } catch (error) {
    console.error('❌ Signing failed:', error);
    console.error('❌ Error name:', error.name);
    console.error('❌ Error message:', error.message);
    
    setSignStatus(`Error: ${error.message}`);
    
    //error messages
    let userMessage = `Signing failed: ${error.message}`;
    
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      userMessage = '❌ Network error. Is the backend running?\n\n' +
                    'Run: cd backend && npm start';
    } else if (error.message.includes('Failed to fetch')) {
      userMessage = '❌ Cannot connect to backend server.\n\n' +
                    'Make sure:\n' +
                    '1. Backend is running (cd backend && npm start)\n' +
                    '2. Check console for MongoDB connection\n' +
                    '3. Port 10000 is not blocked';
    } else if (error.message.includes('CORS')) {
      userMessage = '❌ CORS error. Try:\n' +
                    '1. Check backend CORS settings\n' +
                    '2. Make sure FRONTEND_URL in .env includes http://localhost:5173';
    } else if (error.message.includes('pdfFile is not defined')) {
      userMessage = '❌ PDF file not loaded.\n\n' +
                    'Please upload a PDF file first or wait for the default PDF to load.';
    }
    
    alert(userMessage);
  } finally {
    setIsSigning(false);
    setTimeout(() => setSignStatus(''), 5000);
  }
};

const handleViewerLoad = React.useCallback((dimensions) => {
  if (!dimensions || dimensions.width <= 100 || dimensions.height <= 100) {
    return;
  }
  
  setViewerRect(prev => {
    const widthChanged = Math.abs(prev.width - dimensions.width) > 5;
    const heightChanged = Math.abs(prev.height - dimensions.height) > 5;
    
    if (!widthChanged && !heightChanged) {
      return prev;
    }
    
    console.log('📏 Viewer dimensions updated:', {
      width: Math.round(dimensions.width),
      height: Math.round(dimensions.height),
      scale: dimensions.scale
    });
    
    return {
      width: dimensions.width,
      height: dimensions.height
    };
  });
  setCurrentScale(prev => {
    const scaleChanged = Math.abs(prev - (dimensions.scale || 1)) > 0.05;
    return scaleChanged ? (dimensions.scale || 1) : prev;
  });
}, []);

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
            <div className="pdf-upload-container" style={{ marginLeft: '20px' }}>
  <label className="btn btn-upload">
    📤 Upload PDF
    <input
      type="file"
      accept=".pdf,application/pdf"
      onChange={handleFileUpload}
      style={{ display: 'none' }}
    />
  </label>
  {pdfFile && (
    <div className="pdf-info" style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
      {pdfFile.name} ({(pdfFile.size / 1024).toFixed(2)} KB)
    </div>
  )}
</div>
            <button 
            className="btn btn-primary"
            onClick={handleSignDocument}
            disabled={isSigning || fields.length === 0}
          >
            {isSigning ? 'Signing...' : 'Sign Document'}
          </button>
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
    onLoad={handleViewerLoad}
    pdfFile={pdfFile}
  />
</section>
      </main>

      <footer className="app-footer">
        <div className="footer-info">
          <span>Fields placed: {fields.length}</span>
          <span className="separator">•</span>
            <span>
            {signStatus ? `Status: ${signStatus}` : `Active tool: ${activeTool || 'None'}`}
          </span>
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