// --- App State Management ---
let state = {
    user: {
        name: "Yashika Tyagi",
        level: 1,
        xp: 200,
        xpNext: 1000,
        streak: 1,
        points: 200,
        totalSavedCo2: 0.0 // in kg
    },
    baseline: {
        transport: 0,
        diet: 0,
        energy: 0,
        total: 0 // in Tons per year
    },
    dailyLog: {
        commuteMode: "none",
        commuteDistance: 10,
        dietMode: "average",
        electricityUsage: 8,
        greenTariff: false,
        recyclePaper: true,
        compostFood: false,
        noSingleUse: false
    },
    logsHistory: [], // Log items
    joinedChallenges: [], // Active challenge IDs
    completedChallenges: [], // Completed challenge IDs
    achievements: {
        firstLog: false,
        ecoChampion: false,
        challengeMaster: false,
        streak3: false
    },
    simulator: {
        solar: false,
        ev: false,
        heatPump: false
    }
};

// --- Conversion Coefficients (EPA/DEFRA Standards) ---
const COEFF = {
    // Annualized calculator conversion (Tons CO2/year)
    petrolCarAnnual: 0.18 * 52 * 0.001, // kg/km to Tons/yr (weekly distance)
    evCarAnnual: 0.05 * 52 * 0.001,
    publicTransitAnnual: 0.04 * 52 * 0.001,
    
    dietAnnual: {
        "meat-heavy": 2.5,
        "average": 1.7,
        "vegetarian": 1.2,
        "vegan": 0.9
    },
    electricityAnnual: 12 * 0.15 * 0.001, // Monthly bill * 12 * factor
    heatingAnnual: 12 * 0.18 * 0.001,

    // Daily logger calculations (kg CO2 / day)
    petrolCarDaily: 0.18, // kg per km
    evCarDaily: 0.05,
    publicTransitDaily: 0.04,
    bikeWalkDaily: 0,

    dietDaily: {
        "meat-heavy": 6.8,
        "average": 4.7,
        "vegetarian": 3.3,
        "vegan": 2.5
    },

    electricityDaily: 0.4, // kg per kWh
    electricityDailyGreen: 0.04,

    wasteDaily: 1.5,
    wasteReductions: {
        recyclePaper: -0.3,
        compostFood: -0.4,
        noSingleUse: -0.2
    }
};

// Global variables for Chart.js instances
let categoryChartInstance = null;
let trendChartInstance = null;

// --- Initialize App ---
document.addEventListener("DOMContentLoaded", () => {
    // Load state from LocalStorage or seed new data
    loadState();
    
    // Initialize Lucide Icons
    if (window.lucide) {
        window.lucide.createIcons();
    }
    
    // Bind Onboarding Modal Events
    setupOnboardingEvents();

    // Bind Main Navigation Tab switching
    setupNavigationEvents();

    // Bind Daily Activity Logger Controls
    setupLoggerEvents();

    // Bind Challenge Buttons
    setupChallengeEvents();

    // Bind Advisor Simulator Controls
    setupSimulatorEvents();

    // Bind Community Feed Actions
    setupCommunityEvents();

    // Recalculate baseline event
    document.getElementById("recalcBaselineBtn").addEventListener("click", () => {
        openOnboardingModal();
    });

    // Populate UI initially
    updateUI();
});

// --- State Persist & Seed ---
function loadState() {
    const saved = localStorage.getItem("ecosphere_state");
    if (saved) {
        state = JSON.parse(saved);
        // Ensure legacy fields exist
        if (!state.logsHistory) state.logsHistory = [];
        if (!state.joinedChallenges) state.joinedChallenges = [];
        if (!state.completedChallenges) state.completedChallenges = [];
        if (!state.user.streak) state.user.streak = 1;
        if (!state.user.totalSavedCo2) state.user.totalSavedCo2 = 0;
    } else {
        // Seed default historical data so dashboard is beautiful on first run
        seedData();
    }
}

function saveState() {
    localStorage.setItem("ecosphere_state", JSON.stringify(state));
}

