export const initNotifications = async () => {
    if (!('Notification' in window)) {
        console.log('This browser does not support notifications');
        return false;
    }

    if (Notification.permission === 'granted') {
        return true;
    }

    if (Notification.permission !== 'denied') {
        const permission = await Notification.requestPermission();
        return permission === 'granted';
    }

    return false;
};

export const sendNotification = async (title, options = {}) => {
    // Check permission
    if (Notification.permission === 'granted') {
        // Register service worker if available for better background handling
        if ('serviceWorker' in navigator) {
            const registration = await navigator.serviceWorker.ready;
            registration.showNotification(title, {
                icon: '/icons/logo-64.png',
                badge: '/icons/logo-64.png',
                vibrate: [200, 100, 200],
                ...options
            });
        } else {
            new Notification(title, options);
        }
        return true;
    }

    // Fallback to internal app notification (e.g., custom toast)
    // For now we just log it, but in a real app we'd trigger a toast state
    console.log('App Notification:', title, options);
    return false;
};
