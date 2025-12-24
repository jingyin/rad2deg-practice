// Conversion functions
function radToDeg(rad) {
    return rad * (180 / Math.PI);
}

function degToRad(deg) {
    return deg * (Math.PI / 180);
}

// Parse user input that may contain pi expressions like "pi/4", "2pi/3", "3pi"
function parseAnswer(input) {
    if (input === null || input === undefined) return NaN;

    let str = input.toString().trim().toLowerCase();
    if (str === '') return NaN;

    // Replace π symbol with pi
    str = str.replace(/π/g, 'pi');

    // Handle pure number
    if (!str.includes('pi')) {
        return parseFloat(str);
    }

    // Handle pi expressions
    // Patterns: "pi", "2pi", "pi/2", "2pi/3", "-pi/4", etc.

    // Replace "pi" with Math.PI for evaluation
    // First handle cases like "2pi" -> "2*pi"
    str = str.replace(/(\d)pi/g, '$1*pi');
    str = str.replace(/pi/g, Math.PI.toString());

    try {
        // Safe evaluation for simple arithmetic
        // Only allow numbers, operators, parentheses, and decimal points
        if (/^[\d\.\+\-\*\/\(\)\s]+$/.test(str)) {
            return Function('"use strict"; return (' + str + ')')();
        }
    } catch (e) {
        return NaN;
    }

    return NaN;
}

// Format a radian value as a nice pi fraction string
function formatRadians(numerator, denominator) {
    if (numerator === 0) return '0';
    if (denominator === 1) {
        if (numerator === 1) return 'π';
        if (numerator === 2) return '2π';
        return `${numerator}π`;
    }
    if (numerator === 1) return `π/${denominator}`;
    return `${numerator}π/${denominator}`;
}

// All angles as multiples of pi/12 from 0 to 2pi, but only keep
// those that simplify to nice denominators (1, 2, 3, 4, 6)
// This excludes angles like pi/12, 5pi/12, etc. (15°, 75°, etc.)
const angles = [];
const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
const niceDenominators = new Set([1, 2, 3, 4, 6]);

for (let n = 0; n <= 24; n++) {
    const g = gcd(n, 12);
    const den = 12 / g;

    // Skip if denominator is 12 (i.e., n and 12 are coprime)
    if (!niceDenominators.has(den)) continue;

    const rad = n * Math.PI / 12;
    const deg = n * 15;
    const num = n / g;

    angles.push({
        rad: rad,
        deg: deg,
        numerator: num,
        denominator: den,
        radDisplay: formatRadians(num, den)
    });
}

// Detect mobile device
function isMobile() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
        || window.innerWidth <= 600;
}

// Practice mode
let currentQuestion = null;
let score = 0;
let total = 0;
let history = [];
let questionStartTime = null;
let timerInterval = null;
const FULL_CREDIT_TIME = isMobile() ? 10000 : 5000; // 10s on mobile, 5s on desktop

const questionEl = document.getElementById('question');
const answerInput = document.getElementById('answer');
const feedbackEl = document.getElementById('feedback');
const scoreEl = document.getElementById('score');
const totalEl = document.getElementById('total');
const historyEl = document.getElementById('history');
const timerFillEl = document.getElementById('timerFill');

