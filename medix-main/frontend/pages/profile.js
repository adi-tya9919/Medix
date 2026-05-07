import { useEffect, useState, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { FiArrowLeft, FiDownload, FiCopy, FiCheck, FiUser, FiEdit, FiCamera, FiKey, FiSave, FiX, FiMapPin, FiPhone, FiHeart } from 'react-icons/fi';
import useAuth from '../lib/useAuth';
import { profileAPI } from '../lib/api';
import { useTranslation, COUNTRIES } from '../lib/i18n';
import LanguageSelector from '../components/LanguageSelector';

export default function Profile() {
    const { user, loading: authLoading } = useAuth(true);
    const [accessLogs, setAccessLogs] = useState([]);
    const [copied, setCopied] = useState(false);
    const [codeCopied, setCodeCopied] = useState(false);
    const [editing, setEditing] = useState(false);
    const [editData, setEditData] = useState({});
    const [saving, setSaving] = useState(false);
    const [profilePhoto, setProfilePhoto] = useState(null);
    const [photoUploading, setPhotoUploading] = useState(false);
    const photoInputRef = useRef(null);
    const { t } = useTranslation();

    useEffect(() => {
        if (!authLoading && user) {
            loadAccessLogs();
            setEditData({
                name: user.name || '',
                phone: user.phone || '',
                countryCode: user.countryCode || '+91',
                country: user.country || 'IN',
                height: user.height || '',
                weight: user.weight || '',
                emergencyContact: user.emergencyContact || {},
            });
        }
    }, [authLoading, user]);

    const loadAccessLogs = async () => {
        try {
            const res = await profileAPI.getAccessLogs();
            if (res.success) {
                setAccessLogs(res.data);
            }
        } catch (err) {
            console.error('Failed to load access logs:', err);
        }
    };

    const copyToClipboard = (text, setter) => {
        navigator.clipboard.writeText(text);
        setter(true);
        setTimeout(() => setter(false), 2000);
    };

    const handlePhotoUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setPhotoUploading(true);
        try {
            const formData = new FormData();
            formData.append('photo', file);
            const res = await profileAPI.uploadPhoto(formData);
            if (res.success) {
                setProfilePhoto(res.data.profilePhotoUrl);
                // Refresh user data
                window.location.reload();
            }
        } catch (err) {
            console.error('Photo upload failed:', err);
        } finally {
            setPhotoUploading(false);
        }
    };

    const handleSaveProfile = async () => {
        setSaving(true);
        try {
            const res = await profileAPI.updateProfile(editData);
            if (res.success) {
                setEditing(false);
                window.location.reload();
            }
        } catch (err) {
            console.error('Profile save error:', err);
        } finally {
            setSaving(false);
        }
    };

    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="spinner"></div>
            </div>
        );
    }

    const selectedCountry = COUNTRIES.find(c => c.code === (user?.country || 'IN')) || COUNTRIES[0];

    return (
        <>
            <Head>
                <title>{t('profile')} - MEDIX</title>
            </Head>

            <div className="min-h-screen bg-slate-50">
                {/* Top Nav */}
                <nav className="navbar px-4 sm:px-6">
                    <div className="max-w-5xl mx-auto flex items-center justify-between py-3">
                        <div className="flex items-center gap-3">
                            <Link href="/dashboard" className="btn btn-ghost text-sm">
                                <FiArrowLeft /> {t('back')}
                            </Link>
                            <h1 className="text-lg font-bold text-slate-800">{t('profile')}</h1>
                        </div>
                        <div className="flex items-center gap-2">
                            <LanguageSelector compact />
                            {!editing ? (
                                <button onClick={() => setEditing(true)} className="btn btn-secondary text-sm px-3 py-2">
                                    <FiEdit size={16} /> {t('edit')}
                                </button>
                            ) : (
                                <div className="flex gap-2">
                                    <button onClick={() => setEditing(false)} className="btn btn-ghost text-sm px-3 py-2">
                                        <FiX /> {t('cancel')}
                                    </button>
                                    <button onClick={handleSaveProfile} disabled={saving} className="btn btn-primary text-sm px-3 py-2">
                                        {saving ? <div className="spinner-sm"></div> : <FiSave />}
                                        {t('save')}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </nav>

                <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
                    <div className="grid lg:grid-cols-3 gap-6">
                        {/* Left: Profile Card */}
                        <div className="space-y-6">
                            {/* Photo & Identity Card */}
                            <div className="card text-center">
                                <div className="relative inline-block mx-auto mb-4">
                                    <div className="photo-upload mx-auto group" onClick={() => photoInputRef.current?.click()}>
                                        {user?.profilePhotoUrl ? (
                                            <img src={user.profilePhotoUrl} alt={user.name} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full bg-gradient-to-br from-indigo-100 to-purple-100 flex items-center justify-center">
                                                <FiUser className="text-4xl text-indigo-400" />
                                            </div>
                                        )}
                                        <div className="photo-upload-overlay">
                                            {photoUploading ? (
                                                <div className="spinner-sm border-white/30 border-t-white"></div>
                                            ) : (
                                                <FiCamera className="text-2xl" />
                                            )}
                                        </div>
                                    </div>
                                    <input ref={photoInputRef} type="file" className="hidden" accept=".jpg,.jpeg,.png,.webp"
                                        onChange={handlePhotoUpload} />
                                </div>

                                <h2 className="text-xl font-bold text-slate-900">{user?.name}</h2>
                                <p className="text-sm text-slate-500 mb-4">{user?.email}</p>

                                <div className="bg-slate-50 rounded-xl p-3 mb-3">
                                    <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Pulse ID</p>
                                    <div className="flex items-center justify-center gap-2 mt-1">
                                        <p className="font-mono text-lg font-bold text-indigo-700">{user?.pulseId}</p>
                                        <button onClick={() => copyToClipboard(user?.pulseId, setCopied)}
                                            className="text-slate-400 hover:text-indigo-600 transition-colors">
                                            {copied ? <FiCheck className="text-emerald-500" /> : <FiCopy />}
                                        </button>
                                    </div>
                                </div>

                                {/* QR Code */}
                                {user?.qrCodeUrl && (
                                    <div className="mb-3">
                                        <div className="inline-block bg-white p-3 rounded-2xl border-2 border-slate-100 animate-glow">
                                            <img src={user.qrCodeUrl} alt="QR" className="w-36 h-36" />
                                        </div>
                                        <div className="flex items-center justify-center gap-2 mt-2">
                                            <span className="badge badge-green text-xs">✓ {t('noExpiry')}</span>
                                        </div>
                                        <a href={user.qrCodeUrl} download={`medix-qr-${user.pulseId}.png`}
                                            className="btn btn-secondary text-xs mt-3">
                                            <FiDownload /> {t('downloadQR')}
                                        </a>
                                    </div>
                                )}
                            </div>

                            {/* Access Code */}
                            <div className="card">
                                <h3 className="text-sm font-bold flex items-center gap-2 text-slate-700 mb-3">
                                    <FiKey className="text-amber-500" /> {t('accessCode')}
                                </h3>
                                <div className="access-code-box">
                                    <p className="access-code-text">{user?.accessCode || '------'}</p>
                                    <span className="badge badge-green text-xs mb-3">✓ {t('noExpiry')}</span>
                                    <p className="text-xs text-slate-500 mb-3">{t('shareCode')}</p>
                                    <button onClick={() => copyToClipboard(user?.accessCode, setCodeCopied)}
                                        className="btn btn-primary text-sm w-full">
                                        {codeCopied ? <><FiCheck /> {t('copied')}</> : <><FiCopy /> {t('copyCode')}</>}
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Right: Details */}
                        <div className="lg:col-span-2 space-y-6">
                            {/* Personal Information */}
                            <div className="card">
                                <div className="card-header">
                                    <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                                        <FiUser className="text-indigo-500" /> {t('personalInfo')}
                                    </h3>
                                </div>

                                <div className="grid sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="label">{t('fullName')}</label>
                                        {editing ? (
                                            <input value={editData.name} onChange={e => setEditData({ ...editData, name: e.target.value })}
                                                className="input" />
                                        ) : (
                                            <p className="text-slate-800 font-medium">{user?.name}</p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="label">{t('email')}</label>
                                        <p className="text-slate-800 font-medium">{user?.email}</p>
                                    </div>
                                    <div>
                                        <label className="label">{t('dateOfBirth')}</label>
                                        <p className="text-slate-800 font-medium">
                                            {user?.dateOfBirth ? new Date(user.dateOfBirth).toLocaleDateString('en-IN', {
                                                day: 'numeric', month: 'long', year: 'numeric'
                                            }) : '-'}
                                        </p>
                                    </div>
                                    <div>
                                        <label className="label">{t('gender')}</label>
                                        <p className="text-slate-800 font-medium">{user?.gender}</p>
                                    </div>
                                    <div>
                                        <label className="label">{t('bloodGroup')}</label>
                                        <span className="badge badge-red font-bold">{user?.bloodGroup}</span>
                                    </div>
                                    <div>
                                        <label className="label">
                                            <FiMapPin className="inline mr-1 text-indigo-400" />
                                            {t('country')}
                                        </label>
                                        {editing ? (
                                            <select value={editData.country} onChange={e => {
                                                const c = COUNTRIES.find(c => c.code === e.target.value);
                                                setEditData({ ...editData, country: c.code, countryCode: c.dialCode });
                                            }} className="input">
                                                {COUNTRIES.map(c => (
                                                    <option key={c.code} value={c.code}>{c.flag} {c.name}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <p className="text-slate-800 font-medium">{selectedCountry.flag} {selectedCountry.name}</p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="label">
                                            <FiPhone className="inline mr-1 text-indigo-400" />
                                            {t('phone')}
                                        </label>
                                        {editing ? (
                                            <div className="flex gap-2">
                                                <span className="bg-slate-50 border border-slate-200 rounded-xl px-2 py-3 text-xs font-medium text-slate-600">
                                                    {editData.countryCode}
                                                </span>
                                                <input value={editData.phone} onChange={e => setEditData({ ...editData, phone: e.target.value })}
                                                    className="input flex-1" placeholder="Phone number" />
                                            </div>
                                        ) : (
                                            <p className="text-slate-800 font-medium">
                                                {user?.phone ? `${user.countryCode || '+91'} ${user.phone}` : '-'}
                                            </p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="label">{t('height')}</label>
                                        {editing ? (
                                            <input type="number" value={editData.height} onChange={e => setEditData({ ...editData, height: e.target.value })}
                                                className="input" placeholder="cm" />
                                        ) : (
                                            <p className="text-slate-800 font-medium">{user?.height ? `${user.height} cm` : '-'}</p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="label">{t('weight')}</label>
                                        {editing ? (
                                            <input type="number" value={editData.weight} onChange={e => setEditData({ ...editData, weight: e.target.value })}
                                                className="input" placeholder="kg" />
                                        ) : (
                                            <p className="text-slate-800 font-medium">{user?.weight ? `${user.weight} kg` : '-'}</p>
                                        )}
                                    </div>
                                    {user?.height && user?.weight && (
                                        <div>
                                            <label className="label">BMI</label>
                                            <p className="text-slate-800 font-bold">
                                                {(user.weight / ((user.height / 100) ** 2)).toFixed(1)}
                                                <span className="text-xs font-normal text-slate-400 ml-2">
                                                    ({(user.weight / ((user.height / 100) ** 2)) < 18.5 ? 'Underweight' :
                                                        (user.weight / ((user.height / 100) ** 2)) < 25 ? 'Normal' :
                                                            (user.weight / ((user.height / 100) ** 2)) < 30 ? 'Overweight' : 'Obese'})
                                                </span>
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Emergency Contact */}
                            <div className="card">
                                <div className="card-header">
                                    <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                                        <FiHeart className="text-red-500" /> {t('emergencyContact')}
                                    </h3>
                                </div>
                                <div className="grid sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="label">{t('contactName')}</label>
                                        <p className="text-slate-800 font-medium">{user?.emergencyContact?.name || '-'}</p>
                                    </div>
                                    <div>
                                        <label className="label">{t('relationship')}</label>
                                        <p className="text-slate-800 font-medium">{user?.emergencyContact?.relationship || '-'}</p>
                                    </div>
                                    <div>
                                        <label className="label">{t('phone')}</label>
                                        <p className="text-slate-800 font-medium">
                                            {user?.emergencyContact?.phone
                                                ? `${user.emergencyContact.countryCode || '+91'} ${user.emergencyContact.phone}`
                                                : '-'}
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {/* Access Logs */}
                            <div className="card">
                                <div className="card-header">
                                    <h3 className="text-lg font-bold text-slate-800">{t('recentAccessLog')}</h3>
                                    <p className="text-sm text-slate-400">{t('trackAccess')}</p>
                                </div>

                                {accessLogs.length > 0 ? (
                                    <div className="space-y-2">
                                        {accessLogs.slice(0, 10).map((log, i) => (
                                            <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                                                <div>
                                                    <p className="text-sm font-medium text-slate-700">{log.accessedBy || 'Unknown'}</p>
                                                    <p className="text-xs text-slate-400">{log.purpose || 'Medical access'}</p>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-xs text-slate-400">
                                                        {new Date(log.timestamp).toLocaleDateString('en-IN', {
                                                            day: 'numeric', month: 'short', year: 'numeric',
                                                            hour: '2-digit', minute: '2-digit'
                                                        })}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-center text-slate-400 py-6">{t('noAccessLogs')}</p>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
