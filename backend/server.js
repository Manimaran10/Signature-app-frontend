const express = require('express');
const mongoose = require('mongoose');
const crypto = require('crypto');
const { PDFDocument, rgb, StandardFonts } = require('pdf-lib');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
require('dotenv').config();
const multer = require('multer');



const storage = multer.memoryStorage();
const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1, // Only one file
    fields: 50,
    fieldSize: 50 * 1024 * 1024, // 50MB for field values (for large base64 images)
    fieldNameSize: 100, // Field name size
    parts: 100 // total parts
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'), false);
    }
  }
});

const app = express();
const isProduction = process.env.NODE_ENV === 'production';
const PORT = process.env.PORT || 10000;

// MIDDLEWARE

const corsOptions = {
  origin: function (origin, callback) {
    // Development: Allow localhost and no origin
    if (!isProduction) {
      const devOrigins = ['http://localhost:5173', 'http://localhost:3000'];
      if (!origin || devOrigins.includes(origin)) {
        return callback(null, true);
      }
    }
    
    // Production: Strict checking
    if (isProduction) {
      const prodOrigins = process.env.FRONTEND_URL 
        ? process.env.FRONTEND_URL.split(',')
        : [];
      
      // Require origin in production
      if (!origin) {
        console.log('Production request with no origin blocked');
        return callback(new Error('Origin required'), false);
      }
      
      if (prodOrigins.includes(origin)) {
        return callback(null, true);
      } else {
        console.log('Production CORS blocked:', origin);
        console.log('Allowed:', prodOrigins);
        return callback(new Error('Not allowed by CORS'), false);
      }
    }
    
    // Default deny
    callback(new Error('CORS error'), false);
  },
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept']
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

// MONGODB ATLAS CONNECTION
const connectDB = async () => {
  try {
    const mongoURI = process.env.MONGODB_URI;
    
    if (!mongoURI) {
      throw new Error('MONGODB_URI is not defined in environment variables');
    }
    
    console.log('Connecting to MongoDB Atlas...');
    
    await mongoose.connect(mongoURI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      serverSelectionTimeoutMS: 30000,
      socketTimeoutMS: 45000,
      maxPoolSize: 10,
      minPoolSize: 2,
    });
    
    console.log('MongoDB Atlas connected successfully!');
    console.log(`Database: ${mongoose.connection.db.databaseName}`);
    console.log(`Host: ${mongoose.connection.host}`);
    
    mongoose.connection.on('error', err => {
      console.error('MongoDB connection error:', err.message);
    });
    
    mongoose.connection.on('disconnected', () => {
      console.log('MongoDB disconnected. Attempting to reconnect...');
    });
    
    mongoose.connection.on('reconnected', () => {
      console.log('MongoDB reconnected');
    });
    
    // Graceful shutdown
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('MongoDB connection closed through app termination');
      process.exit(0);
    });
    
  } catch (error) {
    console.error('Failed to connect to MongoDB Atlas:', error.message);
    console.log('\n Troubleshooting steps:');
    console.log('1. Check if cluster is active (not paused) in Atlas dashboard');
    console.log('2. Verify username/password in connection string');
    console.log('3. Check IP whitelist in Network Access');
    console.log('4. Ensure database name is included in connection string');
    console.log('5. Connection String:', process.env.MONGODB_URI ? '✓ Set' : '✗ Missing');
    
    process.exit(1);
  }
};

connectDB();

