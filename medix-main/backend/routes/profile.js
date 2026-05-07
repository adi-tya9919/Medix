const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const User = require('../models/User');
const MedicalRecord = require('../models/MedicalRecord');
const AccessLog = require('../models/AccessLog');
const { protect } = require('../middleware/auth');
const { getDBStatus } = require('../config/db');
const { mockUser, mockMedicalRecord, mockAccessLog } = require('../utils/mockDb');

// Multer for profile photo
const storage = multer.memoryStorage();
const uploadPhoto = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Only JPG, PNG, WEBP photos allowed'), false);
        }
    },
});

// Helper to get real or mock model
const getUserModel = () => getDBStatus() ? User : mockUser;
const getMedicalRecordModel = () => getDBStatus() ? MedicalRecord : mockMedicalRecord;
const getAccessLogModel = () => getDBStatus() ? AccessLog : mockAccessLog;

/**
 * @route   GET /api/profile
 * @desc    Get user profile with QR code
 * @access  Private
 */
router.get('/', protect, async (req, res) => {
    try {
        const user = await getUserModel().findById(req.user._id);

        res.json({
            success: true,
            data: user.getPublicProfile(),
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch profile',
        });
    }
});

/**
 * @route   PUT /api/profile
 * @desc    Update user profile
 * @access  Private
 */
router.put('/', protect, async (req, res) => {
    try {
        const {
            name,
            dateOfBirth,
            gender,
            bloodGroup,
            phone,
            countryCode,
            country,
            height,
            weight,
            preferredLanguage,
            emergencyContact,
        } = req.body;

        const user = await getUserModel().findById(req.user._id);

        if (name) user.name = name;
        if (dateOfBirth) user.dateOfBirth = dateOfBirth;
        if (gender) user.gender = gender;
        if (bloodGroup) user.bloodGroup = bloodGroup;
        if (phone) user.phone = phone;
        if (countryCode) user.countryCode = countryCode;
        if (country) user.country = country;
        if (height) user.height = height;
        if (weight) user.weight = weight;
        if (preferredLanguage) user.preferredLanguage = preferredLanguage;
        if (emergencyContact) user.emergencyContact = emergencyContact;

        await user.save();

        res.json({
            success: true,
            message: 'Profile updated successfully',
            data: user.getPublicProfile(),
        });
    } catch (error) {
        console.error('Profile update error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update profile',
        });
    }
});

/**
 * @route   POST /api/profile/photo
 * @desc    Upload profile photo
 * @access  Private
 */
router.post('/photo', protect, uploadPhoto.single('photo'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: 'No photo file provided',
            });
        }

        // Convert to base64 data URL for simplicity (could use Cloudinary)
        const base64 = req.file.buffer.toString('base64');
        const mimeType = req.file.mimetype;
        const dataUrl = `data:${mimeType};base64,${base64}`;

        const user = await getUserModel().findById(req.user._id);
        user.profilePhotoUrl = dataUrl;
        await user.save();

        res.json({
            success: true,
            message: 'Profile photo updated',
            data: { profilePhotoUrl: dataUrl },
        });
    } catch (error) {
        console.error('Photo upload error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to upload photo',
        });
    }
});

/**
 * @route   GET /api/profile/access-logs
 * @desc    Get access logs for current user
 * @access  Private
 */
router.get('/access-logs', protect, async (req, res) => {
    try {
        const logs = await getAccessLogModel().find({ userId: req.user._id })
            .sort({ timestamp: -1 })
            .limit(50);

        res.json({
            success: true,
            count: logs.length,
            data: logs,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Failed to fetch access logs',
        });
    }
});

/**
 * @route   GET /api/profile/health-summary
 * @desc    Get AI-generated health summary
 * @access  Private
 */
