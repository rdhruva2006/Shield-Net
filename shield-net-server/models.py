from sqlalchemy import Column, Integer, String, Float, ARRAY, DateTime
from database import Base
import datetime

class MasterModel(Base):
    __tablename__ = "master_models"

    id = Column(Integer, primary_key=True, index=True)
    model_type = Column(String, index=True) # e.g., "url_cnn" or "dom_dnn"
    weights = Column(ARRAY(Float)) # Master aggregated weights
    version = Column(Integer, default=1)
    last_updated = Column(DateTime, default=datetime.datetime.utcnow)

class ClientUpdate(Base):
    __tablename__ = "client_updates"
    
    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(String, index=True) # Anonymized UUID for the reporting client
    model_type = Column(String, index=True)
    weight_deltas = Column(ARRAY(Float)) # The difference applied by the client
    processed = Column(Integer, default=0) # 0 = pending, 1 = aggregated into master
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)
