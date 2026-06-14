const puppeteer = require('puppeteer');

(async () => {
  const browser = await puppeteer.launch();
  const page = await browser.newPage();
  
  // Set localStorage by evaluating before navigation
  await page.evaluateOnNewDocument(() => {
    localStorage.setItem('access_token', 'test_token');
    localStorage.setItem('themeMode', 'dark');
  });

  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', error => console.log('PAGE ERROR:', error.message));
  
  await page.goto('http://localhost:5173', {waitUntil: 'networkidle0'});
  await browser.close();
})();
