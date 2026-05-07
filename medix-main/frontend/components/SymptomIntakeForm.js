import { useState, useCallback } from 'react';
import { FiUpload, FiEdit3, FiCheck, FiChevronRight, FiChevronLeft, FiX, FiFileText, FiAlertCircle, FiLoader } from 'react-icons/fi';

/**
 * Multi-step Symptom Intake Form
 * Step 1: Free-text symptom description
 * Step 2: Upload PDF medical reports
 * Step 3: Review extracted entities (editable)
 * Submit → triggers RAG pipeline
 */
export default function SymptomIntakeForm({ onSubmit, onCancel, isLoading = false }) {
    const [step, setStep] = useState(1);
    const [symptoms, setSymptoms] = useState('');
    const [files, setFiles] = useState([]);
    const [entities, setEntities] = useState(null);
    const [editingEntity, setEditingEntity] = useState(null);

    const totalSteps = 3;

    const handleFileChange = (e) => {
        const newFiles = Array.from(e.target.files);
        setFiles(prev => [...prev, ...newFiles]);
    };

    const removeFile = (index) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const handleNext = () => {
        if (step === 2 && !entities) {
            // Generate mock entities preview for review
            setEntities({
                medications: [],
                conditions: [],
                labs: {},
                allergies: [],
            });
        }
        setStep(prev => Math.min(prev + 1, totalSteps));
    };

    const handleBack = () => {
        setStep(prev => Math.max(prev - 1, 1));
    };

    const handleSubmit = () => {
        onSubmit({
            symptoms,
            files,
            entities,
        });
    };

    const canProceed = () => {
        if (step === 1) return symptoms.trim().length >= 10;
        if (step === 2) return true; // Files are optional
        if (step === 3) return symptoms.trim().length >= 10;
        return false;
    };

    const addEntityItem = (category, value) => {
        if (!value.trim()) return;
        setEntities(prev => ({
            ...prev,
            [category]: [...(prev[category] || []), value.trim()],
        }));
    };

    const removeEntityItem = (category, index) => {
        setEntities(prev => ({
            ...prev,
            [category]: prev[category].filter((_, i) => i !== index),
        }));
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-fade-in">
                {/* Header */}
                <div className="px-6 py-5 border-b border-slate-100">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-sm">
                                    AI
                                </span>
                                RAG Pre-Diagnosis
                            </h2>
                            <p className="text-sm text-slate-500 mt-1">
                                Evidence-based analysis powered by PubMed citations
                            </p>
                        </div>
                        {onCancel && (
                            <button onClick={onCancel} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                                <FiX size={20} className="text-slate-400" />
                            </button>
                        )}
                    </div>

                    {/* Step Indicator */}
                    <div className="flex items-center gap-2">
                        {[1, 2, 3].map((s) => (
                            <div key={s} className="flex items-center flex-1">
                                <div className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-bold transition-all
                                    ${step >= s
                                        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30'
                                        : 'bg-slate-100 text-slate-400'}`}>
                                    {step > s ? <FiCheck size={16} /> : s}
                                </div>
                                <span className={`ml-2 text-xs font-medium hidden sm:inline ${step >= s ? 'text-indigo-600' : 'text-slate-400'}`}>
                                    {s === 1 ? 'Symptoms' : s === 2 ? 'Upload' : 'Review'}
                                </span>
                                {s < 3 && (
                                    <div className={`flex-1 h-0.5 mx-2 rounded ${step > s ? 'bg-indigo-500' : 'bg-slate-200'}`} />
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6">
                    {/* Step 1: Symptoms */}
                    {step === 1 && (
                        <div className="space-y-4 animate-fade-in">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">
                                    Describe your symptoms in your own words
                                </label>
                                <textarea
                                    id="symptom-input"
                                    value={symptoms}
                                    onChange={(e) => setSymptoms(e.target.value)}
                                    placeholder="Example: I've been feeling very tired for the past 3 weeks. I'm also breathless when climbing stairs and my skin looks paler than usual..."
                                    className="w-full h-40 px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/10 transition-all resize-none text-slate-800 placeholder-slate-400"
                                    autoFocus
                                />
                                <p className="text-xs text-slate-400 mt-2 flex items-center gap-1">
                                    <FiAlertCircle size={12} />
                                    Be as detailed as possible — include duration, severity, and when symptoms occur
                                </p>
                            </div>

                            <div className="bg-indigo-50 rounded-2xl p-4">
                                <h4 className="text-sm font-semibold text-indigo-800 mb-2">💡 Tips for better results:</h4>
                                <ul className="text-xs text-indigo-700 space-y-1.5">
                                    <li>• Mention how long you&apos;ve had the symptoms</li>
                                    <li>• Describe if symptoms are getting better or worse</li>
                                    <li>• Include any triggers you&apos;ve noticed</li>
                                    <li>• Mention current medications if any</li>
                                </ul>
                            </div>
                        </div>
                    )}

                    {/* Step 2: File Upload */}
                    {step === 2 && (
                        <div className="space-y-4 animate-fade-in">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-2">
                                    Upload medical reports (optional)
                                </label>
                                <p className="text-xs text-slate-500 mb-4">
                                    Lab reports, prescriptions, or scans help provide more accurate analysis
                                </p>
                            </div>

                            {/* Drop Zone */}
                            <label
                                htmlFor="file-upload"
                                className="block border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-2xl p-8 text-center cursor-pointer transition-all hover:bg-indigo-50/50 group"
                            >
                                <FiUpload className="mx-auto text-3xl text-slate-400 group-hover:text-indigo-500 transition-colors mb-3" />
                                <p className="text-sm font-medium text-slate-600 group-hover:text-indigo-600">
                                    Click to upload or drag & drop
                                </p>
                                <p className="text-xs text-slate-400 mt-1">PDF, JPG, PNG — Max 10MB per file</p>
                                <input
                                    id="file-upload"
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    multiple
                                    onChange={handleFileChange}
                                    className="hidden"
                                />
                            </label>

                            {/* Uploaded Files List */}
                            {files.length > 0 && (
                                <div className="space-y-2">
                                    <h4 className="text-sm font-semibold text-slate-700">
                                        Uploaded files ({files.length})
                                    </h4>
                                    {files.map((file, index) => (
                                        <div key={index} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                                                ${file.type.includes('pdf') ? 'bg-red-100 text-red-500' : 'bg-blue-100 text-blue-500'}`}>
                                                <FiFileText size={18} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-slate-700 truncate">{file.name}</p>
                                                <p className="text-xs text-slate-400">
                                                    {(file.size / 1024 / 1024).toFixed(2)} MB
                                                </p>
                                            </div>
                                            <button
                                                onClick={() => removeFile(index)}
                                                className="p-1.5 hover:bg-red-100 rounded-lg transition-colors"
                                            >
                                                <FiX size={16} className="text-slate-400 hover:text-red-500" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="bg-amber-50 rounded-2xl p-4">
                                <p className="text-xs text-amber-700 flex items-center gap-2">
                                    <FiAlertCircle className="flex-shrink-0" />
                                    Files are processed locally and cross-referenced with PubMed. No data is stored externally.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Step 3: Review */}
                    {step === 3 && (
                        <div className="space-y-4 animate-fade-in">
                            <div className="bg-slate-50 rounded-2xl p-4">
                                <h4 className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
                                    <FiEdit3 size={14} /> Your Symptoms
                                </h4>
                                <p className="text-sm text-slate-600">{symptoms}</p>
                            </div>

                            {files.length > 0 && (
                                <div className="bg-slate-50 rounded-2xl p-4">
                                    <h4 className="text-sm font-semibold text-slate-700 mb-2">
                                        📎 Attached Files ({files.length})
                                    </h4>
                                    <div className="flex flex-wrap gap-2">
                                        {files.map((file, i) => (
                                            <span key={i} className="text-xs bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600">
                                                {file.name}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Quick Add Entities */}
                            {entities && (
                                <div className="space-y-3">
                                    <h4 className="text-sm font-semibold text-slate-700">
                                        🔬 Add known medical details (optional)
                                    </h4>
                                    <p className="text-xs text-slate-500">
                                        Adding existing conditions, medications, or allergies improves accuracy
                                    </p>

                                    {['conditions', 'medications', 'allergies'].map((category) => (
                                        <EntityEditor
                                            key={category}
                                            category={category}
                                            items={entities[category] || []}
                                            onAdd={(val) => addEntityItem(category, val)}
                                            onRemove={(idx) => removeEntityItem(category, idx)}
                                        />
                                    ))}
                                </div>
                            )}

                            {/* Disclaimer */}
                            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl p-4 border border-indigo-100">
                                <p className="text-xs text-indigo-700 font-medium mb-1">⚕️ Medical Disclaimer</p>
                                <p className="text-xs text-indigo-600">
                                    This AI analysis is for informational purposes only and is NOT a medical diagnosis.
                                    All results are verified against peer-reviewed PubMed sources. Always consult
                                    a qualified healthcare professional.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
                    <button
                        onClick={step === 1 ? onCancel : handleBack}
                        className="flex items-center gap-1 px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                        disabled={isLoading}
                    >
                        {step === 1 ? (
                            <><FiX size={16} /> Cancel</>
                        ) : (
                            <><FiChevronLeft size={16} /> Back</>
                        )}
                    </button>

                    {step < totalSteps ? (
                        <button
                            onClick={handleNext}
                            disabled={!canProceed()}
                            className="flex items-center gap-1 px-6 py-2.5 rounded-xl text-sm font-bold text-white
                                bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700
                                shadow-lg shadow-indigo-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                            Next <FiChevronRight size={16} />
                        </button>
                    ) : (
                        <button
                            onClick={handleSubmit}
                            disabled={!canProceed() || isLoading}
                            className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white
                                bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700
                                shadow-lg shadow-emerald-500/25 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                        >
                            {isLoading ? (
                                <><FiLoader className="animate-spin" size={16} /> Analyzing...</>
                            ) : (
                                <><FiCheck size={16} /> Generate Pre-Diagnosis</>
                            )}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}


/**
 * Inline entity editor for adding/removing items in a category.
 */
function EntityEditor({ category, items, onAdd, onRemove }) {
    const [input, setInput] = useState('');

    const labels = {
        conditions: { title: 'Conditions', placeholder: 'e.g., Diabetes, Hypertension', icon: '🩺' },
        medications: { title: 'Medications', placeholder: 'e.g., Metformin 500mg', icon: '💊' },
        allergies: { title: 'Allergies', placeholder: 'e.g., Penicillin', icon: '⚠️' },
    };

    const config = labels[category] || { title: category, placeholder: 'Add item...', icon: '📋' };

    const handleAdd = (e) => {
        e.preventDefault();
        if (input.trim()) {
            onAdd(input);
            setInput('');
        }
    };

    return (
        <div className="bg-white rounded-xl border border-slate-200 p-3">
            <h5 className="text-xs font-semibold text-slate-600 mb-2">
                {config.icon} {config.title}
            </h5>

            {/* Existing items */}
            {items.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mb-2">
                    {items.map((item, i) => (
                        <span key={i} className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-medium">
                            {item}
                            <button onClick={() => onRemove(i)} className="hover:text-red-500 transition-colors">
                                <FiX size={12} />
                            </button>
                        </span>
                    ))}
                </div>
            )}

            {/* Add new */}
            <form onSubmit={handleAdd} className="flex gap-2">
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={config.placeholder}
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:border-indigo-400 focus:ring-2 focus:ring-indigo-400/20 transition-all"
                />
                <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-indigo-100 text-indigo-600 text-xs font-medium hover:bg-indigo-200 transition-colors"
                >
                    Add
                </button>
            </form>
        </div>
    );
}
