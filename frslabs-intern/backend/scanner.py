import asyncio
from typing import List, Dict, Optional
from playwright.async_api import async_playwright, Browser

class PlaywrightScanner:
    def __init__(self):
        self.browser: Optional[Browser] = None
        self.playwright: Optional[async_playwright] = None
        
    async def initialize(self):
        """Initialize browser"""
        self.playwright = await async_playwright().start()
        self.browser = await self.playwright.chromium.launch(headless=True)
    
    async def close(self):
        """Close browser"""
        if self.browser:
            await self.browser.close()
        if self.playwright:
            await self.playwright.stop()
    
    async def scan_url(self, url: str, options: Dict) -> Dict:
        """Scan URL and collect cookies"""
        context = await self.browser.new_context(
            user_agent='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36'
        )
        page = await context.new_page()
        
        # --- ADDED BACK: Logic to capture Set-Cookie headers ---
        set_cookie_headers = []
        async def handle_response(response):
            try:
                headers = await response.all_headers()
                if 'set-cookie' in headers:
                    set_cookie_headers.append({
                        'url': response.url,
                        'headers': headers['set-cookie']
                    })
            except Exception as e:
                print(f"Could not get headers for {response.url}: {e}")

        page.on('response', handle_response)
        # --- END OF ADDED BACK CODE ---

        try:
            await page.goto(url, wait_until='domcontentloaded', timeout=60000)
            await asyncio.sleep(options.get('wait_seconds', 10))
            await self._auto_scroll(page)
            await self._click_consent_button(page)
            
            # Collect cookies from browser context (most comprehensive method)
            browser_cookies = await context.cookies()
            
            # --- ADDED BACK: Collect cookies from document.cookie ---
            js_cookies = await page.evaluate("document.cookie")
            
            return {
                'browser_cookies': browser_cookies,
                'js_cookies': js_cookies,
                'set_cookie_headers': set_cookie_headers,
                'visited_url': url
            }
            # --- END OF ADDED BACK CODE ---
        
        finally:
            await context.close()
    
    async def _auto_scroll(self, page):
        """Auto-scroll page to trigger lazy-loaded content"""
        await page.evaluate("""
            async () => {
                await new Promise((resolve) => {
                    let totalHeight = 0;
                    const distance = 100;
                    const timer = setInterval(() => {
                        const scrollHeight = document.body.scrollHeight;
                        window.scrollBy(0, distance);
                        totalHeight += distance;
                        if (totalHeight >= scrollHeight){
                            clearInterval(timer);
                            resolve();
                        }
                    }, 100);
                });
            }
        """)
    
    async def _click_consent_button(self, page):
        """Try to click common consent buttons"""
        selectors = [
            'button:has-text("Accept")', 'button:has-text("Accept All")',
            'button:has-text("I Accept")', '[id*="accept"]', '[class*="accept"]'
        ]
        for selector in selectors:
            try:
                button = page.locator(selector).first
                if await button.is_visible(timeout=2000):
                    await button.click(timeout=2000)
                    await page.wait_for_timeout(1000)
                    break
            except Exception:
                continue