import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiArrowLeft, FiActivity, FiAlertCircle, FiLoader, FiZap } from 'react-icons/fi';
import useAuth from '../../lib/useAuth';
import { ragAPI } from '../../lib/api';
import SymptomIntakeForm from '../../components/SymptomIntakeForm';
import PreDiagnosisBrief from '../../components/PreDiagnosisBrief';

/**
 * RAG Pre-Diagnosis Page
 * Full-page experience for the RAG pipeline flow.
 */
export default function PreDiagnosisPage() {
    const { user, loading: authLoading } = useAuth(true);
    const router = useRouter();

    const [showIntakeForm, setShowIntakeForm] = useState(false);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [prediagnosisResult, setPrediagnosisResult] = useState(null);
    const [error, setError] = useState(null);
    const [ragHealthy, setRagHealthy] = useState(null);

    // Check RAG service health on mount
    useState(() => {
        ragAPI.checkHealth()
            .then(() => setRagHealthy(true))
            .catch(() => setRagHealthy(false));
    }, []);

    const handleSubmit = async ({ symptoms, files, entities }) => {
        setIsAnalyzing(true);
        setError(null);

        try {
            // Step 1: Ingest uploaded files (if any)
            for (const file of files) {
                const formData = new FormData();
                formData.append('medicalDocument', file);
                formData.append('documentType', 'other');
                try {
                    await ragAPI.ingest(formData);
                } catch (ingestErr) {
                    console.warn('File ingestion failed (non-fatal):', ingestErr);
                }
            }

            // Step 2: Build entities string for context
            const entityContext = entities
                ? `Conditions: ${(entities.conditions || []).join(', ')}. Medications: ${(entities.medications || []).join(', ')}. Allergies: ${(entities.allergies || []).join(', ')}.`
                : '';

            // Step 3: Run pre-diagnosis
            const result = await ragAPI.getPreDiagnosis({
                symptoms: `${symptoms}\n${entityContext}`.trim(),
            });

            if (result.success && result.data) {
                setPrediagnosisResult(result.data);
            } else {
                setError(result.message || 'Pre-diagnosis generation failed');
            }
        } catch (err) {
            console.error('Pre-diagnosis error:', err);
            setError(
                err?.message ||
                err?.response?.data?.message ||
                'Failed to generate pre-diagnosis. Please ensure the RAG service is running.'
            );
        } finally {
            setIsAnalyzing(false);
            setShowIntakeForm(false);
        }
    };

    if (authLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="text-center">
                    <div className="spinner mx-auto mb-4"></div>
                    <p className="text-slate-500">Loading...</p>
                </div>
            </div>
        );
    }

    return (
        <>
            <Head>
                <title>RAG Pre-Diagnosis — MediLink AI</title>
                <meta name="description" content="AI-powered pre-diagnosis with PubMed-verified citations" />
            </Head>

            {/* Intake Form Modal */}
            {showIntakeForm && (
                <SymptomIntakeForm
                    onSubmit={handleSubmit}
                    onCancel={() => setShowIntakeForm(false)}
                    isLoading={isAnalyzing}
                />
            )}

            {/* Pre-Diagnosis Results Modal */}
            {prediagnosisResult && (
                <PreDiagnosisBrief
                    data={prediagnosisResult}
                    onClose={() => setPrediagnosisResult(null)}
                />
            )}

            <div className="min-h-screen bg-slate-50">
                {/* Top Nav */}
                <nav className="navbar px-4 sm:px-6">
                    <div className="max-w-7xl mx-auto flex items-center justify-between py-3">
                        <div className="flex items-center gap-3">
                            <Link href="/dashboard" className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
                                <FiArrowLeft size={20} className="text-slate-600" />
                            </Link>
                            <h1 className="text-xl font-bold gradient-text">MediLink AI</h1>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium
                                ${ragHealthy === true ? 'bg-emerald-100 text-emerald-700' :
                                  ragHealthy === false ? 'bg-red-100 text-red-700' :
                                  'bg-slate-100 text-slate-500'}`}>
                                <span className={`w-2 h-2 rounded-full ${
                                    ragHealthy === true ? 'bg-emerald-500 animate-pulse' :
                                    ragHealthy === false ? 'bg-red-500' :
                                    'bg-slate-400'
                                }`}></span>
                                RAG {ragHealthy === true ? 'Online' : ragHealthy === false ? 'Offline' : 'Checking...'}
                            </span>
                        </div>
                    </div>
                </nav>

                <div className="container-page py-8 max-w-4xl mx-auto px-4">
                    {/* Hero Section */}
                    <div className="text-center mb-12 animate-fade-in">
                        <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center mx-auto mb-6 shadow-xl shadow-indigo-500/30">
                            <FiZap size={36} className="text-white" />
                        </div>
                        <h2 className="text-4xl font-extrabold text-slate-900 mb-3">
                            RAG <span className="gradient-text">Pre-Diagnosis</span>
                        </h2>
                        <p className="text-lg text-slate-500 max-w-xl mx-auto leading-relaxed">
                            AI-powered analysis cross-referenced with verified PubMed medical journals.
                            Every claim is cited. Zero hallucinations.
                        </p>
                    </div>

                    {/* Error Display */}
                    {error && (
                        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 mb-8 flex items-start gap-3 animate-fade-in">
                            <FiAlertCircle className="text-red-500 mt-0.5 flex-shrink-0" size={18} />
                            <div>
                                <p className="text-sm font-semibold text-red-800">Analysis Error</p>
                                <p className="text-xs text-red-600 mt-1">{error}</p>
                            </div>
                            <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-red-600">✕</button>
                        </div>
                    )}

                    {/* Loading State */}
                    {isAnalyzing && (
                        <div className="text-center py-16 animate-fade-in">
                            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center mx-auto mb-6 animate-pulse shadow-xl shadow-indigo-500/30">
                                <FiLoader size={28} className="text-white animate-spin" />
                            </div>
                            <h3 className="text-xl font-bold text-slate-800 mb-2">Analyzing your data...</h3>
                            <div className="max-w-sm mx-auto space-y-3 mt-6">
                                <ProgressStep label="Extracting medical entities" done />
                                <ProgressStep label="Querying PubMed database" active />
                                <ProgressStep label="Re-ranking evidence" />
                                <ProgressStep label="Synthesizing with AI" />
                                <ProgressStep label="Verifying claims (anti-hallucination)" />
                            </div>
                        </div>
                    )}

                    {/* Main CTA */}
                    {!isAnalyzing && (
                        <div className="grid md:grid-cols-3 gap-6 mb-12">
                            {/* Start Analysis Card */}
                            <div className="md:col-span-3">
                                <button
                                    onClick={() => setShowIntakeForm(true)}
                                    disabled={ragHealthy === false}
                                    className="w-full group"
                                >
                                    <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 rounded-3xl p-[2px] shadow-xl shadow-indigo-500/20 hover:shadow-2xl hover:shadow-indigo-500/30 transition-all">
                                        <div className="bg-white rounded-3xl p-8 hover:bg-indigo-50/50 transition-colors">
                                            <div className="flex items-center justify-between">
                                                <div className="text-left">
                                                    <h3 className="text-2xl font-bold text-slate-900 mb-2">
                                                        Start Pre-Diagnosis Analysis
                                                    </h3>
                                                    <p className="text-sm text-slate-500 max-w-lg">
                                                        Describe your symptoms, upload reports, and get an evidence-based
                                                        pre-diagnosis with PubMed citations — all verified for accuracy.
                                                    </p>
                                                </div>
                                                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform shadow-lg shadow-indigo-500/30">
                                                    <FiActivity size={28} className="text-white" />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </button>
                            </div>

                            {/* Feature Cards */}
                            <FeatureCard
                                icon="🔬"
                                title="PubMed Verified"
                                description="Every claim cross-referenced with peer-reviewed medical journals"
                            />
                            <FeatureCard
                                icon="🛡️"
                                title="Anti-Hallucination"
                                description="NLI-based verification removes unsupported AI claims"
                            />
                            <FeatureCard
                                icon="📋"
                                title="Doctor-Ready"
                                description="Generates specific questions and recommended tests for your doctor"
                            />
                        </div>
                    )}

                    {/* How It Works */}
                    {!isAnalyzing && (
                        <div className="bg-white rounded-3xl border border-slate-200 p-8 animate-fade-in">
                            <h3 className="text-lg font-bold text-slate-800 mb-6 text-center">How It Works</h3>
                            <div className="grid sm:grid-cols-5 gap-4 text-center">
                                {[
                                    { step: '1', title: 'Describe', desc: 'Enter symptoms in plain language', icon: '✍️' },
                                    { step: '2', title: 'Upload', desc: 'Add lab reports or scans', icon: '📄' },
                                    { step: '3', title: 'Retrieve', desc: 'AI queries PubMed database', icon: '🔍' },
                                    { step: '4', title: 'Verify', desc: 'Claims checked via NLI', icon: '✅' },
                                    { step: '5', title: 'Report', desc: 'Cited brief for your doctor', icon: '📋' },
                                ].map((item, i) => (
                                    <div key={i} className="relative">
                                        <div className="text-3xl mb-2">{item.icon}</div>
                                        <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center mx-auto text-sm font-bold mb-2">
                                            {item.step}
                                        </div>
                                        <h4 className="text-sm font-bold text-slate-800">{item.title}</h4>
                                        <p className="text-xs text-slate-500 mt-1">{item.desc}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </>
    );
}


function FeatureCard({ icon, title, description }) {
    return (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-indigo-200 hover:shadow-lg transition-all">
            <span className="text-2xl">{icon}</span>
            <h4 className="text-sm font-bold text-slate-800 mt-3">{title}</h4>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{description}</p>
        </div>
    );
}


function ProgressStep({ label, done, active }) {
    return (
        <div className="flex items-center gap-3">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-all
                ${done ? 'bg-emerald-500 text-white' :
                  active ? 'bg-indigo-500 text-white animate-pulse' :
                  'bg-slate-200 text-slate-400'}`}>
                {done ? <FiActivity size={12} /> : active ? <FiLoader size={12} className="animate-spin" /> : ''}
            </div>
            <span className={`text-sm ${done ? 'text-emerald-700 font-medium' : active ? 'text-indigo-700 font-medium' : 'text-slate-400'}`}>
                {label}
            </span>
        </div>
    );
}
