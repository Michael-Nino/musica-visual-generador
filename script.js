// Inicializar Web Audio API
const AudioContext = window.AudioContext || window.webkitAudioContext;
const audioContext = new AudioContext();
let masterGain = audioContext.createGain();
masterGain.connect(audioContext.destination);

// Analyzer para visualización
const analyser = audioContext.createAnalyser();
analyser.fftSize = 2048;
analyser.connect(audioContext.destination);

// Variables globales
let currentInstrument = 'sine';
let recording = [];
let isRecording = false;
let sequencerPattern = {};
let isSequencerPlaying = false;
let sequencerInterval = null;
let currentStep = 0;
let bpm = 120;
let vizMode = 0;
const vizModes = ['Ondas de Frecuencia', 'Barras de Espectro', 'Círculos Pulsantes', 'Partículas Reactivas'];

// Notas musicales con frecuencias
const notes = {
    'C4': 261.63, 'C#4': 277.18, 'D4': 293.66, 'D#4': 311.13,
    'E4': 329.63, 'F4': 349.23, 'F#4': 369.99, 'G4': 392.00,
    'G#4': 415.30, 'A4': 440.00, 'A#4': 466.16, 'B4': 493.88, 'C5': 523.25
};

const noteNames = ['C4', 'C#4', 'D4', 'D#4', 'E4', 'F4', 'F#4', 'G4', 'G#4', 'A4', 'A#4', 'B4', 'C5'];
const whiteKeys = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
const blackKeys = ['C#4', 'D#4', 'F#4', 'G#4', 'A#4'];

// Keyboard mapping
const keyMap = {
    'a': 'C4', 'w': 'C#4', 's': 'D4', 'e': 'D#4', 'd': 'E4',
    'f': 'F4', 't': 'F#4', 'g': 'G4', 'y': 'G#4', 'h': 'A4',
    'u': 'A#4', 'j': 'B4', 'k': 'C5'
};

const drumMap = {
    'q': 'kick', 'w': 'snare', 'e': 'hihat',
    'r': 'clap', 't': 'tom', 'y': 'cymbal'
};

// Crear piano
function createPiano() {
    const piano = document.getElementById('piano');
    const keyLabels = ['A', 'W', 'S', 'E', 'D', 'F', 'T', 'G', 'Y', 'H', 'U', 'J', 'K'];
    
    noteNames.forEach((note, index) => {
        const key = document.createElement('div');
        const isBlack = blackKeys.includes(note);
        key.className = isBlack ? 'key black' : 'key white';
        key.dataset.note = note;
        
        const label = document.createElement('span');
        label.className = 'key-label';
        label.textContent = keyLabels[index];
        key.appendChild(label);
        
        if (isBlack) {
            const prevWhite = piano.querySelector(`.key.white[data-note="${whiteKeys[whiteKeys.indexOf(note.replace('#', '')) || 0]}"]`);
            if (prevWhite) {
                const blackKeyIndex = blackKeys.indexOf(note);
                key.style.left = `${(whiteKeys.indexOf(note.charAt(0) + '4') * 62) + 42}px`;
            }
        }
        
        key.addEventListener('mousedown', () => playNote(note, key));
        key.addEventListener('mouseup', () => stopNote(key));
        key.addEventListener('mouseleave', () => stopNote(key));
        
        piano.appendChild(key);
    });
}

// Tocar nota
let activeOscillators = {};

function playNote(note, element) {
    if (activeOscillators[note]) return;
    
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    
    oscillator.type = currentInstrument;
    oscillator.frequency.value = notes[note];
    
    gainNode.gain.value = document.getElementById('volume').value;
    
    oscillator.connect(gainNode);
    gainNode.connect(masterGain);
    gainNode.connect(analyser);
    
    oscillator.start();
    activeOscillators[note] = { oscillator, gainNode };
    
    element.classList.add('active');
    
    if (isRecording) {
        recording.push({ type: 'note', note: note, time: Date.now() });
    }
    
    createVisualBurst();
}

