import { useState, useEffect } from 'react';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiCamera, FiSearch, FiAlertCircle, FiArrowRight, FiShield } from 'react-icons/fi';
import { Html5Qrcode } from 'html5-qrcode';
import LanguageSelector from '../../components/LanguageSelector';

export default function HospitalScan() {
    const [scanning, setScanning] = useState(false);
    const [accessCode, setAccessCode] = useState('');
    const [error, setError] = useState('');
    const router = useRouter();

    useEffect(() => {
        // Cleanup scanner on unmount
        return () => {
            if (scanning) {
                Html5Qrcode.stop().catch(err => console.error(err));
            }
        };
    }, [scanning]);

    const startScanning = async () => {
        try {
            const html5QrCode = new Html5Qrcode("qr-reader");
            setScanning(true);
            setError('');

            await html5QrCode.start(
                { facingMode: "environment" },
                {
                    fps: 10,
                    qrbox: { width: 250, height: 250 }
                },
                (decodedText) => {
                    // Stop scanning
                    html5QrCode.stop().then(() => {
                        setScanning(false);
                        // Check if it's a URL or direct code
                        // Expected format: https://medix.com/access/MX-123456 or just MX-123456
                        const codeMatch = decodedText.match(/access\/([A-Z0-9-]+)/i) || decodedText.match(/(MX-[A-Z0-9]+)/i);

                        if (codeMatch) {
                            router.push(`/access/${codeMatch[1]}`);
                        } else {
                            setError('Invalid QR code. Please scan a valid MEDIX Emergency QR.');
                        }
                    }).catch(err => {
                        console.error("Failed to stop scanner", err);
                    });
                },
                (errorMessage) => {
                    // parse error, ignore it.
                }
            );
        } catch (err) {
            console.error(err);
            setError('Unable to access camera. Please check permissions.');
            setScanning(false);
        }
    };

    const handleManualSubmit = (e) => {
        e.preventDefault();
        if (accessCode.trim()) {
            // Basic format validation
            // if (!accessCode.startsWith('MX-')) {
            //     setError('Access code must start with MX-');
            //     return;
            // }
            router.push(`/access/${accessCode.trim()}`);
        }
    };

    return (
        <>
            <Head>
                <title>Emergency Access - MEDIX</title>
            </Head>

            <div className="min-h-screen bg-slate-50 flex flex-col relative overflow-hidden">
                {/* Background Blobs */}
                <div className="absolute top-0 right-0 w-96 h-96 bg-red-100 rounded-full blur-3xl -z-10 opacity-50 translate-x-1/2 -translate-y-1/2"></div>
                <div className="absolute bottom-0 left-0 w-80 h-80 bg-blue-100 rounded-full blur-3xl -z-10 opacity-50 -translate-x-1/2 translate-y-1/2"></div>

                <div className="container-page flex-1 flex flex-col justify-center py-8">
                    <div className="max-w-md mx-auto w-full">
                        {/* Header */}
                        <div className="text-center mb-8">
                            <div className="w-16 h-16 bg-gradient-to-br from-red-500 to-rose-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-red-500/30">
                                <span className="text-3xl">🏥</span>
                            </div>
                            <h1 className="text-3xl font-extrabold text-slate-900">Emergency Access</h1>
                            <p className="text-slate-500 mt-2">Scan patient QR or enter Access Code</p>
                        </div>

                        {error && (
                            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 animate-slide-up">
                                <FiAlertCircle className="text-red-600 mt-0.5 flex-shrink-0" />
                                <p className="text-sm text-red-700">{error}</p>
                            </div>
                        )}

                        <div className="bg-white/80 backdrop-blur-xl rounded-3xl shadow-xl border border-white/50 overflow-hidden">
                            {/* Tabs Switcher for Mobile/Desktop unification */}
                            <div className="p-1 bg-slate-100/50 m-2 rounded-xl flex">
                                <button className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${scanning ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                                    onClick={() => !scanning && startScanning()}>
                                    Scan QR
                                </button>
                                <button className={`flex-1 py-2 text-sm font-bold rounded-lg transition-all ${!scanning ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                                    onClick={() => {
                                        if (scanning) {
                                            Html5Qrcode.stop().catch(() => { });
                                            setScanning(false);
                                        }
                                    }}>
                                    Enter Code
                                </button>
                            </div>

                            <div className="p-6 pt-2">
                                {/* Scanner View */}
                                <div className={scanning ? 'block' : 'hidden'}>
                                    <div id="qr-reader" className="rounded-xl overflow-hidden bg-black mb-4 h-64 w-full"></div>
                                    <button
                                        onClick={() => {
                                            Html5Qrcode.stop().catch(() => { });
                                            setScanning(false);
                                        }}
                                        className="btn btn-secondary w-full text-sm"
                                    >
                                        Cancel Scan
                                    </button>
                                </div>

                                {/* Manual Input View */}
                                <div className={!scanning ? 'block' : 'hidden'}>
                                    <div className="text-center mb-6">
                                        <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3 cursor-pointer hover:bg-slate-100 transition-colors border-2 border-dashed border-slate-300"
                                            onClick={startScanning}>
                                            <FiCamera className="text-3xl text-slate-400" />
                                        </div>
                                        <p className="text-sm text-slate-400 font-medium">Tap to open camera</p>
                                    </div>

                                    <div className="relative flex items-center gap-4 py-2">
                                        <div className="flex-grow h-px bg-slate-100"></div>
                                        <span className="text-xs text-slate-400 font-semibold uppercase">OR</span>
                                        <div className="flex-grow h-px bg-slate-100"></div>
                                    </div>

                                    <form onSubmit={handleManualSubmit} className="mt-4 space-y-4">
                                        <div>
                                            <label className="label">Access Code</label>
                                            <div className="relative">
                                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                                    <span className="text-slate-400 font-mono">MX-</span>
                                                </div>
                                                <input
                                                    type="text"
                                                    value={accessCode}
                                                    onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                                                    className="input pl-12 font-mono tracking-widest uppercase"
                                                    placeholder="XXXXXX"
                                                    maxLength={9}
                                                />
                                            </div>
                                            <p className="text-xs text-slate-400 mt-2 ml-1">Example: MX-A1B2C3</p>
                                        </div>

                                        <button
                                            type="submit"
                                            className="btn btn-primary w-full py-3.5 text-lg shadow-lg shadow-red-500/20 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 border-none"
                                        >
                                            Access Profile <FiArrowRight />
                                        </button>
                                    </form>
                                </div>
                            </div>
                        </div>

                        <div className="mt-8 text-center space-y-4">
                            <div className="inline-flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm text-xs font-semibold text-slate-500">
                                <FiShield className="text-emerald-500" />
                                Secure HIPAA-Compliant Access
                            </div>

                            <p>
                                <Link href="/" className="text-sm text-indigo-600 hover:text-indigo-800 font-medium">
                                    ← Back to Home
                                </Link>
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
