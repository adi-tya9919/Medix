import { useState, useRef, useEffect } from 'react';
import { FiGlobe, FiChevronDown } from 'react-icons/fi';
import { useTranslation, SUPPORTED_LANGUAGES } from '../lib/i18n';

export default function LanguageSelector({ compact = false, light = false }) {
    const { locale, changeLanguage } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const ref = useRef(null);

    const currentLang = SUPPORTED_LANGUAGES.find(l => l.code === locale) || SUPPORTED_LANGUAGES[0];

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (ref.current && !ref.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={ref}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`flex items-center gap-2 rounded-xl transition-all duration-200 
                    ${light
                        ? 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                        : 'border border-slate-200 bg-white/90 backdrop-blur-sm text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50'}
                    ${compact ? 'px-2.5 py-2 text-sm' : 'px-3 py-2.5 text-sm'}`}
            >
                <FiGlobe className={light ? 'text-white' : 'text-indigo-500'} />
                <span className="font-medium">
                    {compact ? currentLang.flag : `${currentLang.flag} ${currentLang.nativeName}`}
                </span>
                <FiChevronDown className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''} ${light ? 'text-white/70' : 'text-slate-400'}`} />
            </button>

            {isOpen && (
                <div className="absolute right-0 mt-2 w-52 bg-white rounded-xl shadow-xl border border-slate-100 
                    py-1.5 z-50 animate-slide-down overflow-hidden">
                    {SUPPORTED_LANGUAGES.map((lang) => (
                        <button
                            key={lang.code}
                            onClick={() => {
                                changeLanguage(lang.code);
                                setIsOpen(false);
                            }}
                            className={`w-full text-left px-4 py-2.5 flex items-center gap-3 hover:bg-indigo-50 
                                transition-colors duration-150
                                ${locale === lang.code ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-slate-700'}`}
                        >
                            <span className="text-lg">{lang.flag}</span>
                            <div>
                                <div className="font-medium text-sm">{lang.nativeName}</div>
                                <div className="text-xs text-slate-400">{lang.name}</div>
                            </div>
                            {locale === lang.code && (
                                <span className="ml-auto text-indigo-500">✓</span>
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
