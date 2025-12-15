/**
 * EmotionSense - Premium Face Emotion Recognition
 * White Frosted Glass Theme with Enhanced Face Tracking
 */

// ===== DOM Elements =====
const loadingScreen = document.getElementById('loading-screen');
const progressBar = document.getElementById('progress-bar');
const loadingText = document.querySelector('.loading-text');
const app = document.getElementById('app');
const video = document.getElementById('video');
const overlay = document.getElementById('overlay');
const cameraPlaceholder = document.getElementById('camera-placeholder');
const cameraStatus = document.getElementById('camera-status');
const startBtn = document.getElementById('start-btn');
const stopBtn = document.getElementById('stop-btn');
const toggleLandmarksBtn = document.getElementById('toggle-landmarks');
const dominantEmoji = document.getElementById('dominant-emoji');
const dominantName = document.getElementById('dominant-name');
const confidenceBadge = document.getElementById('confidence-badge');
const dominantEmotion = document.getElementById('dominant-emotion');
const emotionOverlay = document.getElementById('emotion-overlay');
const historyContainer = document.getElementById('history-container');
const bottomHint = document.getElementById('bottom-hint');

// ===== State =====
let stream = null;
let isDetecting = false;
let showLandmarks = true;
let detectionInterval = null;
let lastEmotion = null;
let emotionHistory = [];
let smoothedExpressions = {};

// ===== Emotion Configuration =====
const emotionConfig = {
    happy: { emoji: '😊', color: '#FFD93D', name: 'Happy' },
    sad: { emoji: '😢', color: '#74B9FF', name: 'Sad' },
    angry: { emoji: '😠', color: '#FF6B6B', name: 'Angry' },
    surprised: { emoji: '😲', color: '#A29BFE', name: 'Surprised' },
    fearful: { emoji: '😨', color: '#81ECEC', name: 'Fearful' },
    disgusted: { emoji: '🤢', color: '#55EFC4', name: 'Disgusted' },
    neutral: { emoji: '😐', color: '#DFE6E9', name: 'Neutral' }
};

// ===== Initialize App =====
async function init() {
    try {
        await loadModels();
        showApp();
        setupEventListeners();
    } catch (error) {
        console.error('Failed to initialize:', error);
        loadingText.textContent = 'Failed to load. Please refresh.';
        loadingText.style.color = '#ef4444';
    }
}

// ===== Load Models =====
async function loadModels() {
    const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model/';

    const models = [
        { name: 'TinyFaceDetector', load: () => faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL) },
        { name: 'FaceLandmark68', load: () => faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL) },
        { name: 'FaceExpression', load: () => faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL) }
    ];

    for (let i = 0; i < models.length; i++) {
        const model = models[i];
        loadingText.textContent = `Loading ${model.name}...`;
        try {
            await model.load();
            console.log(`✓ ${model.name} loaded`);
        } catch (err) {
            console.error(`✗ ${model.name} failed:`, err);
            throw err;
        }
        progressBar.style.width = `${((i + 1) / models.length) * 100}%`;
    }

    loadingText.textContent = 'Ready!';
    await new Promise(resolve => setTimeout(resolve, 400));
}

// ===== Show App =====
function showApp() {
    loadingScreen.classList.add('hidden');
    app.classList.remove('hidden');
}

// ===== Event Listeners =====
function setupEventListeners() {
    startBtn.addEventListener('click', startCamera);
    stopBtn.addEventListener('click', stopCamera);
    cameraPlaceholder.addEventListener('click', startCamera);
    toggleLandmarksBtn.addEventListener('click', toggleLandmarks);
}

// ===== Camera Controls =====
async function startCamera() {
    try {
        if (navigator.permissions) {
            try {
                const permission = await navigator.permissions.query({ name: 'camera' });
                if (permission.state === 'denied') {
                    alert('Camera access blocked. Please allow camera in browser settings.');
                    return;
                }
            } catch (e) { }
        }

        stream = await navigator.mediaDevices.getUserMedia({
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: 'user',
                frameRate: { ideal: 30 }
            }
        });

        video.srcObject = stream;

        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('Timeout')), 5000);
            video.onloadedmetadata = () => { clearTimeout(timeout); resolve(); };
            video.onerror = (e) => { clearTimeout(timeout); reject(e); };
        });

        await video.play();

        // Setup canvas for overlay
        overlay.width = video.videoWidth;
        overlay.height = video.videoHeight;

        // Update UI
        cameraPlaceholder.classList.add('hidden');
        startBtn.classList.add('hidden');
        stopBtn.classList.remove('hidden');
        cameraStatus.classList.add('active');
        emotionOverlay.classList.add('visible');
        bottomHint.textContent = 'Detecting emotions...';

        startDetection();
    } catch (error) {
        console.error('Camera error:', error);
        let message = 'Unable to access camera. ';
        if (error.name === 'NotAllowedError') message += 'Permission denied.';
        else if (error.name === 'NotFoundError') message += 'No camera found.';
        else message += error.message;
        alert(message);
        stopCamera();
    }
}

