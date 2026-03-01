from fastapi import FastAPI, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from typing import List
import database
import models
import schemas
import math

app = FastAPI(title="Shield Net Server")

# Create tables if they don't exist
models.Base.metadata.create_all(bind=database.engine)

@app.get("/")
def read_root():
    return {"status": "Shield Net Federal Learning Server Running."}

def process_fedavg(db: Session, model_type: str):
    """
    Background task to process pending weight deltas using Federated Averaging (FedAvg).
    This function finds all unprocessed client updates, averages the deltas,
    and applies them to the master model weights.
    """
    # Find the master model
    master = db.query(models.MasterModel).filter(models.MasterModel.model_type == model_type).first()
    
    if not master:
        # Create a blank master model if one doesn't exist.
        # Ideally, this should be initialized elsewhere with standard initialized weights matching the extension models (CNN/DNN).
        # We assume 10,000 floats as a placeholder shape. In production, this length matches the flattened TF.js model weights.
        master = models.MasterModel(
            model_type=model_type,
            weights=[0.0] * 10000, 
            version=1
        )
        db.add(master)
        db.commit()
    
    # Get unprocessed updates
    updates = db.query(models.ClientUpdate).filter(
        models.ClientUpdate.model_type == model_type,
        models.ClientUpdate.processed == 0
    ).all()
    
    # We need a minimum number of updates to prevent individual client privacy leakage and for statistically significant learning
    MIN_CLIENTS_PER_ROUND = 5
    if len(updates) < MIN_CLIENTS_PER_ROUND:
        return # Wait for more clients
    
    # FedAvg Implementation
    num_clients = len(updates)
    
    # Ensure all updates have identical shapes to the master weights
    master_weight_len = len(master.weights)
    valid_updates = [u for u in updates if len(u.weight_deltas) == master_weight_len]
    
    if not valid_updates:
        print(f"Skipping FedAvg for {model_type}: shape mismatch.")
        return

    num_valid = len(valid_updates)

    # 1. Sum up all weight deltas
    aggregated_deltas = [0.0] * master_weight_len
    
    for update in valid_updates:
        for i in range(master_weight_len):
            aggregated_deltas[i] += update.weight_deltas[i]
            
    # 2. Average the updates (FedAvg step)
    for i in range(master_weight_len):
        aggregated_deltas[i] /= num_valid
        
    # 3. Apply the averaged delta securely
    # In a full Secure Aggregation setup, we might clip gradients, handle Byzantine clients, etc.
    new_weights = list(master.weights)
    for i in range(master_weight_len):
        new_weights[i] += aggregated_deltas[i]
        
    # Update the master model and version
    master.weights = new_weights
    master.version += 1
    
    # Mark handled updates as processed to prevent double counting
    for update in valid_updates:
        update.processed = 1
        
    db.commit()
    print(f"FedAvg completed for {model_type}. Master upgraded to version {master.version}")

@app.post("/sync-weights", response_model=schemas.SyncResponse)
def sync_weights(request: schemas.WeightSyncRequest, background_tasks: BackgroundTasks, db: Session = Depends(database.get_db)):
    """
    Accepts anonymized weight deltas (float arrays) from an extension client, stores the delta,
    and queues up the Federated Averaging process.
    """
    
    # Persist the update into the database
    new_update = models.ClientUpdate(
        client_id=request.client_id,
        model_type=request.model_type,
        weight_deltas=request.weight_deltas,
        processed=0
    )
    
    db.add(new_update)
    db.commit()
    
    # Queue up the federated averaging in the background so the client doesn't block
    background_tasks.add_task(process_fedavg, db, request.model_type)
    
    return schemas.SyncResponse(status="success", message="Weight update received and queued for aggregation.")


@app.get("/master-weights/{model_type}", response_model=schemas.ModelResponse)
def get_master_weights(model_type: str, db: Session = Depends(database.get_db)):
    """
    Extension clients will call this to download the current optimized global model.
    """
    master = db.query(models.MasterModel).filter(models.MasterModel.model_type == model_type).first()
    
    if not master:
        raise HTTPException(status_code=404, detail="Master model not initialized yet.")
        
    return schemas.ModelResponse(
        version=master.version,
        weights=master.weights
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
