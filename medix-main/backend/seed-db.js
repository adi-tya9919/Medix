require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const QRCode = require('qrcode');

const PROD_USERS = [
    {
        name: 'Admin User',
        email: 'admin@medix.com',
        password: 'password123',
        role: 'admin',
        pulseId: 'PULSE-ADMIN',
        dateOfBirth: new Date('1980-01-01'),
        gender: 'Other',
        bloodGroup: 'O+',
        emergencyContact: { name: 'Admin HQ', phone: '000-000-0000' }
    },
    {
        name: 'City Hospital',
        email: 'hospital@medix.com',
        password: 'password123',
        role: 'doctor',
        pulseId: 'PULSE-HOSPITAL',
        dateOfBirth: new Date('1990-01-01'),
        gender: 'Other',
        bloodGroup: 'O+',
        emergencyContact: { name: 'Hospital Admin', phone: '111-111-1111' }
    }
];

const EMERGENCY_BASE_URL = process.env.EMERGENCY_BASE_URL || 'http://localhost:3000/emergency';

const generateQRCode = async (pulseId) => {
    try {
        const url = `${EMERGENCY_BASE_URL}/${pulseId}`;
        return await QRCode.toDataURL(url);
    } catch (err) {
        console.error('QR Gen Error:', err);
        return null;
    }
};

const seedDB = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log('✅ MongoDB Connected');

        for (const userData of PROD_USERS) {
            const exists = await User.findOne({ email: userData.email });
            if (!exists) {
                // Generate QR Code
                userData.qrCodeUrl = await generateQRCode(userData.pulseId);

                await User.create(userData);
                console.log(`✅ Created user: ${userData.email}`);
            } else {
                console.log(`ℹ️ User already exists: ${userData.email}`);
            }
        }

        console.log('🏁 Seeding complete');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error:', err);
        process.exit(1);
    }
};

seedDB();
