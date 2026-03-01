import * as tf from '@tensorflow/tfjs';
import { trainLocalModel } from './trainer.js';
import { analyzeThreat, getUrlModel } from './engine.js';

console.log('Shield Net Service Worker Initialized');
console.log('Using TensorFlow.js variant in background.');

// State for popup UI
let isProtected = true;
let threatCount = 0;
let lastSync = null;

chrome.runtime.onInstalled.addListener(() => {
    console.log('Extension installed and Service Worker active.');
    // Simulated sync time for initial load aesthetics
    lastSync = Date.now() - 1000 * 60 * 5;
});

// Example of background task listening for messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'ANALYZE_THREAT') {
        const { urlData, domData } = message.payload;
        console.log('[Shield-Net] Received threat analysis request from:', sender.tab?.url);

        analyzeThreat(urlData, domData).then(isThreat => {
            if (isThreat) {
                threatCount++; // Update local session stats
            }
            sendResponse({ status: 'success', isThreat });
        }).catch(err => {
            console.error('[Shield-Net] Error during threat inference:', err);
            sendResponse({ status: 'error', isThreat: false });
        });

        return true; // async response
    } else if (message.type === 'TRIGGER_TRAINING') {
        console.log('[Shield-Net] Received local training trigger from:', sender.tab?.url);
        const { urlData } = message.payload;
        const model = getUrlModel();

        if (model) {
            // Initiate background training (labels are 1 for threats)
            trainLocalModel(model, urlData, [1]);
            sendResponse({ status: 'training_started' });
        } else {
            console.warn('[Shield-Net] Model not initialized yet. Cannot trigger training.');
            sendResponse({ status: 'model_not_ready' });
        }

    } else if (message.type === 'GET_STATS') {
        // Send current stats to the popup
        sendResponse({
            isProtected,
            threatCount,
            lastSync
        });
    } else if (message.type === 'SET_PROTECTION') {
        // Update protection status based on user toggle in popup
        isProtected = message.payload;
        console.log(`[Shield-Net] Protection status changed to: ${isProtected}`);
        sendResponse({ status: 'Updated' });
    } else if (message.type === 'SIMULATE_THREAT') {
        console.log('[Shield-Net] Received manual threat simulation.');

        // Directly increment the threats_banned value
        chrome.storage.local.get(['threats_banned'], (result) => {
            let currentCount = result.threats_banned || 0;
            currentCount += 1;
            chrome.storage.local.set({ threats_banned: currentCount }, () => {
                console.log(`[Shield-Net] threats_banned incremented to ${currentCount}`);
            });
        });

        // Manually trigger the trainLocalModel() function
        const model = getUrlModel();
        if (model) {
            const dummyUrlData = message.payload?.urlData || Array(200).fill(116); // 't' ascii for dummy
            trainLocalModel(model, dummyUrlData, [1]);
            console.log('Simulation Successful');
            sendResponse({ status: 'simulation_successful' });
        } else {
            console.warn('[Shield-Net] Model not initialized yet. Simulation failed.');
            sendResponse({ status: 'model_not_ready' });
        }
    }

    // Return true to indicate we wish to send a response asynchronously (if needed later)
    return true;
});
// Explicitly expose the function to the global scope for debugging
self.trainLocalModel = trainLocalModel;