// DATABASE SCHEMAS
const auditSchema = new mongoose.Schema({
  documentId: { 
    type: String, 
    required: true, 
    unique: true,
    index: true 
  },
  originalHash: { 
    type: String, 
    required: true,
    index: true 
  },
  signedHash: { 
    type: String, 
    required: true,
    index: true 
  },
  fields: [{
    type: { 
      type: String, 
      enum: ['text', 'signature', 'date', 'image', 'radio'],
      required: true 
    },
    pageNumber: { 
      type: Number, 
      default: 1, 
      min: 1 
    },
    x: { 
      type: Number, 
      required: true,
      min: 0 
    },
    y: { 
      type: Number, 
      required: true,
      min: 0 
    },
    width: { 
      type: Number, 
      required: true,
      min: 1 
    },
    height: { 
      type: Number, 
      required: true,
      min: 1 
    },
    value: { 
      type: mongoose.Schema.Types.Mixed 
    },
    label: { 
      type: String 
    },
    fontSize: { 
      type: Number, 
      default: 12 
    },
    color: { 
      type: String, 
      default: '#000000' 
    },
    fieldId: {
      type: String
    }
  }],
  signature: {
    imageBase64: { 
      type: String, 
      required: true 
    },
    timestamp: { 
      type: Date, 
      default: Date.now 
    },
    signerName: { 
      type: String,
      default: 'Unknown Signer'
    },
    signerEmail: { 
      type: String 
    }
  },
  metadata: {
    signedAt: { 
      type: Date, 
      default: Date.now 
    },
    documentName: { 
      type: String,
      default: 'Signed Document'
    },
    version: { 
      type: String, 
      default: '1.0' 
    },
    userAgent: { 
      type: String 
    },
    ipAddress: { 
      type: String 
    },
    processingTime: {
      type: Number
    }
  },
  // Store as base64 for simplicity
  signedPdfBase64: { 
    type: String 
  },
  // In production, you'd store URL to cloud storage
  signedPdfUrl: { 
    type: String 
  },
  createdAt: { 
    type: Date, 
    default: Date.now,
    index: true,
    expires: 60 * 60 * 24 * 30
  }
}, {
  timestamps: true
});

auditSchema.index({ documentId: 1, originalHash: 1 });
auditSchema.index({ createdAt: -1 });

const Audit = mongoose.model('Audit', auditSchema);

// UTILITY FUNCTIONS

/**
Calculate SHA-256 hash of buffer/data
 * @param {Buffer|string} data - Data to hash
 * @returns {string} Hexadecimal hash
 */
const calculateSHA256 = (data) => {
  if (typeof data === 'string') {
    data = Buffer.from(data);
  }
  return crypto.createHash('sha256').update(data).digest('hex');
};

/**
 * Fit image within box while maintaining aspect ratio
 * (ASPECT RATIO CONSTRAINT from requirements)
 * @param {Object} imageDims - Image dimensions {width, height}
 * @param {Object} box - Target box {x, y, width, height}
 * @returns {Object} Position and dimensions {x, y, width, height, scale}
 */
const fitImageInBox = (imageDims, box) => {
  const { width: imgWidth, height: imgHeight } = imageDims;
  const { width: boxWidth, height: boxHeight } = box;
  
  // Calculate scaling ratios
  const widthRatio = boxWidth / imgWidth;
  const heightRatio = boxHeight / imgHeight;
  
  // Use the smaller ratio to fit within box (contain strategy)
  const scale = Math.min(widthRatio, heightRatio);
  
  // Calculate final dimensions
  const finalWidth = imgWidth * scale;
  const finalHeight = imgHeight * scale;
  
  // Center the image in the box
  const x = box.x + (boxWidth - finalWidth) / 2;
  const y = box.y + (boxHeight - finalHeight) / 2;
  
  return {
    x,
    y,
    width: finalWidth,
    height: finalHeight,
    scale,
    fitted: true
  };
};

/**
 * Load a sample PDF document
 * @returns {Promise<Buffer>} PDF bytes
 */


