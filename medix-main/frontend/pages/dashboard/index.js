import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiUpload, FiUser, FiLogOut, FiAlertCircle, FiActivity, FiFileText, FiDownload, FiCamera, FiCopy, FiCheck, FiKey, FiEye, FiBarChart2 } from 'react-icons/fi';
import useAuth from '../../lib/useAuth';
import { profileAPI, recordsAPI } from '../../lib/api';
import { useTranslation } from '../../lib/i18n';
import LanguageSelector from '../../components/LanguageSelector';
import HealthGraphs from '../../components/HealthGraphs';
import ReportViewer from '../../components/ReportViewer';

export default function Dashboard() {
    const { user, loading: authLoading, logout } = useAuth(true);
    const [healthSummary, setHealthSummary] = useState(null);
    const [records, setRecords] = useState([]);
    const [qrCode, setQrCode] = useState(null);
    const [loading, setLoading] = useState(true);
    const [codeCopied, setCodeCopied] = useState(false);
    const [viewingRecord, setViewingRecord] = useState(null);
    const [activeTab, setActiveTab] = useState('overview');
    const router = useRouter();
    const { t } = useTranslation();

    useEffect(() => {
        if (!authLoading && user) {
            loadDashboardData();
        }
    }, [authLoading, user]);

    const loadDashboardData = async () => {
        try {
            const [profileRes, recordsRes, summaryRes] = await Promise.allSettled([
                profileAPI.getProfile(),
                recordsAPI.getAll(),
                profileAPI.getHealthSummary(),
            ]);

            if (profileRes.status === 'fulfilled' && profileRes.value.success) {
                setQrCode(profileRes.value.data.qrCodeUrl);
            }
            if (recordsRes.status === 'fulfilled' && recordsRes.value.success) {
                setRecords(recordsRes.value.data);
            }
            if (summaryRes.status === 'fulfilled' && summaryRes.value.success) {
                setHealthSummary(summaryRes.value.data);
            }
        } catch (err) {
            console.error('Dashboard load error:', err);
        } finally {
            setLoading(false);
        }
    };

    const copyAccessCode = () => {
        if (user?.accessCode) {
            navigator.clipboard.writeText(user.accessCode);
            setCodeCopied(true);
            setTimeout(() => setCodeCopied(false), 2000);
        }
    };

    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center">
                    <div className="spinner mx-auto mb-4"></div>
                    <p className="text-slate-500">{t('loading')}</p>
                </div>
            </div>
        );
    }

    const riskLevel = healthSummary?.riskLevel || 'GREEN';
    const riskClassName = riskLevel === 'RED' ? 'risk-red' : riskLevel === 'YELLOW' ? 'risk-yellow' : 'risk-green';
    const riskText = riskLevel === 'RED' ? t('highRisk') : riskLevel === 'YELLOW' ? t('moderateRisk') : t('lowRisk');
    const recordCount = records?.length || 0;
    const recentRecords = records?.slice(0, 5) || [];

    return (
        <>
            <Head>
                <title>{t('dashboard')} - MEDIX</title>
                <meta name="description" content="Your MEDIX Dashboard" />
            </Head>

            {/* Report Viewer Modal */}
            {viewingRecord && (
                <ReportViewer record={viewingRecord} onClose={() => setViewingRecord(null)} />
            )}

            <div className="min-h-screen bg-slate-50">
                {/* Top Navbar */}
                <nav className="navbar px-4 sm:px-6">
                    <div className="max-w-7xl mx-auto flex items-center justify-between py-3">
                        <div className="flex items-center gap-3">
                            <h1 className="text-xl font-bold gradient-text">MEDIX</h1>
                            <div className="hidden sm:flex items-center gap-1 ml-4">
                                {[
                                    { key: 'overview', label: t('dashboard'), icon: FiActivity },
                                    { key: 'graphs', label: t('healthOverview'), icon: FiBarChart2 },
                                ].map(({ key, label, icon: Icon }) => (
                                    <button
                                        key={key}
                                        onClick={() => setActiveTab(key)}
                                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5
                                            ${activeTab === key
                                                ? 'bg-indigo-50 text-indigo-700'
                                                : 'text-slate-500 hover:text-slate-700 hover:bg-slate-100'}`}
                                    >
                                        <Icon size={16} /> {label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            <LanguageSelector compact />
                            <Link href="/profile" className="btn btn-ghost text-sm px-3 py-2">
                                {user?.profilePhotoUrl ? (
                                    <img src={user.profilePhotoUrl} alt="" className="w-7 h-7 rounded-full object-cover" />
                                ) : (
                                    <FiUser size={18} />
                                )}
                                <span className="hidden sm:inline">{user?.name?.split(' ')[0]}</span>
                            </Link>
                            <button onClick={logout} className="btn btn-ghost text-sm px-3 py-2 text-slate-400 hover:text-red-500">
                                <FiLogOut size={18} />
                            </button>
                        </div>
                    </div>
                </nav>

                <div className="container-page py-6">
                    {/* Welcome Header */}
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8">
                        <div className="animate-fade-in">
                            <h2 className="text-3xl font-extrabold text-slate-900">
                                {t('welcome')}, <span className="gradient-text">{user?.name?.split(' ')[0]}</span>
                            </h2>
                            <p className="text-slate-500 mt-1 flex items-center gap-2">
                                <span className="font-mono bg-slate-100 px-2 py-0.5 rounded text-xs">{user?.pulseId}</span>
                                {user?.country && <span>🇮🇳</span>}
                            </p>
                        </div>
                        <Link href="/records/upload" className="btn btn-primary mt-4 sm:mt-0">
                            <FiUpload /> {t('uploadRecords')}
                        </Link>
                    </div>

                    {/* Mobile Tab Switcher */}
                    <div className="sm:hidden flex gap-2 mb-6">
                        {[
                            { key: 'overview', label: t('dashboard') },
                            { key: 'graphs', label: t('healthOverview') },
                        ].map(({ key, label }) => (
                            <button
                                key={key}
                                onClick={() => setActiveTab(key)}
                                className={`px-4 py-2 rounded-xl text-sm font-medium flex-1 transition-all
                                    ${activeTab === key
                                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                                        : 'bg-white text-slate-600 border border-slate-200'}`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {/* Overview Tab */}
                    {activeTab === 'overview' && (
                        <div className="animate-fade-in space-y-6">
                            {/* Quick Actions */}
                            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
                                {/* RAG Pre-Diagnosis — Highlighted Card */}
                                <Link href="/prediagnosis" className="card group cursor-pointer hover:border-pink-200 sm:col-span-2 lg:col-span-1 relative overflow-hidden">
                                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-purple-500/5 to-pink-500/5 group-hover:from-indigo-500/10 group-hover:via-purple-500/10 group-hover:to-pink-500/10 transition-colors"></div>
                                    <div className="flex items-center gap-4 relative">
                                        <div className="stat-icon bg-gradient-to-br from-indigo-500 to-purple-600 text-white group-hover:scale-110 transition-transform shadow-lg shadow-indigo-500/20">
                                            <FiActivity />
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-800">Pre-Diagnosis</p>
                                            <p className="text-xs text-slate-400">RAG + PubMed AI</p>
                                        </div>
                                    </div>
                                </Link>

                                <Link href="/records/upload" className="card group cursor-pointer hover:border-indigo-200">
                                    <div className="flex items-center gap-4">
                                        <div className="stat-icon bg-indigo-50 text-indigo-600 group-hover:bg-indigo-100 transition-colors">
                                            <FiUpload />
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-800">{t('uploadRecords')}</p>
                                            <p className="text-xs text-slate-400">{t('addMedicalDocs')}</p>
                                        </div>
                                    </div>
                                </Link>

                                <Link href="/profile" className="card group cursor-pointer hover:border-purple-200">
                                    <div className="flex items-center gap-4">
                                        <div className="stat-icon bg-purple-50 text-purple-600 group-hover:bg-purple-100 transition-colors">
                                            <FiUser />
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-800">{t('viewQRCode')}</p>
                                            <p className="text-xs text-slate-400">{t('emergencyAccess')}</p>
                                        </div>
                                    </div>
                                </Link>

                                <Link href="/records" className="card group cursor-pointer hover:border-emerald-200">
                                    <div className="flex items-center gap-4">
                                        <div className="stat-icon bg-emerald-50 text-emerald-600 group-hover:bg-emerald-100 transition-colors">
                                            <FiFileText />
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-800">{t('myRecords')}</p>
                                            <p className="text-xs text-slate-400">{recordCount} {t('records')}</p>
                                        </div>
                                    </div>
                                </Link>

                                <Link href="/hospital/scan" className="card group cursor-pointer hover:border-amber-200">
                                    <div className="flex items-center gap-4">
                                        <div className="stat-icon bg-amber-50 text-amber-600 group-hover:bg-amber-100 transition-colors">
                                            <FiCamera />
                                        </div>
                                        <div>
                                            <p className="font-bold text-slate-800">{t('scanQRCode')}</p>
                                            <p className="text-xs text-slate-400">{t('accessEmergencyInfo')}</p>
                                        </div>
                                    </div>
                                </Link>
                            </div>

                            {/* Main Content Grid */}
                            <div className="grid lg:grid-cols-3 gap-6">
                                {/* Left Column: AI Summary + Timeline */}
                                <div className="lg:col-span-2 space-y-6">
                                    {/* AI Health Summary */}
                                    <div className="card">
                                        <div className="card-header flex items-center justify-between">
                                            <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                                                <FiActivity className="text-indigo-500" />
                                                {t('aiHealthSummary')}
                                            </h3>
                                            <div className={`badge ${riskLevel === 'RED' ? 'badge-red' :
                                                    riskLevel === 'YELLOW' ? 'badge-yellow' : 'badge-green'
                                                }`}>
                                                {riskLevel}
                                            </div>
                                        </div>

                                        {healthSummary ? (
                                            <div className="space-y-4">
                                                <div className="flex items-center gap-6">
                                                    <div className={`risk-indicator ${riskClassName} flex-shrink-0`}>
                                                        {riskLevel}
                                                    </div>
                                                    <div>
                                                        <p className="text-slate-600 leading-relaxed text-sm mb-3">
                                                            {healthSummary.summary}
                                                        </p>
                                                        <p className="text-xs text-slate-400">{riskText}</p>
                                                    </div>
                                                </div>

                                                {/* Quick Stats */}
                                                <div className="grid grid-cols-4 gap-3">
                                                    <div className="text-center bg-slate-50 rounded-xl p-3">
                                                        <p className="text-xl font-bold text-slate-800">{healthSummary.totalRecords}</p>
                                                        <p className="text-xs text-slate-500">{t('records')}</p>
                                                    </div>
                                                    <div className="text-center bg-slate-50 rounded-xl p-3">
                                                        <p className="text-xl font-bold text-red-600">{healthSummary.allergies?.length || 0}</p>
                                                        <p className="text-xs text-slate-500">Allergies</p>
                                                    </div>
                                                    <div className="text-center bg-slate-50 rounded-xl p-3">
                                                        <p className="text-xl font-bold text-amber-600">{healthSummary.chronicConditions?.length || 0}</p>
                                                        <p className="text-xs text-slate-500">Conditions</p>
                                                    </div>
                                                    <div className="text-center bg-slate-50 rounded-xl p-3">
                                                        <p className="text-xl font-bold text-blue-600">{healthSummary.currentMedications?.length || 0}</p>
                                                        <p className="text-xs text-slate-500">Medications</p>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : loading ? (
                                            <div className="space-y-3">
                                                <div className="skeleton h-6 w-full"></div>
                                                <div className="skeleton h-6 w-3/4"></div>
                                                <div className="skeleton h-4 w-1/2"></div>
                                            </div>
                                        ) : (
                                            <div className="text-center py-8">
                                                <FiFileText className="text-4xl text-slate-300 mx-auto mb-3" />
                                                <p className="text-slate-500 mb-4">{t('noRecordsYet')}</p>
                                                <Link href="/records/upload" className="btn btn-primary text-sm">
                                                    <FiUpload /> {t('uploadFirstRecord')}
                                                </Link>
                                            </div>
                                        )}
                                    </div>

                                    {/* Recent Records Timeline */}
                                    <div className="card">
                                        <div className="card-header flex items-center justify-between">
                                            <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                                                <FiFileText className="text-purple-500" />
                                                {t('medicalTimeline')}
                                            </h3>
                                            <Link href="/records" className="text-sm text-indigo-600 hover:text-indigo-700 font-medium">
                                                {t('viewAllRecords')} →
                                            </Link>
                                        </div>

                                        {recentRecords.length > 0 ? (
                                            <div className="space-y-3">
                                                {recentRecords.map((record, index) => (
                                                    <div key={record._id || index}
                                                        className="flex items-center gap-4 p-3 rounded-xl hover:bg-slate-50 transition-colors group">
                                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                                                            ${record.fileType === 'pdf' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                                                            {record.fileType === 'pdf' ? <FiFileText /> : <FiCamera />}
                                                        </div>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="font-medium text-slate-800 text-sm truncate">{record.fileName}</p>
                                                            <div className="flex items-center gap-2 mt-0.5">
                                                                <span className="text-xs text-slate-400">
                                                                    {new Date(record.uploadDate).toLocaleDateString('en-IN', {
                                                                        day: 'numeric', month: 'short', year: 'numeric'
                                                                    })}
                                                                </span>
                                                                <span className={`badge text-[10px] ${record.status === 'processed' ? 'badge-green' :
                                                                        record.status === 'processing' ? 'badge-yellow' :
                                                                            record.status === 'failed' ? 'badge-red' : 'badge-blue'
                                                                    }`}>
                                                                    {record.status || 'pending'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <button
                                                            onClick={() => setViewingRecord(record)}
                                                            className="btn btn-ghost text-xs px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                        >
                                                            <FiEye /> {t('view')}
                                                        </button>
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="text-center py-6 text-slate-400">
                                                <p>{t('noRecords')}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Right Column: QR & Access Code */}
                                <div className="space-y-6">
                                    {/* QR Code Card */}
                                    <div className="card">
                                        <div className="card-header">
                                            <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                                                <FiCamera className="text-indigo-500" />
                                                {t('emergencyQRCode')}
                                            </h3>
                                        </div>

                                        <div className="text-center">
                                            {qrCode ? (
                                                <>
                                                    <div className="bg-white p-4 rounded-2xl border-2 border-slate-100 inline-block mb-4 animate-glow">
                                                        <img src={qrCode} alt="QR Code" className="w-48 h-48" />
                                                    </div>
                                                    <div className="flex items-center justify-center gap-2 mb-3">
                                                        <span className="badge badge-green">
                                                            ✓ {t('noExpiry')}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-slate-400 mb-3">{t('scanForAccess')}</p>
                                                    <a
                                                        href={qrCode}
                                                        download={`medix-qr-${user?.pulseId}.png`}
                                                        className="btn btn-secondary text-sm w-full"
                                                    >
                                                        <FiDownload /> {t('downloadQR')}
                                                    </a>
                                                </>
                                            ) : (
                                                <div className="skeleton w-48 h-48 mx-auto rounded-2xl mb-4"></div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Access Code Card */}
                                    <div className="card">
                                        <div className="card-header">
                                            <h3 className="text-lg font-bold flex items-center gap-2 text-slate-800">
                                                <FiKey className="text-amber-500" />
                                                {t('accessCode')}
                                            </h3>
                                        </div>

                                        <div className="access-code-box">
                                            <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Your Access Code</p>
                                            <p className="access-code-text">{user?.accessCode || '------'}</p>
                                            <div className="flex items-center justify-center gap-2 mb-3">
                                                <span className="badge badge-green text-xs">
                                                    ✓ {t('noExpiry')}
                                                </span>
                                            </div>
                                            <p className="text-xs text-slate-500 mb-4">{t('shareCode')}</p>
                                            <button onClick={copyAccessCode} className="btn btn-primary text-sm w-full">
                                                {codeCopied ? (
                                                    <><FiCheck /> {t('copied')}</>
                                                ) : (
                                                    <><FiCopy /> {t('copyCode')}</>
                                                )}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Quick Health Info */}
                                    {user && (
                                        <div className="card">
                                            <div className="card-header">
                                                <h3 className="text-sm font-bold text-slate-600">Quick Info</h3>
                                            </div>
                                            <div className="space-y-3 text-sm">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-slate-500">{t('bloodGroup')}</span>
                                                    <span className="badge badge-red font-bold">{user.bloodGroup}</span>
                                                </div>
                                                {user.height && (
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-slate-500">{t('height')}</span>
                                                        <span className="font-semibold text-slate-700">{user.height} cm</span>
                                                    </div>
                                                )}
                                                {user.weight && (
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-slate-500">{t('weight')}</span>
                                                        <span className="font-semibold text-slate-700">{user.weight} kg</span>
                                                    </div>
                                                )}
                                                {user.height && user.weight && (
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-slate-500">BMI</span>
                                                        <span className="font-semibold text-slate-700">
                                                            {(user.weight / ((user.height / 100) ** 2)).toFixed(1)}
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="flex items-center justify-between">
                                                    <span className="text-slate-500">{t('gender')}</span>
                                                    <span className="font-semibold text-slate-700">{user.gender}</span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Graphs Tab */}
                    {activeTab === 'graphs' && (
                        <div className="animate-fade-in">
                            <HealthGraphs healthSummary={healthSummary} records={records} />
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