function seedData() {
    state.baseline = {
        transport: 4.5,
        diet: 1.7,
        energy: 2.2,
        total: 8.4
    };
    state.user = {
        name: "Yashika Tyagi",
        level: 2,
        xp: 450,
        xpNext: 2000,
        streak: 3,
        points: 450,
        totalSavedCo2: 12.4
    };
    
    // Seed typical daily logs to generate historical line chart
    const today = new Date();
    state.logsHistory = [
        {
            date: formatDate(new Date(today.getTime() - 4 * 24 * 60 * 60 * 1000)),
            category: "Transportation",
            details: "Bicycled to office (Saved 15km)",
            impact: "Saved 2.70 kg CO₂",
            points: "+50 XP"
        },
        {
            date: formatDate(new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000)),
            category: "Diet",
            details: "Logged 100% vegan day!",
            impact: "Saved 2.20 kg CO₂",
            points: "+50 XP"
        },
        {
            date: formatDate(new Date(today.getTime() - 2 * 24 * 60 * 60 * 1000)),
            category: "Energy",
            details: "Switched off main appliances (Vampire power)",
            impact: "Saved 1.50 kg CO₂",
            points: "+50 XP"
        },
        {
            date: formatDate(new Date(today.getTime() - 1 * 24 * 60 * 60 * 1000)),
            category: "Waste",
            details: "Zero waste and recycled all cardboard",
            impact: "Saved 0.90 kg CO₂",
            points: "+50 XP"
        }
    ];

    state.joinedChallenges = ["bike-commute", "vegetarian-week"];
    state.completedChallenges = ["zero-plastic"];
    state.achievements = {
        firstLog: true,
        ecoChampion: false,
        challengeMaster: false,
        streak3: true
    };
    
    saveState();
}