function stopCamera() {
    if (stream) {
        stream.getTracks().forEach(track => track.stop());
        stream = null;
    }

    stopDetection();
    video.srcObject = null;

    const ctx = overlay.getContext('2d');
    ctx.clearRect(0, 0, overlay.width, overlay.height);

    cameraPlaceholder.classList.remove('hidden');
    startBtn.classList.remove('hidden');
    stopBtn.classList.add('hidden');
    cameraStatus.classList.remove('active');
    dominantEmotion.classList.remove('visible');
    emotionOverlay.classList.remove('visible');
    bottomHint.textContent = 'Tap to start camera';

    resetEmotions();
}

function toggleLandmarks() {
    showLandmarks = !showLandmarks;
    toggleLandmarksBtn.classList.toggle('active', showLandmarks);
}

// ===== Detection =====
function startDetection() {
    isDetecting = true;
    detect();
}

function stopDetection() {
    isDetecting = false;
    if (detectionInterval) {
        cancelAnimationFrame(detectionInterval);
        detectionInterval = null;
    }
}

async function detect() {
    if (!isDetecting) return;

    // Enhanced detection options for better tracking
    const options = new faceapi.TinyFaceDetectorOptions({
        inputSize: 512,      // Larger for better accuracy
        scoreThreshold: 0.4  // Slightly higher for fewer false positives
    });

    try {
        const detections = await faceapi
            .detectAllFaces(video, options)
            .withFaceLandmarks()
            .withFaceExpressions();

        const ctx = overlay.getContext('2d');
        ctx.clearRect(0, 0, overlay.width, overlay.height);

        if (detections.length > 0) {
            const detection = detections[0];

            // Smooth expressions for stable readings
            const expressions = smoothExpressions(detection.expressions);

            drawEnhancedDetection(ctx, detection);
            updateEmotionDisplay(expressions);

            dominantEmotion.classList.add('visible');
        } else {
            dominantEmotion.classList.remove('visible');
        }
    } catch (error) {
        console.error('Detection error:', error);
    }

    // Faster detection loop (60ms = ~16fps detection)
    setTimeout(() => {
        detectionInterval = requestAnimationFrame(detect);
    }, 60);
}

// ===== Smooth Expressions =====
function smoothExpressions(currentExpressions) {
    const smoothingFactor = 0.3; // Lower = more smoothing

    for (const [emotion, value] of Object.entries(currentExpressions)) {
        if (smoothedExpressions[emotion] === undefined) {
            smoothedExpressions[emotion] = value;
        } else {
            smoothedExpressions[emotion] = smoothedExpressions[emotion] * (1 - smoothingFactor) + value * smoothingFactor;
        }
    }

    return smoothedExpressions;
}

