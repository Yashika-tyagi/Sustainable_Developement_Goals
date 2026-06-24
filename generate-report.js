const http = require('http');
const fs = require('fs');
const path = require('path');

// --- Start Local Server ---
const PORT = 3000;
const server = http.createServer((req, res) => {
    let filePath = '.' + req.url;
    if (filePath === './') {
        filePath = './index.html';
    }
    
    filePath = path.resolve(filePath);
    const extname = String(path.extname(filePath)).toLowerCase();
    const mimeTypes = {
        '.html': 'text/html',
        '.js': 'text/javascript',
        '.css': 'text/css',
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.svg': 'image/svg+xml'
    };

    const contentType = mimeTypes[extname] || 'application/octet-stream';

    fs.readFile(filePath, (error, content) => {
        if (error) {
            if (error.code === 'ENOENT') {
                res.writeHead(404, { 'Content-Type': 'text/html' });
                res.end('<h1>404 Not Found</h1>', 'utf-8');
            } else {
                res.writeHead(500, { 'Content-Type': 'text/html' });
                res.end(`<h1>Server Error: ${error.code}</h1>`, 'utf-8');
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, async () => {
    console.log(`[Server] Running locally at http://localhost:${PORT}`);
    
    try {
        await runPuppeteerAutomation();
    } catch (err) {
        console.error('[Automation Error]', err);
    } finally {
        console.log('[Server] Shutting down...');
        server.close();
        process.exit(0);
    }
});

// --- Puppeteer Automation script ---
async function runPuppeteerAutomation() {
    let puppeteer;
    try {
        puppeteer = require('puppeteer');
    } catch (e) {
        console.log('[Puppeteer] Installing puppeteer dependency. Please wait...');
        const execSync = require('child_process').execSync;
        execSync('npm install puppeteer --no-save', { stdio: 'inherit' });
        puppeteer = require('puppeteer');
    }

    // Helper sleep function
    const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

    console.log('[Puppeteer] Launching headless browser...');
    const browser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    
    // Set desktop resolution
    await page.setViewport({ width: 1280, height: 800 });

    console.log('[Puppeteer] Navigating to http://localhost:3000');
    // Open app and clear localStorage to start fresh
    await page.goto(`http://localhost:3000`, { waitUntil: 'networkidle2' });
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle2' });

    // --- SCREENSHOT 1: Onboarding Modal ---
    console.log('[Puppeteer] Capturing Step 1 of Onboarding...');
    // Ensure the modal is active
    await page.waitForSelector('#calculatorModal.active');
    // Take screenshot of modal onboarding
    await page.screenshot({ path: 'screenshot-onboarding.png' });
    console.log('[Puppeteer] Saved: screenshot-onboarding.png');

    // --- Onboarding interactions ---
    console.log('[Puppeteer] Filling onboarding questions...');
    // Step 1: User name
    await page.focus('#userNameInput');
    await page.keyboard.press('Backspace');
    await page.keyboard.type('Alex Green');
    
    // Next
    await page.click('#modalNextBtn');
    await delay(500); // Allow step change animation

    // Step 2: Commute Mode & Distance
    await page.select('#baseCommuteMode', 'petrol-car');
    // drag commute slider to ~200 km
    await page.evaluate(() => {
        const slider = document.getElementById('baseCommuteDistance');
        slider.value = 250;
        slider.dispatchEvent(new Event('input'));
    });
    await delay(300);
    await page.click('#modalNextBtn');
    await delay(500);

    // Step 3: Diet
    // Select Vegetarian (third input)
    await page.evaluate(() => {
        const radios = document.querySelectorAll('input[name="baseDiet"]');
        radios[2].checked = true; // index 2 is vegetarian
        radios[2].dispatchEvent(new Event('change'));
    });
    await delay(300);
    await page.click('#modalNextBtn');
    await delay(500);

    // Step 4: Household Energy
    await page.evaluate(() => {
        const elec = document.getElementById('baseElectricity');
        elec.value = 120;
        elec.dispatchEvent(new Event('input'));
        
        const heating = document.getElementById('baseHeating');
        heating.value = 70;
        heating.dispatchEvent(new Event('input'));
    });
    await delay(300);
    
    // Submit / Calculate
    await page.click('#modalNextBtn');
    
    // Wait for onboarding to close and main dashboard to display
    await page.waitForSelector('#calculatorModal:not(.active)');
    await delay(1000); // Wait for Chart.js animation

    // --- SCREENSHOT 2: Dashboard ---
    console.log('[Puppeteer] Capturing Dashboard tab...');
    await page.screenshot({ path: 'screenshot-dashboard.png' });
    console.log('[Puppeteer] Saved: screenshot-dashboard.png');

    // --- SCREENSHOT 3: Activity Logger ---
    console.log('[Puppeteer] Navigating to Log Action tab...');
    await page.evaluate(() => switchTab('logger'));
    await delay(800);

    // Enter daily logs
    await page.select('#commuteType', 'petrol-car');
    await page.evaluate(() => {
        const slider = document.getElementById('commuteDistance');
        slider.value = 45;
        slider.dispatchEvent(new Event('input'));
    });
    await delay(300);
    
    await page.select('#dietType', 'vegan');
    
    await page.evaluate(() => {
        const slider = document.getElementById('energyUsage');
        slider.value = 6;
        slider.dispatchEvent(new Event('input'));
        
        document.getElementById('greenTariff').checked = true;
        document.getElementById('greenTariff').dispatchEvent(new Event('change'));

        document.getElementById('compostFood').checked = true;
        document.getElementById('compostFood').dispatchEvent(new Event('change'));
    });
    await delay(500);
    
    await page.screenshot({ path: 'screenshot-logger.png' });
    console.log('[Puppeteer] Saved: screenshot-logger.png');

    // Save logs (trigger alert)
    // Intercept dialog alerts so they don't block headless execution
    page.on('dialog', async dialog => {
        console.log(`[Browser Alert] ${dialog.message()}`);
        await dialog.accept();
    });
    await page.click('#saveDailyLogBtn');
    await delay(1000); // Wait to save and redirect to dashboard

    // --- SCREENSHOT 4: Challenges ---
    console.log('[Puppeteer] Navigating to Challenges tab...');
    await page.evaluate(() => switchTab('challenges'));
    await delay(800);
    // Click join pedal power
    await page.evaluate(() => {
        const joinBtns = document.querySelectorAll('.join-challenge-btn');
        if(joinBtns[0]) joinBtns[0].click();
    });
    await delay(500);
    await page.screenshot({ path: 'screenshot-challenges.png' });
    console.log('[Puppeteer] Saved: screenshot-challenges.png');

    // --- SCREENSHOT 5: Eco-Adviser ---
    console.log('[Puppeteer] Navigating to Eco-Adviser tab...');
    await page.evaluate(() => switchTab('adviser'));
    await delay(800);
    // Tick solar and ev switches
    await page.evaluate(() => {
        document.getElementById('solarCheckbox').click();
        document.getElementById('evCheckbox').click();
    });
    await delay(500);
    await page.screenshot({ path: 'screenshot-adviser.png' });
    console.log('[Puppeteer] Saved: screenshot-adviser.png');

    // --- SCREENSHOT 6: Community ---
    console.log('[Puppeteer] Navigating to Community tab...');
    await page.evaluate(() => switchTab('community'));
    await delay(800);
    await page.screenshot({ path: 'screenshot-community.png' });
    console.log('[Puppeteer] Saved: screenshot-community.png');

    // --- GENERATE REPORT PDF ---
    console.log('[Puppeteer] Rendering final PDF report from template...');
    // Navigate directly to the report template local file
    const reportPath = `file:///${path.resolve('report_template.html').replace(/\\/g, '/')}`;
    await page.goto(reportPath, { waitUntil: 'networkidle2' });
    
    // Save report PDF
    const pdfPath = 'SDG_EcoSphere_Report.pdf';
    await page.pdf({
        path: pdfPath,
        format: 'A4',
        printBackground: true,
        margin: {
            top: '20mm',
            bottom: '20mm',
            left: '20mm',
            right: '20mm'
        }
    });
    console.log(`[Puppeteer] Compilation successful! Saved: ${pdfPath}`);

    // Clean up browser
    await browser.close();
}