function formatDate(date) {
    const d = new Date(date);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

// --- Navigation Management ---
function setupNavigationEvents() {
    const navItems = document.querySelectorAll(".nav-item");
    navItems.forEach(item => {
        item.addEventListener("click", (e) => {
            e.preventDefault();
            const tabId = item.getAttribute("data-tab");
            
            navItems.forEach(n => n.classList.remove("active"));
            item.classList.add("active");
            
            switchTab(tabId);
        });
    });
}

function switchTab(tabId) {
    const panels = document.querySelectorAll(".tab-panel");
    panels.forEach(p => p.classList.remove("active"));
    
    const targetPanel = document.getElementById(`tab-${tabId}`);
    if (targetPanel) {
        targetPanel.classList.add("active");
    }

    // Highlight sidebar nav item if changed programmatically (e.g. from New Entry button)
    const navItems = document.querySelectorAll(".sidebar-nav .nav-item");
    navItems.forEach(item => {
        if (item.getAttribute("data-tab") === tabId) {
            navItems.forEach(n => n.classList.remove("active"));
            item.classList.add("active");
        }
    });

    // Re-render charts to fix responsive layout issues when switching tabs
    if (tabId === "dashboard") {
        setTimeout(initCharts, 50);
    }
}

// --- Onboarding Flow (Baseline Footprint Calculator) ---
function setupOnboardingEvents() {
    const modal = document.getElementById("calculatorModal");
    const nextBtn = document.getElementById("modalNextBtn");
    const backBtn = document.getElementById("modalBackBtn");
    const steps = document.querySelectorAll(".modal-step");
    const indicators = document.querySelectorAll(".step-indicator");
    const progressFill = document.getElementById("modalProgressFill");
    
    // Sliders within Onboarding
    const sliders = [
        { inputId: "baseCommuteDistance", displayId: "baseCommuteDistanceVal", suffix: " km/wk" },
        { inputId: "baseElectricity", displayId: "baseElectricityVal", prefix: "$" },
        { inputId: "baseHeating", displayId: "baseHeatingVal", prefix: "$" }
    ];
    
    sliders.forEach(slider => {
        const el = document.getElementById(slider.inputId);
        const disp = document.getElementById(slider.displayId);
        if (el && disp) {
            el.addEventListener("input", (e) => {
                let valueText = e.target.value;
                if (slider.prefix) valueText = slider.prefix + valueText;
                if (slider.suffix) valueText = valueText + slider.suffix;
                disp.textContent = valueText;
            });
        }
    });

    // Toggle weekly commute distance input on Active Walk/Bike select
    const baseCommuteModeSelect = document.getElementById("baseCommuteMode");
    const baseCommuteDistanceGroup = document.getElementById("baseCommuteDistanceGroup");
    baseCommuteModeSelect.addEventListener("change", () => {
        if (baseCommuteModeSelect.value === "walk-bike") {
            baseCommuteDistanceGroup.style.display = "none";
        } else {
            baseCommuteDistanceGroup.style.display = "flex";
        }
    });

    let currentStep = 1;

    nextBtn.addEventListener("click", () => {
        if (currentStep < 4) {
            // Transition to next step
            steps[currentStep - 1].classList.remove("active");
            indicators[currentStep - 1].classList.add("completed");
            currentStep++;
            steps[currentStep - 1].classList.add("active");
            indicators[currentStep - 1].classList.add("active");

            // Update Progress Bar
            progressFill.style.width = `${currentStep * 25}%`;

            // Adjust button displays
            backBtn.removeAttribute("disabled");
            backBtn.classList.remove("disabled");

            if (currentStep === 4) {
                nextBtn.innerHTML = `Calculate <i data-lucide="calculator"></i>`;
                if (window.lucide) window.lucide.createIcons();
            }
        } else {
            // Finish Questionnaire & Calculate Baseline
            calculateBaseline();
            closeOnboardingModal();
        }
    });

    backBtn.addEventListener("click", () => {
        if (currentStep > 1) {
            steps[currentStep - 1].classList.remove("active");
            indicators[currentStep - 1].classList.remove("active");
            currentStep--;
            steps[currentStep - 1].classList.add("active");
            indicators[currentStep - 1].classList.remove("completed");

            progressFill.style.width = `${currentStep * 25}%`;

            nextBtn.innerHTML = `Next <i data-lucide="arrow-right"></i>`;
            if (window.lucide) window.lucide.createIcons();

            if (currentStep === 1) {
                backBtn.setAttribute("disabled", "true");
                backBtn.classList.add("disabled");
            }
        }
    });
}

function openOnboardingModal() {
    const modal = document.getElementById("calculatorModal");
    modal.classList.add("active");
    
    // Reset steps
    const steps = document.querySelectorAll(".modal-step");
    const indicators = document.querySelectorAll(".step-indicator");
    const progressFill = document.getElementById("modalProgressFill");
    const nextBtn = document.getElementById("modalNextBtn");
    const backBtn = document.getElementById("modalBackBtn");

    steps.forEach((s, idx) => {
        if (idx === 0) s.classList.add("active");
        else s.classList.remove("active");
    });
    
    indicators.forEach((ind, idx) => {
        if (idx === 0) ind.classList.add("active");
        else ind.classList.remove("active");
        ind.classList.remove("completed");
    });

    progressFill.style.width = "25%";
    nextBtn.innerHTML = `Next <i data-lucide="arrow-right"></i>`;
    backBtn.setAttribute("disabled", "true");
    backBtn.classList.add("disabled");
    if (window.lucide) window.lucide.createIcons();
}

function closeOnboardingModal() {
    const modal = document.getElementById("calculatorModal");
    modal.classList.remove("active");
}

function calculateBaseline() {
    const nameVal = document.getElementById("userNameInput").value || "Eco Warrior";
    const baseCommuteMode = document.getElementById("baseCommuteMode").value;
    const baseCommuteDistance = parseFloat(document.getElementById("baseCommuteDistance").value) || 0;
    const baseDiet = document.querySelector('input[name="baseDiet"]:checked').value;
    const baseElectricity = parseFloat(document.getElementById("baseElectricity").value) || 0;
    const baseHeating = parseFloat(document.getElementById("baseHeating").value) || 0;

    // 1. Calculate Transport Annual emissions
    let transAnnual = 0;
    if (baseCommuteMode !== "walk-bike") {
        const factor = baseCommuteMode === "petrol-car" ? COEFF.petrolCarAnnual 
                     : baseCommuteMode === "electric-car" ? COEFF.evCarAnnual 
                     : COEFF.publicTransitAnnual;
        transAnnual = baseCommuteDistance * factor;
    }

    // 2. Diet Annual Emissions
    const dietAnnual = COEFF.dietAnnual[baseDiet];

    // 3. Energy Annual Emissions (electricity + gas/heating)
    const energyAnnual = (baseElectricity * COEFF.electricityAnnual) + (baseHeating * COEFF.heatingAnnual);

    const totalBaseline = transAnnual + dietAnnual + energyAnnual;

    // Update state
    state.user.name = nameVal;
    state.baseline = {
        transport: parseFloat(transAnnual.toFixed(2)),
        diet: parseFloat(dietAnnual.toFixed(2)),
        energy: parseFloat(energyAnnual.toFixed(2)),
        total: parseFloat(totalBaseline.toFixed(2))
    };

    // Reward onboarding XP
    gainXP(150);

    saveState();
    updateUI();
    
    // Switch to Dashboard
    switchTab("dashboard");
}

// --- Daily Action Logger Logic ---
function setupLoggerEvents() {
    const commuteSelect = document.getElementById("commuteType");
    const distanceGroup = document.getElementById("distanceGroup");
    const distanceSlider = document.getElementById("commuteDistance");
    const distanceVal = document.getElementById("commuteDistanceVal");
    
    const dietSelect = document.getElementById("dietType");
    const electricitySlider = document.getElementById("energyUsage");
    const electricityVal = document.getElementById("energyUsageVal");
    const greenTariffCheck = document.getElementById("greenTariff");

    const recyclePaperCheck = document.getElementById("recyclePaper");
    const compostFoodCheck = document.getElementById("compostFood");
    const noSingleUseCheck = document.getElementById("noSingleUse");

    const saveBtn = document.getElementById("saveDailyLogBtn");

    // Dynamic Display Listeners
    commuteSelect.addEventListener("change", () => {
        if (commuteSelect.value === "none" || commuteSelect.value === "bike-walk") {
            distanceGroup.style.display = "none";
        } else {
            distanceGroup.style.display = "flex";
        }
        recalculateLiveDailyImpact();
    });

    distanceSlider.addEventListener("input", (e) => {
        distanceVal.textContent = e.target.value + " km";
        recalculateLiveDailyImpact();
    });

    dietSelect.addEventListener("change", recalculateLiveDailyImpact);

    electricitySlider.addEventListener("input", (e) => {
        electricityVal.textContent = e.target.value + " kWh";
        recalculateLiveDailyImpact();
    });
    
    greenTariffCheck.addEventListener("change", recalculateLiveDailyImpact);
    recyclePaperCheck.addEventListener("change", recalculateLiveDailyImpact);
    compostFoodCheck.addEventListener("change", recalculateLiveDailyImpact);
    noSingleUseCheck.addEventListener("change", recalculateLiveDailyImpact);

    saveBtn.addEventListener("click", () => {
        saveDailyLog();
    });

    // Run first calculation
    recalculateLiveDailyImpact();
}

function recalculateLiveDailyImpact() {
    const commuteMode = document.getElementById("commuteType").value;
    const distance = parseFloat(document.getElementById("commuteDistance").value) || 0;
    const dietMode = document.getElementById("dietType").value;
    const electricity = parseFloat(document.getElementById("energyUsage").value) || 0;
    const greenTariff = document.getElementById("greenTariff").checked;
    
    const recyclePaper = document.getElementById("recyclePaper").checked;
    const compostFood = document.getElementById("compostFood").checked;
    const noSingleUse = document.getElementById("noSingleUse").checked;

    // 1. Calculate actual daily emissions
    let transImpact = 0;
    if (commuteMode !== "none") {
        const factor = commuteMode === "petrol-car" ? COEFF.petrolCarDaily
                     : commuteMode === "ev" ? COEFF.evCarDaily
                     : commuteMode === "public-transit" ? COEFF.publicTransitDaily
                     : COEFF.bikeWalkDaily;
        transImpact = distance * factor;
    }
    
    const foodImpact = COEFF.dietDaily[dietMode];
    
    const energyFactor = greenTariff ? COEFF.electricityDailyGreen : COEFF.electricityDaily;
    const energyImpact = electricity * energyFactor;

    let wasteImpact = COEFF.wasteDaily;
    if (recyclePaper) wasteImpact += COEFF.wasteReductions.recyclePaper;
    if (compostFood) wasteImpact += COEFF.wasteReductions.compostFood;
    if (noSingleUse) wasteImpact += COEFF.wasteReductions.noSingleUse;

    const totalDailyLogged = transImpact + foodImpact + energyImpact + wasteImpact;

    // 2. Calculate baseline average day emissions for this user (Tons baseline/365 to kg)
    const baselineDailyAvg = (state.baseline.total * 1000) / 365.25;
    
    // 3. Daily CO2 savings generated
    let savings = baselineDailyAvg - totalDailyLogged;
    if (savings < 0) savings = 0; // Don't give negative offsets

    // Update logger preview numbers
    document.getElementById("commuteImpactVal").textContent = transImpact.toFixed(1) + " kg CO₂";
    document.getElementById("foodImpactVal").textContent = foodImpact.toFixed(1) + " kg CO₂";
    document.getElementById("energyImpactVal").textContent = energyImpact.toFixed(1) + " kg CO₂";
    document.getElementById("wasteImpactVal").textContent = Math.max(0.1, wasteImpact).toFixed(1) + " kg CO₂";
    
    document.getElementById("totalDailyLogVal").textContent = totalDailyLogged.toFixed(1) + " kg CO₂e";
    document.getElementById("totalDailySavingsVal").textContent = savings.toFixed(1) + " kg CO₂e";

    // Store temporarily in state object
    state.dailyLog = {
        commuteMode, commuteDistance: distance, dietMode, electricityUsage: electricity, greenTariff, recyclePaper, compostFood, noSingleUse,
        calculatedLogVal: totalDailyLogged,
        calculatedSavingsVal: savings
    };
}

function saveDailyLog() {
    recalculateLiveDailyImpact(); // Safe check

    const todayDateStr = formatDate(new Date());

    // Create log items
    const detailsList = [];
    if (state.dailyLog.commuteMode !== "none") {
        detailsList.push(`${state.dailyLog.commuteMode} (${state.dailyLog.commuteDistance}km)`);
    } else {
        detailsList.push("WFH / No Travel");
    }
    detailsList.push(`Diet: ${state.dailyLog.dietMode}`);
    detailsList.push(`Grid Energy: ${state.dailyLog.electricityUsage}kWh`);

    const logEntry = {
        date: todayDateStr,
        category: "Daily Tracking",
        details: detailsList.join(", "),
        impact: `Saved ${state.dailyLog.calculatedSavingsVal.toFixed(2)} kg CO₂`,
        points: "+50 XP"
    };

    // Add log
    state.logsHistory.unshift(logEntry); // Insert at beginning

    // Accumulate total saved
    state.user.totalSavedCo2 += state.dailyLog.calculatedSavingsVal;

    // XP Rewards
    gainXP(50);

    // Update logging streak daily (simple simulation)
    if (!state.user.streak) state.user.streak = 1;
    else state.user.streak += 1;

    // Check achievement unlock conditions
    checkAchievements();

    saveState();
    updateUI();

    // Trigger feedback notification
    alert(`Success! Activities logged. You generated ${state.dailyLog.calculatedSavingsVal.toFixed(1)}kg CO2 of environmental savings and earned 50 XP!`);

    switchTab("dashboard");
}

function checkAchievements() {
    // 1. First Log
    if (state.logsHistory.length >= 1) {
        state.achievements.firstLog = true;
    }
    // 2. Eco Champion (Saved > 50kg)
    if (state.user.totalSavedCo2 >= 50.0) {
        state.achievements.ecoChampion = true;
    }
    // 3. Streak of 3
    if (state.user.streak >= 3) {
        state.achievements.streak3 = true;
    }
    // 4. Challenge Master (completed 3 challenges)
    if (state.completedChallenges.length >= 3) {
        state.achievements.challengeMaster = true;
    }
}

function gainXP(amount) {
    state.user.xp += amount;
    state.user.points += amount;

    // Level up calculation (xpNext increases with level)
    let neededXp = state.user.level * 1000;
    while (state.user.xp >= neededXp) {
        state.user.xp -= neededXp;
        state.user.level += 1;
        neededXp = state.user.level * 1000;
        alert(`Congratulations! You leveled up to Level ${state.user.level} Ranger! 🏆`);
    }
    state.user.xpNext = neededXp;
}

// --- Challenges Scripting ---
function setupChallengeEvents() {
    const challengeCards = document.querySelectorAll(".challenge-card");
    
    challengeCards.forEach(card => {
        const id = card.getAttribute("data-challenge-id");
        const joinBtn = card.querySelector(".join-challenge-btn");
        const claimBtn = card.querySelector(".claim-challenge-btn");

        if (joinBtn) {
            joinBtn.addEventListener("click", () => {
                joinChallenge(id);
            });
        }
        if (claimBtn) {
            claimBtn.addEventListener("click", () => {
                claimChallenge(id);
            });
        }
    });
}

function joinChallenge(id) {
    if (!state.joinedChallenges.includes(id)) {
        state.joinedChallenges.push(id);
        saveState();
        updateUI();
        alert("You have joined this challenge! Track your tasks daily to complete it.");
    }
}

function claimChallenge(id) {
    if (!state.completedChallenges.includes(id)) {
        state.completedChallenges.push(id);
        
        // Remove from joined active list
        state.joinedChallenges = state.joinedChallenges.filter(cid => cid !== id);
        
        // XP Rewards based on challenge values
        let reward = 100;
        if (id === "bike-commute") reward = 150;
        if (id === "vegetarian-week") reward = 200;
        if (id === "zero-plastic") reward = 250;

        gainXP(reward);
        checkAchievements();
        saveState();
        updateUI();

        alert(`Challenge completed! You claimed +${reward} XP points!`);
    }
}

// --- Advisor Simulator Scripting ---
function setupSimulatorEvents() {
    const solarCheck = document.getElementById("solarCheckbox");
    const evCheck = document.getElementById("evCheckbox");
    const heatCheck = document.getElementById("heatPumpCheckbox");

    const checks = [solarCheck, evCheck, heatCheck];
    checks.forEach(c => {
        if (c) {
            c.addEventListener("change", () => {
                calculateSimulatorImpact();
            });
        }
    });

    calculateSimulatorImpact();
}

function calculateSimulatorImpact() {
    const solar = document.getElementById("solarCheckbox").checked;
    const ev = document.getElementById("evCheckbox").checked;
    const heatPump = document.getElementById("heatPumpCheckbox").checked;

    let co2Saving = 0;
    let cashSaving = 0;
    let cost = 0;

    if (solar) {
        co2Saving += 2.1;
        cashSaving += 600;
        cost += 6000;
    }
    if (ev) {
        co2Saving += 2.8;
        cashSaving += 800;
        cost += 8000;
    }
    if (heatPump) {
        co2Saving += 1.5;
        cashSaving += 400;
        cost += 4500;
    }

    let paybackStr = "0 years";
    if (cashSaving > 0) {
        const years = cost / cashSaving;
        paybackStr = years.toFixed(1) + " years";
    }

    document.getElementById("simCo2Saving").textContent = co2Saving.toFixed(1) + " Tons/yr";
    document.getElementById("simCashSaving").textContent = "$" + cashSaving.toFixed(0) + "/yr";
    document.getElementById("simPayback").textContent = paybackStr;

    state.simulator = { solar, ev, heatPump };
    saveState();
}

// --- Community Feed Events ---
function setupCommunityEvents() {
    const postBtn = document.getElementById("postFeedBtn");
    const feedInput = document.getElementById("communityInput");

    if (postBtn && feedInput) {
        postBtn.addEventListener("click", () => {
            const content = feedInput.value.trim();
            if (content) {
                publishFeedPost(content);
                feedInput.value = "";
            }
        });
    }
}

function publishFeedPost(content) {
    const feedList = document.getElementById("communityFeedList");
    
    // Get short initials
    const initials = state.user.name.split(" ").map(n => n[0]).join("").toUpperCase();

    const postHtml = `
        <div class="feed-post glass" style="animation: fadeIn 0.4s ease-out">
            <div class="post-header">
                <span class="post-avatar" style="background: linear-gradient(135deg, var(--emerald-500), var(--cyan-500))">${initials}</span>
                <div>
                    <h5>You (${state.user.name})</h5>
                    <span class="post-time">Just now</span>
                </div>
            </div>
            <div class="post-body">
                ${content}
            </div>
            <div class="post-actions">
                <button class="post-action-btn" onclick="togglePostLike(this)">
                    <i data-lucide="heart"></i> <span>0 Likes</span>
                </button>
                <button class="post-action-btn">
                    <i data-lucide="message-square"></i> 0 Comments
                </button>
            </div>
        </div>
    `;

    // Insert at top of feed
    feedList.insertAdjacentHTML("afterbegin", postHtml);
    if (window.lucide) window.lucide.createIcons();
}

// Global scope toggle like helper
window.togglePostLike = function(btn) {
    const isLiked = btn.classList.toggle("liked");
    const icon = btn.querySelector("i");
    const textSpan = btn.querySelector("span");

    let likesCount = parseInt(textSpan.textContent);
    
    if (isLiked) {
        likesCount++;
        icon.classList.add("icon-red");
    } else {
        likesCount--;
        icon.classList.remove("icon-red");
    }

    textSpan.textContent = likesCount + " Like" + (likesCount !== 1 ? "s" : "");
};


// --- Core UI Renderer ---
function updateUI() {
    // 1. Sidebar profile fields
    document.getElementById("profileName").textContent = state.user.name;
    document.getElementById("userAvatarText").textContent = state.user.name.split(" ").map(n => n[0]).join("").toUpperCase();
    
    const xpPercent = (state.user.xp / state.user.xpNext) * 100;
    document.getElementById("levelProgressFill").style.width = `${xpPercent}%`;
    document.getElementById("profilePoints").textContent = `${state.user.xp} / ${state.user.xpNext} XP`;
    document.getElementById("profileLevel").textContent = `Level ${state.user.level} Ranger`;

    // 2. Header quick stats
    document.getElementById("topPointsDisplay").textContent = state.user.points;
    document.getElementById("streakDisplay").textContent = `${state.user.streak} Day` + (state.user.streak !== 1 ? "s" : "");

    // 3. Dashboard metrics
    const annualVal = parseFloat(state.baseline.total.toFixed(1));
    document.getElementById("annualEmissionsVal").textContent = annualVal;

    // Baseline bar comparing to target (2 Tons) and world avg (4.8 Tons)
    // Scale max range to 15.0 Tons for display
    const baselinePercent = Math.min(100, (annualVal / 15.0) * 100);
    document.getElementById("userBaselineBar").style.width = `${baselinePercent}%`;
    
    const comparedToAvgPercent = ((annualVal / 4.8) * 100).toFixed(0);
    let comparisonText = "";
    if (annualVal > 4.8) {
        comparisonText = `${(comparedToAvgPercent - 100).toFixed(0)}% ABOVE World Avg`;
        document.getElementById("comparisonPercent").classList.add("text-orange");
        document.getElementById("comparisonPercent").classList.remove("text-emerald");
    } else {
        comparisonText = `${(100 - comparedToAvgPercent).toFixed(0)}% BELOW World Avg`;
        document.getElementById("comparisonPercent").classList.add("text-emerald");
        document.getElementById("comparisonPercent").classList.remove("text-orange");
    }
    document.getElementById("comparisonPercent").textContent = comparisonText;

    // 4. Monthly Savings performance
    document.getElementById("monthlySavedVal").textContent = state.user.totalSavedCo2.toFixed(1) + " kg";
    
    // Circular Progress Ring calculation: Let's assume a monthly savings goal of 50 kg
    const monthlyGoal = 50.0;
    const progressPercent = Math.min(100, (state.user.totalSavedCo2 / monthlyGoal) * 100);
    document.getElementById("savedPercent").textContent = progressPercent.toFixed(0) + "%";

    const circle = document.getElementById("monthlyProgressRing");
    const radius = circle.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (progressPercent / 100) * circumference;
    circle.style.strokeDashoffset = offset;

    // tree equivalent calculation: 1 tree absorbs ~0.06 kg CO2/day (22kg/year)
    // tree-days = kg saved / 0.06
    const treeDays = Math.round(state.user.totalSavedCo2 / 0.06);
    document.getElementById("equivalentTreesVal").textContent = treeDays;

    // 5. Populate Recent Logs Table
    const tableBody = document.getElementById("recentLogsTableBody");
    if (state.logsHistory.length === 0) {
        tableBody.innerHTML = `
            <tr class="empty-row">
                <td colspan="5" class="text-center text-muted">No activities logged yet. Go to 'Log Action' to get started!</td>
            </tr>
        `;
    } else {
        tableBody.innerHTML = state.logsHistory.map(log => `
            <tr>
                <td>${log.date}</td>
                <td><span class="badge ${getCategoryBadgeClass(log.category)}">${log.category}</span></td>
                <td>${log.details}</td>
                <td class="text-emerald font-weight-bold">${log.impact}</td>
                <td><span class="text-yellow font-weight-bold">${log.points}</span></td>
            </tr>
        `).join("");
    }

    // 6. Update Challenges display
    const challengeCards = document.querySelectorAll(".challenge-card");
    challengeCards.forEach(card => {
        const id = card.getAttribute("data-challenge-id");
        const joinBtn = card.querySelector(".join-challenge-btn");
        const claimBtn = card.querySelector(".claim-challenge-btn");
        const footer = card.querySelector(".challenge-footer");
        const progressBar = card.querySelector(".challenge-progress-bar");
        const progressText = card.querySelector(".challenge-progress-text");

        if (state.completedChallenges.includes(id)) {
            footer.innerHTML = `<span class="badge badge-success"><i data-lucide="check"></i> Completed</span>`;
            if (progressBar) progressBar.style.width = "100%";
            if (progressText) progressText.textContent = "Completed & XP Claimed";
        } else if (state.joinedChallenges.includes(id)) {
            // Render claim reward button or in-progress depending on status
            if (id === "zero-plastic") {
                footer.innerHTML = `<button class="btn btn-success claim-challenge-btn" onclick="claimChallenge('${id}')">Claim Rewards</button>`;
                if (progressBar) progressBar.style.width = "100%";
                if (progressText) progressText.textContent = "7 / 7 days completed";
            } else if (id === "bike-commute") {
                footer.innerHTML = `<span class="text-muted font-weight-bold text-sm">Active Challenge</span>`;
                if (progressBar) progressBar.style.width = "40%";
                if (progressText) progressText.textContent = "6 / 15 km completed";
            } else if (id === "vegetarian-week") {
                footer.innerHTML = `<span class="text-muted font-weight-bold text-sm">Active Challenge</span>`;
                if (progressBar) progressBar.style.width = "75%";
                if (progressText) progressText.textContent = "3 / 4 days completed";
            } else {
                footer.innerHTML = `<span class="text-muted font-weight-bold text-sm">Active Challenge</span>`;
                if (progressBar) progressBar.style.width = "0%";
                if (progressText) progressText.textContent = "Joined, keep tracking";
            }
        } else {
            // Unjoined state
            footer.innerHTML = `<button class="btn btn-primary join-challenge-btn" onclick="joinChallenge('${id}')">Join Challenge</button>`;
        }
    });

    // 7. Update Achievements Unlocked
    Object.keys(state.achievements).forEach(key => {
        const badgeElement = document.getElementById(`badge-${key.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}`);
        if (badgeElement) {
            if (state.achievements[key]) {
                badgeElement.classList.add("unlocked");
                badgeElement.classList.remove("opacity-50");
            } else {
                badgeElement.classList.remove("unlocked");
                badgeElement.classList.add("opacity-50");
            }
        }
    });

    // 8. Update Leaderboard current user row
    document.getElementById("userSavedLeaderboardVal").textContent = state.user.totalSavedCo2.toFixed(1) + " kg";
    document.getElementById("userPointsLeaderboardVal").textContent = state.user.points + " XP";

    // 9. Update Eco-Adviser primary text
    updateEcoAdvisorText();

    // Reinitialize Charts to reflect new state data
    initCharts();

    if (window.lucide) window.lucide.createIcons();
}

function getCategoryBadgeClass(category) {
    if (category.includes("Transit") || category.includes("Transport")) return "badge-purple";
    if (category.includes("Diet") || category.includes("Food")) return "badge-green";
    if (category.includes("Energy") || category.includes("Power")) return "badge-blue";
    if (category.includes("Waste") || category.includes("Recycling")) return "badge-orange";
    return "badge-success";
}

function updateEcoAdvisorText() {
    const textEl = document.getElementById("advisorPrimaryRecommendation");
    if (!textEl) return;

    const t = state.baseline.transport;
    const d = state.baseline.diet;
    const e = state.baseline.energy;

    if (t >= d && t >= e) {
        textEl.textContent = "Your baseline shows that transportation makes up the majority of your emissions (" + t.toFixed(1) + " Tons/yr). Prioritizing public transit, electric vehicles, or carpooling is the single most impactful action you can take.";
    } else if (e >= t && e >= d) {
        textEl.textContent = "Your baseline reveals that heating and home electricity bills represent your largest carbon source (" + e.toFixed(1) + " Tons/yr). Installing energy-efficient appliances, switching to renewable solar energy, or sealing air leaks should be your top priority.";
    } else {
        textEl.textContent = "Your baseline indicates that food and consumption dietary decisions account for the bulk of your emissions (" + d.toFixed(1) + " Tons/yr). Decreasing red meat consumption and shifting toward organic local vegetables can help reduce this footprint by up to 50%.";
    }
}

// --- Chart.js Initializer & Updater ---
function initCharts() {
    // 1. Category breakdown doughnut chart
    const categoryCtx = document.getElementById("categoryChart");
    if (categoryCtx) {
        // Destroy existing
        if (categoryChartInstance) categoryChartInstance.destroy();

        categoryChartInstance = new Chart(categoryCtx, {
            type: 'doughnut',
            data: {
                labels: ['Transportation', 'Diet & Food', 'Home Utilities'],
                datasets: [{
                    data: [state.baseline.transport, state.baseline.diet, state.baseline.energy],
                    backgroundColor: [
                        '#a855f7', // purple
                        '#10b981', // emerald
                        '#06b6d4'  // cyan
                    ],
                    borderColor: '#0f172a',
                    borderWidth: 2,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#94a3b8',
                            font: { family: 'Plus Jakarta Sans', size: 12 }
                        }
                    }
                }
            }
        });
    }

    // 2. Trend Line Chart (Last 4 weeks)
    const trendCtx = document.getElementById("trendChart");
    if (trendCtx) {
        if (trendChartInstance) trendChartInstance.destroy();

        // Simulate 4 weeks of emissions showing a downward reduction trend
        // Target baseline is state.baseline.total / 52 = weekly baseline
        const weeklyBaseline = (state.baseline.total / 52) * 1000; // in kg
        const loggedPoints = [
            weeklyBaseline, 
            weeklyBaseline - 1.2, 
            weeklyBaseline - 2.5, 
            weeklyBaseline - 4.1
        ];

        trendChartInstance = new Chart(trendCtx, {
            type: 'line',
            data: {
                labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4 (Today)'],
                datasets: [{
                    label: 'Logged Weekly Emissions (kg CO₂e)',
                    data: loggedPoints,
                    fill: true,
                    backgroundColor: 'rgba(16, 185, 129, 0.08)',
                    borderColor: '#10b981',
                    borderWidth: 3,
                    tension: 0.4,
                    pointBackgroundColor: '#10b981',
                    pointBorderColor: '#0f172a',
                    pointBorderWidth: 2,
                    pointRadius: 5
                }, {
                    label: 'Calculated Baseline Threshold',
                    data: [weeklyBaseline, weeklyBaseline, weeklyBaseline, weeklyBaseline],
                    borderColor: '#f97316',
                    borderWidth: 1.5,
                    borderDash: [5, 5],
                    fill: false,
                    pointRadius: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#94a3b8',
                            font: { family: 'Plus Jakarta Sans', size: 11 }
                        }
                    }
                },
                scales: {
                    y: {
                        ticks: { color: '#64748b' },
                        grid: { color: 'rgba(255,255,255,0.03)' }
                    },
                    x: {
                        ticks: { color: '#64748b' },
                        grid: { color: 'transparent' }
                    }
                }
            }
        });
    }
}
