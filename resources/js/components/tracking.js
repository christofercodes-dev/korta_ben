/*
 * Spårning: klick på telefon och e-post, samt var besökaren kom ifrån (UTM).
 *
 * - Klick på tel:/mailto: skickas till GTM som `phone_click` och `email_click`.
 * - UTM-värden från adressen följer med till kontaktformuläret och chatten.
 *   De lagras i sessionStorage bara när besökaren har godkänt statistik-cookies.
 *   Utan godkännande lever de bara på sidan där besökaren landade, och skickas vidare
 *   i adressen till /kontakt, så inget lagras i webbläsaren.
 */

const KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
const STORE_KEY = 'kb_attribution';
const CHAT_ORIGIN = 'https://support.kortaben.se';

let current = {};

function fromUrl() {

    const params = new URLSearchParams(window.location.search);
    const found = {};

    KEYS.forEach((key) => {
        const value = params.get(key);
        if (value) found[key] = value.slice(0, 100);
    });

    if (Object.keys(found).length) found.landing = window.location.pathname.slice(0, 200);

    return found;

}

function hasStatsConsent() {

    try {
        return Boolean(window.CookieConsent && window.CookieConsent.allowedGroups.includes('analytics'));
    } catch (error) {
        return false;
    }

}

function stored() {

    try {
        return JSON.parse(sessionStorage.getItem(STORE_KEY)) || {};
    } catch (error) {
        return {};
    }

}

function persist() {

    if (!Object.keys(current).length || !hasStatsConsent()) return;

    try {
        sessionStorage.setItem(STORE_KEY, JSON.stringify(current));
    } catch (error) {
        // Lagring blockerad, inget att göra.
    }

}

export function getAttribution() {

    return Object.keys(current).length ? current : stored();

}

function pushEvent(event, link) {

    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({
        event,
        link_url: link.getAttribute('href'),
        link_text: (link.textContent || '').trim().slice(0, 100),
        page_path: window.location.pathname,
    });

}

function trackClicks() {

    document.addEventListener('click', (event) => {

        const link = event.target.closest && event.target.closest('a[href^="tel:"], a[href^="mailto:"]');

        if (!link) return;

        pushEvent(link.getAttribute('href').startsWith('tel:') ? 'phone_click' : 'email_click', link);

    });

}

// Låt UTM-värdena följa med till kontaktsidan, så att formuläret vet var besökaren kom ifrån.
function carryToContactLinks() {

    if (!Object.keys(current).length) return;

    const params = new URLSearchParams();
    KEYS.forEach((key) => { if (current[key]) params.set(key, current[key]); });

    document.querySelectorAll('a[href="/kontakt"], a[href^="/kontakt#"]').forEach((link) => {

        const [path, hash] = link.getAttribute('href').split('#');

        link.setAttribute('href', `${path}?${params.toString()}${hash ? `#${hash}` : ''}`);

    });

}

// Chatten sitter i en iframe. Skicka källan till den, så att supporten ser var besökaren kom ifrån.
function sendToChat() {

    const attribution = getAttribution();

    if (!Object.keys(attribution).length) return;

    const iframe = document.querySelector('iframe[title="Korta ben Support chatt"]');

    if (!iframe || !iframe.contentWindow) return;

    iframe.contentWindow.postMessage({ type: 'kb-widget:attribution', attribution }, CHAT_ORIGIN);

}

export default function initTracking() {

    current = fromUrl();

    persist();
    trackClicks();
    carryToContactLinks();

    window.addEventListener('cookieconsent:change', persist);

    // Chatten laddas asynkront och kan ta en stund. Försök i tio sekunder.
    let tries = 0;
    const timer = window.setInterval(() => {
        sendToChat();
        if (++tries >= 10) window.clearInterval(timer);
    }, 1000);

}
