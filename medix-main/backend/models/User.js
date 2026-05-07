const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// Generate a unique 6-character access code
const generateAccessCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `MX-${code}`;
};

const userSchema = new mongoose.Schema(
    {
        // Authentication
        email: {
            type: String,
            required: [true, 'Email is required'],
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
        },
        password: {
            type: String,
            required: [true, 'Password is required'],
            minlength: [6, 'Password must be at least 6 characters'],
            select: false,
        },

        // Pulse ID (Unique Health Identifier)
        pulseId: {
            type: String,
            unique: true,
            default: () => `PULSE-${uuidv4().split('-')[0].toUpperCase()}`,
            immutable: true,
        },

        // Access Code (alternative to QR - no expiry)
        accessCode: {
            type: String,
            unique: true,
            default: generateAccessCode,
            immutable: true,
        },

        // Profile Information
        name: {
            type: String,
            required: [true, 'Name is required'],
            trim: true,
        },
        dateOfBirth: {
            type: Date,
            required: [true, 'Date of birth is required'],
        },
        gender: {
            type: String,
            enum: ['Male', 'Female', 'Other'],
            required: [true, 'Gender is required'],
        },
        bloodGroup: {
            type: String,
            enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
            required: [true, 'Blood group is required'],
        },

        // New fields for Indian users
        phone: {
            type: String,
            trim: true,
        },
        countryCode: {
            type: String,
            default: '+91',
        },
        country: {
            type: String,
            default: 'IN',
        },
        height: {
            type: Number, // in cm
        },
        weight: {
            type: Number, // in kg
        },
        profilePhotoUrl: {
            type: String,
        },

        // Preferred language
        preferredLanguage: {
            type: String,
            enum: ['en', 'hi', 'ta', 'te', 'bn', 'mr'],
            default: 'en',
        },

        // Emergency Contact
        emergencyContact: {
            name: {
                type: String,
                required: [true, 'Emergency contact name is required'],
            },
            relationship: {
                type: String,
            },
            phone: {
                type: String,
                required: [true, 'Emergency contact phone is required'],
            },
            countryCode: {
                type: String,
                default: '+91',
            },
        },

        // QR Code (no expiry)
        qrCodeUrl: {
            type: String,
        },
        qrExpiresAt: {
            type: Date,
            default: null, // null = never expires
        },

        // User Role
        role: {
            type: String,
            enum: ['patient', 'doctor', 'admin'],
            default: 'patient',
        },

        // Account Status
        isActive: {
            type: Boolean,
            default: true,
        },
    },
    {
        timestamps: true,
    }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
    if (!this.isModified('password')) {
        return next();
    }

    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
});

// Method to compare passwords
userSchema.methods.comparePassword = async function (candidatePassword) {
    return await bcrypt.compare(candidatePassword, this.password);
};

// Method to get public profile (without sensitive data)
userSchema.methods.getPublicProfile = function () {
    return {
        id: this._id,
        name: this.name,
        email: this.email,
        pulseId: this.pulseId,
        accessCode: this.accessCode,
        dateOfBirth: this.dateOfBirth,
        gender: this.gender,
        bloodGroup: this.bloodGroup,
        phone: this.phone,
        countryCode: this.countryCode,
        country: this.country,
        height: this.height,
        weight: this.weight,
        profilePhotoUrl: this.profilePhotoUrl,
        preferredLanguage: this.preferredLanguage,
        emergencyContact: this.emergencyContact,
        qrCodeUrl: this.qrCodeUrl,
        qrExpiresAt: this.qrExpiresAt,
        role: this.role,
        createdAt: this.createdAt,
    };
};

const User = mongoose.model('User', userSchema);

module.exports = User;
