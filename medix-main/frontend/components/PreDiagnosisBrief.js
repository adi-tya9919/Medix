import { useState } from 'react';
import { FiShield, FiAlertTriangle, FiCheckCircle, FiHelpCircle, FiClipboard, FiCheck, FiChevronDown, FiChevronUp, FiExternalLink, FiActivity } from 'react-icons/fi';

/**
 * PreDiagnosisBrief — Doctor-facing output panel
 * Shows the complete RAG pre-diagnosis results with:
 * - Summary, possible conditions, red flags
 * - Doctor questions, per-claim confidence badges
 * - Citation list, disclaimer banner
 */
export default function PreDiagnosisBrief({ data, onClose }) {
    const [expandedSection, setExpandedSection] = useState(null);
    const [copiedQuestions, setCopiedQuestions] = useState(false);

    if (!data) return null;

    const {
        summary = '',
        possible_conditions = [],
        red_flags = [],
        doctor_questions = [],
        recommended_tests = [],
        drug_interactions = [],
        validated_claims = [],
        unsupported_claims = [],
        evidence_sources = [],
        overall_confidence = 0,
        disclaimer = '',
    } = data;

    const confidencePercent = Math.round(overall_confidence * 100);
    const confidenceColor = confidencePercent >= 85 ? 'emerald' : confidencePercent >= 70 ? 'amber' : 'red';

    const toggleSection = (section) => {
        setExpandedSection(prev => prev === section ? null : section);
    };

    const copyQuestions = () => {
        const text = doctor_questions.map((q, i) => `${i + 1}. ${q}`).join('\n');
        navigator.clipboard.writeText(text);
        setCopiedQuestions(true);
        setTimeout(() => setCopiedQuestions(false), 2000);
    };

    const getConfidenceBadge = (confidence) => {
        if (confidence >= 0.85) return { color: 'bg-emerald-100 text-emerald-700 border-emerald-200', label: 'HIGH', icon: '🟢' };
        if (confidence >= 0.70) return { color: 'bg-amber-100 text-amber-700 border-amber-200', label: 'MODERATE', icon: '🟡' };
        return { color: 'bg-red-100 text-red-700 border-red-200', label: 'LOW', icon: '🔴' };
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-start justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl my-8 animate-fade-in">
                {/* Header */}
                <div className="px-6 py-5 border-b border-slate-100 sticky top-0 bg-white rounded-t-3xl z-10">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-lg shadow-indigo-500/30">
                                AI
                            </div>
                            <div>
                                <h2 className="text-lg font-bold text-slate-900">Pre-Diagnosis Brief</h2>
                                <p className="text-xs text-slate-500">Evidence-based • PubMed verified</p>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                            {/* Confidence Meter */}
                            <div className="text-center">
                                <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border
                                    bg-${confidenceColor}-100 text-${confidenceColor}-700 border-${confidenceColor}-200`}
                                    style={{
                                        backgroundColor: confidencePercent >= 85 ? '#d1fae5' : confidencePercent >= 70 ? '#fef3c7' : '#fee2e2',
                                        color: confidencePercent >= 85 ? '#047857' : confidencePercent >= 70 ? '#b45309' : '#dc2626',
                                        borderColor: confidencePercent >= 85 ? '#a7f3d0' : confidencePercent >= 70 ? '#fde68a' : '#fecaca',
                                    }}
                                >
                                    <FiShield size={14} />
                                    {confidencePercent}% Confidence
                                </div>
                            </div>
                            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-xl transition-colors text-slate-400 hover:text-slate-600">
                                ✕
                            </button>
                        </div>
                    </div>
                </div>

                <div className="p-6 space-y-5">
                    {/* Disclaimer Banner */}
                    <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 rounded-2xl p-4 border border-indigo-100/50">
                        <p className="text-xs text-indigo-700 font-semibold flex items-center gap-2">
                            <FiAlertTriangle size={14} />
                            {disclaimer || 'This summary is for doctor review only. It is not a diagnosis.'}
                        </p>
                    </div>

                    {/* Summary */}
                    <div className="bg-slate-50 rounded-2xl p-5">
                        <h3 className="text-sm font-bold text-slate-700 mb-2 flex items-center gap-2">
                            <FiActivity size={16} className="text-indigo-500" />
                            Summary
                        </h3>
                        <p className="text-sm text-slate-700 leading-relaxed">{summary}</p>
                    </div>

                    {/* Red Flags */}
                    {red_flags.length > 0 && (
                        <div className="bg-red-50 rounded-2xl p-5 border border-red-100">
                            <h3 className="text-sm font-bold text-red-700 mb-3 flex items-center gap-2">
                                <FiAlertTriangle size={16} />
                                Red Flags ({red_flags.length})
                            </h3>
                            <div className="space-y-2">
                                {red_flags.map((flag, i) => (
                                    <div key={i} className="flex items-start gap-2 p-2.5 bg-white rounded-xl border border-red-100">
                                        <span className="text-red-500 mt-0.5">⚠️</span>
                                        <p className="text-sm text-red-800 font-medium">{flag}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Possible Conditions */}
                    {possible_conditions.length > 0 && (
                        <div>
                            <h3 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                                <FiHelpCircle size={16} className="text-purple-500" />
                                Possible Conditions
                            </h3>
                            <div className="space-y-2">
                                {possible_conditions.map((cond, i) => (
                                    <div key={i} className="bg-white rounded-xl border border-slate-200 p-4 hover:border-indigo-200 transition-colors">
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="text-sm font-bold text-slate-800">{cond.condition}</span>
                                            <span className="text-[10px] px-2 py-0.5 bg-purple-50 text-purple-600 rounded-full font-medium">
                                                Consistent with evidence
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-500 leading-relaxed">{cond.reasoning}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Doctor Questions */}
                    {doctor_questions.length > 0 && (
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                                    <FiClipboard size={16} className="text-teal-500" />
                                    Questions for the Doctor ({doctor_questions.length})
                                </h3>
                                <button
                                    onClick={copyQuestions}
                                    className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium
                                        bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                                >
                                    {copiedQuestions ? <><FiCheck size={12} /> Copied!</> : <><FiClipboard size={12} /> Copy All</>}
                                </button>
                            </div>
                            <div className="space-y-1.5">
                                {doctor_questions.map((q, i) => (
                                    <div key={i} className="flex items-start gap-3 p-3 bg-white rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors">
                                        <span className="w-6 h-6 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                                            {i + 1}
                                        </span>
                                        <p className="text-sm text-slate-700">{q}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Recommended Tests */}
                    {recommended_tests.length > 0 && (
                        <CollapsibleSection
                            title="Recommended Tests"
                            icon="🧪"
                            count={recommended_tests.length}
                            isOpen={expandedSection === 'tests'}
                            onToggle={() => toggleSection('tests')}
                        >
                            <div className="flex flex-wrap gap-2">
                                {recommended_tests.map((test, i) => (
                                    <span key={i} className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-xs font-medium border border-blue-100">
                                        {test}
                                    </span>
                                ))}
                            </div>
                        </CollapsibleSection>
                    )}

                    {/* Drug Interactions */}
                    {drug_interactions.length > 0 && (
                        <CollapsibleSection
                            title="Drug Interactions"
                            icon="💊"
                            count={drug_interactions.length}
                            isOpen={expandedSection === 'drugs'}
                            onToggle={() => toggleSection('drugs')}
                        >
                            {drug_interactions.map((interaction, i) => (
                                <p key={i} className="text-sm text-slate-600 py-1">{interaction}</p>
                            ))}
                        </CollapsibleSection>
                    )}

                    {/* Validated Claims */}
                    {validated_claims.length > 0 && (
                        <CollapsibleSection
                            title="Verified Claims"
                            icon="✅"
                            count={validated_claims.length}
                            isOpen={expandedSection === 'claims'}
                            onToggle={() => toggleSection('claims')}
                        >
                            <div className="space-y-2">
                                {validated_claims.map((claim, i) => {
                                    const badge = getConfidenceBadge(claim.confidence);
                                    return (
                                        <div key={i} className="p-3 bg-white rounded-xl border border-slate-200">
                                            <div className="flex items-start justify-between gap-2">
                                                <p className="text-xs text-slate-700 flex-1">{claim.claim}</p>
                                                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.color}`}
                                                    style={{
                                                        backgroundColor: claim.confidence >= 0.85 ? '#d1fae5' : claim.confidence >= 0.70 ? '#fef3c7' : '#fee2e2',
                                                        color: claim.confidence >= 0.85 ? '#047857' : claim.confidence >= 0.70 ? '#b45309' : '#dc2626',
                                                    }}
                                                >
                                                    {badge.icon} {Math.round(claim.confidence * 100)}%
                                                </span>
                                            </div>
                                            {claim.source_journal && (
                                                <p className="text-[10px] text-slate-400 mt-1">
                                                    Source: {claim.source_journal} {claim.pmid && `(PMID: ${claim.pmid})`}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </CollapsibleSection>
                    )}

                    {/* Unsupported Claims Notice */}
                    {unsupported_claims.length > 0 && (
                        <div className="bg-slate-50 rounded-2xl p-4">
                            <p className="text-xs text-slate-500 flex items-center gap-2">
                                <FiShield size={12} />
                                {unsupported_claims.length} claim{unsupported_claims.length > 1 ? 's were' : ' was'} removed
                                due to insufficient evidence support (confidence &lt; 70%).
                            </p>
                        </div>
                    )}

                    {/* Evidence Sources */}
                    {evidence_sources.length > 0 && (
                        <CollapsibleSection
                            title="Evidence Sources"
                            icon="📚"
                            count={evidence_sources.length}
                            isOpen={expandedSection === 'evidence'}
                            onToggle={() => toggleSection('evidence')}
                        >
                            <div className="space-y-2">
                                {evidence_sources.map((source, i) => (
                                    <div key={i} className="p-3 bg-white rounded-xl border border-slate-200 hover:border-indigo-200 transition-colors">
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex-1 min-w-0">
                                                <p className="text-xs font-semibold text-slate-800 line-clamp-2">{source.title}</p>
                                                <p className="text-[10px] text-slate-500 mt-1">
                                                    {source.journal} • {source.year}
                                                    {source.doi && ` • DOI: ${source.doi}`}
                                                </p>
                                            </div>
                                            {source.url && (
                                                <a
                                                    href={source.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-600 text-[10px] font-medium hover:bg-indigo-100 transition-colors flex-shrink-0"
                                                >
                                                    <FiExternalLink size={10} /> PubMed
                                                </a>
                                            )}
                                        </div>
                                        {source.relevance_score > 0 && (
                                            <div className="mt-2 flex items-center gap-2">
                                                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                    <div
                                                        className="h-full bg-indigo-500 rounded-full transition-all"
                                                        style={{ width: `${Math.min(source.relevance_score * 100, 100)}%` }}
                                                    />
                                                </div>
                                                <span className="text-[10px] text-slate-400">
                                                    {Math.round(source.relevance_score * 100)}% relevant
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </CollapsibleSection>
                    )}
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-slate-50/50 rounded-b-3xl">
                    <p className="text-[10px] text-slate-400">
                        Powered by PubMed • {evidence_sources.length} sources • {validated_claims.length} verified claims
                    </p>
                    <button
                        onClick={onClose}
                        className="px-5 py-2 rounded-xl text-sm font-bold text-white
                            bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700
                            shadow-lg shadow-indigo-500/25 transition-all"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}


/**
 * Collapsible section wrapper
 */
function CollapsibleSection({ title, icon, count, isOpen, onToggle, children }) {
    return (
        <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <button
                onClick={onToggle}
                className="w-full flex items-center justify-between p-4 hover:bg-slate-50 transition-colors"
            >
                <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2">
                    <span>{icon}</span> {title}
                    <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full font-medium">{count}</span>
                </h3>
                {isOpen ? <FiChevronUp size={16} className="text-slate-400" /> : <FiChevronDown size={16} className="text-slate-400" />}
            </button>
            {isOpen && (
                <div className="px-4 pb-4 animate-fade-in">
                    {children}
                </div>
            )}
        </div>
    );
}