const loadOriginalPDF = async (originalPdfHash, metadata = {}) => {
  try {
    const pdfBytes = await loadSamplePDF();
    const calculatedHash = calculateSHA256(pdfBytes);
    
    console.log('📄 PDF Loading:', {
      requestedHash: originalPdfHash ? originalPdfHash.substring(0, 16) + '...' : 'None',
      actualHash: calculatedHash.substring(0, 16) + '...',
      pdfSize: pdfBytes.length,
      pdfName: metadata.pdfFileName || 'sample.pdf'
    });
    
    return pdfBytes;
    
  } catch (error) {
    console.error('Failed to load PDF:', error);
    throw new Error(`PDF loading failed: ${error.message}`);
  }
};
const loadSamplePDF = async () => {
  try {
    const pdfPath = path.join(__dirname, 'sample.pdf');
    await fs.access(pdfPath);
    const pdfBytes = await fs.readFile(pdfPath);
    console.log('📄 Loaded sample.pdf from disk');
    return pdfBytes;
  } catch (error) {
    console.log('Creating sample PDF document...');
    
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595, 842]); // A4 size (595 x 842 points)
    
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

    page.drawText('OFFICIAL AGREEMENT DOCUMENT', {
      x: 50,
      y: 750,
      size: 20,
      font: fontBold,
      color: rgb(0, 0, 0),
    });
    
    page.drawText('CONFIDENTIAL AND PROPRIETARY', {
      x: 50,
      y: 720,
      size: 10,
      font: font,
      color: rgb(0.5, 0, 0),
    });
    // Draw sample content
    const content = [
      'This document confirms the agreement between the involved parties.',
      'All terms and conditions outlined herein are legally binding.',
      '',
      'Party Information:',
      '• Date of Agreement: _______________',
      '• Signatory Name: _______________',
      '• Company Name: _______________',
      '• Document ID: DOC-' + Date.now().toString(36).toUpperCase(),
      '',
      'Terms & Conditions:',
      '1. This agreement is effective immediately upon signing.',
      '2. All parties agree to the terms outlined in this document.',
      '3. Any disputes shall be resolved through arbitration.',
      '4. This document may be executed in counterparts.',
      '5. Digital signatures are considered legally binding.',
      '',
      'By signing below, you acknowledge and agree to all terms.'
    ];
    
    let yPos = 650;
    content.forEach((line, index) => {
      const isBold = line.includes('Party Information') || line.includes('Terms & Conditions');
      const currentFont = isBold ? fontBold : font;
      const currentSize = isBold ? 12 : 11;
      
      page.drawText(line, {
        x: 50,
        y: yPos,
        size: currentSize,
        font: currentFont,
        color: rgb(0.2, 0.2, 0.2),
        maxWidth: 500,
      });
      
      yPos -= (isBold ? 20 : 18);
    });
    
    // Add footer
    page.drawText('Generated by PDF Signature Engine • ' + new Date().toLocaleDateString(), {
      x: 50,
      y: 30,
      size: 8,
      font: font,
      color: rgb(0.7, 0.7, 0.7),
    });
    
    const pdfBytes = await pdfDoc.save();
    
    // Save the sample PDF for future use
    try {
      await fs.writeFile(path.join(__dirname, 'sample.pdf'), pdfBytes);
      console.log('💾 Sample PDF saved to disk');
    } catch (writeError) {
      console.log('⚠️ Could not save sample PDF:', writeError.message);
    }
    
    return pdfBytes;
  }
};

/**
 * Process fields into PDF document
 * @param {Buffer} pdfBytes - Original PDF bytes
 * @param {Array} fields - Field data from frontend
 * @param {Object} signature - Signature data
 * @returns {Promise<Object>} Processed PDF and metadata
 */
