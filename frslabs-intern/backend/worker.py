import asyncio
from celery import Celery
from sqlalchemy.orm import sessionmaker
from scanner import PlaywrightScanner
from enrichment import CookieEnricher
from models import Job, Site, JobStatus, RawCookie, EnrichedCookieDB
from database import engine
import os
import sys
from datetime import datetime
from collections import Counter

if sys.platform == 'win32':
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

celery_app = Celery('cookie_worker',
                    broker=os.getenv('REDIS_URL', 'redis://localhost:6379/0'),
                    backend=os.getenv('REDIS_URL', 'redis://localhost:6379/0'))

SessionLocal = sessionmaker(bind=engine)

@celery_app.task(bind=True, max_retries=3, default_retry_delay=60)
def process_scan_job(self, job_id: str):
    """Main worker task to process a scan job."""
    loop = asyncio.new_event_loop()
    asyncio.set_event_loop(loop)
    try:
        loop.run_until_complete(async_process_scan_job(job_id))
    finally:
        loop.close()

async def async_process_scan_job(job_id: str):
    """Async implementation of job processing."""
    db = SessionLocal()
    scanner = None
    job = None 
    try:
        job = db.query(Job).filter(Job.id == job_id).first()
        if not job:
            print(f"❌ Job {job_id} not found.")
            return

        job.status = JobStatus.RUNNING
        job.started_at = datetime.utcnow()
        db.commit()
      
        scanner = PlaywrightScanner()
        await scanner.initialize()
        
        raw_data = await scanner.scan_url(job.site.url, {})
    
        cookies = raw_data['browser_cookies']
        for cookie in cookies:
            db.add(RawCookie(
                job_id=job.id, name=cookie['name'], value=cookie.get('value', ''),
                domain=cookie.get('domain', ''), path=cookie.get('path', '/'),
                expiry_epoch=cookie.get('expires'), secure=cookie.get('secure', False),
                httponly=cookie.get('httpOnly', False), 
                samesite=cookie.get('sameSite', 'None'), source='browser'
            ))
        db.commit()
      
        job.status = JobStatus.ENRICHING
        db.commit()
    
        api_key = os.getenv('GOOGLE_API_KEY')
        db_path = os.getenv('COOKIE_DB_PATH', 'exhaustive_cookie_database.json')
        enricher = CookieEnricher(google_api_key=api_key, cookie_db_path=db_path)
        
        enrichment_cache = {}
        enriched_list = []
        for cookie in cookies:
            enriched = await enricher.enrich_cookie(cookie, job.site.url, enrichment_cache)
            enriched_list.append(enriched)
            db.add(EnrichedCookieDB(
                job_id=job.id, normalized_name=enriched['cookie'],
                base_domain=enriched['domain'], description=enriched['description'],
                duration_iso=enriched['duration_iso'], duration_human=enriched['duration_human'],
                type=enriched['type'], confidence=enriched['confidence'],
                kb_source=enriched.get('kb_source'), is_third_party=enriched['is_third_party']
            ))
        db.commit()
        
        category_counts = Counter([e['type'] for e in enriched_list])
        job.status = JobStatus.COMPLETED
        job.completed_at = datetime.utcnow()
        job.total_cookies = len(cookies)
        job.summary_by_category = dict(category_counts)
        
        site = db.query(Site).filter(Site.id == job.site_id).first()
        if site:
            site.last_scan_job_id = job.id
            site.last_scan_date = job.completed_at
        
        db.commit()
        print(f"✅ Scan completed successfully for job_id: {job_id}")
        
    except Exception as e:
        print(f"❌ Error in scan job {job_id}: {e}")
        if job:
            job.status = JobStatus.FAILED
            job.error = str(e)
            job.completed_at = datetime.utcnow()
            db.commit()
    finally:
        if scanner:
            await scanner.close()
        db.close()