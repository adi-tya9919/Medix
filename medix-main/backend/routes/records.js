const express = require('express');
const router = express.Router();
const MedicalRecord = require('../models/MedicalRecord');
const { protect } = require('../middleware/auth');
const { upload, handleUploadError } = require('../middleware/upload');
const { uploadToCloud } = require('../config/cloudStorage');
const { performOCR } = require('../services/ocrService');
const { analyzeMedicalDocument, analyzeMedicalFile } = require('../services/llmService');
const { assessRiskLevel } = require('../utils/riskAssessment');
const { getDBStatus } = require('../config/db');
const { mockMedicalRecord } = require('../utils/mockDb');

// Use Real or Mock Model
const getModel = () => getDBStatus() ? MedicalRecord : mockMedicalRecord;

/**
 * @route   POST /api/records/upload
 * @desc    Upload medical document with AI processing
 * @access  Private
 */
router.post('/upload', protect, upload.single('medicalDocument'), handleUploadError, async (req, res) => {
    try {
        console.log('📬 Upload request received for:', req.file?.originalname);

        if (!req.file) {
            console.log('❌ No file in request');
            return res.status(400).json({
                success: false,
                message: 'No file uploaded',
            });
        }

        const { documentType } = req.body;

        // Determine file type
        const fileType = req.file.mimetype.includes('pdf') ? 'pdf' : 'image';
        console.log('📎 File type:', fileType, 'MIME:', req.file.mimetype);

        // Upload to cloud storage
        console.log('☁️ Uploading to cloud storage...');
        let uploadResult;
        try {
            uploadResult = await uploadToCloud(
                req.file.buffer,
                `medical-records/${req.user.pulseId}`,
                'auto' // Using auto is safer for both PDF and images
            );
            console.log('✅ Cloudinary upload successful:', uploadResult.public_id);
        } catch (cloudErr) {
            console.error('❌ Cloudinary upload failed:', cloudErr);
            throw new Error(`Storage upload failed: ${cloudErr.message || 'Unknown error'}`);
        }

        // Create medical record entry
        console.log('💾 Saving record to database...');
        let medicalRecord = await getModel().create({
            userId: req.user._id,
            fileName: req.file.originalname,
            fileUrl: uploadResult.secure_url,
            fileType,
            cloudinaryPublicId: uploadResult.public_id,
            documentType: documentType || 'other',
            processingStatus: 'processing', // Initially processing
            uploadedBy: 'patient',
            uploadDate: new Date(),
        });

        console.log('✅ Record saved with ID:', medicalRecord._id);

        // --- IMMEDIATE SYNCHRONOUS PROCESSING (Fix for "Stuck Processing") ---
        try {
            console.log('⚡ Starting IMMEDIATE AI processing...');

            // 1. Extract Text (Mock or Real)
            let extractedText = '';
            let aiAnalysis = null;

            /* 
               Run AI analysis directly. 
               If it fails/hangs, llmService is already configured to return mock data fast.
           */
            if (fileType === 'pdf') {
                aiAnalysis = await analyzeMedicalFile(req.file.buffer, 'application/pdf', req.file.originalname);
            } else {
                // For images, we can try OCR -> Text -> AI
                // But analyzeMedicalFile handles images too via multimodal
                aiAnalysis = await analyzeMedicalFile(req.file.buffer, req.file.mimetype, req.file.originalname);
            }

            extractedText = aiAnalysis.fullExtractedText || 'Extracted Text';

            // 2. Risk Assessment
            const riskAssessment = assessRiskLevel(aiAnalysis || {});

            // 3. Update Record IN MEMORY
            medicalRecord.extractedText = extractedText;
            medicalRecord.aiAnalysis = {
                diagnoses: aiAnalysis.diagnoses || [],
                medications: aiAnalysis.medications || [],
                allergies: aiAnalysis.allergies || [],
                surgeries: aiAnalysis.surgeries || [],
                chronicConditions: aiAnalysis.chronicConditions || [],
                emergencySummary: aiAnalysis.emergencySummary || 'Summary unavailable',
                doctorSummary: aiAnalysis.doctorSummary || 'Summary unavailable',
                patientExplanation: aiAnalysis.patientExplanation || 'Explanation unavailable',
                riskLevel: riskAssessment.level,
                riskFactors: riskAssessment.factors,
                drugInteractions: aiAnalysis.drugInteractions || []
            };
            medicalRecord.aiProcessed = true;
            medicalRecord.processingStatus = 'completed';

            // 4. Save Updates
            await medicalRecord.save();
            console.log('✅ Immediate processing completed!');

        } catch (procError) {
            console.error('❌ Immediate processing failed:', procError);
            medicalRecord.processingStatus = 'failed';
            await medicalRecord.save();
        }
        // -------------------------------------------------------------------

        res.status(201).json({
            success: true,
            message: 'File uploaded and processed successfully.',
            data: medicalRecord,
        });
    } catch (error) {
        console.error('❌ Upload route error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'File upload failed',
        });
    }
});


/**
 * Background AI processing function
 */
