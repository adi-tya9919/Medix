import { useState, useEffect } from 'react';
import { FiX, FiDownload, FiMaximize2, FiMinimize2, FiFileText, FiImage } from 'react-icons/fi';

export default function ReportViewer({ record, onClose }) {
    const [fullscreen, setFullscreen] = useState(false);

    useEffect(() => {
        const handleEscape = (e) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleEscape);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', handleEscape);
            document.body.style.overflow = 'unset';
        };
    }, [onClose]);

    if (!record) return null;

    const isPDF = record.fileType === 'pdf';
    const isImage = record.fileType === 'image';
    const fileUrl = record.fileUrl;

    return (
        <div className="report-viewer-overlay" onClick={onClose}>
            <div
                className={`report-viewer-content ${fullscreen ? 'max-w-none w-full h-full rounded-none' : ''}`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isPDF ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                            {isPDF ? <FiFileText size={20} /> : <FiImage size={20} />}
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-800 text-lg">{record.fileName}</h3>
                            <div className="flex items-center gap-2 text-sm text-slate-500">
                                <span className="badge badge-blue text-xs">{record.documentType || 'Document'}</span>
                                <span>•</span>
                                <span>{new Date(record.uploadDate).toLocaleDateString('en-IN', {
                                    day: 'numeric', month: 'short', year: 'numeric'
                                })}</span>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {fileUrl && (
                            <a
                                href={fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={record.fileName}
                                className="btn btn-secondary text-sm px-3 py-2"
                            >
                                <FiDownload size={16} />
                                <span className="hidden sm:inline">Download</span>
                            </a>
                        )}
                        <button
                            onClick={() => setFullscreen(!fullscreen)}
                            className="btn btn-ghost text-sm px-3 py-2"
                        >
                            {fullscreen ? <FiMinimize2 size={16} /> : <FiMaximize2 size={16} />}
                        </button>
                        <button
                            onClick={onClose}
                            className="btn btn-ghost text-sm px-3 py-2 text-red-500 hover:bg-red-50"
                        >
                            <FiX size={18} />
                        </button>
                    </div>
                </div>

                {/* Viewer Content */}
                <div className="flex-1 overflow-auto bg-slate-100 p-4 flex flex-col">
                    {isPDF && fileUrl ? (
                        <div className="pdf-viewer w-full h-full min-h-[70vh] flex flex-col">
                            <iframe
                                src={`https://docs.google.com/viewer?url=${encodeURIComponent(fileUrl)}&embedded=true`}
                                className="w-full flex-1 min-h-[70vh] rounded-xl bg-white shadow-sm border"
                                title={record.fileName}
                                loading="lazy"
                            />
                            <div className="mt-4 flex justify-center pb-2">
                                <a
                                    href={fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-indigo-600 hover:text-indigo-800 text-sm font-medium flex items-center gap-1"
                                >
                                    <FiMaximize2 size={14} /> Open in new window if viewer doesn't load
                                </a>
                            </div>
                        </div>
                    ) : isImage && fileUrl ? (
                        <div className="flex items-center justify-center min-h-[60vh]">
                            <img
                                src={fileUrl}
                                alt={record.fileName}
                                className="max-w-full max-h-[75vh] rounded-xl shadow-lg object-contain"
                            />
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center min-h-[40vh] text-slate-500">
                            <FiFileText className="text-6xl mb-4 text-slate-300" />
                            <p className="text-lg font-medium">Preview not available</p>
                            <p className="text-sm mt-1">Click download to view this file</p>
                            {fileUrl && (
                                <a
                                    href={fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="btn btn-primary mt-4"
                                >
                                    <FiDownload /> Open File
                                </a>
                            )}
                        </div>
                    )}
                </div>

                {/* AI Analysis Footer */}
                {record.aiProcessed && record.aiAnalysis && (
                    <div className="px-6 py-4 border-t border-slate-100 bg-gradient-to-r from-indigo-50 to-purple-50">
                        <h4 className="font-bold text-sm text-indigo-700 mb-2">🤖 AI Analysis Summary</h4>
                        <p className="text-sm text-slate-600 line-clamp-2">
                            {record.aiAnalysis.patientExplanation || 'Analysis completed.'}
                        </p>
                        {record.aiAnalysis.riskLevel && (
                            <span className={`badge mt-2 ${record.aiAnalysis.riskLevel === 'RED' ? 'badge-red' :
                                record.aiAnalysis.riskLevel === 'YELLOW' ? 'badge-yellow' : 'badge-green'
                                }`}>
                                {record.aiAnalysis.riskLevel} RISK
                            </span>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
