from pydantic import BaseModel
from typing import List

class WeightSyncRequest(BaseModel):
    client_id: str
    model_type: str # 'url_cnn' or 'dom_dnn'
    weight_deltas: List[float] # Anonymized weight differences from client training
    
class SyncResponse(BaseModel):
    status: str
    message: str
    
class ModelRequest(BaseModel):
    model_type: str

class ModelResponse(BaseModel):
    version: int
    weights: List[float]