function startTimer() {
    // Reset timer bar
    timerFillEl.style.width = '100%';
    timerFillEl.className = 'timer-fill';

    // Clear any existing interval
    if (timerInterval) {
        clearInterval(timerInterval);
    }

    timerInterval = setInterval(() => {
        const elapsed = Date.now() - questionStartTime;
        const remaining = Math.max(0, FULL_CREDIT_TIME - elapsed);
        const percent = (remaining / FULL_CREDIT_TIME) * 100;

        timerFillEl.style.width = percent + '%';

        // Change color based on time remaining
        if (percent <= 0) {
            timerFillEl.className = 'timer-fill expired';
            clearInterval(timerInterval);
        } else if (percent <= 40) {
            timerFillEl.className = 'timer-fill warning';
        }
    }, 100);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

// Format the expected answer as a fraction (multiple of pi, without the pi symbol)
function formatPiMultiple(numerator, denominator) {
    if (numerator === 0) return '0';
    if (denominator === 1) {
        return `${numerator}`;
    }
    return `${numerator}/${denominator}`;
}

// Get the last N questions answered with full credit
function getRecentFullCreditQuestions(n) {
    return history
        .filter(item => item.result === 'correct')
        .slice(0, n)
        .map(item => item.question);
}

function generateQuestion() {
    const recentFullCredit = getRecentFullCreditQuestions(10);
    let angle, convertToRad, questionText;
    let attempts = 0;
    const maxAttempts = 50; // Prevent infinite loop

    // Keep generating until we get a question not in recent full credit list
    do {
        angle = angles[Math.floor(Math.random() * angles.length)];
        convertToRad = Math.random() < 0.5;

        if (convertToRad) {
            questionText = `Convert ${angle.deg}° to radians`;
        } else {
            questionText = `Convert ${angle.radDisplay} rad to degrees`;
        }
        attempts++;
    } while (recentFullCredit.includes(questionText) && attempts < maxAttempts);

    if (convertToRad) {
        // For deg->rad, expect answer as multiple of pi (e.g., "1/4" for π/4)
        const expectedFraction = formatPiMultiple(angle.numerator, angle.denominator);
        currentQuestion = {
            type: 'toRad',
            questionText: questionText,
            displayAnswer: `${expectedFraction}π`,
            answer: angle.numerator / angle.denominator, // The coefficient of pi
            inputValue: angle.deg
        };
        questionEl.innerHTML = `Convert &nbsp;<strong>${angle.deg}°</strong>&nbsp; to radians (answer as multiple of π)`;
    } else {
        currentQuestion = {
            type: 'toDeg',
            questionText: questionText,
            displayAnswer: `${angle.deg}°`,
            answer: angle.deg,
            inputValue: angle.radDisplay
        };
        questionEl.innerHTML = `Convert &nbsp;<strong>${angle.radDisplay}</strong>&nbsp; rad to degrees`;
    }

    answerInput.value = '';
    answerInput.disabled = false;
    feedbackEl.textContent = '';
    feedbackEl.className = 'feedback';
    questionStartTime = Date.now();
    startTimer();
    answerInput.focus();
}

// result: 'correct', 'partial', or 'incorrect'
function addToHistory(question, userAnswer, result) {
    history.unshift({
        question: question.questionText,
        userAnswer: userAnswer,
        correctAnswer: question.displayAnswer,
        result: result
    });

    renderHistory();
}

function renderHistory() {
    if (history.length === 0) {
        historyEl.innerHTML = '<div class="history-empty">No attempts yet</div>';
        return;
    }

    historyEl.innerHTML = history.map((item, index) => {
        const statusIcon = item.result === 'correct' ? '✓' : item.result === 'partial' ? '½' : '✗';
        return `
            <div class="history-item ${item.result}">
                <span class="history-status">${statusIcon}</span>
                <span class="history-question">${item.question}</span>
                <span class="history-answer">
                    Your answer: <strong>${item.userAnswer}</strong>
                    ${item.result === 'incorrect' ? `→ ${item.correctAnswer}` : ''}
                </span>
            </div>
        `;
    }).join('');
}

// Parse a fraction like "1/4", "2/3", "2", "0"
function parseFraction(input) {
    if (input === null || input === undefined) return NaN;
    let str = input.toString().trim();
    if (str === '') return NaN;

    // Handle simple fraction like "1/4"
    if (str.includes('/')) {
        const parts = str.split('/');
        if (parts.length !== 2) return NaN;
        const num = parseFloat(parts[0]);
        const den = parseFloat(parts[1]);
        if (isNaN(num) || isNaN(den) || den === 0) return NaN;
        return num / den;
    }

    return parseFloat(str);
}

function checkAnswer() {
    if (!currentQuestion) return;
    if (answerInput.disabled) return; // Prevent double submission

    const rawAnswer = answerInput.value.trim();
    if (rawAnswer === '') {
        feedbackEl.textContent = 'Please enter an answer';
        feedbackEl.className = 'feedback error';
        return;
    }

    let userAnswer;
    if (currentQuestion.type === 'toRad') {
        // For deg->rad, expect a fraction (multiple of pi)
        userAnswer = parseFraction(rawAnswer);
        if (isNaN(userAnswer)) {
            feedbackEl.textContent = 'Enter a fraction like: 1/4, 2/3, 1, 0';
            feedbackEl.className = 'feedback error';
            return;
        }
    } else {
        // For rad->deg, expect a number
        userAnswer = parseFloat(rawAnswer);
        if (isNaN(userAnswer)) {
            feedbackEl.textContent = 'Enter a number like: 45, 90, 180';
            feedbackEl.className = 'feedback error';
            return;
        }
    }

    const tolerance = 0.01;
    const isCorrect = Math.abs(userAnswer - currentQuestion.answer) < tolerance;
    const elapsedTime = Date.now() - questionStartTime;
    const withinTimeLimit = elapsedTime <= FULL_CREDIT_TIME;

    // Disable input to prevent race condition
    answerInput.disabled = true;
    stopTimer();

    total++;
    let result;
    let pointsEarned;

    if (isCorrect && withinTimeLimit) {
        result = 'correct';
        pointsEarned = 1;
        score += 1;
        feedbackEl.innerHTML = `Correct! &nbsp;<strong>${currentQuestion.displayAnswer}</strong>`;
        feedbackEl.className = 'feedback correct';
    } else if (isCorrect && !withinTimeLimit) {
        result = 'partial';
        pointsEarned = 0.5;
        score += 0.5;
        const seconds = (elapsedTime / 1000).toFixed(1);
        feedbackEl.innerHTML = `Correct but slow (${seconds}s). &nbsp;<strong>${currentQuestion.displayAnswer}</strong>&nbsp; (+0.5)`;
        feedbackEl.className = 'feedback partial';
    } else {
        result = 'incorrect';
        pointsEarned = 0;
        feedbackEl.innerHTML = `Incorrect. The answer is &nbsp;<strong>${currentQuestion.displayAnswer}</strong>`;
        feedbackEl.className = 'feedback incorrect';
    }

    addToHistory(currentQuestion, rawAnswer, result);

    scoreEl.textContent = score;
    totalEl.textContent = total;

    // Auto-generate next question after a short delay
    setTimeout(generateQuestion, 1500);
}

document.getElementById('checkAnswer').addEventListener('click', checkAnswer);

answerInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        checkAnswer();
    }
});

// Initialize
renderHistory();
generateQuestion();