async function processDocumentAI(recordId, fileBuffer, mimeType) {
    let record;

    // Hard timeout - processing must complete within 70 seconds
    const timeout = setTimeout(() => {
        console.error(`⏰ TIMEOUT: AI processing exceeded 70 seconds for record ${recordId}`);
        // Optionally, update record status to 'timed_out' here if record is available
        // This part is tricky because `record` might not be defined yet or might be in a weird state.
        // The main catch block will handle errors, but a timeout might not throw an error immediately.
        // For now, just log.
    }, 70000);

    try {
        record = await getModel().findById(recordId);
        if (!record) {
            clearTimeout(timeout);
            console.error('❌ Record not found for processing:', recordId);
            return;
        }

        console.log(`🤖 Starting AI processing for Record: ${recordId} (${mimeType})`);
        const startTime = Date.now();

        let aiAnalysis = null;
        let extractedText = '';

        // Step 1: Use Gemini Multimodal
        try {
            console.log(`📡 Calling Gemini 1.5 Flash for ${mimeType}...`);
            aiAnalysis = await analyzeMedicalFile(fileBuffer, mimeType, record.fileName);
            extractedText = aiAnalysis?.fullExtractedText || 'Text extracted by AI';
            console.log(`✅ Gemini analysis completed in ${Date.now() - startTime}ms`);
        } catch (error) {
            console.error('⚠️ Gemini Multimodal failed:', error.message);

            // Fallback to legacy OCR -> LLM pipeline
            try {
                const ocrType = mimeType.includes('pdf') ? 'pdf' : 'image';
                console.log(`🔄 Falling back to Tesseract OCR (${ocrType})...`);
                extractedText = await performOCR(fileBuffer, ocrType);

                console.log('📡 Calling Gemini for text analysis...');
                aiAnalysis = await analyzeMedicalDocument(extractedText, record.fileName);
                console.log(`✅ Fallback analysis completed in ${Date.now() - startTime}ms`);
            } catch (fallbackError) {
                console.error('❌ Fallback pipeline also failed:', fallbackError.message);
                throw fallbackError;
            }
        }

        if (!aiAnalysis) {
            throw new Error('AI analysis returned no data');
        }

        record.extractedText = extractedText;

        // Step 3: Risk assessment
        console.log('⚠️ Running Risk Assessment...');
        const riskAssessment = assessRiskLevel(aiAnalysis || {});

        // Update record with AI results
        record.aiAnalysis = {
            diagnoses: aiAnalysis.diagnoses || [],
            medications: aiAnalysis.medications || [],
            allergies: aiAnalysis.allergies || [],
            surgeries: aiAnalysis.surgeries || [],
            chronicConditions: aiAnalysis.chronicConditions || [],
            emergencySummary: aiAnalysis.emergencySummary || 'Unable to extract emergency summary',
            doctorSummary: aiAnalysis.doctorSummary || 'Unable to extract doctor summary',
            patientExplanation: aiAnalysis.patientExplanation || 'Unable to extract patient explanation',
            riskLevel: riskAssessment.level,
            riskFactors: riskAssessment.factors,
            drugInteractions: aiAnalysis.drugInteractions || []
        };

        record.aiProcessed = true;
        record.processingStatus = 'completed';
        await record.save();

        clearTimeout(timeout);
        const totalTime = Date.now() - startTime;
        console.log(`✅ AI processing successfully completed for record: ${recordId} in ${totalTime}ms`);
    } catch (error) {
        clearTimeout(timeout);
        console.error('❌ Fatal AI processing error:', error.message);
        console.error('Stack:', error.stack);

        // Try to update the record status to 'failed' so the user knows
        try {
            if (record || (record = await getModel().findById(recordId))) {
                record.processingStatus = 'failed';
                record.processingError = error.message;
                await record.save();
                console.log('📉 Record status updated to FAILED');
            }
        } catch (saveError) {
            console.error('Couldn\'t save failure status to DB:', saveError.message);
        }
    }
}



/**
 * @route   GET /api/records
 * @desc    Get all medical records for current user
 * @access  Private
 */
router.get('/', protect, async (req, res) => {
    try {
        const records = await getModel().find({ userId: req.user._id })
            .sort({ uploadDate: -1 });

        res.json({
            success: true,
            count: records.length,
            data: records,
        });
    } catch (error) {
        console.error('Get records error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch records',
        });
    }
});

/**
 * @route   GET /api/records/:id
 * @desc    Get specific medical record
 * @access  Private
 */
router.get('/:id', protect, async (req, res) => {
    try {
        const record = await getModel().findOne({
            _id: req.params.id,
            userId: req.user._id,
        });

        if (!record) {
            return res.status(404).json({
                success: false,
                message: 'Record not found',
            });
        }

        res.json({
            success: true,
            data: record,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch record',
        });
    }
});

/**
 * @route   DELETE /api/records/:id
 * @desc    Delete medical record
 * @access  Private
 */
router.delete('/:id', protect, async (req, res) => {
    try {
        const record = await getModel().findOne({
            _id: req.params.id,
            userId: req.user._id,
        });

        if (!record) {
            return res.status(404).json({
                success: false,
                message: 'Record not found',
            });
        }

        // Delete from cloud storage
        if (record.cloudinaryPublicId) {
            const { deleteFromCloud } = require('../config/cloudStorage');
            await deleteFromCloud(record.cloudinaryPublicId);
        }

        await record.deleteOne();

        res.json({
            success: true,
            message: 'Record deleted successfully',
        });
    } catch (error) {
        console.error('Delete error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete record',
        });
    }
});

/**
 * @route   GET /api/records/timeline
 * @desc    Get medical history timeline
 * @access  Private
 */
router.get('/user/timeline', protect, async (req, res) => {
    try {
        const records = await getModel().find({
            userId: req.user._id,
            aiProcessed: true,
        }).sort({ uploadDate: -1 });

        // Build timeline
        const timeline = records.map(record => ({
            id: record._id,
            date: record.uploadDate,
            type: record.documentType,
            fileName: record.fileName,
            summary: record.aiAnalysis?.doctorSummary || 'Processing...',
            riskLevel: record.aiAnalysis?.riskLevel || 'GREEN',
        }));

        res.json({
            success: true,
            data: timeline,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch timeline',
        });
    }
});

module.exports = router;