// ===== Enhanced Drawing =====
function drawEnhancedDetection(ctx, detection) {
    const { box } = detection.detection;
    const landmarks = detection.landmarks;

    const scaleX = overlay.width / video.videoWidth;
    const scaleY = overlay.height / video.videoHeight;

    const x = box.x * scaleX;
    const y = box.y * scaleY;
    const w = box.width * scaleX;
    const h = box.height * scaleY;

    // Glow effect
    ctx.shadowColor = 'rgba(59, 130, 246, 0.5)';
    ctx.shadowBlur = 20;

    // Main face box with rounded corners
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    roundRect(ctx, x, y, w, h, 16);
    ctx.stroke();

    // Reset shadow for corners
    ctx.shadowBlur = 0;

    // Animated corner brackets
    const cornerLength = 30;
    const cornerOffset = 8;
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';

    // Top-left
    ctx.beginPath();
    ctx.moveTo(x - cornerOffset, y + cornerLength);
    ctx.lineTo(x - cornerOffset, y - cornerOffset);
    ctx.lineTo(x + cornerLength, y - cornerOffset);
    ctx.stroke();

    // Top-right
    ctx.beginPath();
    ctx.moveTo(x + w - cornerLength, y - cornerOffset);
    ctx.lineTo(x + w + cornerOffset, y - cornerOffset);
    ctx.lineTo(x + w + cornerOffset, y + cornerLength);
    ctx.stroke();

    // Bottom-left
    ctx.beginPath();
    ctx.moveTo(x - cornerOffset, y + h - cornerLength);
    ctx.lineTo(x - cornerOffset, y + h + cornerOffset);
    ctx.lineTo(x + cornerLength, y + h + cornerOffset);
    ctx.stroke();

    // Bottom-right
    ctx.beginPath();
    ctx.moveTo(x + w - cornerLength, y + h + cornerOffset);
    ctx.lineTo(x + w + cornerOffset, y + h + cornerOffset);
    ctx.lineTo(x + w + cornerOffset, y + h - cornerLength);
    ctx.stroke();

    // Facial landmarks with gradient effect
    if (showLandmarks && landmarks) {
        const positions = landmarks.positions;

        // Draw connecting lines for face mesh effect
        ctx.strokeStyle = 'rgba(6, 182, 212, 0.3)';
        ctx.lineWidth = 1;

        // Jaw line
        for (let i = 0; i < 16; i++) {
            ctx.beginPath();
            ctx.moveTo(positions[i].x * scaleX, positions[i].y * scaleY);
            ctx.lineTo(positions[i + 1].x * scaleX, positions[i + 1].y * scaleY);
            ctx.stroke();
        }

        // Draw landmark points
        positions.forEach((point, index) => {
            const px = point.x * scaleX;
            const py = point.y * scaleY;

            // Different colors for different facial features
            let color = 'rgba(59, 130, 246, 0.8)';
            if (index >= 36 && index <= 47) color = 'rgba(6, 182, 212, 0.9)';  // Eyes
            else if (index >= 48 && index <= 67) color = 'rgba(236, 72, 153, 0.8)';  // Mouth
            else if (index >= 27 && index <= 35) color = 'rgba(139, 92, 246, 0.8)';  // Nose

            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(px, py, 2.5, 0, Math.PI * 2);
            ctx.fill();
        });
    }
}

// Helper: Rounded rectangle
function roundRect(ctx, x, y, w, h, r) {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
}

// ===== Emotion Display =====
function updateEmotionDisplay(expressions) {
    let maxEmotion = 'neutral';
    let maxValue = 0;

    for (const [emotion, value] of Object.entries(expressions)) {
        if (value > maxValue) {
            maxValue = value;
            maxEmotion = emotion;
        }
    }

    // Update dominant badge
    const config = emotionConfig[maxEmotion];
    dominantEmoji.textContent = config.emoji;
    dominantName.textContent = config.name;
    confidenceBadge.textContent = `${Math.round(maxValue * 100)}%`;

    // Update overlay emotions
    const overlayItems = emotionOverlay.querySelectorAll('.emotion-overlay-item');
    overlayItems.forEach(item => {
        const emotion = item.dataset.emotion;
        const value = expressions[emotion] || 0;
        const percentage = Math.round(value * 100);

        const percentEl = item.querySelector('.overlay-percent');
        percentEl.textContent = `${percentage}%`;
        percentEl.classList.toggle('high', percentage >= 40);
    });

    // Add to history when emotion changes significantly
    if (maxEmotion !== lastEmotion && maxValue > 0.45) {
        addToHistory(maxEmotion, Math.round(maxValue * 100));
        lastEmotion = maxEmotion;
    }
}

function addToHistory(emotion, confidence) {
    const config = emotionConfig[emotion];
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Clear empty message
    const emptyMsg = historyContainer.querySelector('.sidebar-empty');
    if (emptyMsg) emptyMsg.remove();

    const item = document.createElement('div');
    item.className = 'history-item';
    item.innerHTML = `
        <span class="history-emoji">${config.emoji}</span>
        <div class="history-info">
            <span class="history-name">${config.name}</span>
            <span class="history-time">${timeStr}</span>
        </div>
    `;

    historyContainer.insertBefore(item, historyContainer.firstChild);

    emotionHistory.unshift({ emotion, time: now, confidence });
    if (emotionHistory.length > 20) {
        emotionHistory.pop();
        const items = historyContainer.querySelectorAll('.history-item');
        if (items.length > 20) items[items.length - 1].remove();
    }
}

function resetEmotions() {
    dominantEmoji.textContent = '😐';
    dominantName.textContent = 'Neutral';
    confidenceBadge.textContent = '--';
    smoothedExpressions = {};

    const overlayItems = emotionOverlay.querySelectorAll('.emotion-overlay-item');
    overlayItems.forEach(item => {
        const percentEl = item.querySelector('.overlay-percent');
        percentEl.textContent = '0%';
        percentEl.classList.remove('high');
    });

    lastEmotion = null;
}

// ===== Start =====
document.addEventListener('DOMContentLoaded', init);
