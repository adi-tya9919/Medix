/**
 * RAG Pre-Diagnosis Routes
 * Proxies requests from the frontend to the Python FastAPI RAG microservice.
 * Adds authentication, audit logging, and session tracking.
 */
const express = require('express');
const router = express.Router();
const axios = require('axios');
const { protect } = require('../middleware/auth');
const { upload, handleUploadError } = require('../middleware/upload');
const { getDBStatus } = require('../config/db');

const RAG_SERVICE_URL = process.env.RAG_SERVICE_URL || 'http://localhost:8001';

/**
 * @route   POST /api/rag/upload-and-ingest
 * @desc    Upload PDF + ingest into RAG pipeline
 * @access  Private
 */
router.post('/upload-and-ingest', protect, upload.single('medicalDocument'), handleUploadError, async (req, res) => {
    try {
        console.log('🧬 RAG Ingest request for patient:', req.user.pulseId);

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No file uploaded',
            });
        }

        // Forward to RAG microservice
        const FormData = require('form-data');
        const formData = new FormData();
        formData.append('patient_id', req.user.pulseId);
        formData.append('document_type', req.body.documentType || 'other');
        formData.append('pdf_file', req.file.buffer, {
            filename: req.file.originalname,
            contentType: req.file.mimetype,
        });

        const ragResponse = await axios.post(
            `${RAG_SERVICE_URL}/api/rag/ingest`,
            formData,
            {
                headers: formData.getHeaders(),
                timeout: 60000,
            }
        );

        console.log('✅ RAG ingestion successful');

        res.json({
            success: true,
            message: 'Document ingested into RAG pipeline',
            data: ragResponse.data,
        });

    } catch (error) {
        console.error('❌ RAG ingest error:', error.message);

        // If RAG service is down, return a clear message
        if (error.code === 'ECONNREFUSED') {
            return res.status(503).json({
                success: false,
                message: 'RAG service is not available. Please ensure the RAG microservice is running on port 8001.',
            });
        }

        res.status(error.response?.status || 500).json({
            success: false,
            message: error.response?.data?.detail || error.message || 'RAG ingestion failed',
        });
    }
});


/**
 * @route   POST /api/rag/prediagnosis
 * @desc    Generate RAG-powered pre-diagnosis
 * @access  Private
 */
router.post('/prediagnosis', protect, async (req, res) => {
    try {
        const { symptoms, recordIds } = req.body;
        const patientId = req.user.pulseId;

        console.log(`🏥 Pre-diagnosis request for patient: ${patientId}`);
        console.log(`📝 Symptoms: ${symptoms?.substring(0, 100)}...`);

        if (!symptoms || symptoms.trim().length < 10) {
            return res.status(400).json({
                success: false,
                message: 'Please describe your symptoms in detail (at least 10 characters)',
            });
        }

        // Collect existing extracted text from patient's records (if any)
        let extractedText = '';
        if (getDBStatus()) {
            try {
                const MedicalRecord = require('../models/MedicalRecord');
                const records = await MedicalRecord.find({
                    userId: req.user._id,
                    aiProcessed: true,
                }).sort({ uploadDate: -1 }).limit(5);

                extractedText = records
                    .map(r => r.extractedText || r.aiAnalysis?.doctorSummary || '')
                    .filter(t => t.length > 10)
                    .join('\n---\n');
            } catch (dbError) {
                console.warn('⚠️ Could not fetch existing records:', dbError.message);
            }
        }

        // Forward to RAG microservice
        const FormData = require('form-data');
        const formData = new FormData();
        formData.append('patient_id', patientId);
        formData.append('symptoms', symptoms);
        formData.append('extracted_text', extractedText);

        const ragResponse = await axios.post(
            `${RAG_SERVICE_URL}/api/rag/prediagnosis`,
            formData,
            {
                headers: formData.getHeaders(),
                timeout: 120000, // 2 min timeout for full pipeline
            }
        );

        console.log('✅ Pre-diagnosis generated successfully');

        // Log to audit trail (if DB is available)
        try {
            if (getDBStatus()) {
                const mongoose = require('mongoose');

                // Create/get RAG session model (auto-creates collection)
                const ragSessionSchema = new mongoose.Schema({
                    patientId: String,
                    userId: mongoose.Schema.Types.Mixed,
                    symptoms: String,
                    prediagnosisJson: Object,
                    overallConfidence: Number,
                    evidenceSources: [Object],
                    validatedClaimsCount: Number,
                    unsupportedClaimsCount: Number,
                    createdAt: { type: Date, default: Date.now },
                }, { collection: 'rag_sessions' });

                const RagSession = mongoose.models.RagSession || mongoose.model('RagSession', ragSessionSchema);

                await RagSession.create({
                    patientId: patientId,
                    userId: req.user._id,
                    symptoms: symptoms,
                    prediagnosisJson: ragResponse.data,
                    overallConfidence: ragResponse.data.overall_confidence,
                    evidenceSources: ragResponse.data.evidence_sources,
                    validatedClaimsCount: ragResponse.data.validated_claims?.length || 0,
                    unsupportedClaimsCount: ragResponse.data.unsupported_claims?.length || 0,
                });

                console.log('📋 RAG session logged to database');
            }
        } catch (auditError) {
            console.warn('⚠️ Audit logging failed (non-critical):', auditError.message);
        }

        res.json({
            success: true,
            message: 'Pre-diagnosis generated',
            data: ragResponse.data,
        });

    } catch (error) {
        console.error('❌ Pre-diagnosis error:', error.message);

        if (error.code === 'ECONNREFUSED') {
            return res.status(503).json({
                success: false,
                message: 'RAG service is not available. Please ensure the RAG microservice is running.',
            });
        }

        res.status(error.response?.status || 500).json({
            success: false,
            message: error.response?.data?.detail || error.message || 'Pre-diagnosis failed',
        });
    }
});


/**
 * @route   POST /api/rag/questions
 * @desc    Generate targeted doctor questions
 * @access  Private
 */
router.post('/questions', protect, async (req, res) => {
    try {
        const { symptoms, possibleConditions, redFlags, medications } = req.body;
        const patientId = req.user.pulseId;

        const FormData = require('form-data');
        const formData = new FormData();
        formData.append('patient_id', patientId);
        formData.append('symptoms', symptoms || '');
        formData.append('possible_conditions', (possibleConditions || []).join(', '));
        formData.append('red_flags', (redFlags || []).join(', '));
        formData.append('medications', (medications || []).join(', '));

        const ragResponse = await axios.post(
            `${RAG_SERVICE_URL}/api/rag/questions`,
            formData,
            {
                headers: formData.getHeaders(),
                timeout: 30000,
            }
        );

        res.json({
            success: true,
            data: ragResponse.data,
        });

    } catch (error) {
        console.error('❌ Question generation error:', error.message);

        if (error.code === 'ECONNREFUSED') {
            return res.status(503).json({
                success: false,
                message: 'RAG service is not available.',
            });
        }

        res.status(error.response?.status || 500).json({
            success: false,
            message: error.response?.data?.detail || 'Question generation failed',
        });
    }
});


/**
 * @route   GET /api/rag/health
 * @desc    Check RAG service health
 * @access  Public
 */
router.get('/health', async (req, res) => {
    try {
        const ragResponse = await axios.get(`${RAG_SERVICE_URL}/health`, { timeout: 5000 });
        res.json({
            success: true,
            ragService: ragResponse.data,
        });
    } catch (error) {
        res.status(503).json({
            success: false,
            message: 'RAG service is not reachable',
            error: error.message,
        });
    }
});


module.exports = router;