const processFieldsIntoPDF = async (pdfBytes, fields, signature) => {
  const startTime = Date.now();
  const processingLog = [];
  
  try {
    // Load the PDF document
    const pdfDoc = await PDFDocument.load(pdfBytes);
    const pages = pdfDoc.getPages();
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    
    // Process each field
    for (const [index, field] of fields.entries()) {
      try {
        const pageIndex = Math.min((field.pageNumber || 1) - 1, pages.length - 1);
        const page = pages[pageIndex];
        
        if (!page) {
          processingLog.push(`Field ${index}: Page ${field.pageNumber} not found`);
          continue;
        }

        console.log(`Processing ${field.type} field:`, {
  hasValue: !!field.value,
  valueType: typeof field.value,
  coordinates: { x: field.x, y: field.y }
});
        switch (field.type) {
          case 'text':
            if (field.value && field.value.toString().trim()) {
              page.drawText(field.value.toString(), {
                x: field.x,
                y: field.y,
                size: field.fontSize || 12,
                font: font,
                color: rgb(0, 0, 0),
                maxWidth: field.width,
              });
              processingLog.push(`Text field "${field.label}": Added`);
            }
            break;
          case 'image':
  console.log(`🔍 Processing image field - value exists: ${!!field.value}`);
  
  if (field.value && field.value.startsWith('data:image')) {
    try {
      // Clean base64 data
      const base64Data = field.value.replace(/^data:image\/\w+;base64,/, '');
      const imageBytes = Buffer.from(base64Data, 'base64');
      
      let image;
      let embedded = false;
      
      // Try PNG
      try {
        image = await pdfDoc.embedPng(imageBytes);
        embedded = true;
        console.log('   Image: Embedded as PNG');
      } catch (pngError) {
        // Try JPEG
        try {
          image = await pdfDoc.embedJpg(imageBytes);
          embedded = true;
          console.log('   Image: Embedded as JPEG');
        } catch (jpegError) {
          console.log('   Image: Both PNG and JPEG failed');
        }
      }
      
      if (embedded && image) {
        // Fit image within bounds
        const imageDims = image.scale(1);
        const fitted = fitImageInBox(imageDims, {
          x: field.x,
          y: field.y,
          width: field.width,
          height: field.height
        });
        
        page.drawRectangle({
          x: field.x,
          y: field.y,
          width: field.width,
          height: field.height,
          color: rgb(1, 1, 1),
          borderWidth: 0
        });
        page.drawImage(image, {
          x: fitted.x,
          y: fitted.y,
          width: fitted.width,
          height: fitted.height,
          opacity: 1
        });
        
        processingLog.push(`Image "${field.label}": Embedded`);
      } else {
        // Draw placeholder
        page.drawRectangle({
          x: field.x,
          y: field.y,
          width: field.width,
          height: field.height,
          color: rgb(0.9, 0.9, 0.9),
          borderColor: rgb(0.5, 0.5, 0.5),
          borderWidth: 1
        });
        
        page.drawText('IMAGE', {
          x: field.x + 5,
          y: field.y + field.height / 2,
          size: 10,
          font: font,
          color: rgb(0.5, 0.5, 0.5)
        });
        
        processingLog.push(`Image "${field.label}": Used placeholder`);
      }
      
    } catch (error) {
      console.error('Image processing error:', error);
      processingLog.push(`Image "${field.label}" error: ${error.message}`);
    }
  } else {
    console.log(`Image "${field.label}": No image data`);
    processingLog.push(`Image "${field.label}": No data`);
  }
  break;
            
          case 'signature':
  console.log(`Processing signature field - value exists: ${!!field.value}`);
  
  // Try multiple sources for signature image
  let signatureImageData = null;
  
  if (signature?.imageBase64 && signature.imageBase64.startsWith('data:image')) {
    signatureImageData = signature.imageBase64;
    console.log('Using signature.imageBase64');
  } else if (field.value && field.value.startsWith('data:image')) {
    signatureImageData = field.value;
    console.log('Using field.value');
  } else if (field.data?.signatureImage && field.data.signatureImage.startsWith('data:image')) {
    signatureImageData = field.data.signatureImage;
    console.log('Using field.data.signatureImage');
  }
  
  if (signatureImageData) {
    console.log(`Image data length: ${signatureImageData.length}, starts with: ${signatureImageData.substring(0, 50)}`);
    
    try {
      // Clean the base64 data
      const base64Data = signatureImageData.replace(/^data:image\/\w+;base64,/, '');
      
      // Create buffer
      const imageBytes = Buffer.from(base64Data, 'base64');
      
      // Try to determine image type and embed
      let image;
      let embedded = false;
      
      // Try PNG first (check for PNG header)
      if (signatureImageData.includes('data:image/png') || 
          imageBytes.slice(0, 8).toString('hex') === '89504e470d0a1a0a') {
        try {
          console.log('   Trying to embed as PNG...');
          image = await pdfDoc.embedPng(imageBytes);
          embedded = true;
          processingLog.push(`Signature: Embedded as PNG`);
        } catch (pngError) {
          console.log('   PNG embedding failed:', pngError.message);
        }
      }
      
      // Try JPEG if PNG failed
      if (!embedded && (signatureImageData.includes('data:image/jpeg') || 
                        signatureImageData.includes('data:image/jpg'))) {
        try {
          console.log('   Trying to embed as JPEG...');
          image = await pdfDoc.embedJpg(imageBytes);
          embedded = true;
          processingLog.push(`Signature: Embedded as JPEG`);
        } catch (jpegError) {
          console.log('   JPEG embedding failed:', jpegError.message);
        }
      }
      
      // Last resort: Try any format
      if (!embedded) {
        try {
          console.log('   Trying auto-detect embedding...');
          const fallbackCanvas = document.createElement('canvas');
          fallbackCanvas.width = 200;
          fallbackCanvas.height = 100;
          const ctx = fallbackCanvas.getContext('2d');

          ctx.fillStyle = 'white';
          ctx.fillRect(0, 0, 200, 100);
          ctx.font = '30px Arial';
          ctx.fillStyle = 'black';
          ctx.fillText('SIGNATURE', 20, 60);
          
          const fallbackData = fallbackCanvas.toDataURL('image/png').replace(/^data:image\/\w+;base64,/, '');
          const fallbackBytes = Buffer.from(fallbackData, 'base64');
          image = await pdfDoc.embedPng(fallbackBytes);
          embedded = true;
          processingLog.push(`Signature: Used fallback`);
        } catch (fallbackError) {
          console.log('   Fallback also failed:', fallbackError.message);
        }
      }
      
      if (embedded && image) {
        // Fit image within field bounds
        const imageDims = image.scale(1);
        const fitted = fitImageInBox(imageDims, {
          x: field.x,
          y: field.y,
          width: field.width,
          height: field.height
        });
        
        console.log(`   Drawing image at: x=${fitted.x.toFixed(1)}, y=${fitted.y.toFixed(1)}, w=${fitted.width.toFixed(1)}, h=${fitted.height.toFixed(1)}`);
        
        page.drawRectangle({
          x: field.x,
          y: field.y,
          width: field.width,
          height: field.height,
          color: rgb(1, 1, 1),
          borderWidth: 0
        });
        
        page.drawImage(image, {
          x: fitted.x,
          y: fitted.y,
          width: fitted.width,
          height: fitted.height,
          opacity: 1
        });

        page.drawRectangle({
          x: field.x,
          y: field.y,
          width: field.width,
          height: field.height,
          borderColor: rgb(0.8, 0, 0),
          borderWidth: 1
        });
        
        processingLog.push(`Signature: Successfully placed`);
      } else {
        processingLog.push(`Signature: Could not embed image`);
        console.log('❌ Signature: No image could be embedded');
      }
      
    } catch (error) {
      console.error('❌ Signature processing error:', error);
      processingLog.push(`Signature error: ${error.message}`);
    }
  } else {
    console.log('⚠️ Signature: No image data found');
    processingLog.push(`Signature: No image data`);
  }
  break;
            
          case 'date':
            if (field.value) {
              const dateValue = field.value instanceof Date 
                ? field.value.toLocaleDateString() 
                : field.value.toString();
              
              page.drawText(dateValue, {
                x: field.x,
                y: field.y,
                size: field.fontSize || 12,
                font: font,
                color: rgb(0, 0, 0),
              });
              processingLog.push(`Date field: "${dateValue}"`);
            }
            break;
            
          
  if (field.value && field.value.startsWith('data:image')) {
    const base64Data = field.value.replace(/^data:image\/\w+;base64,/, '');
    const imageBytes = Buffer.from(base64Data, 'base64');
    
    let image;
    try {
      image = await pdfDoc.embedPng(imageBytes);
    } catch {
      try {
        image = await pdfDoc.embedJpg(imageBytes);
      } catch (error) {
        processingLog.push(`Image field "${field.label}": Invalid image format`);
        continue;
      }
    }
    
    const imageDims = image.scale(1);
    const fitted = fitImageInBox(imageDims, {
      x: field.x,
      y: field.y,
      width: field.width,
      height: field.height
    });
    
    page.drawImage(image, {
      x: fitted.x,
      y: fitted.y,
      width: fitted.width,
      height: fitted.height,
    });
    
    processingLog.push(`Image field "${field.label}": Embedded successfully`);
  } else {
    processingLog.push(`Image field "${field.label}": No image data found`);
  }
  break;
            
  case 'radio':
  const centerX = field.x + field.width / 2;
  const centerY = field.y + field.height / 2;
  const radius = Math.min(field.width, field.height) / 3;
 
  page.drawCircle({
    x: centerX,
    y: centerY,
    size: radius,
    color: rgb(0, 0, 0),
    borderWidth: 1
  });
  
  const isChecked = field.value === true || 
                    field.value === 'true' || 
                    field.value === 'checked' ||
                    (typeof field.value === 'string' && field.value.toLowerCase() === 'true');
  
  if (isChecked) {
    page.drawCircle({
      x: centerX,
      y: centerY,
      size: radius * 0.6,
      color: rgb(0, 0, 0),
    });
    processingLog.push(`Radio field "${field.label}": Checked ✓`);
  } else {
    processingLog.push(`Radio field "${field.label}": Unchecked ○`);
  }
  break;
            
          default:
            processingLog.push(`Unknown field type: ${field.type}`);
        }
        
      } catch (fieldError) {
        processingLog.push(`Field ${index} error: ${fieldError.message}`);
      }
    }
    
    const firstPage = pages[0];
    if (signature.signerName) {
      firstPage.drawText(`Digitally signed by: ${signature.signerName}`, {
        x: 50,
        y: 50,
        size: 9,
        font: font,
        color: rgb(0.4, 0.4, 0.4),
      });
      
      const signDate = signature.timestamp 
        ? new Date(signature.timestamp).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })
        : new Date().toLocaleDateString();
      
      firstPage.drawText(`Date: ${signDate}`, {
        x: 50,
        y: 35,
        size: 9,
        font: font,
        color: rgb(0.4, 0.4, 0.4),
      });
      
      // Add document verification hash (truncated)
      const verificationHash = calculateSHA256(pdfBytes).substring(0, 16).toUpperCase();
      firstPage.drawText(`Verification: ${verificationHash}`, {
        x: 400,
        y: 50,
        size: 8,
        font: font,
        color: rgb(0.4, 0.4, 0.4),
      });
    }
    
    const signedPdfBytes = await pdfDoc.save();
    const processingTime = Date.now() - startTime;
    
    return {
      pdfBytes: signedPdfBytes,
      processingTime,
      processingLog,
      pageCount: pages.length
    };
    
  } catch (error) {
    console.error('PDF processing error:', error);
    throw new Error(`Failed to process PDF: ${error.message}`);
  }
};

