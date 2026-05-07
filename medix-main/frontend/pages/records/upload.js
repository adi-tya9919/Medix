import { useEffect, useState, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiArrowLeft, FiUpload, FiFile, FiCheckCircle, FiAlertCircle, FiX, FiFileText, FiImage, FiCpu } from 'react-icons/fi';
import useAuth from '../../lib/useAuth';
import { recordsAPI } from '../../lib/api';
import { useTranslation } from '../../lib/i18n';
import LanguageSelector from '../../components/LanguageSelector';

export default function UploadRecord() {
    const { user, loading: authLoading } = useAuth(true);
    const router = useRouter();
    const { t } = useTranslation();
    const [file, setFile] = useState(null);
    const [preview, setPreview] = useState(null);
    const [documentType, setDocumentType] = useState('lab-report');
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(false);
    const [dragOver, setDragOver] = useState(false);
    const fileInputRef = useRef(null);

    useEffect(() => {
        // Initialize notifications
        import('../../lib/pushNotifications').then(mod => {
            mod.initNotifications();
        });
    }, []);

    const handleFileSelect = (selectedFile) => {
        if (!selectedFile) return;

        // Validate file type
        const ext = selectedFile.name.split('.').pop().toLowerCase();
        if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) {
            setError('Only PDF, JPG, and PNG files are supported');
            return;
        }

        // Validate file size (10MB)
        if (selectedFile.size > 10 * 1024 * 1024) {
            setError('File must be less than 10MB');
            return;
        }

        setFile(selectedFile);
        setError('');

        // Generate preview for images
        if (['jpg', 'jpeg', 'png'].includes(ext)) {
            const reader = new FileReader();
            reader.onload = (e) => setPreview(e.target.result);
            reader.readAsDataURL(selectedFile);
        } else {
            setPreview(null);
        }
    };

    const handleInputChange = (e) => {
        handleFileSelect(e.target.files[0]);
    };

    const handleDrop = (e) => {
        e.preventDefault();
        setDragOver(false);
        handleFileSelect(e.dataTransfer.files[0]);
    };

    const handleDragOver = (e) => {
        e.preventDefault();
        setDragOver(true);
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!file) {
            setError('Please select a file');
            return;
        }

        setUploading(true);
        setError('');

        try {
            const formData = new FormData();
            formData.append('medicalDocument', file);
            formData.append('documentType', documentType);

            const res = await recordsAPI.upload(formData);

            if (res.success) {
                setSuccess(true);

                // Send push notification
                import('../../lib/pushNotifications').then(mod => {
                    mod.sendNotification('Document Processed', {
                        body: `Your ${documentType.replace('-', ' ')} has been analyzed successfully.`,
                        icon: '/icons/logo-192.png'
                    });
                });

                setTimeout(() => {
                    router.push('/records');
                }, 2000);
            }
        } catch (err) {
            const errorMessage = typeof err === 'string' ? err : (err.message || 'Upload failed');
            setError(errorMessage);
        } finally {
            setUploading(false);
        }
    };

    const clearFile = () => {
        setFile(null);
        setPreview(null);
        setError('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const isPDF = file?.name?.endsWith('.pdf');
    const fileSize = file ? (file.size / (1024 * 1024)).toFixed(2) : 0;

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
                <title>{t('uploadRecords')} - MEDIX</title>
            </Head>

            <div className="min-h-screen bg-slate-50">
                {/* Top Nav */}
                <nav className="navbar px-4 sm:px-6">
                    <div className="max-w-3xl mx-auto flex items-center justify-between py-3">
                        <div className="flex items-center gap-3">
                            <Link href="/dashboard" className="btn btn-ghost text-sm">
                                <FiArrowLeft /> {t('back')}
                            </Link>
                        </div>
                        <LanguageSelector compact />
                    </div>
                </nav>

                <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
                    {/* Success State */}
                    {success ? (
                        <div className="card text-center py-16 animate-fade-in">
                            <div className="w-20 h-20 mx-auto mb-6 bg-emerald-100 rounded-full flex items-center justify-center">
                                <FiCheckCircle className="text-4xl text-emerald-600" />
                            </div>
                            <h2 className="text-2xl font-bold text-slate-900 mb-2">{t('processed')}</h2>
                            <p className="text-slate-500 mb-4">{t('aiAnalysis')}</p>
                            <div className="flex items-center justify-center gap-2">
                                <div className="spinner-sm"></div>
                                <span className="text-sm text-indigo-600">{t('loading')}</span>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* Header */}
                            <div className="text-center mb-8 animate-fade-in">
                                <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl 
                                    flex items-center justify-center shadow-xl shadow-indigo-500/30">
                                    <FiUpload className="text-2xl text-white" />
                                </div>
                                <h2 className="text-3xl font-extrabold text-slate-900">{t('uploadNewRecord')}</h2>
                                <p className="text-slate-500 mt-2">{t('aiExtractInfo')}</p>
                            </div>

                            {/* Error */}
                            {error && (
                                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 animate-slide-up">
                                    <FiAlertCircle className="text-red-500 mt-0.5 flex-shrink-0" />
                                    <p className="text-sm text-red-700">{error}</p>
                                </div>
                            )}

                            <form onSubmit={handleUpload} className="space-y-6">
                                {/* Drop Zone */}
                                <div
                                    onDrop={handleDrop}
                                    onDragOver={handleDragOver}
                                    onDragLeave={() => setDragOver(false)}
                                    onClick={() => !file && fileInputRef.current?.click()}
                                    className={`relative border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-300
                                        ${dragOver ? 'border-indigo-400 bg-indigo-50 scale-[1.02]' :
                                            file ? 'border-emerald-300 bg-emerald-50/50' :
                                                'border-slate-300 hover:border-indigo-300 hover:bg-indigo-50/30 bg-white'}`}
                                >
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        className="hidden"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        onChange={handleInputChange}
                                    />

                                    {file ? (
                                        <div className="animate-fade-in">
                                            <div className="flex items-center justify-center gap-4">
                                                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${isPDF ? 'bg-red-100 text-red-600' : 'bg-blue-100 text-blue-600'
                                                    }`}>
                                                    {isPDF ? <FiFileText size={32} /> : <FiImage size={32} />}
                                                </div>
                                                <div className="text-left">
                                                    <p className="font-bold text-slate-800 text-lg">{file.name}</p>
                                                    <p className="text-sm text-slate-400">{fileSize} MB • {isPDF ? 'PDF Document' : 'Image'}</p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={(e) => { e.stopPropagation(); clearFile(); }}
                                                    className="btn btn-ghost text-red-400 hover:text-red-600 hover:bg-red-50 ml-2"
                                                >
                                                    <FiX size={20} />
                                                </button>
                                            </div>

                                            {/* Image Preview */}
                                            {preview && (
                                                <div className="mt-6 flex justify-center">
                                                    <img src={preview} alt="Preview" className="max-h-48 rounded-xl shadow-lg border border-slate-200" />
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div>
                                            <div className="w-16 h-16 mx-auto mb-4 bg-indigo-50 rounded-2xl flex items-center justify-center">
                                                <FiUpload className="text-2xl text-indigo-500" />
                                            </div>
                                            <p className="text-lg font-semibold text-slate-700 mb-1">{t('clickToUpload')}</p>
                                            <p className="text-slate-400">{t('dragAndDrop')}</p>
                                            <p className="text-xs text-slate-400 mt-3">{t('fileTypes')}</p>
                                        </div>
                                    )}
                                </div>

                                {/* Document Type */}
                                <div>
                                    <label className="label">{t('documentType')}</label>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                        {[
                                            { value: 'lab-report', label: t('labReport'), icon: '🔬' },
                                            { value: 'prescription', label: t('prescription'), icon: '💊' },
                                            { value: 'discharge-summary', label: t('dischargeSummary'), icon: '🏥' },
                                            { value: 'imaging', label: t('imaging'), icon: '📷' },
                                            { value: 'consultation', label: t('consultation'), icon: '👨‍⚕️' },
                                            { value: 'other', label: t('otherDoc'), icon: '📄' },
                                        ].map(({ value, label, icon }) => (
                                            <button
                                                key={value}
                                                type="button"
                                                onClick={() => setDocumentType(value)}
                                                className={`px-3 py-3 rounded-xl border-2 text-sm font-medium transition-all text-left flex items-center gap-2
                                                    ${documentType === value
                                                        ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                                                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'}`}
                                            >
                                                <span>{icon}</span>
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Upload Button */}
                                <button
                                    type="submit"
                                    disabled={!file || uploading}
                                    className="btn btn-primary w-full py-4 text-lg disabled:opacity-50"
                                >
                                    {uploading ? (
                                        <span className="flex items-center gap-2">
                                            <div className="spinner-sm border-white/30 border-t-white"></div>
                                            {t('uploading')}
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-2">
                                            <FiCpu />
                                            {t('uploadAndAnalyze')}
                                        </span>
                                    )}
                                </button>
                            </form>

                            {/* What happens next */}
                            <div className="card mt-8 bg-gradient-to-r from-indigo-50 to-purple-50 border-indigo-100">
                                <h3 className="font-bold text-slate-800 mb-4">{t('whatHappensNext')}</h3>
                                <div className="space-y-3">
                                    {[
                                        { step: '1', text: t('secureUpload'), icon: '🔒' },
                                        { step: '2', text: t('aiOCR'), icon: '🤖' },
                                        { step: '3', text: t('aiAnalysis'), icon: '📊' },
                                        { step: '4', text: t('riskAssessment'), icon: '⚠️' },
                                        { step: '5', text: t('resultsAppear'), icon: '✅' },
                                    ].map(({ step, text, icon }) => (
                                        <div key={step} className="flex items-center gap-3">
                                            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-sm shadow-sm flex-shrink-0">
                                                {icon}
                                            </div>
                                            <p className="text-sm text-slate-600">{text}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </>
    );
}
