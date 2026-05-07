// Comprehensive persistent mock database for testing when MongoDB is not available
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'mock_db.json');

// Generate a unique 6-character access code
const generateAccessCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 6; i++) {
        code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return `MX-${code}`;
};

// Global in-memory storage (initialized from file if exists)
let storage = {
    users: [
        {
            _id: 'admin-user-id',
            name: 'Admin User',
            email: 'admin@medix.com',
            password: 'password123',
            role: 'admin',
            pulseId: 'PULSE-ADMIN',
            accessCode: 'MX-ADMIN1',
            dateOfBirth: new Date('1980-01-01'),
            gender: 'Other',
            bloodGroup: 'O+',
            country: 'IN',
            countryCode: '+91',
            emergencyContact: { name: 'Admin HQ', phone: '000-000-0000', countryCode: '+91' },
            createdAt: new Date(),
        },
        {
            _id: 'hospital-user-id',
            name: 'City Hospital',
            email: 'hospital@medix.com',
            password: 'password123',
            role: 'doctor',
            pulseId: 'PULSE-HOSPITAL',
            accessCode: 'MX-HOSPTL',
            dateOfBirth: new Date('1990-01-01'),
            gender: 'Other',
            bloodGroup: 'O+',
            country: 'IN',
            countryCode: '+91',
            emergencyContact: { name: 'Hospital Admin', phone: '111-111-1111', countryCode: '+91' },
            createdAt: new Date(),
        }
    ],
    medicalrecords: [],
    consents: [],
    accesslogs: []
};

// Load storage from file
const loadDB = () => {
    try {
        if (fs.existsSync(DB_FILE)) {
            const data = fs.readFileSync(DB_FILE, 'utf8');
            const parsed = JSON.parse(data);
            // Re-merge to preserve the base users
            if (parsed.users) {
                // Keep default users and add/update with parsed ones
                const defaultEmails = storage.users.map(u => u.email);
                const filteredParsedUsers = parsed.users.filter(u => !defaultEmails.includes(u.email));
                storage.users = [...storage.users, ...filteredParsedUsers];
            }
            if (parsed.medicalrecords) storage.medicalrecords = parsed.medicalrecords;
            if (parsed.consents) storage.consents = parsed.consents;
            if (parsed.accesslogs) storage.accesslogs = parsed.accesslogs;

            console.log('📂 Mock DB loaded and merged with default users');
        }
    } catch (err) {
        console.error('⚠️ Failed to load mock DB:', err.message);
    }
};

// Save storage to file
const saveDB = () => {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify(storage, null, 2));
    } catch (err) {
        console.error('⚠️ Failed to save mock DB:', err.message);
    }
};

// Initial load
loadDB();

/**
 * Creates a mock document with Mongoose-like methods
 */
const createMockDoc = (data, collectionName) => {
    const doc = {
        ...data,
        _id: data._id || uuidv4(),
        save: async function () {
            const idx = storage[collectionName].findIndex(d => d._id === this._id);
            if (idx >= 0) {
                storage[collectionName][idx] = { ...this };
            } else {
                storage[collectionName].push({ ...this });
            }
            saveDB();
            console.log(`💾 MockDB: Saved doc ${this._id} in ${collectionName}`);
            return this;
        },
        deleteOne: async function () {
            storage[collectionName] = storage[collectionName].filter(d => d._id !== this._id);
            saveDB();
            return { deletedCount: 1 };
        }
    };

    // User-specific methods
    if (collectionName === 'users') {
        doc.getPublicProfile = function () {
            const { password, ...publicData } = this;
            return { ...publicData, id: this._id };
        };
        doc.comparePassword = async function (candidate) {
            return candidate === this.password;
        };
    }

    return doc;
};

/**
 * Creates a mock model query builder
 */
const createMockModel = (collectionName) => {
    return {
        _name: collectionName,
        find: function (query = {}) {
            console.log(`🔍 MockDB: Finding in ${collectionName}`, JSON.stringify(query));

            let results = storage[collectionName].filter(item => {
                // Handle $or operator
                if (query.$or && Array.isArray(query.$or)) {
                    return query.$or.some(subQuery => {
                        for (let key in subQuery) {
                            const val = item[key] ? item[key].toString() : '';
                            const target = subQuery[key] ? subQuery[key].toString() : '';
                            if (val !== target) return false;
                        }
                        return true;
                    });
                }

                // Handle standard AND queries
                for (let key in query) {
                    if (key === '_id') {
                        // Special handling for _id to match string vs object
                        if (item._id.toString() !== query._id.toString()) return false;
                    } else {
                        // Generic comparison
                        const val = item[key] ? item[key].toString() : '';
                        const target = query[key] ? query[key].toString() : '';
                        if (val !== target) return false;
                    }
                }
                return true;
            });
            console.log(`📊 MockDB: Found ${results.length} items`);

            // Return query builder for chaining
            const builder = {
                data: results.map(d => createMockDoc(d, collectionName)),
                sort: function () { return this; },
                limit: function () { return this; },
                select: function () { return this; },
                then: function (resolve) { resolve(this.data); },
                catch: function (reject) { }
            };
            return builder;
        },
        findOne: function (query = {}) {
            // Use find logic for simplicity then take first
            const builder = this.find(query);
            const doc = builder.data.length > 0 ? builder.data[0] : null;

            return {
                data: doc,
                select: function () { return this; },
                then: function (resolve) { resolve(this.data); },
                catch: function (reject) { }
            };
        },
        findById: function (id) {
            return this.findOne({ _id: id });
        },
        create: async function (data) {
            console.log(`✨ MockDB: Creating record in ${collectionName}`, data.name || data.fileName || '');

            // Generate defaults for users
            if (collectionName === 'users') {
                if (!data.pulseId) {
                    data.pulseId = `PULSE-${uuidv4().split('-')[0].toUpperCase()}`;
                }
                if (!data.accessCode) {
                    data.accessCode = generateAccessCode();
                }
                if (!data.role) {
                    data.role = 'patient';
                }
                if (!data.country) {
                    data.country = 'IN';
                }
                if (!data.countryCode) {
                    data.countryCode = '+91';
                }
            }

            const doc = createMockDoc(data, collectionName);
            storage[collectionName].push({ ...doc });
            saveDB();
            return doc;
        },
        index: function () { } // Mock indexing
    };
};

module.exports = {
    mockUser: createMockModel('users'),
    mockMedicalRecord: createMockModel('medicalrecords'),
    mockConsent: createMockModel('consents'),
    mockAccessLog: createMockModel('accesslogs'),
    getDBStatus: () => false
};

