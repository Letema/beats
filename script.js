const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

const pads = document.querySelectorAll('.sound-pad');
const visualizer = document.querySelector('.visualizer-container');
let activeSoundsCount = 0;

// Variables Tracking Loop Intervals
const activeLoops = {};

// Advanced Sequencing Variables for Recording Layouts
let isRecording = false;
let recordingStartTime = 0;
let recordedSequence = [];
let playbackTimeouts = [];

// DOM UI Interface Buttons References
const recordBtn = document.getElementById('record-btn');
const stopBtn = document.getElementById('stop-btn');
const playbackBtn = document.getElementById('playback-btn');
const statusIndicator = document.getElementById('status-indicator');

// Event Handler Hooks Registration
pads.forEach(pad => {
    // Single Click: Play sound once
    pad.addEventListener('click', () => {
        triggerSoundWorkflow(pad);
    });

    // Double Click: Toggle continuous looping sequence
    pad.addEventListener('dblclick', (e) => {
        e.stopPropagation(); // Avoid triggering single click simultaneously
        togglePadLoop(pad);
    });
});

window.addEventListener('keydown', (e) => {
    const keyStr = e.key.toLowerCase();
    const targetPad = document.querySelector(`.sound-pad[data-key="${keyStr}"]`);
    if (targetPad) triggerSoundWorkflow(targetPad);
});

// Audio & Recording Trigger pipeline orchestration
function triggerSoundWorkflow(padElement) {
    const frequency = padElement.getAttribute('data-note');
    const type = padElement.getAttribute('data-type');
    
    // Play audio locally
    executeSynthWave(frequency, type, padElement);

    // If active recording session is open, log note metadata with accurate offsets
    if (isRecording) {
        const timeOffset = Date.now() - recordingStartTime;
        recordedSequence.push({
            note: frequency,
            waveType: type,
            keyId: padElement.getAttribute('data-key'),
            time: timeOffset
        });
    }
}

function executeSynthWave(frequency, type, padElement) {
    if (!audioCtx) audioCtx = new AudioContext();

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = type;
    oscillator.frequency.value = parseFloat(frequency);

    gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + 0.4);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 0.4);

    if(padElement) {
        padElement.classList.add('playing');
        toggleVisualizer(true);
        setTimeout(() => {
            padElement.classList.remove('playing');
            toggleVisualizer(false);
        }, 120);
    }
}

// Continuous Looping Management Core
function togglePadLoop(padElement) {
    const key = padElement.getAttribute('data-key');
    const badge = padElement.querySelector('.loop-badge');

    if (activeLoops[key]) {
        // Stop current looping execution block
        clearInterval(activeLoops[key]);
        delete activeLoops[key];
        padElement.classList.remove('looping');
        badge.textContent = "Loop Off";
    } else {
        // Start continuous loop firing sound every 800 milliseconds
        padElement.classList.add('looping');
        badge.textContent = "Loop On";
        
        triggerSoundWorkflow(padElement); // Fire first time instantly
        activeLoops[key] = setInterval(() => {
            triggerSoundWorkflow(padElement);
        }, 800);
    }
}

// Recording Console Workflow Control Panel Actions
recordBtn.addEventListener('click', () => {
    isRecording = true;
    recordedSequence = [];
    recordingStartTime = Date.now();

    recordBtn.disabled = true;
    stopBtn.disabled = false;
    playbackBtn.disabled = true;

    statusIndicator.className = "status-recording";
    statusIndicator.textContent = "Status: Recording...";
});

stopBtn.addEventListener('click', () => {
    // Clear playback processes if running
    playbackTimeouts.forEach(t => clearTimeout(t));
    playbackTimeouts = [];

    if (isRecording) {
        isRecording = false;
        statusIndicator.textContent = "Status: Jam Saved";
    } else {
        statusIndicator.textContent = "Status: Idle";
    }

    recordBtn.disabled = false;
    stopBtn.disabled = true;
    playbackBtn.disabled = recordedSequence.length === 0;
    statusIndicator.className = "status-idle";
});

playbackBtn.addEventListener('click', () => {
    if (recordedSequence.length === 0) return;

    recordBtn.disabled = true;
    stopBtn.disabled = false;
    playbackBtn.disabled = true;
    statusIndicator.className = "status-playing";
    statusIndicator.textContent = "Status: Playing Back";

    // Dynamic scheduling pipeline reconstructs original sequence timings
    recordedSequence.forEach((noteEvent) => {
        const timeoutId = setTimeout(() => {
            const correspondingPad = document.querySelector(`.sound-pad[data-key="${noteEvent.keyId}"]`);
            executeSynthWave(noteEvent.note, noteEvent.waveType, correspondingPad);
        }, noteEvent.time);
        
        playbackTimeouts.push(timeoutId);
    });

    // Reset UI button bindings automatically when track ends
    const maxDuration = Math.max(...recordedSequence.map(n => n.time)) + 400;
    const endTimeout = setTimeout(() => {
        recordBtn.disabled = false;
        stopBtn.disabled = true;
        playbackBtn.disabled = false;
        statusIndicator.className = "status-idle";
        statusIndicator.textContent = "Status: Track Done";
    }, maxDuration);

    playbackTimeouts.push(endTimeout);
});

function toggleVisualizer(isStarting) {
    if (isStarting) {
        activeSoundsCount++;
        visualizer.classList.add('active');
    } else {
        activeSoundsCount--;
        if (activeSoundsCount <= 0) {
            activeSoundsCount = 0;
            visualizer.classList.remove('active');
        }
    }
}