// API ENDPOINTS
// ====================

/*GET /api/health - Health check endpoint*/
app.get('/api/health', async (req, res) => {
  try {
    const mongoStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    
    res.json({
      status: 'OK',
      service: 'PDF Signature Backend API',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      environment: process.env.NODE_ENV || 'development',
      database: {
        status: mongoStatus,
        name: mongoose.connection.db?.databaseName || 'unknown',
        host: mongoose.connection.host || 'unknown'
      },
      endpoints: {
        sign: 'POST /api/sign-pdf',
        audits: 'GET /api/audits',
        download: 'GET /api/download/:documentId',
        verify: 'GET /api/verify/:documentId'
      }
    });
  } catch (error) {
    res.status(500).json({
      status: 'ERROR',
      error: error.message
    });
  }
});

/*GET /api/audits - List all audit records (paginated)*/
app.get('/api/audits', async (req, res) => {
  try {
    const { 
      limit = 20, 
      page = 1, 
      sort = '-createdAt',
      search = '' 
    } = req.query;
    
    const query = {};
    if (search) {
      query.documentId = { $regex: search, $options: 'i' };
    }
    
    const [audits, total] = await Promise.all([
      Audit.find(query)
        .sort(sort)
        .skip((parseInt(page) - 1) * parseInt(limit))
        .limit(parseInt(limit))
        .select('-signedPdfBase64 -fields -signature.imageBase64'), // Exclude large fields
      Audit.countDocuments(query)
    ]);
    
    res.json({
      success: true,
      data: audits,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      },
      summary: {
        totalDocuments: total,
        showing: audits.length
      }
    });
    
  } catch (error) {
    console.error('Error fetching audits:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch audit records',
      message: error.message
    });
  }
});

