import { useEffect, useState } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiAlertTriangle, FiPhone, FiActivity, FiUser, FiFileText, FiHeart, FiMapPin, FiCalendar, FiShield, FiAlertCircle } from 'react-icons/fi';
import { profileAPI } from '../../lib/api';
import { useTranslation } from '../../lib/i18n';
import LanguageSelector from '../../components/LanguageSelector';
import HealthGraphs from '../../components/HealthGraphs';

export default function EmergencyAccess() {
    const router = useRouter();
    const { code } = router.query;
    const { t } = useTranslation();
    const [patientData, setPatientData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeTab, setActiveTab] = useState('summary');

    useEffect(() => {
        if (code) {
            fetchPatientData(code);
        }
    }, [code]);

    const fetchPatientData = async (accessCode) => {
        try {
            const res = await profileAPI.accessByCode(accessCode);
            if (res.success) {
                setPatientData(res.data);
            } else {
                setError('Invalid or expired access code');
            }
        } catch (err) {
            console.error('Access failed:', err);
            setError('Unable to access patient data. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center animate-pulse">
                    <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4 pulse-emergency">
                        <FiActivity size={32} />
                    </div>
                    <h2 className="text-xl font-bold text-slate-800">{t('accessingProfile')}</h2>
                    <p className="text-slate-500">{t('decryptingData')}</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
                <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center border-l-4 border-red-500">
                    <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-4">
                        <FiAlertCircle size={32} />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-900 mb-2">{t('accessDenied')}</h2>
                    <p className="text-slate-600 mb-6">{error}</p>
                    <Link href="/hospital/scan" className="btn btn-primary w-full">
                        {t('back')}
                    </Link>
                </div>
            </div>
        );
    }

    if (!patientData) return null;

    const { user, healthSummary, records } = patientData;
    const riskLevel = healthSummary?.riskLevel || 'GREEN';

    return (
        <>
            <Head>
                <title>{t('emergencyAccessTitle')}: {user.name} - MEDIX</title>
                <meta name="robots" content="noindex" />
            </Head>

            <div className="min-h-screen bg-slate-50 relative pb-20">
                {/* Emergency Header - distinct red theme */}
                <header className="bg-gradient-to-r from-red-600 to-rose-700 text-white shadow-lg sticky top-0 z-30">
                    <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="pulse-emergency w-3 h-3 bg-white rounded-full"></div>
                            <h1 className="font-bold text-lg tracking-wide uppercase">{t('emergencyAccessTitle')}</h1>
                        </div>
                        <LanguageSelector compact light />
                    </div>
                </header>

                <div className="max-w-5xl mx-auto px-4 py-6">
                    {/* Patient Identity Card */}
                    <div className="bg-white rounded-2xl shadow-xl overflow-hidden mb-6 border border-slate-200">
                        <div className="p-6 md:p-8 flex flex-col md:flex-row gap-6 items-start md:items-center">
                            <div className="relative">
                                {user.profilePhotoUrl ? (
                                    <img src={user.profilePhotoUrl} alt={user.name}
                                        className="w-24 h-24 md:w-32 md:h-32 rounded-full object-cover border-4 border-white shadow-lg" />
                                ) : (
                                    <div className="w-24 h-24 md:w-32 md:h-32 rounded-full bg-slate-100 flex items-center justify-center border-4 border-white shadow-lg">
                                        <FiUser className="text-4xl text-slate-300" />
                                    </div>
                                )}
                                <div className={`absolute bottom-1 right-1 w-6 h-6 rounded-full border-2 border-white shadow-sm flex items-center justify-center
                                    ${user.bloodGroup ? 'bg-red-500 text-white' : 'bg-slate-300'}`}>
                                    <span className="text-[10px] font-bold">{user.bloodGroup}</span>
                                </div>
                            </div>

                            <div className="flex-1">
                                <h1 className="text-3xl font-bold text-slate-900 mb-1">{user.name}</h1>

                                <div className="flex flex-wrap gap-4 text-sm text-slate-600 mb-4">
                                    <div className="flex items-center gap-1">
                                        <FiCalendar className="text-slate-400" />
                                        <span>{new Date().getFullYear() - new Date(user.dateOfBirth).getFullYear()} {t('years')}</span>
                                        <span>({t(user.gender?.toLowerCase() || 'other')})</span>
                                    </div>
                                    {user.height && user.weight && (
                                        <div className="flex items-center gap-1">
                                            <FiActivity className="text-slate-400" />
                                            <span>{user.height}cm / {user.weight}kg</span>
                                        </div>
                                    )}
                                    {user.phone && (
                                        <div className="flex items-center gap-1">
                                            <FiPhone className="text-slate-400" />
                                            <a href={`tel:${user.countryCode}${user.phone}`} className="hover:text-indigo-600">
                                                {user.countryCode} {user.phone}
                                            </a>
                                        </div>
                                    )}
                                </div>

                                {/* Emergency Contact - Highlighted */}
                                {user.emergencyContact && (
                                    <div className="bg-red-50 border border-red-100 rounded-xl p-3 flex items-center gap-4">
                                        <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center text-red-600 flex-shrink-0">
                                            <FiPhone size={20} />
                                        </div>
                                        <div>
                                            <p className="text-xs text-red-600 font-bold uppercase tracking-wide">{t('emergencyContact')}</p>
                                            <p className="text-slate-900 font-bold">{user.emergencyContact.name} ({user.emergencyContact.relationship})</p>
                                            <a href={`tel:${user.emergencyContact.countryCode}${user.emergencyContact.phone}`}
                                                className="text-red-700 font-mono font-bold hover:underline">
                                                {user.emergencyContact.countryCode} {user.emergencyContact.phone}
                                            </a>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Risk Level Badge */}
                            <div className="text-center md:text-right">
                                <div className={`inline-flex flex-col items-center px-4 py-2 rounded-xl border-2 
                                    ${riskLevel === 'RED' ? 'bg-red-50 border-red-200 text-red-700' :
                                        riskLevel === 'YELLOW' ? 'bg-yellow-50 border-yellow-200 text-yellow-700' :
                                            'bg-green-50 border-green-200 text-green-700'}`}>
                                    <span className="text-xs font-bold uppercase mb-1">{t('riskAssessmentTitle')}</span>
                                    <span className="text-2xl font-black">{riskLevel}</span>
                                </div>
                            </div>
                        </div>

                        {/* Tabs */}
                        <div className="flex border-t border-slate-100">
                            {[
                                { id: 'summary', label: t('clinicalSummary'), icon: FiFileText },
                                { id: 'graphs', label: t('healthTrends'), icon: FiActivity },
                            ].map(tab => (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`flex-1 py-4 text-center text-sm font-bold flex items-center justify-center gap-2 transition-colors
                                        ${activeTab === tab.id
                                            ? 'bg-slate-50 text-indigo-600 border-b-2 border-indigo-600'
                                            : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}
                                >
                                    <tab.icon size={16} />
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Content */}
                    <div className="space-y-6">
                        {activeTab === 'summary' && healthSummary && (
                            <div className="grid md:grid-cols-2 gap-6">
                                {/* AI Summary */}
                                <div className="card md:col-span-2">
                                    <h3 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">
                                        <span className="text-2xl">🤖</span> {t('clinicalSummary')}
                                    </h3>
                                    <div className="bg-slate-50 p-4 rounded-xl text-slate-700 leading-relaxed border border-slate-200 text-sm md:text-base">
                                        {healthSummary.summary || t('noRecordsYet')}
                                    </div>
                                </div>

                                {/* Allergies & Conditions */}
                                <div className="card border-l-4 border-red-500">
                                    <h3 className="text-lg font-bold text-red-700 mb-4 flex items-center gap-2">
                                        <FiAlertTriangle /> {t('criticalAllergies')}
                                    </h3>
                                    <div className="space-y-4">
                                        <div>
                                            <p className="text-xs font-bold text-slate-400 uppercase mb-1">{t('allergies')}</p>
                                            {healthSummary.allergies?.length > 0 ? (
                                                <div className="flex flex-wrap gap-2">
                                                    {healthSummary.allergies.map((a, i) => (
                                                        <span key={i} className="px-3 py-1 bg-red-100 text-red-800 rounded-full text-sm font-bold">
                                                            {a}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-slate-500 text-sm">{t('noAllergies')}</p>
                                            )}
                                        </div>
                                        <div>
                                            <p className="text-xs font-bold text-slate-400 uppercase mb-1">{t('chronicConditions')}</p>
                                            {healthSummary.chronicConditions?.length > 0 ? (
                                                <div className="flex flex-wrap gap-2">
                                                    {healthSummary.chronicConditions.map((c, i) => (
                                                        <span key={i} className="px-3 py-1 bg-amber-100 text-amber-800 rounded-full text-sm font-bold">
                                                            {c}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : (
                                                <p className="text-slate-500 text-sm">{t('noChronicConditions')}</p>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* Current Medications */}
                                <div className="card border-l-4 border-blue-500">
                                    <h3 className="text-lg font-bold text-blue-700 mb-4 flex items-center gap-2">
                                        <span className="text-xl">💊</span> {t('currentMedications')}
                                    </h3>
                                    {healthSummary.currentMedications?.length > 0 ? (
                                        <ul className="space-y-2">
                                            {healthSummary.currentMedications.map((med, i) => (
                                                <li key={i} className="flex items-center gap-2 text-slate-700 bg-blue-50 p-2 rounded-lg text-sm">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                                                    {med}
                                                </li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className="text-slate-500 text-sm">{t('noActiveMedications')}</p>
                                    )}
                                </div>
                            </div>
                        )}

                        {activeTab === 'graphs' && (
                            <HealthGraphs healthSummary={healthSummary} records={records} />
                        )}
                    </div>

                    <div className="mt-8 text-center text-xs text-slate-400 flex items-center justify-center gap-1">
                        <FiShield /> {t('protectedBy')}
                    </div>
                </div>
            </div>
        </>
    );
}