function stopNote(element) {
    const note = element.dataset.note;
    if (activeOscillators[note]) {
        activeOscillators[note].gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
        activeOscillators[note].oscillator.stop(audioContext.currentTime + 0.1);
        delete activeOscillators[note];
    }
    element.classList.remove('active');
}

// Sintetizar sonidos de batería
function playDrumSound(sound) {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();
    
    gainNode.connect(analyser);
    gainNode.connect(audioContext.destination);
    
    switch(sound) {
        case 'kick':
            oscillator.frequency.value = 150;
            oscillator.frequency.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
            gainNode.gain.value = 1;
            break;
        case 'snare':
            const noise = audioContext.createBufferSource();
            const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 0.2, audioContext.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < buffer.length; i++) {
                data[i] = Math.random() * 2 - 1;
            }
            noise.buffer = buffer;
            filter.type = 'highpass';
            filter.frequency.value = 1000;
            noise.connect(filter);
            filter.connect(gainNode);
            noise.start();
            noise.stop(audioContext.currentTime + 0.2);
            gainNode.gain.value = 0.5;
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.2);
            return;
        case 'hihat':
            const hihatNoise = audioContext.createBufferSource();
            const hihatBuffer = audioContext.createBuffer(1, audioContext.sampleRate * 0.1, audioContext.sampleRate);
            const hihatData = hihatBuffer.getChannelData(0);
            for (let i = 0; i < hihatBuffer.length; i++) {
                hihatData[i] = Math.random() * 2 - 1;
            }
            hihatNoise.buffer = hihatBuffer;
            filter.type = 'highpass';
            filter.frequency.value = 7000;
            hihatNoise.connect(filter);
            filter.connect(gainNode);
            hihatNoise.start();
            hihatNoise.stop(audioContext.currentTime + 0.1);
            gainNode.gain.value = 0.3;
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
            return;
        case 'clap':
            oscillator.frequency.value = 1000;
            gainNode.gain.value = 0.3;
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
            break;
        case 'tom':
            oscillator.frequency.value = 200;
            oscillator.frequency.exponentialRampToValueAtTime(100, audioContext.currentTime + 0.3);
            gainNode.gain.value = 0.8;
            break;
        case 'cymbal':
            oscillator.frequency.value = 3000;
            gainNode.gain.value = 0.2;
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
            break;
    }
    
    oscillator.connect(gainNode);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.5);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
    
    if (isRecording) {
        recording.push({ type: 'drum', sound: sound, time: Date.now() });
    }
    
    createVisualBurst();
}

// Crear drum pads
function initDrumPads() {
    const drumPads = document.querySelectorAll('.drum-pad');
    drumPads.forEach(pad => {
        pad.addEventListener('click', () => {
            const sound = pad.dataset.sound;
            playDrumSound(sound);
            pad.classList.add('active');
            setTimeout(() => pad.classList.remove('active'), 100);
        });
    });
}

// Crear secuenciador
function createSequencer() {
    const sequencer = document.getElementById('sequencer');
    const sounds = ['kick', 'snare', 'hihat', 'clap', 'tom', 'cymbal'];
    const steps = 16;
    
    sounds.forEach(sound => {
        sequencerPattern[sound] = new Array(steps).fill(false);
        
        const row = document.createElement('div');
        row.className = 'sequencer-row';
        
        const label = document.createElement('div');
        label.className = 'sequencer-label';
        label.textContent = sound.charAt(0).toUpperCase() + sound.slice(1);
        row.appendChild(label);
        
        for (let i = 0; i < steps; i++) {
            const step = document.createElement('div');
            step.className = 'sequencer-step';
            step.dataset.sound = sound;
            step.dataset.step = i;
            
            step.addEventListener('click', () => {
                sequencerPattern[sound][i] = !sequencerPattern[sound][i];
                step.classList.toggle('active');
            });
            
            row.appendChild(step);
        }
        
        sequencer.appendChild(row);
    });
}