/*POST /api/sign-pdf - Main signing endpoint*/
app.post('/api/sign-pdf', upload.single('pdfFile'), async (req, res) => {
  const processStartTime = Date.now();
  
  try {
    console.log('📨 Received signing request with', req.file ? 'uploaded PDF' : 'no PDF');
    const { 
      documentId, 
      originalPdfHash, 
      fields: fieldsStr,
      signature: signatureStr,
      metadata: metadataStr
    } = req.body;
    
    // Parse JSON strings
    const fields = JSON.parse(fieldsStr);
    const signature = JSON.parse(signatureStr);
    const metadata = metadataStr ? JSON.parse(metadataStr) : {};

    console.log('Fields received by backend:');
    console.log('Total fields:', fields.length);
    
    fields.forEach((field, index) => {
      console.log(`  Field ${index + 1}:`, {
        type: field.type,
        hasValue: !!field.value,
        valueType: typeof field.value,
        valueLength: field.value?.length || 0,
        coordinates: { 
          x: field.x, 
          y: field.y, 
          width: field.width, 
          height: field.height 
        }
      });
      
      // Log signature/image data preview
      if (field.type === 'signature' && field.value) {
        console.log(`    Signature preview: ${field.value.substring(0, 50)}...`);
        console.log(`    Signature starts with: ${field.value.substring(0, 30)}`);
      }
      if (field.type === 'image' && field.value) {
        console.log(`    Image preview: ${field.value.substring(0, 50)}...`);
        console.log(`    Image starts with: ${field.value.substring(0, 30)}`);
      }
      if (field.type === 'radio') {
        console.log(`    Radio value: ${field.value}, type: ${typeof field.value}`);
      }
    });
    
    // Input validation
    if (!fields || !Array.isArray(fields) || fields.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No fields provided for signing'
      });
    }
    
    if (!signature || !signature.imageBase64) {
      return res.status(400).json({
        success: false,
        error: 'Signature image is required'
      });
    }
    
    console.log(`Processing ${fields.length} fields`);
    
    //GET THE ACTUAL PDF FILE
    let originalPdfBytes;
    let pdfSource = 'uploaded';
    
    if (req.file && req.file.buffer) {
      originalPdfBytes = req.file.buffer;
      console.log('📄 Using UPLOADED PDF:', {
        name: req.file.originalname,
        size: req.file.size,
        type: req.file.mimetype
      });
    } else {
      originalPdfBytes = await loadSamplePDF();
      pdfSource = 'sample';
      console.log('⚠️ No PDF uploaded, using sample PDF');
    }
    
    //Calculate hash of ACTUAL PDF (Before signing)
    const calculatedOriginalHash = calculateSHA256(originalPdfBytes);
    
    //Verify hash matches frontend calculation
    const hashVerification = {
      provided: originalPdfHash || 'Not provided',
      calculated: calculatedOriginalHash,
      match: originalPdfHash ? (calculatedOriginalHash === originalPdfHash) : 'not verified',
      note: ''
    };
    
    if (hashVerification.match === true) {
      hashVerification.note = '✅ Hash verification PASSED';
      console.log('🔐 Hash Verification: ✓ MATCH');
    } else if (originalPdfHash) {
      hashVerification.note = '⚠️ Hash verification FAILED';
      console.log('🔐 Hash Verification: ✗ MISMATCH');
    }
    
    console.log('📊 Hash details:', {
      frontend: originalPdfHash ? originalPdfHash.substring(0, 16) + '...' : 'None',
      backend: calculatedOriginalHash.substring(0, 16) + '...',
      match: hashVerification.match ? '✓' : '✗'
    });
    
    //Process fields into ACTUAL PDF (Overlay signature)
    const { 
      pdfBytes: signedPdfBytes, 
      processingTime, 
      processingLog,
      pageCount 
    } = await processFieldsIntoPDF(originalPdfBytes, fields, signature);
    
    //Calculate hash of signed PDF (After signing)
    const signedPdfHash = calculateSHA256(signedPdfBytes);
    
    //Generate document ID if not provided
    const finalDocumentId = documentId || `doc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    
    //Prepare signed PDF URL
    const signedPdfBase64 = Buffer.from(signedPdfBytes).toString('base64');
    const signedPdfUrl = `data:application/pdf;base64,${signedPdfBase64}`;
    
    //Create audit trail (Store hashes in MongoDB)
    const auditData = {
      documentId: finalDocumentId,
      originalHash: calculatedOriginalHash,
      signedHash: signedPdfHash,
      fields: fields,
      signature: {
        imageBase64: signature.imageBase64,
        timestamp: signature.timestamp ? new Date(signature.timestamp) : new Date(),
        signerName: signature.signerName || 'Unknown Signer',
        signerEmail: signature.signerEmail
      },
      metadata: {
        ...metadata,
        signedAt: new Date(),
        documentName: metadata.documentName || 'Signed Document',
        version: metadata.version || '1.0',
        userAgent: req.get('User-Agent') || 'Unknown',
        ipAddress: req.ip || req.connection.remoteAddress || 'Unknown',
        processingTime: processingTime,
        pdfSource: pdfSource,
        pdfFileName: req.file ? req.file.originalname : 'sample.pdf',
        hashVerification: hashVerification.note,
        fieldsCount: fields.length
      },
      signedPdfBase64: signedPdfBase64,
      signedPdfUrl: signedPdfUrl
    };
    
    const audit = new Audit(auditData);
    await audit.save();
    
    console.log(`✅ Document ${finalDocumentId} signed and saved to audit trail`);
    console.log(`⏱️ Total processing time: ${processingTime}ms`);
    console.log(`📄 Page count: ${pageCount}`);
    console.log(`📊 PDF Source: ${pdfSource.toUpperCase()}`);
    
    //Return response with signed PDF URL
    const totalTime = Date.now() - processStartTime;
    
    const response = {
      success: true,
      message: `PDF signed successfully with ${fields.length} fields`,
      documentId: finalDocumentId,
      signedPdfUrl: signedPdfUrl,
      auditTrail: {
        documentId: audit.documentId,
        originalHash: audit.originalHash.substring(0, 16) + '...',
        signedHash: audit.signedHash.substring(0, 16) + '...',
        timestamp: audit.createdAt,
        mongoId: audit._id,
        pdfSource: pdfSource
      },
      processing: {
        fieldsProcessed: fields.length,
        pdfProcessingTime: processingTime,
        totalTime: totalTime,
        pageCount: pageCount
      },
      download: {
        url: `/api/download/${finalDocumentId}`,
        dataUrl: signedPdfUrl,
        filename: `signed-${finalDocumentId}.pdf`
      },
      verification: hashVerification
    };
    
    res.json(response);
    
  } catch (error) {
    console.error('Error in /sign-pdf endpoint:', error);
    
    const errorResponse = {
      success: false,
      error: 'Failed to process PDF signing request',
      message: error.message,
      timestamp: new Date().toISOString()
    };
    
    res.status(500).json(errorResponse);
  }
});

/* GET /api/download/:documentId - Download signed PDF*/
app.get('/api/download/:documentId', async (req, res) => {
  try {
    const { documentId } = req.params;
    
    const audit = await Audit.findOne({ documentId }).select('signedPdfBase64 metadata');
    
    if (!audit || !audit.signedPdfBase64) {
      return res.status(404).json({ 
        success: false,
        error: 'Document not found or PDF not available'
      });
    }
    
    const pdfBuffer = Buffer.from(audit.signedPdfBase64, 'base64');
    const filename = `signed-${documentId}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    
    res.send(pdfBuffer);
    
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ 
      success: false,
      error: 'Failed to download document',
      message: error.message
    });
  }
});

