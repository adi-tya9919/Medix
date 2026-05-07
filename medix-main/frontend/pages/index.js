import Head from 'next/head';
import Link from 'next/link';
import { FiHeart, FiShield, FiZap, FiUsers, FiActivity, FiSmartphone, FiCamera, FiGlobe, FiLock, FiStar } from 'react-icons/fi';
import LanguageSelector from '../components/LanguageSelector';
import { useTranslation } from '../lib/i18n';

export default function Home() {
    const { t } = useTranslation();

    return (
        <>
            <Head>
                <title>MEDIX - Your Medical Records, Secure & Accessible</title>
                <meta name="description" content="Patient-owned digital medical records with AI-powered insights and instant emergency access. Made for India." />
                <meta name="viewport" content="width=device-width, initial-scale=1" />
            </Head>

            <div className="min-h-screen">
                {/* Fixed Nav */}
                <nav className="fixed top-0 left-0 right-0 z-50 bg-white/5 backdrop-blur-xl border-b border-white/10">
                    <div className="container-page flex items-center justify-between py-3">
                        <h1 className="text-2xl font-bold text-white tracking-tight">
                            <span className="gradient-text">MEDIX</span>
                        </h1>
                        <div className="flex items-center gap-3">
                            <LanguageSelector compact />
                            <Link href="/login" className="hidden sm:inline-flex btn btn-glass text-sm px-4 py-2">
                                {t('signIn')}
                            </Link>
                        </div>
                    </div>
                </nav>

                {/* Hero Section */}
                <div className="gradient-hero min-h-screen flex items-center justify-center relative overflow-hidden">
                    {/* Animated Background Orbs */}
                    <div className="absolute inset-0 overflow-hidden">
                        <div className="absolute top-20 left-10 w-96 h-96 bg-indigo-400/20 rounded-full blur-3xl animate-float"></div>
                        <div className="absolute bottom-20 right-10 w-[500px] h-[500px] bg-purple-400/15 rounded-full blur-3xl animate-float-delayed"></div>
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-sky-400/10 rounded-full blur-3xl animate-pulse-slow"></div>
                    </div>

                    {/* Grid pattern overlay */}
                    <div className="absolute inset-0 opacity-5"
                        style={{ backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.3) 1px, transparent 1px)', backgroundSize: '40px 40px' }}>
                    </div>

                    <div className="container-page relative z-10 text-center text-white pt-20">
                        <div className="animate-slide-up">
                            {/* Badge */}
                            <div className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-xl px-5 py-2 rounded-full mb-8 border border-white/20">
                                <FiShield className="text-indigo-300" />
                                <span className="font-medium text-sm text-indigo-100">{t('securePrivate')}</span>
                                <span className="flex items-center gap-1 text-xs bg-white/10 px-2 py-0.5 rounded-full ml-1">
                                    🇮🇳 {t('madeForIndia')}
                                </span>
                            </div>

                            <h1 className="text-5xl md:text-7xl lg:text-8xl font-extrabold mb-6 text-balance leading-tight">
                                {t('heroTitle')}
                                <br />
                                <span className="bg-clip-text text-transparent bg-gradient-to-r from-yellow-300 via-amber-300 to-orange-400">
                                    {t('heroHighlight')}
                                </span>
                            </h1>

                            <p className="text-lg md:text-xl mb-12 max-w-3xl mx-auto text-indigo-100/80 text-balance leading-relaxed">
                                One <strong className="text-white">Pulse ID</strong> • One QR Code • One Access Code
                                <br />
                                {t('heroSubtitle2')}
                            </p>

                            {/* CTA Buttons */}
                            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                                <Link href="/register"
                                    className="btn bg-white text-indigo-700 hover:bg-indigo-50 text-lg px-8 py-4 shadow-2xl shadow-white/20 font-bold">
                                    <FiStar className="text-amber-500" />
                                    {t('getStarted')}
                                </Link>
                                <Link href="/login"
                                    className="btn btn-glass text-lg px-8 py-4 border-2 border-white/20">
                                    {t('signIn')}
                                </Link>
                                <Link href="/hospital/scan"
                                    className="btn bg-gradient-to-r from-amber-400 to-orange-500 text-white hover:from-amber-300 hover:to-orange-400 text-lg px-8 py-4 shadow-xl shadow-orange-500/30">
                                    <FiCamera />
                                    {t('scanQR')}
                                </Link>
                            </div>

                            {/* Trust Indicators */}
                            <div className="mt-16 flex items-center justify-center gap-8 sm:gap-12 text-sm flex-wrap">
                                <div className="flex items-center gap-2 bg-white/5 backdrop-blur-sm px-4 py-2 rounded-full">
                                    <FiShield className="text-xl text-emerald-300" />
                                    <span className="text-indigo-100">{t('bankSecurity')}</span>
                                </div>
                                <div className="flex items-center gap-2 bg-white/5 backdrop-blur-sm px-4 py-2 rounded-full">
                                    <FiZap className="text-xl text-yellow-300" />
                                    <span className="text-indigo-100">{t('realAI')}</span>
                                </div>
                                <div className="flex items-center gap-2 bg-white/5 backdrop-blur-sm px-4 py-2 rounded-full">
                                    <FiActivity className="text-xl text-red-300" />
                                    <span className="text-indigo-100">{t('emergencyAccess')}</span>
                                </div>
                                <div className="flex items-center gap-2 bg-white/5 backdrop-blur-sm px-4 py-2 rounded-full">
                                    <FiGlobe className="text-xl text-cyan-300" />
                                    <span className="text-indigo-100">Multi-Language</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Scroll indicator */}
                    <div className="absolute bottom-8 left-1/2 -translate-x-1/2 animate-bounce-sm">
                        <div className="w-6 h-10 border-2 border-white/30 rounded-full flex justify-center pt-2">
                            <div className="w-1.5 h-3 bg-white/50 rounded-full animate-pulse"></div>
                        </div>
                    </div>
                </div>

                {/* Features Section */}
                <div className="py-24 bg-white relative overflow-hidden">
                    <div className="absolute inset-0 gradient-mesh opacity-30"></div>
                    <div className="container-page relative z-10">
                        <div className="text-center mb-16">
                            <span className="badge badge-glow mb-4">Features</span>
                            <h2 className="text-4xl md:text-5xl font-extrabold text-slate-900 mb-4">{t('whyMedix')}</h2>
                            <p className="text-lg text-slate-500 max-w-2xl mx-auto">{t('healthcareSimple')}</p>
                        </div>

                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {[
                                { icon: FiSmartphone, color: 'indigo', title: t('onePulseId'), desc: t('onePulseIdDesc') },
                                { icon: FiZap, color: 'emerald', title: t('aiDocIntelligence'), desc: t('aiDocIntelligenceDesc') },
                                { icon: FiActivity, color: 'red', title: t('emergencySOS'), desc: t('emergencySOSDesc') },
                                { icon: FiLock, color: 'purple', title: t('privacyFirst'), desc: t('privacyFirstDesc') },
                                { icon: FiHeart, color: 'sky', title: t('riskAssessmentTitle'), desc: t('riskAssessmentDesc') },
                                { icon: FiUsers, color: 'amber', title: t('hospitalIntegration'), desc: t('hospitalIntegrationDesc') },
                                { icon: FiGlobe, color: 'teal', title: t('madeForIndia'), desc: t('madeForIndiaDesc') },
                            ].map(({ icon: Icon, color, title, desc }, i) => (
                                <div key={i} className={`card group cursor-default ${i === 6 ? 'md:col-span-2 lg:col-span-1' : ''}`}>
                                    <div className={`w-14 h-14 bg-${color}-50 rounded-2xl flex items-center justify-center mb-4 
                                        group-hover:bg-${color}-100 group-hover:scale-110 transition-all duration-300`}>
                                        <Icon className={`text-2xl text-${color}-600`} />
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-800 mb-2">{title}</h3>
                                    <p className="text-slate-500 leading-relaxed">{desc}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* How it works */}
                <div className="py-24 bg-slate-50">
                    <div className="container-page">
                        <div className="text-center mb-16">
                            <span className="badge badge-glow mb-4">How it works</span>
                            <h2 className="text-4xl md:text-5xl font-extrabold text-slate-900 mb-4">3 Simple Steps</h2>
                            <p className="text-lg text-slate-500">Get started in under 2 minutes</p>
                        </div>

                        <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
                            {[
                                { step: '01', title: 'Create Pulse ID', desc: 'Sign up with your basic details. Get your unique QR code and access code instantly.' },
                                { step: '02', title: 'Upload Reports', desc: 'Upload medical PDFs or photos. Our AI analyzes and extracts key health information.' },
                                { step: '03', title: 'Share Anywhere', desc: 'Share your QR code or access code with doctors & hospitals. No expiry, ever.' },
                            ].map(({ step, title, desc }, i) => (
                                <div key={i} className="text-center group">
                                    <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-indigo-600 to-purple-600 
                                        flex items-center justify-center text-white text-2xl font-bold shadow-xl shadow-indigo-500/30 
                                        group-hover:shadow-2xl group-hover:shadow-indigo-500/40 group-hover:-translate-y-1 transition-all duration-300">
                                        {step}
                                    </div>
                                    <h3 className="text-xl font-bold text-slate-800 mb-2">{title}</h3>
                                    <p className="text-slate-500">{desc}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* CTA Section */}
                <div className="relative py-24 overflow-hidden">
                    <div className="absolute inset-0 gradient-hero"></div>
                    <div className="absolute inset-0 gradient-mesh opacity-20"></div>
                    <div className="container-page relative z-10 text-center text-white">
                        <h2 className="text-4xl md:text-5xl font-extrabold mb-6">{t('readyToTakeControl')}</h2>
                        <p className="text-xl mb-10 max-w-2xl mx-auto text-indigo-100/80">
                            {t('joinThousands')}
                        </p>
                        <Link href="/register"
                            className="btn bg-white text-indigo-700 hover:bg-indigo-50 text-lg px-10 py-5 shadow-2xl shadow-white/20 font-bold">
                            <FiStar className="text-amber-500" />
                            {t('createPulseIdNow')}
                        </Link>
                    </div>
                </div>

                {/* Footer */}
                <footer className="bg-slate-950 text-slate-400 py-12">
                    <div className="container-page">
                        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                            <div>
                                <h3 className="text-xl font-bold gradient-text mb-1">MEDIX</h3>
                                <p className="text-sm">{t('allRightsReserved')}</p>
                            </div>
                            <p className="text-sm text-center">{t('healthDataSecured')}</p>
                            <div className="flex items-center gap-3">
                                <span className="text-sm">🇮🇳 Made in India</span>
                                <LanguageSelector compact />
                            </div>
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}