// Controlar secuenciador
function playSequencer() {
    if (isSequencerPlaying) return;
    isSequencerPlaying = true;
    currentStep = 0;
    
    const stepTime = (60 / bpm) * 1000 / 4; // Cada paso es 1/16
    
    sequencerInterval = setInterval(() => {
        // Reproducir sonidos del paso actual
        Object.keys(sequencerPattern).forEach(sound => {
            if (sequencerPattern[sound][currentStep]) {
                playDrumSound(sound);
            }
        });
        
        // Actualizar visualización
        document.querySelectorAll('.sequencer-step').forEach(step => {
            step.classList.remove('playing');
            if (parseInt(step.dataset.step) === currentStep) {
                step.classList.add('playing');
            }
        });
        
        currentStep = (currentStep + 1) % 16;
    }, stepTime);
}

function stopSequencer() {
    isSequencerPlaying = false;
    if (sequencerInterval) {
        clearInterval(sequencerInterval);
        sequencerInterval = null;
    }
    document.querySelectorAll('.sequencer-step').forEach(step => {
        step.classList.remove('playing');
    });
}

function clearSequencer() {
    Object.keys(sequencerPattern).forEach(sound => {
        sequencerPattern[sound].fill(false);
    });
    document.querySelectorAll('.sequencer-step').forEach(step => {
        step.classList.remove('active');
    });
}

// Visualización
const canvas = document.getElementById('visualizer');
const ctx = canvas.getContext('2d');
canvas.width = canvas.offsetWidth;
canvas.height = canvas.offsetHeight;

const bufferLength = analyser.frequencyBinCount;
const dataArray = new Uint8Array(bufferLength);
let particles = [];

class Particle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = Math.random() * 5 + 2;
        this.speedX = Math.random() * 4 - 2;
        this.speedY = Math.random() * 4 - 2;
        this.color = `hsl(${Math.random() * 360}, 80%, 60%)`;
        this.life = 100;
    }
    
    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life -= 2;
        if (this.size > 0.2) this.size -= 0.1;
    }
    
    draw() {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.life / 100;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

function createVisualBurst() {
    for (let i = 0; i < 10; i++) {
        particles.push(new Particle(
            Math.random() * canvas.width,
            Math.random() * canvas.height
        ));
    }
}

function drawVisualization() {
    requestAnimationFrame(drawVisualization);
    
    analyser.getByteFrequencyData(dataArray);
    
    ctx.fillStyle = 'rgba(26, 26, 46, 0.2)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    switch(vizMode) {
        case 0: // Ondas de frecuencia
            drawWaveform();
            break;
        case 1: // Barras de espectro
            drawSpectrum();
            break;
        case 2: // Círculos pulsantes
            drawCircles();
            break;
        case 3: // Partículas reactivas
            drawParticles();
            break;
    }
}

function drawWaveform() {
    analyser.getByteTimeDomainData(dataArray);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#667eea';
    ctx.beginPath();
    
    const sliceWidth = canvas.width / bufferLength;
    let x = 0;
    
    for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = v * canvas.height / 2;
        
        if (i === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
        
        x += sliceWidth;
    }
    
    ctx.stroke();
}

function drawSpectrum() {
    const barWidth = (canvas.width / bufferLength) * 2.5;
    let x = 0;
    
    for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * canvas.height;
        const hue = (i / bufferLength) * 360;
        ctx.fillStyle = `hsl(${hue}, 80%, 60%)`;
        ctx.fillRect(x, canvas.height - barHeight, barWidth, barHeight);
        x += barWidth + 1;
    }
}

function drawCircles() {
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    
    for (let i = 0; i < 5; i++) {
        const average = dataArray.slice(i * 50, (i + 1) * 50).reduce((a, b) => a + b) / 50;
        const radius = (average / 255) * 150 + i * 30;
        const hue = (i / 5) * 360;
        
        ctx.strokeStyle = `hsl(${hue}, 80%, 60%)`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.stroke();
    }
}

function drawParticles() {
    particles = particles.filter(p => p.life > 0);
    particles.forEach(p => {
        p.update();
        p.draw();
    });
    
    // Crear partículas basadas en frecuencia
    const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
    if (average > 50) {
        for (let i = 0; i < 3; i++) {
            particles.push(new Particle(canvas.width / 2, canvas.height / 2));
        }
    }
}