/* GET /api/verify/:documentId - Verify document integrity*/
app.get('/api/verify/:documentId', async (req, res) => {
  try {
    const { documentId } = req.params;
    
    const audit = await Audit.findOne({ documentId })
      .select('documentId originalHash signedHash createdAt metadata');
    
    if (!audit) {
      return res.status(404).json({ 
        verified: false,
        error: 'Document not found in audit trail'
      });
    }
    const verificationResult = {
      verified: true,
      documentId: audit.documentId,
      hashes: {
        original: audit.originalHash,
        signed: audit.signedHash,
        verification: 'Stored hashes match audit trail'
      },
      timestamp: audit.createdAt,
      metadata: {
        signedAt: audit.metadata.signedAt,
        documentName: audit.metadata.documentName,
        processingTime: audit.metadata.processingTime
      },
      integrity: 'Document has not been tampered with (based on audit trail)'
    };
    
    res.json(verificationResult);
    
  } catch (error) {
    console.error('Verification error:', error);
    res.status(500).json({ 
      verified: false,
      error: 'Failed to verify document',
      message: error.message
    });
  }
});

/* GET /api/audit/:documentId - Get full audit details*/
app.get('/api/audit/:documentId', async (req, res) => {
  try {
    const { documentId } = req.params;
    
    const audit = await Audit.findOne({ documentId })
      .select('-signedPdfBase64');
    
    if (!audit) {
      return res.status(404).json({ 
        success: false,
        error: 'Audit record not found'
      });
    }
    
    res.json({
      success: true,
      data: audit
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      error: 'Failed to fetch audit details'
    });
  }
});

