import './popup.css';

document.addEventListener('DOMContentLoaded', () => {
    const toggleInput = document.getElementById('protection-toggle');
    const statusIndicator = document.querySelector('.status-indicator');
    const scanBtn = document.getElementById('scan-now');

    toggleInput.addEventListener('change', (e) => {
        if (e.target.checked) {
            statusIndicator.classList.add('active');
        } else {
            statusIndicator.classList.remove('active');
        }
    });

    scanBtn.addEventListener('click', () => {
        scanBtn.textContent = 'Scanning...';
        scanBtn.style.opacity = '0.7';

        // Simulate sending message to content script
        setTimeout(() => {
            scanBtn.textContent = 'Force Deep Scan';
            scanBtn.style.opacity = '1';
        }, 1500);
    });
});
