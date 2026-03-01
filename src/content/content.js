console.log('Shield Net content script loaded.');

// Simulating DOM parsing interaction
const observeDOM = () => {
    const bodyText = document.body.innerText;
    console.log(`[Shield Net] Analyzed ${bodyText.length} characters on the page.`);

    // Example sending data to background
    try {
        chrome.runtime.sendMessage({ type: 'ANALYZE_DOM', data: bodyText.substring(0, 500) }, (response) => {
            if (chrome.runtime.lastError) {
                // Handle no listener yet etc.
                console.debug('Background worker not ready or no response.');
            } else {
                console.log('[Shield Net] Background response:', response);
            }
        });
    } catch (err) {
        console.error('Failed to communicate with Shield Net background script', err);
    }
};

// Run on load
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observeDOM);
} else {
    observeDOM();
}