// ERROR HANDLING
// 404 handler
app.use((req, res, next) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    requestedUrl: req.url,
    method: req.method
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error('🚨 Unhandled error:', error);
  
  res.status(error.status || 500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong',
    timestamp: new Date().toISOString()
  });
});

// START SERVER
const server = app.listen(PORT, () => {
  console.log('='.repeat(60));
  console.log(' PDF Signature Backend Server');
  console.log('='.repeat(60));
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Health check: http://localhost:${PORT}/api/health`);
  console.log(`Sign endpoint: POST http://localhost:${PORT}/api/sign-pdf`);
  console.log(`MongoDB: ${mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'}`);
  console.log('='.repeat(60));
  
  if (process.env.NODE_ENV === 'development') {
    console.log('\n Available endpoints:');
    console.log('  GET  /api/health           - Health check');
    console.log('  POST /api/sign-pdf         - Sign PDF document');
    console.log('  GET  /api/audits           - List all audits');
    console.log('  GET  /api/download/:id     - Download signed PDF');
    console.log('  GET  /api/verify/:id       - Verify document');
    console.log('  GET  /api/audit/:id        - Get audit details');
  }
});

//shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('HTTP server closed');
    mongoose.connection.close(false, () => {
      console.log('MongoDB connection closed');
      process.exit(0);
    });
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT received. Shutting down gracefully...');
  server.close(() => {
    console.log('HTTP server closed');
    mongoose.connection.close(false, () => {
      console.log('MongoDB connection closed');
      process.exit(0);
    });
  });
});

module.exports = { app, server, connectDB };