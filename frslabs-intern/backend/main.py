from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, joinedload
from typing import List
import uuid


from models import ScanRequest, JobResponse, Site, Job, EnrichedCookieDB, RawCookie, JobStatus,SiteUpdateRequest
from database import get_db, engine, Base
from worker import process_scan_job

app = FastAPI(title="Cookie Scanner API")

@app.on_event("startup")
def on_startup():
    """Create database tables on startup if they don't exist."""
    Base.metadata.create_all(bind=engine)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


@app.get("/")
def read_root():
    return {"message": "Cookie Scanner API is running"}

@app.post("/scan", response_model=JobResponse)
def create_scan(scan_request: ScanRequest, db: Session = Depends(get_db)):
    """Finds or creates a site, then initiates a scan job."""
    try:
        site = db.query(Site).filter(Site.url == str(scan_request.url)).first()

        if not site:
            site = Site(
                url=str(scan_request.url),
                type=scan_request.type,
                version=scan_request.version,
                owner_name=scan_request.ownerName,
                owner_email=scan_request.ownerEmail,
            )
            db.add(site)
            db.commit()
            db.refresh(site)

        new_job = Job(
            site_id=site.id,
            status=JobStatus.QUEUED
        )
        db.add(new_job)
        db.commit()
        db.refresh(new_job)
        
        site.last_scan_job_id = new_job.id
        db.commit()
        
        process_scan_job.delay(str(new_job.id))
        
        return JobResponse(
            job_id=str(new_job.id),
            status=new_job.status
        )
        
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Failed to create scan: {str(e)}")
    
@app.get("/sites")
def get_sites(db: Session = Depends(get_db)):
    """Get all registered sites with their latest scan status."""
    try:
        sites_with_jobs = db.query(Site).options(
            joinedload(Site.jobs)
        ).order_by(Site.created_at.desc()).all()

        results = []
        for i, site in enumerate(sites_with_jobs):
            latest_job = None
            if site.last_scan_job_id:
                latest_job = next((job for job in site.jobs if job.id == site.last_scan_job_id), None)

            results.append({
                "id": str(site.id),
                "siteId": f"WEB{str(i + 1).zfill(3)}",
                "url": site.url,
                "scanStatus": latest_job.status if latest_job else "PENDING",
                "type": site.type,
                "version": site.version,
                "owner": site.owner_name,
                "created": site.created_at.strftime("%d/%m/%Y %H:%M:%S"),
                "updated": site.updated_at.strftime("%d/%m/%Y %H:%M:%S"),
                "status": "PUBLISHED" if latest_job and latest_job.status == JobStatus.COMPLETED else "PENDING",
                "lastScanJobId": str(site.last_scan_job_id) if site.last_scan_job_id else None
            })
        return results
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to fetch sites: {str(e)}")
    

@app.put("/site/{site_id}")
def update_site(site_id: str, site_update: SiteUpdateRequest, db: Session = Depends(get_db)):
    """Update an existing site's details."""
    site = db.query(Site).filter(Site.id == site_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Site not found")
    
    site.version = site_update.version
    site.owner_name = site_update.owner_name
    site.owner_email = site_update.owner_email
    site.type = site_update.type
    db.commit()
    db.refresh(site)
    return site

@app.delete("/site/{site_id}", status_code=204)
def delete_site(site_id: str, db: Session = Depends(get_db)):
    """Delete a site and all its associated jobs and cookies."""
    site = db.query(Site).filter(Site.id == site_id).first()
    if not site:
        raise HTTPException(status_code=404, detail="Site not found")
    
    db.delete(site)
    db.commit()
    return {"message": "Site deleted successfully"}


@app.get("/result/{job_id}", response_model=dict)
def get_scan_result(job_id: str, db: Session = Depends(get_db)):
    """Get complete scan result for a specific job."""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")

    if job.status != JobStatus.COMPLETED:
        return {"status": job.status, "message": "Scan not completed yet."}
    
    enriched_cookies = db.query(EnrichedCookieDB).filter(EnrichedCookieDB.job_id == job.id).all()

    raw_cookies_dict = {rc.name: rc for rc in db.query(RawCookie).filter(RawCookie.job_id == job.id).all()}

    cookie_results = []
    for ec in enriched_cookies:

        raw_cookie = raw_cookies_dict.get(ec.normalized_name) 
        cookie_results.append({
            "name": ec.normalized_name,
            "category": ec.type,
            "domain": ec.base_domain,
            "purpose": ec.description,
            "duration_human": ec.duration_human,
            "secure": raw_cookie.secure if raw_cookie else False,
            "httpOnly": raw_cookie.httponly if raw_cookie else False,
            "vendor": ec.kb_source or ec.base_domain
        })

    return {
        "url": job.site.url,
        "scannedAt": job.completed_at.isoformat(),
        "totalCookies": job.total_cookies,
        "summaryByCategory": job.summary_by_category,
        "cookies": cookie_results
    }
    
@app.get("/status/{job_id}", response_model=dict)
def get_job_status(job_id: str, db: Session = Depends(get_db)):
    """Get the status of a specific job."""
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    return {
        "job_id": str(job.id),
        "status": job.status,
        "error": job.error
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)