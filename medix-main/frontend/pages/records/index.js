import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { FiArrowLeft, FiUser, FiUpload, FiFileText, FiImage, FiTrash2, FiEye, FiSearch, FiFilter } from 'react-icons/fi';
import useAuth from '../../lib/useAuth';
import { recordsAPI } from '../../lib/api';
import { useTranslation } from '../../lib/i18n';
import LanguageSelector from '../../components/LanguageSelector';
import ReportViewer from '../../components/ReportViewer';

export default function RecordsList() {
    const { user, loading: authLoading } = useAuth(true);
    const [records, setRecords] = useState([]);
    const [loading, setLoading] = useState(true);
    const [viewingRecord, setViewingRecord] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [deleting, setDeleting] = useState(null);
    const { t } = useTranslation();

    useEffect(() => {
        if (!authLoading && user) {
            loadRecords();
        }
    }, [authLoading, user]);

    const loadRecords = async () => {
        try {
            const res = await recordsAPI.getAll();
            if (res.success) {
                setRecords(res.data);
            }
        } catch (err) {
            console.error('Failed to load records:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('Are you sure you want to delete this record?')) return;
        setDeleting(id);
        try {
            await recordsAPI.delete(id);
            setRecords(records.filter(r => r._id !== id));
        } catch (err) {
            console.error('Delete failed:', err);
        } finally {
            setDeleting(null);
        }
    };

    const filteredRecords = records.filter(record => {
        const matchesSearch = record.fileName?.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = filterType === 'all' || record.documentType === filterType;
        return matchesSearch && matchesType;
    });

    const docTypes = [
        { value: 'all', label: 'All Types' },
        { value: 'lab-report', label: t('labReport') },
        { value: 'prescription', label: t('prescription') },
        { value: 'discharge-summary', label: t('dischargeSummary') },
        { value: 'imaging', label: t('imaging') },
        { value: 'consultation', label: t('consultation') },
        { value: 'other', label: t('otherDoc') },
    ];

    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="spinner"></div>
            </div>
        );
    }

    return (
        <>
            <Head>
                <title>{t('myRecords')} - MEDIX</title>
            </Head>

            {/* Report Viewer Modal */}
            {viewingRecord && (
                <ReportViewer record={viewingRecord} onClose={() => setViewingRecord(null)} />
            )}

            <div className="min-h-screen bg-slate-50">
                {/* Top Nav */}
                <nav className="navbar px-4 sm:px-6">
                    <div className="max-w-6xl mx-auto flex items-center justify-between py-3">
                        <div className="flex items-center gap-3">
                            <Link href="/dashboard" className="btn btn-ghost text-sm">
                                <FiArrowLeft /> {t('back')}
                            </Link>
                            <h1 className="text-lg font-bold text-slate-800">{t('myRecords')}</h1>
                        </div>
                        <div className="flex items-center gap-2">
                            <LanguageSelector compact />
                            <Link href="/records/upload" className="btn btn-primary text-sm">
                                <FiUpload /> {t('upload')}
                            </Link>
                        </div>
                    </div>
                </nav>

                <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
                    {/* Search & Filter Bar */}
                    <div className="flex flex-col sm:flex-row gap-3 mb-6">
                        <div className="relative flex-1">
                            <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                placeholder={`${t('search')} records...`}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="input pl-11"
                            />
                        </div>
                        <div className="flex items-center gap-2">
                            <FiFilter className="text-slate-400" />
                            <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="input w-auto">
                                {docTypes.map(dt => (
                                    <option key={dt.value} value={dt.value}>{dt.label}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* Records Count */}
                    <div className="flex items-center justify-between mb-4">
                        <p className="text-sm text-slate-500">
                            {filteredRecords.length} {filteredRecords.length === 1 ? 'record' : 'records'}
                            {searchTerm && ` matching "${searchTerm}"`}
                        </p>
                    </div>

                    {loading ? (
                        <div className="space-y-4">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="card">
                                    <div className="flex items-center gap-4">
                                        <div className="skeleton w-12 h-12 rounded-xl"></div>
                                        <div className="flex-1">
                                            <div className="skeleton h-5 w-64 mb-2"></div>
                                            <div className="skeleton h-3 w-32"></div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : filteredRecords.length > 0 ? (
                        <div className="space-y-3">
                            {filteredRecords.map((record) => (
                                <div key={record._id} className="card group hover:border-indigo-200">
                                    <div className="flex items-center gap-4">
                                        {/* File Type Icon */}
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${record.fileType === 'pdf' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'
                                            }`}>
                                            {record.fileType === 'pdf' ? <FiFileText size={24} /> : <FiImage size={24} />}
                                        </div>

                                        {/* Record Details */}
                                        <div className="flex-1 min-w-0">
                                            <p className="font-bold text-slate-800 truncate">{record.fileName}</p>
                                            <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                <span className="text-xs text-slate-400">
                                                    {new Date(record.uploadDate).toLocaleDateString('en-IN', {
                                                        day: 'numeric', month: 'short', year: 'numeric'
                                                    })}
                                                </span>
                                                {record.documentType && (
                                                    <span className="badge badge-blue text-[10px]">{record.documentType}</span>
                                                )}
                                                <span className={`badge text-[10px] ${record.status === 'processed' ? 'badge-green' :
                                                        record.status === 'processing' ? 'badge-yellow' :
                                                            record.status === 'failed' ? 'badge-red' : 'badge-purple'
                                                    }`}>
                                                    {record.status === 'processed' ? t('processed') :
                                                        record.status === 'processing' ? t('processing') :
                                                            record.status === 'failed' ? t('failed') : t('pending')}
                                                </span>
                                            </div>
                                            {record.aiProcessed && record.aiAnalysis?.patientExplanation && (
                                                <p className="text-xs text-slate-500 mt-1 line-clamp-1">
                                                    🤖 {record.aiAnalysis.patientExplanation}
                                                </p>
                                            )}
                                        </div>

                                        {/* Actions */}
                                        <div className="flex items-center gap-1 flex-shrink-0">
                                            <button
                                                onClick={() => setViewingRecord(record)}
                                                className="btn btn-ghost text-sm px-3 py-2 text-indigo-600 hover:bg-indigo-50"
                                                title={t('view')}
                                            >
                                                <FiEye size={18} />
                                                <span className="hidden sm:inline">{t('view')}</span>
                                            </button>
                                            <button
                                                onClick={() => handleDelete(record._id)}
                                                disabled={deleting === record._id}
                                                className="btn btn-ghost text-sm px-3 py-2 text-slate-400 hover:text-red-500 hover:bg-red-50"
                                                title={t('delete')}
                                            >
                                                {deleting === record._id ? (
                                                    <div className="spinner-sm"></div>
                                                ) : (
                                                    <FiTrash2 size={16} />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="card text-center py-16">
                            <FiFileText className="text-5xl text-slate-300 mx-auto mb-4" />
                            <h3 className="text-xl font-bold text-slate-700 mb-2">{t('noRecords')}</h3>
                            <p className="text-slate-500 mb-6">Upload your first medical document to get started</p>
                            <Link href="/records/upload" className="btn btn-primary">
                                <FiUpload /> {t('uploadFirstRecord')}
                            </Link>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}
