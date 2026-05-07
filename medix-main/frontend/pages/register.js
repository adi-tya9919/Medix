import { useState, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiUser, FiMail, FiLock, FiHeart, FiPhone, FiCalendar, FiAlertCircle, FiCheckCircle, FiCamera, FiGlobe, FiChevronRight, FiChevronLeft, FiMapPin } from 'react-icons/fi';
import { authAPI } from '../lib/api';
import useAuth from '../lib/useAuth';
import { useTranslation, COUNTRIES } from '../lib/i18n';
import LanguageSelector from '../components/LanguageSelector';

export default function Register() {
    const { t } = useTranslation();
    const router = useRouter();
    const [step, setStep] = useState(1);
    const totalSteps = 4;
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        password: '',
        confirmPassword: '',
        dateOfBirth: '',
        gender: '',
        bloodGroup: '',
        phone: '',
        countryCode: '+91',
        country: 'IN',
        height: '',
        weight: '',
        emergencyContactName: '',
        emergencyContactRelationship: '',
        emergencyContactPhone: '',
        emergencyContactCountryCode: '+91',
    });
    const [profilePhoto, setProfilePhoto] = useState(null);
    const [photoPreview, setPhotoPreview] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth(false);
    const fileInputRef = useRef(null);
    const isExistingUserError = typeof error === 'string' && error.toLowerCase().includes('already exists');

    const getErrorMessage = (err) => {
        if (!err) return 'Registration failed. Please try again.';
        if (typeof err === 'string') {
            if (err === 'Network Error') {
                return 'Network error: could not reach the server. Make sure the backend is running at http://localhost:5000 and try again.';
            }
            return err;
        }
        if (typeof err?.message === 'string') return err.message;
        if (typeof err?.error === 'string') return err.error;
        if (Array.isArray(err?.errors) && typeof err.errors?.[0]?.msg === 'string') return err.errors[0].msg;
        if (Array.isArray(err?.errors) && typeof err.errors?.[0]?.message === 'string') return err.errors[0].message;
        return 'Registration failed. Please try again.';
    };

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleCountryChange = (e) => {
        const country = COUNTRIES.find(c => c.code === e.target.value);
        if (country) {
            setFormData({ ...formData, country: country.code, countryCode: country.dialCode });
        }
    };

    const handlePhotoChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                setError('Photo must be less than 5MB');
                return;
            }
            setProfilePhoto(file);
            const reader = new FileReader();
            reader.onload = (ev) => setPhotoPreview(ev.target.result);
            reader.readAsDataURL(file);
        }
    };

    const validateStep = (stepNum) => {
        setError('');
        switch (stepNum) {
            case 1:
                if (!formData.name || !formData.dateOfBirth || !formData.gender || !formData.bloodGroup) {
                    setError('Please fill all required fields');
                    return false;
                }
                return true;
            case 2:
                if (!formData.email || !formData.password || !formData.confirmPassword) {
                    setError('Please fill all required fields');
                    return false;
                }
                if (formData.password !== formData.confirmPassword) {
                    setError('Passwords do not match');
                    return false;
                }
                if (formData.password.length < 6) {
                    setError('Password must be at least 6 characters');
                    return false;
                }
                return true;
            case 3:
                return true; // Optional fields
            case 4:
                if (!formData.emergencyContactName || !formData.emergencyContactPhone) {
                    setError('Emergency contact name and phone are required');
                    return false;
                }
                return true;
            default:
                return true;
        }
    };

    const nextStep = () => {
        if (validateStep(step)) {
            setStep(Math.min(step + 1, totalSteps));
        }
    };

    const prevStep = () => {
        setError('');
        setStep(Math.max(step - 1, 1));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!validateStep(step)) return;
        setError('');
        setLoading(true);

        try {
            const userData = {
                name: formData.name,
                email: formData.email,
                password: formData.password,
                dateOfBirth: formData.dateOfBirth,
                gender: formData.gender,
                bloodGroup: formData.bloodGroup,
                phone: formData.phone,
                countryCode: formData.countryCode,
                country: formData.country,
                height: formData.height ? Number(formData.height) : undefined,
                weight: formData.weight ? Number(formData.weight) : undefined,
                emergencyContact: {
                    name: formData.emergencyContactName,
                    relationship: formData.emergencyContactRelationship,
                    phone: formData.emergencyContactPhone,
                    countryCode: formData.emergencyContactCountryCode,
                },
            };

            const response = await authAPI.register(userData);

            if (response.success) {
                login(response.data.token, response.data.user);
            }
        } catch (err) {
            const msg = getErrorMessage(err);
            setError(msg);
            if (typeof msg === 'string' && msg.toLowerCase().includes('already exists')) {
                // Bring them back to the account step so they can change email,
                // and offer a 1-click "Sign in" path.
                setStep(2);
            }
        } finally {
            setLoading(false);
        }
    };

    const selectedCountry = COUNTRIES.find(c => c.code === formData.country) || COUNTRIES[0];

    return (
        <>
            <Head>
                <title>{t('registerBtn')} - MEDIX</title>
                <meta name="description" content="Create your MEDIX Pulse ID" />
            </Head>

            <div className="min-h-screen gradient-hero relative overflow-hidden">
                {/* Background */}
                <div className="absolute inset-0 gradient-mesh opacity-20"></div>
                <div className="absolute top-20 right-20 w-72 h-72 bg-purple-400/10 rounded-full blur-3xl animate-float"></div>
                <div className="absolute bottom-20 left-20 w-96 h-96 bg-indigo-400/10 rounded-full blur-3xl animate-float-delayed"></div>

                <div className="relative z-10 py-8 px-4 sm:px-6">
                    {/* Top bar */}
                    <div className="max-w-2xl mx-auto flex items-center justify-between mb-6">
                        <Link href="/" className="text-2xl font-bold text-white">
                            <span className="bg-clip-text text-transparent bg-gradient-to-r from-white to-indigo-200">MEDIX</span>
                        </Link>
                        <LanguageSelector compact />
                    </div>

                    {/* Registration Card */}
                    <div className="max-w-2xl mx-auto">
                        <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl p-8 border border-white/50">
                            {/* Header */}
                            <div className="text-center mb-6">
                                <h2 className="text-3xl font-extrabold text-slate-900">{t('registerBtn')}</h2>
                                <p className="text-slate-500 mt-1">Create your unique medical identity</p>
                            </div>

                            {/* Progress Steps */}
                            <div className="flex items-center justify-center mb-8 gap-2">
                                {[
                                    { num: 1, label: 'Personal' },
                                    { num: 2, label: 'Account' },
                                    { num: 3, label: 'Details' },
                                    { num: 4, label: 'Emergency' },
                                ].map(({ num, label }) => (
                                    <div key={num} className="flex items-center gap-2">
                                        <button
                                            onClick={() => num < step && setStep(num)}
                                            className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold transition-all duration-300
                                                ${step === num
                                                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/30'
                                                    : step > num
                                                        ? 'bg-emerald-100 text-emerald-700'
                                                        : 'bg-slate-100 text-slate-400'}`}
                                        >
                                            {step > num ? '✓' : num}
                                        </button>
                                        <span className={`text-xs font-medium hidden sm:inline ${step === num ? 'text-indigo-600' : 'text-slate-400'}`}>
                                            {label}
                                        </span>
                                        {num < totalSteps && (
                                            <div className={`w-8 h-0.5 rounded-full ${step > num ? 'bg-emerald-400' : 'bg-slate-200'}`}></div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {/* Error Message */}
                            {error && (
                                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 animate-slide-up">
                                    <FiAlertCircle className="text-red-500 mt-0.5 flex-shrink-0" />
                                    <div className="flex-1">
                                        <p className="text-sm text-red-700">{error}</p>
                                        {isExistingUserError && (
                                            <div className="mt-3 flex flex-wrap items-center gap-3">
                                                <button
                                                    type="button"
                                                    onClick={() => router.push(`/login?email=${encodeURIComponent(formData.email || '')}&notice=${encodeURIComponent(error)}`)}
                                                    className="btn btn-secondary text-sm py-2"
                                                >
                                                    Sign in instead
                                                </button>
                                                <span className="text-xs text-red-700/70">
                                                    or change your email and try again.
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            <form onSubmit={handleSubmit}>
                                {/* Step 1: Personal Information */}
                                {step === 1 && (
                                    <div className="space-y-5 animate-fade-in">
                                        <h3 className="font-bold text-lg flex items-center gap-2 text-slate-800">
                                            <div className="w-8 h-8 bg-indigo-100 rounded-lg flex items-center justify-center">
                                                <FiUser className="text-indigo-600" />
                                            </div>
                                            {t('personalInfo')}
                                        </h3>

                                        {/* Photo Upload */}
                                        <div className="flex justify-center">
                                            <div className="photo-upload group" onClick={() => fileInputRef.current?.click()}>
                                                {photoPreview ? (
                                                    <img src={photoPreview} alt="Profile" className="w-full h-full object-cover" />
                                                ) : (
                                                    <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                                                        <FiUser className="text-4xl text-slate-300" />
                                                    </div>
                                                )}
                                                <div className="photo-upload-overlay">
                                                    <FiCamera className="text-2xl" />
                                                </div>
                                                <input
                                                    ref={fileInputRef}
                                                    type="file"
                                                    className="hidden"
                                                    accept=".jpg,.jpeg,.png,.webp"
                                                    onChange={handlePhotoChange}
                                                />
                                            </div>
                                        </div>
                                        <p className="text-center text-xs text-slate-400">{t('uploadPhoto')} (optional)</p>

                                        <div>
                                            <label htmlFor="name" className="label">{t('fullName')} *</label>
                                            <input id="name" name="name" type="text" value={formData.name}
                                                onChange={handleChange} className="input" required placeholder="Enter your full name" />
                                        </div>

                                        <div className="grid md:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="dateOfBirth" className="label">
                                                    <FiCalendar className="inline mr-1 text-indigo-400" />
                                                    {t('dateOfBirth')} *
                                                </label>
                                                <input id="dateOfBirth" name="dateOfBirth" type="date" value={formData.dateOfBirth}
                                                    onChange={handleChange} className="input" required />
                                            </div>

                                            <div>
                                                <label htmlFor="gender" className="label">{t('gender')} *</label>
                                                <select id="gender" name="gender" value={formData.gender}
                                                    onChange={handleChange} className="input" required>
                                                    <option value="">Select Gender</option>
                                                    <option value="Male">{t('male')}</option>
                                                    <option value="Female">{t('female')}</option>
                                                    <option value="Other">{t('other')}</option>
                                                </select>
                                            </div>
                                        </div>

                                        <div>
                                            <label htmlFor="bloodGroup" className="label">
                                                <FiHeart className="inline mr-1 text-red-400" />
                                                {t('bloodGroup')} *
                                            </label>
                                            <select id="bloodGroup" name="bloodGroup" value={formData.bloodGroup}
                                                onChange={handleChange} className="input" required>
                                                <option value="">Select Blood Group</option>
                                                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(bg => (
                                                    <option key={bg} value={bg}>{bg}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                )}

                                {/* Step 2: Account Credentials */}
                                {step === 2 && (
                                    <div className="space-y-5 animate-fade-in">
                                        <h3 className="font-bold text-lg flex items-center gap-2 text-slate-800">
                                            <div className="w-8 h-8 bg-emerald-100 rounded-lg flex items-center justify-center">
                                                <FiMail className="text-emerald-600" />
                                            </div>
                                            Account Credentials
                                        </h3>

                                        <div>
                                            <label htmlFor="email" className="label">{t('email')} *</label>
                                            <input id="email" name="email" type="email" value={formData.email}
                                                onChange={handleChange} className="input" required placeholder="you@example.com" />
                                        </div>

                                        <div className="grid md:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="password" className="label">
                                                    <FiLock className="inline mr-1 text-indigo-400" />
                                                    {t('password')} *
                                                </label>
                                                <input id="password" name="password" type="password" value={formData.password}
                                                    onChange={handleChange} className="input" minLength="6" required placeholder="Min 6 characters" />
                                            </div>
                                            <div>
                                                <label htmlFor="confirmPassword" className="label">{t('confirmPassword')} *</label>
                                                <input id="confirmPassword" name="confirmPassword" type="password" value={formData.confirmPassword}
                                                    onChange={handleChange} className="input" required placeholder="Re-enter password" />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Step 3: Additional Details */}
                                {step === 3 && (
                                    <div className="space-y-5 animate-fade-in">
                                        <h3 className="font-bold text-lg flex items-center gap-2 text-slate-800">
                                            <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
                                                <FiGlobe className="text-purple-600" />
                                            </div>
                                            Additional Details
                                        </h3>

                                        {/* Country Selection */}
                                        <div>
                                            <label htmlFor="country" className="label">
                                                <FiMapPin className="inline mr-1 text-indigo-400" />
                                                {t('country')}
                                            </label>
                                            <select id="country" name="country" value={formData.country}
                                                onChange={handleCountryChange} className="input">
                                                {COUNTRIES.map(c => (
                                                    <option key={c.code} value={c.code}>
                                                        {c.flag} {c.name} ({c.dialCode})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        {/* Phone with Country Code */}
                                        <div>
                                            <label htmlFor="phone" className="label">
                                                <FiPhone className="inline mr-1 text-indigo-400" />
                                                {t('phone')}
                                            </label>
                                            <div className="flex gap-2">
                                                <div className="w-28 bg-slate-50 border border-slate-200 rounded-xl px-3 py-3.5 text-sm font-medium text-slate-600 flex items-center gap-1">
                                                    <span>{selectedCountry.flag}</span>
                                                    <span>{selectedCountry.dialCode}</span>
                                                </div>
                                                <input id="phone" name="phone" type="tel" value={formData.phone}
                                                    onChange={handleChange} className="input flex-1" placeholder="9876543210" />
                                            </div>
                                        </div>

                                        {/* Height & Weight */}
                                        <div className="grid grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="height" className="label">{t('height')}</label>
                                                <input id="height" name="height" type="number" value={formData.height}
                                                    onChange={handleChange} className="input" placeholder="170" min="50" max="250" />
                                            </div>
                                            <div>
                                                <label htmlFor="weight" className="label">{t('weight')}</label>
                                                <input id="weight" name="weight" type="number" value={formData.weight}
                                                    onChange={handleChange} className="input" placeholder="70" min="10" max="300" />
                                            </div>
                                        </div>

                                        <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4">
                                            <p className="text-sm text-indigo-700">
                                                💡 These details help doctors assess your BMI and provide better medical insights.
                                                All fields on this page are optional.
                                            </p>
                                        </div>
                                    </div>
                                )}

                                {/* Step 4: Emergency Contact */}
                                {step === 4 && (
                                    <div className="space-y-5 animate-fade-in">
                                        <h3 className="font-bold text-lg flex items-center gap-2 text-slate-800">
                                            <div className="w-8 h-8 bg-red-100 rounded-lg flex items-center justify-center">
                                                <FiPhone className="text-red-600" />
                                            </div>
                                            {t('emergencyContact')}
                                        </h3>

                                        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-2">
                                            <p className="text-sm text-amber-800">
                                                ⚠️ This person will be contacted in case of medical emergencies. Please provide accurate details.
                                            </p>
                                        </div>

                                        <div>
                                            <label htmlFor="emergencyContactName" className="label">{t('contactName')} *</label>
                                            <input id="emergencyContactName" name="emergencyContactName" type="text" value={formData.emergencyContactName}
                                                onChange={handleChange} className="input" required placeholder="Emergency contact name" />
                                        </div>

                                        <div className="grid md:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="emergencyContactRelationship" className="label">{t('relationship')}</label>
                                                <select id="emergencyContactRelationship" name="emergencyContactRelationship"
                                                    value={formData.emergencyContactRelationship} onChange={handleChange} className="input">
                                                    <option value="">Select</option>
                                                    <option value="Spouse">Spouse</option>
                                                    <option value="Parent">Parent</option>
                                                    <option value="Sibling">Sibling</option>
                                                    <option value="Child">Child (Adult)</option>
                                                    <option value="Friend">Friend</option>
                                                    <option value="Other">Other</option>
                                                </select>
                                            </div>
                                            <div>
                                                <label htmlFor="emergencyContactPhone" className="label">{t('phone')} *</label>
                                                <div className="flex gap-2">
                                                    <div className="w-20 bg-slate-50 border border-slate-200 rounded-xl px-2 py-3.5 text-xs font-medium text-slate-600 text-center">
                                                        {selectedCountry.dialCode}
                                                    </div>
                                                    <input id="emergencyContactPhone" name="emergencyContactPhone" type="tel"
                                                        value={formData.emergencyContactPhone} onChange={handleChange}
                                                        className="input flex-1" placeholder="9876543210" required />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Navigation Buttons */}
                                <div className="flex items-center justify-between mt-8 pt-6 border-t border-slate-100">
                                    {step > 1 ? (
                                        <button type="button" onClick={prevStep} className="btn btn-secondary">
                                            <FiChevronLeft /> Back
                                        </button>
                                    ) : (
                                        <div></div>
                                    )}

                                    {step < totalSteps ? (
                                        <button type="button" onClick={nextStep} className="btn btn-primary">
                                            Next <FiChevronRight />
                                        </button>
                                    ) : (
                                        <button type="submit" disabled={loading} className="btn btn-primary disabled:opacity-50">
                                            {loading ? (
                                                <span className="flex items-center gap-2">
                                                    <div className="spinner-sm"></div>
                                                    Creating Pulse ID...
                                                </span>
                                            ) : (
                                                <span className="flex items-center gap-2">
                                                    <FiCheckCircle />
                                                    {t('registerBtn')}
                                                </span>
                                            )}
                                        </button>
                                    )}
                                </div>
                            </form>

                            <div className="mt-6 text-center">
                                <p className="text-slate-500 text-sm">
                                    {t('alreadyHaveAccount')}{' '}
                                    <Link href="/login" className="text-indigo-600 font-semibold hover:text-indigo-700">
                                        {t('signIn')}
                                    </Link>
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
