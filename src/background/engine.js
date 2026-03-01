import * as tf from '@tensorflow/tfjs';

// Dual-model references
let urlModel = null;
let domModel = null;

/**
 * Initializes the dual-model setup with untrained weights.
 */
async function initializeModels() {
    // 1. 1D-CNN for Sequential URL Characters
    if (!urlModel) {
        urlModel = tf.sequential();

        // Configuration: Assume input is an array of integer-encoded ASCII chars, padded to max length
        // Vocabulary size (ASCII) = 128, sequence max length = 200
        const VOCAB_SIZE = 128;
        const URL_MAX_LEN = 200;

        urlModel.add(tf.layers.embedding({
            inputDim: VOCAB_SIZE,
            outputDim: 32,
            inputLength: URL_MAX_LEN
        }));
        urlModel.add(tf.layers.conv1d({
            filters: 64,
            kernelSize: 5,
            activation: 'relu'
        }));
        urlModel.add(tf.layers.globalMaxPooling1d({}));
        urlModel.add(tf.layers.dense({ units: 32, activation: 'relu' }));
        urlModel.add(tf.layers.dense({ units: 1, activation: 'sigmoid' })); // Binary classification

        urlModel.compile({
            optimizer: 'adam',
            loss: 'binaryCrossentropy',
            metrics: ['accuracy']
        });
    }

    // 2. Standard DNN for HTLM DOM features extracted from content.js
    if (!domModel) {
        domModel = tf.sequential();

        // Configuration: Assume input is a flat numeric array of extracted structural/semantic features
        const DOM_FEATURES_DIM = 50;

        domModel.add(tf.layers.dense({
            units: 64,
            activation: 'relu',
            inputShape: [DOM_FEATURES_DIM]
        }));
        domModel.add(tf.layers.dropout({ rate: 0.3 }));
        domModel.add(tf.layers.dense({ units: 32, activation: 'relu' }));
        domModel.add(tf.layers.dense({ units: 1, activation: 'sigmoid' })); // Binary classification

        domModel.compile({
            optimizer: 'adam',
            loss: 'binaryCrossentropy',
            metrics: ['accuracy']
        });
    }
}

/**
 * Asynchronously performs binary threat classification using a dual-model TF.js pipeline.
 * Evaluates both sequential URL features and HTML DOM features.
 * 
 * @param {Array<number>} urlData - Integer array for sequential URL characters (target length 200).
 * @param {Array<number>} domData - Numeric array of HTML DOM features (target length 50).
 * @returns {Promise<boolean>} TRUE if threat detected, FALSE otherwise.
 */
export async function analyzeThreat(urlData, domData) {
    await initializeModels();

    // tf.tidy cleans up any intermediate tensors, avoiding memory leaks
    return tf.tidy(() => {
        try {
            // Check lengths for the prototype padding/truncation
            // (Assuming standard input shapes for demonstration purposes)
            const paddedUrlData = padOrTruncateSequence(urlData, 200);
            const paddedDomData = padOrTruncateSequence(domData, 50);

            // Create batch tensors of size [1, N]
            const urlTensor = tf.tensor2d([paddedUrlData]);
            const domTensor = tf.tensor2d([paddedDomData]);

            // Forward passes via the untrained models
            const urlPrediction = urlModel.predict(urlTensor);
            const domPrediction = domModel.predict(domTensor);

            // Extract inference scores
            const urlScore = urlPrediction.dataSync()[0];
            const domScore = domPrediction.dataSync()[0];

            // Ensemble combination (simple average for this implementation)
            const combinedScore = (urlScore + domScore) / 2;

            // Output binary threat classification based on a 0.5 threshold
            return combinedScore > 0.5;

        } catch (error) {
            console.error("[Shield-Net] Error during threat inference:", error);
            // Default classification to safe in case of errors
            return false;
        }
    });
}

/**
 * Helper to ensure the input data length matches the model's expected shape.
 * Used defensively since content.js inputs may vary.
 */
function padOrTruncateSequence(data, targetLength) {
    if (!Array.isArray(data)) return new Array(targetLength).fill(0);

    if (data.length > targetLength) {
        return data.slice(0, targetLength);
    } else if (data.length < targetLength) {
        const padding = new Array(targetLength - data.length).fill(0);
        return [...data, ...padding];
    }
    return data;
}

/**
 * Returns the loaded tfjs URL model.
 * Needed by the training script to fetch weights and apply online learning.
 */
export function getUrlModel() {
    return urlModel;
}
