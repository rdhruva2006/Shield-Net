/**
 * Shield Net Content Scanner (engine.js)
 * Executes on every page load to gather URL and DOM metrics, 
 * passes data to background ML inference, and triggers training logic if a threat is detected.
 */

console.log('[Shield Net] Content Scanner engine.js loaded.');

// Helper to encode URL string to ASCII integer array
function extractUrlFeatures(urlStr, targetLength = 200) {
    const chars = urlStr.split('');
    const asciiArr = chars.map(c => c.charCodeAt(0));
    // Provide an array directly, truncation/padding is handled safely in the background script
    return asciiArr;
}

// Helper to extract basic HTML DOM features
function extractDomFeatures() {
    const numLinks = document.querySelectorAll('a').length;
    const numImages = document.querySelectorAll('img').length;
    const numScripts = document.querySelectorAll('script').length;
    const numIframes = document.querySelectorAll('iframe').length;
    const numForms = document.querySelectorAll('form').length;

    // Total text length (approximate size of body)
    const textLength = document.body ? document.body.innerText.length : 0;

    // We construct a numeric array. Our engine expects 50 dimensions, 
    // so we populate the first few elements and let the background script pad the rest
    return [
        numLinks,
        numImages,
        numScripts,
        numIframes,
        numForms,
        textLength,
    ];
}

async function runScanner() {
    try {
        const urlStr = window.location.href;
        console.log(`[Shield Net] Scanning URL: ${urlStr}`);

        const urlData = extractUrlFeatures(urlStr);
        const domData = extractDomFeatures();

        // Send payload to Background Service Worker for ML Inference
        chrome.runtime.sendMessage({
            type: 'ANALYZE_THREAT',
            payload: { urlData, domData }
        }, (response) => {
            if (chrome.runtime.lastError) {
                console.debug('[Shield Net] Background worker not ready or no response.');
                return;
            }

            if (response && response.status === 'success') {
                const isThreat = response.isThreat;
                console.log(`[Shield Net] Threat classification result: ${isThreat ? 'DANGER' : 'SAFE'}`);

                if (isThreat) {
                    handleThreatDetected(urlData, domData);
                }
            } else {
                console.warn('[Shield Net] Invalid response from ANALYZE_THREAT:', response);
            }
        });
    } catch (err) {
        console.error('[Shield Net] Error running scanner:', err);
    }
}

function handleThreatDetected(urlData, domData) {
    console.warn('[Shield Net] High threat probability detected. Triggering local actions.');

    // 1. Increment local storage 'threats_banned'
    chrome.storage.local.get(['threats_banned'], (result) => {
        let currentCount = result.threats_banned || 0;
        currentCount += 1;
        chrome.storage.local.set({ threats_banned: currentCount }, () => {
            console.log(`[Shield Net] threats_banned incremented to ${currentCount}`);
        });
    });

    // 2. Trigger local training with the flagged metadata
    chrome.runtime.sendMessage({
        type: 'TRIGGER_TRAINING',
        payload: { urlData, domData }
    }, (response) => {
        if (chrome.runtime.lastError) {
            console.debug('[Shield Net] Failed to send TRIGGER_TRAINING. Background may be inactive.');
            return;
        }
        console.log('[Shield Net] TRIGGER_TRAINING response:', response);
    });
}

// Run scanner based on document load state
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runScanner);
} else {
    runScanner();
}

// Listen for mock threat triggers from the webpage (e.g. from the Google console)
window.addEventListener('SHIELD_NET_TRIGGER_MOCK_THREAT', () => {
    console.log('[Shield Net] Received SHIELD_NET_TRIGGER_MOCK_THREAT event.');
    chrome.runtime.sendMessage({ type: 'SIMULATE_THREAT' }, (response) => {
        if (chrome.runtime.lastError) {
            console.debug('[Shield Net] Failed to send SIMULATE_THREAT. Background may be inactive.');
            return;
        }
        console.log('[Shield Net] SIMULATE_THREAT response:', response);
    });
});
