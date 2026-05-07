import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiMail, FiLock, FiAlertCircle, FiArrowRight } from 'react-icons/fi';
import { authAPI } from '../lib/api';
import useAuth from '../lib/useAuth';
import { useTranslation } from '../lib/i18n';
import LanguageSelector from '../components/LanguageSelector';

export default function Login() {
    const { t } = useTranslation();
    const router = useRouter();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const { login } = useAuth(false);

    const getErrorMessage = (err) => {
        if (!err) return 'Login failed. Please check your credentials.';
        if (typeof err === 'string') return err;
        if (typeof err?.message === 'string') return err.message;
        if (typeof err?.error === 'string') return err.error;
        if (Array.isArray(err?.errors) && typeof err.errors?.[0]?.msg === 'string') return err.errors[0].msg;
        if (Array.isArray(err?.errors) && typeof err.errors?.[0]?.message === 'string') return err.errors[0].message;
        return 'Login failed. Please check your credentials.';
    };

    useEffect(() => {
        if (!router.isReady) return;
        const qEmail = typeof router.query.email === 'string' ? router.query.email : '';
        const qNotice = typeof router.query.notice === 'string' ? router.query.notice : '';

        if (qEmail) setEmail(qEmail);
        if (qNotice) setError(qNotice);
    }, [router.isReady, router.query.email, router.query.notice]);

    useEffect(() => {
        // If already authenticated, don't keep them on /login
        if (typeof window === 'undefined') return;
        const token = localStorage.getItem('token');
        const userData = localStorage.getItem('user');
        if (token && userData) {
            router.replace('/dashboard');
        }
    }, [router]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await authAPI.login({ email, password });
            if (response.success) {
                login(response.data.token, response.data.user);
            }
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Head>
                <title>{t('login')} - MEDIX</title>
                <meta name="description" content="Sign in to your MEDIX account" />
            </Head>

            <div className="min-h-screen gradient-hero relative overflow-hidden flex items-center justify-center">
                {/* Background */}
                <div className="absolute inset-0 gradient-mesh opacity-20"></div>
                <div className="absolute top-20 right-20 w-72 h-72 bg-purple-400/10 rounded-full blur-3xl animate-float"></div>
                <div className="absolute bottom-20 left-20 w-96 h-96 bg-indigo-400/10 rounded-full blur-3xl animate-float-delayed"></div>

                <div className="relative z-10 w-full max-w-md mx-auto px-4">
                    {/* Top bar */}
                    <div className="flex items-center justify-between mb-8">
                        <Link href="/" className="text-2xl font-bold text-white">
                            <span className="bg-clip-text text-transparent bg-gradient-to-r from-white to-indigo-200">MEDIX</span>
                        </Link>
                        <LanguageSelector compact />
                    </div>

                    {/* Login Card */}
                    <div className="bg-white/95 backdrop-blur-xl rounded-3xl shadow-2xl p-8 border border-white/50">
                        <div className="text-center mb-8">
                            <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-2xl 
                                flex items-center justify-center shadow-xl shadow-indigo-500/30">
                                <span className="text-2xl font-bold text-white">M</span>
                            </div>
                            <h2 className="text-3xl font-extrabold text-slate-900">{t('login')}</h2>
                            <p className="text-slate-500 mt-1">Access your medical records</p>
                        </div>

                        {error && (
                            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 animate-slide-up">
                                <FiAlertCircle className="text-red-500 mt-0.5 flex-shrink-0" />
                                <p className="text-sm text-red-700">{error}</p>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div>
                                <label htmlFor="email" className="label">{t('email')}</label>
                                <div className="relative">
                                    <FiMail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        id="email"
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="input pl-11"
                                        placeholder="you@example.com"
                                        required
                                    />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="password" className="label">{t('password')}</label>
                                <div className="relative">
                                    <FiLock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        id="password"
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="input pl-11"
                                        placeholder="Enter your password"
                                        required
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="btn btn-primary w-full py-4 text-lg disabled:opacity-50"
                            >
                                {loading ? (
                                    <span className="flex items-center gap-2">
                                        <div className="spinner-sm border-white/30 border-t-white"></div>
                                        Signing in...
                                    </span>
                                ) : (
                                    <span className="flex items-center gap-2">
                                        {t('loginBtn')} <FiArrowRight />
                                    </span>
                                )}
                            </button>
                        </form>

                        <div className="mt-8 text-center">
                            <p className="text-slate-500 text-sm">
                                {t('dontHaveAccount')}{' '}
                                <Link href="/register" className="text-indigo-600 font-semibold hover:text-indigo-700">
                                    {t('register')}
                                </Link>
                            </p>
                        </div>
                    </div>

                    {/* Help Text */}
                    <p className="text-center text-white/50 text-xs mt-6">
                        🔒 Your data is encrypted and protected
                    </p>
                </div>
            </div>
        </>
    );
}