// Event Listeners
document.getElementById('instrument').addEventListener('change', (e) => {
    currentInstrument = e.target.value;
});

document.getElementById('volume').addEventListener('input', (e) => {
    document.getElementById('volumeValue').textContent = `${Math.round(e.target.value * 100)}%`;
});

document.getElementById('bpm').addEventListener('input', (e) => {
    bpm = parseInt(e.target.value);
    document.getElementById('bpmValue').textContent = bpm;
    if (isSequencerPlaying) {
        stopSequencer();
        playSequencer();
    }
});

document.getElementById('playSequence').addEventListener('click', playSequencer);
document.getElementById('stopSequence').addEventListener('click', stopSequencer);
document.getElementById('clearSequence').addEventListener('click', clearSequencer);

document.getElementById('changeViz').addEventListener('click', () => {
    vizMode = (vizMode + 1) % vizModes.length;
    document.getElementById('vizMode').textContent = `Modo: ${vizModes[vizMode]}`;
});

document.getElementById('toggleFullscreen').addEventListener('click', () => {
    if (!document.fullscreenElement) {
        canvas.requestFullscreen();
    } else {
        document.exitFullscreen();
    }
});

// Grabación
let recordingStartTime;

document.getElementById('recordBtn').addEventListener('click', () => {
    const btn = document.getElementById('recordBtn');
    if (!isRecording) {
        isRecording = true;
        recording = [];
        recordingStartTime = Date.now();
        btn.classList.add('recording');
        btn.textContent = '⏹ Detener Grabación';
        document.getElementById('recordingStatus').textContent = 'Grabando...';
    } else {
        isRecording = false;
        btn.classList.remove('recording');
        btn.textContent = '⏺ Grabar';
        document.getElementById('recordingStatus').textContent = `Grabación guardada (${recording.length} eventos)`;
        document.getElementById('playRecording').disabled = false;
        document.getElementById('clearRecording').disabled = false;
    }
});

document.getElementById('playRecording').addEventListener('click', () => {
    if (recording.length === 0) return;
    
    const startTime = recording[0].time;
    recording.forEach(event => {
        const delay = event.time - startTime;
        setTimeout(() => {
            if (event.type === 'note') {
                const key = document.querySelector(`.key[data-note="${event.note}"]`);
                if (key) {
                    playNote(event.note, key);
                    setTimeout(() => stopNote(key), 200);
                }
            } else if (event.type === 'drum') {
                playDrumSound(event.sound);
            }
        }, delay);
    });
});

document.getElementById('clearRecording').addEventListener('click', () => {
    recording = [];
    document.getElementById('recordingStatus').textContent = '';
    document.getElementById('playRecording').disabled = true;
    document.getElementById('clearRecording').disabled = true;
});

// Teclado
document.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    
    // Piano keys
    if (keyMap[key]) {
        const note = keyMap[key];
        const element = document.querySelector(`.key[data-note="${note}"]`);
        if (element && !activeOscillators[note]) {
            playNote(note, element);
        }
    }
    
    // Drum keys
    if (drumMap[key]) {
        const sound = drumMap[key];
        playDrumSound(sound);
        const pad = document.querySelector(`.drum-pad[data-sound="${sound}"]`);
        if (pad) {
            pad.classList.add('active');
            setTimeout(() => pad.classList.remove('active'), 100);
        }
    }
});

document.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (keyMap[key]) {
        const note = keyMap[key];
        const element = document.querySelector(`.key[data-note="${note}"]`);
        if (element) {
            stopNote(element);
        }
    }
});

// Inicialización
createPiano();
initDrumPads();
createSequencer();
drawVisualization();

// Resize canvas
window.addEventListener('resize', () => {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
});

console.log('🎵 Generador de Música Visual cargado!');
console.log('💡 Usa las teclas A-K para tocar el piano');
console.log('💡 Usa Q, W, E, R, T, Y para los drums');
