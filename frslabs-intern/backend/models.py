from datetime import datetime
from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, HttpUrl
from sqlalchemy import (
    Column, String, DateTime, Integer, JSON, Float,
    Boolean, Text, ForeignKey
)
from sqlalchemy.orm import relationship
from sqlalchemy.dialects.postgresql import UUID
import uuid

# Use a single Base for all models, imported from database.py
from database import Base

class JobStatus(str, Enum):
    QUEUED = "QUEUED"
    RUNNING = "RUNNING"
    ENRICHING = "ENRICHING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"

# Pydantic models (for API requests/responses)
class ScanOptions(BaseModel):
    accept_consent: bool = False
    simulate_user_actions: List[str] = ["scroll"]
    headless: bool = True
    wait_seconds: int = 10

class ScanRequest(BaseModel):
    url: HttpUrl
    type: Optional[str] = 'ROOT'
    version: Optional[str] = None
    ownerName: Optional[str] = None
    ownerEmail: Optional[str] = None
    options: ScanOptions = ScanOptions()

class JobResponse(BaseModel):
    job_id: str
    status: JobStatus

class SiteUpdateRequest(BaseModel):
    version: str
    owner_name: str
    owner_email: str
    type: str

# --- SQLAlchemy Models (for Database Tables) ---

class Site(Base):
    """Master table for all registered websites."""
    __tablename__ = "sites"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    url = Column(Text, nullable=False, unique=True)
    type = Column(String, nullable=False)
    version = Column(String)
    owner_name = Column(Text, nullable=False)
    owner_email = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    last_scan_job_id = Column(UUID(as_uuid=True), nullable=True)
    last_scan_date = Column(DateTime, nullable=True)

    jobs = relationship("Job", back_populates="site")

class Job(Base):
    """Table for every individual scan job."""
    __tablename__ = "jobs"
    
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    site_id = Column(UUID(as_uuid=True), ForeignKey("sites.id"), nullable=False)
    
    status = Column(String, default=JobStatus.QUEUED)
    error = Column(Text)
    created_at = Column(DateTime, default=datetime.utcnow)
    started_at = Column(DateTime)
    completed_at = Column(DateTime)
    
    total_cookies = Column(Integer)
    summary_by_category = Column(JSON)
    
    site = relationship("Site", back_populates="jobs")

class RawCookie(Base):
    """Table for raw cookie data from a scan."""
    __tablename__ = "raw_cookies"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    job_id = Column(UUID(as_uuid=True), ForeignKey("jobs.id"), nullable=False)
    
    name = Column(Text, nullable=False)
    value = Column(Text)
    domain = Column(Text)
    path = Column(Text)
    expiry_epoch = Column(Float)
    secure = Column(Boolean)
    httponly = Column(Boolean)
    samesite = Column(Text)
    source = Column(Text)

class EnrichedCookieDB(Base):
    """Table for processed, enriched cookie data."""
    __tablename__ = "enriched_cookies"
    
    id = Column(Integer, primary_key=True, autoincrement=True)
    job_id = Column(UUID(as_uuid=True), ForeignKey("jobs.id"), nullable=False)
    
    normalized_name = Column(Text)
    base_domain = Column(Text)
    description = Column(Text)
    type = Column(Text)
    
    # --- ADDED THIS LINE ---
    confidence = Column(Float)
    
    duration_iso = Column(Text)
    duration_human = Column(Text)
    kb_source = Column(Text)
    llm_prompt = Column(Text)
    llm_response = Column(Text)
    is_third_party = Column(Boolean, default=False)