// Helper to aggregate health summary
const generateHealthSummary = (records) => {
    if (!records || records.length === 0) {
        return {
            summary: 'No medical records uploaded yet.',
            riskLevel: 'GREEN',
            totalRecords: 0,
            allergies: [],
            chronicConditions: [],
            currentMedications: [],
            recentDiagnoses: [],
            riskFactors: [],
            riskHistory: [],
        };
    }

    const healthSummary = {
        totalRecords: records.length,
        lastUpdated: records[0].uploadDate,
        allergies: [],
        chronicConditions: [],
        currentMedications: [],
        recentDiagnoses: [],
        riskLevel: 'GREEN',
        riskFactors: [],
        riskHistory: [],
    };

    records.forEach((record) => {
        if (record.aiAnalysis) {
            if (record.aiAnalysis.allergies) healthSummary.allergies.push(...record.aiAnalysis.allergies);
            if (record.aiAnalysis.chronicConditions) healthSummary.chronicConditions.push(...record.aiAnalysis.chronicConditions);
            if (record.aiAnalysis.medications) healthSummary.currentMedications.push(...record.aiAnalysis.medications);
            if (record.aiAnalysis.diagnoses) healthSummary.recentDiagnoses.push(...record.aiAnalysis.diagnoses);
            if (record.aiAnalysis.riskFactors) healthSummary.riskFactors.push(...record.aiAnalysis.riskFactors);

            healthSummary.riskHistory.push({
                date: record.uploadDate,
                level: record.aiAnalysis.riskLevel || 'GREEN',
                fileName: record.fileName,
            });

            if (record.aiAnalysis.riskLevel === 'RED') healthSummary.riskLevel = 'RED';
            else if (record.aiAnalysis.riskLevel === 'YELLOW' && healthSummary.riskLevel !== 'RED') {
                healthSummary.riskLevel = 'YELLOW';
            }
        }
    });

    // Deduplicate
    healthSummary.allergies = [...new Set(healthSummary.allergies)];
    healthSummary.chronicConditions = [...new Set(healthSummary.chronicConditions)];
    healthSummary.currentMedications = [...new Set(healthSummary.currentMedications)];
    healthSummary.riskFactors = [...new Set(healthSummary.riskFactors)];
    healthSummary.recentDiagnoses = [...new Set(healthSummary.recentDiagnoses)];

    healthSummary.summary = records[0].aiAnalysis?.patientExplanation || 'Automated analysis complete.';

    return healthSummary;
};

/**
 * @route   GET /api/profile/health-summary
 * @desc    Get AI-generated health summary
 * @access  Private
 */
router.get('/health-summary', protect, async (req, res) => {
    try {
        const records = await getMedicalRecordModel().find({
            userId: req.user._id,
            aiProcessed: true,
        }).sort({ uploadDate: -1 });

        const summary = generateHealthSummary(records);

        res.json({
            success: true,
            data: summary,
        });
    } catch (error) {
        console.error('Health summary error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate health summary',
        });
    }
});

/**
 * @route   GET /api/profile/access-by-code/:code
 * @desc    Access patient info via access code (no expiry)
 * @access  Public
 */
router.get('/access-by-code/:code', async (req, res) => {
    try {
        const UserModel = getUserModel();

        // Find user by access code or Pulse ID
        const query = {
            $or: [
                { accessCode: req.params.code },
                { pulseId: req.params.code }
            ]
        };
        const users = await UserModel.find(query);
        // Since find returns an array (mockdb limitation of findOne sometimes), handle it safely
        const user = Array.isArray(users) ? users[0] : (await UserModel.findOne(query));

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'Invalid access code',
            });
        }

        // Log access (optional but good for tracking)
        // await getAccessLogModel().create({ ... });

        // Get medical records
        const records = await getMedicalRecordModel().find({
            userId: user._id,
            aiProcessed: true
        }).sort({ uploadDate: -1 });

        const healthSummary = generateHealthSummary(records);

        res.json({
            success: true,
            data: {
                user: {
                    name: user.name,
                    bloodGroup: user.bloodGroup,
                    gender: user.gender,
                    dateOfBirth: user.dateOfBirth,
                    emergencyContact: user.emergencyContact,
                    pulseId: user.pulseId,
                    profilePhotoUrl: user.profilePhotoUrl,
                    phone: user.phone,
                    countryCode: user.countryCode,
                    height: user.height,
                    weight: user.weight,
                },
                healthSummary,
                records: records.slice(0, 10), // Limit to 10 most recent
            },
        });
    } catch (error) {
        console.error('Access by code error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to access patient info',
        });
    }
});

module.exports = router;
