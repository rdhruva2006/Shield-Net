[Shield-Net_README.md](https://github.com/user-attachments/files/29559651/Shield-Net_README.md)
# Shield-Net

A Chrome extension (Manifest V3) that detects phishing and malicious sites **on-device**, and improves itself over time through **federated learning** — without ever sending raw browsing data off the client.

## Architecture

```
┌─────────────────────────┐
│   Browser Extension      │
│  ┌────────────────────┐ │
│  │ content.js          │ │  scans page DOM
│  │ engine.js (content) │ │  extracts URL/DOM features
│  └────────┬───────────┘ │
│           │              │
│  ┌────────▼───────────┐ │
│  │ background/engine.js│ │  dual TF.js inference
│  │ background/trainer.js│ │  on-device fine-tuning
│  └────────┬───────────┘ │
└───────────┼──────────────┘
            │ weight deltas ONLY
            ▼
┌─────────────────────────┐
│   FastAPI + PostgreSQL   │
│   FedAvg aggregation     │
│   Versioned master model │
└─────────────────────────┘
```

## How it works

1. **Dual-model on-device inference** (TensorFlow.js, runs entirely in the browser's background service worker):
   - A **1D-CNN** over integer-encoded URL character sequences (vocab size 128, max length 200) for sequential pattern detection.
   - A **DNN** over 50 extracted structural/semantic DOM features.
   - Both output a binary threat probability (sigmoid).

2. **On-device federated learning**: when a user flags a threat, the extension fine-tunes the local model for one epoch, computes the delta between pre- and post-training weights, and transmits **only that delta** (never the raw URL, DOM content, or any browsing telemetry) to the backend.

3. **Server-side FedAvg aggregation**: a FastAPI + PostgreSQL backend collects weight deltas from multiple clients, waits for a minimum quorum (5 clients) to protect against individual privacy leakage, averages the deltas, and applies them to a versioned master model that clients can pull down.

## Tech Stack

**Extension**
- Manifest V3 Chrome Extension
- React 19 (popup UI)
- TensorFlow.js (`@tensorflow/tfjs`) — on-device model inference & training
- TailwindCSS 4, Vite (`@crxjs/vite-plugin`)

**Backend**
- FastAPI
- SQLAlchemy ORM
- PostgreSQL (`psycopg2`) — stores master model weights and pending client updates
- Federated Averaging (FedAvg) implemented from scratch as a background task

## Running Locally

### Backend
```bash
pip install -r requirements.txt
cd shield-net-server
# Configure your PostgreSQL connection in database.py
python main.py
```

### Extension
```bash
npm install
npm run build
# Load the /dist folder as an unpacked extension in chrome://extensions
```

## Status

Hackathon build — federated aggregation logic works end-to-end; model weight shapes are currently a placeholder length pending full TF.js model export/import integration.
