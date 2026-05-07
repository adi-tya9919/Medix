import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../styles/globals.css';
import { useState, useEffect } from 'react';
import { LanguageProvider } from '../lib/i18n';

export default function App({ Component, pageProps }) {
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: {
            queries: {
                refetchOnWindowFocus: false,
                retry: 1,
                staleTime: 5 * 60 * 1000,
            },
        },
    }));

    useEffect(() => {
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/sw.js').then((registration) => {
                    console.log('SW registered: ', registration);
                }).catch((registrationError) => {
                    console.log('SW registration failed: ', registrationError);
                });
            });
        }
    }, []);

    return (
        <QueryClientProvider client={queryClient}>
            <LanguageProvider>
                <Component {...pageProps} />
            </LanguageProvider>
        </QueryClientProvider>
    );
}
