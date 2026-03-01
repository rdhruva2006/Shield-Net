import * as tf from '@tensorflow/tfjs';

// Setup backend endpoint for weight synchronization
const BACKEND_SYNC_URL = 'http://localhost:8000/sync-weights';

/**
 * Executes a local autonomous training loop on user-flagged threat data.
 * Computes the difference (deltas) between pre-training and post-training weights.
 * Securely transmits ONLY these mathematical weight arrays to the backend server.
 * Strictly avoids sending raw URLs or any user telemetry.
 * 
 * @param {tf.Sequential | tf.LayersModel} model - The TensorFlow.js model to fine-tune.
 * @param {tf.Tensor | Array} xTrainData - The input features for the flagged data.
 * @param {tf.Tensor | Array} yTrainData - The corresponding label indicating threat presence.
 */
export async function trainLocalModel(model, xTrainData, yTrainData, clientId = 'anonymous_client', modelType = 'url_cnn') {
    try {
        console.log("[Shield-Net] Initiating local autonomous training loop...");

        // Return early if local data is empty or undefined
        if (!xTrainData || !yTrainData || (Array.isArray(xTrainData) && xTrainData.length === 0) || (Array.isArray(yTrainData) && yTrainData.length === 0)) {
            console.warn("[Shield-Net] Training aborted: Empty or undefined training data.");
            return;
        }

        const flattenToNumbers = (data) => {
            if (data instanceof tf.Tensor) return data;
            const flatArray = Array.isArray(data) ? data.flat(Infinity) : [data];
            return flatArray.map(item => Number(item) || 0);
        };

        const xFlat = flattenToNumbers(xTrainData);
        const yFlat = flattenToNumbers(yTrainData);

        // Return early if flattened arrays are empty
        if (!(xTrainData instanceof tf.Tensor) && xFlat.length === 0) return;
        if (!(yTrainData instanceof tf.Tensor) && yFlat.length === 0) return;

        // Ensure input data is in tensor format
        // Wrapping in an extra array ensures a batch dimension of size 1, since the model expects [batch_size, features]
        const xTrain = xTrainData instanceof tf.Tensor ? xTrainData : tf.tensor([xFlat]);
        const yTrain = yTrainData instanceof tf.Tensor ? yTrainData : tf.tensor([yFlat]);

        // 1. Extract Pre-Training Weights
        // tf.LayersModel.getWeights() returns an array of tf.Tensor, representing layer weights and biases.
        const preTensors = model.getWeights();
        // Since getWeights() returns Tensors, we read their current data synchronously into simple arrays.
        const preWeights = preTensors.map(t => t.dataSync());

        // 2. Trigger model.fit() on the user-flagged local instance
        await model.fit(xTrain, yTrain, {
            epochs: 1, // Online learning updates typically adapt slowly via smaller increments
            batchSize: 1,
            shuffle: false,
            verbose: 0
        });

        // 3. Extract Post-Training Weights
        const postTensors = model.getWeights();
        const postWeights = postTensors.map(t => t.dataSync());

        // 4. Compute Weight Deltas
        const weightDeltas = [];

        for (let i = 0; i < preWeights.length; i++) {
            const pre = preWeights[i];
            const post = postWeights[i];

            // Computes mathematically: delta = post - pre
            // and Standardize output to a flat Array for JSON stringification
            for (let j = 0; j < pre.length; j++) {
                weightDeltas.push(post[j] - pre[j]);
            }
        }

        console.log("[Shield-Net] Local training loop completed. Deltas calculated.");

        // Clean up input tensors if automatically generated within this scope
        if (!(xTrainData instanceof tf.Tensor)) xTrain.dispose();
        if (!(yTrainData instanceof tf.Tensor)) yTrain.dispose();

        // 5. Secure Sync to the FastAPI server
        await syncWeightDeltas(clientId, modelType, weightDeltas);

    } catch (error) {
        console.error("[Shield-Net] Error executing autonomous local training:", error);
    }
}

/**
 * Helper to securely transmit model deltas to the FastAPI sync loop endpoint.
 * The payload is strictly a mathematical array; no telemetry is attached.
 * 
 * @param {Array<Array<number>>} deltas - Nested arrays representing the weight updates.
 */
async function syncWeightDeltas(clientId, modelType, deltas) {
    try {
        console.log(`[Shield-Net] Synchronizing weight deltas with backend at ${BACKEND_SYNC_URL}...`);

        // Structured payload with only mathematical weight adjustments
        const payload = {
            client_id: clientId,
            model_type: modelType,
            weight_deltas: deltas
        };

        const response = await fetch(BACKEND_SYNC_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`Server returned status: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        console.log("[Shield-Net] Backend successfully received and merged weight deltas:", data);

    } catch (error) {
        console.error("[Shield-Net] Failed to sync model weight deltas:", error);
    }
}
