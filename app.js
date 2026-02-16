const rainSlider = document.getElementById("rain-intensity");
const thunderSlider = document.getElementById("thunder-level");
const rainValue = document.getElementById("rain-value");
const thunderValue = document.getElementById("thunder-value");
const toggleButton = document.getElementById("toggle-audio");
const thunderNowButton = document.getElementById("thunder-now");
const statusText = document.getElementById("status");

let audioContext;
let masterGain;
let rainGain;
let thunderGain;
let rainSource;
let thunderTimer;
let isPlaying = false;

function buildRainBuffer(context, durationSeconds = 2) {
  const length = context.sampleRate * durationSeconds;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }

  return buffer;
}

function createRainChain(context) {
  const source = context.createBufferSource();
  source.buffer = buildRainBuffer(context);
  source.loop = true;

  const lowPass = context.createBiquadFilter();
  lowPass.type = "lowpass";
  lowPass.frequency.value = 2800;

  const highPass = context.createBiquadFilter();
  highPass.type = "highpass";
  highPass.frequency.value = 200;

  rainGain = context.createGain();

  source.connect(lowPass);
  lowPass.connect(highPass);
  highPass.connect(rainGain);
  rainGain.connect(masterGain);

  return source;
}

function ensureAudio() {
  if (audioContext) {
    return;
  }

  audioContext = new AudioContext();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.55;
  masterGain.connect(audioContext.destination);

  thunderGain = audioContext.createGain();
  thunderGain.gain.value = 0.2;
  thunderGain.connect(masterGain);

  rainSource = createRainChain(audioContext);
  rainSource.start();
  updateRainIntensity();
}

function updateRainIntensity() {
  const level = Number(rainSlider.value) / 100;
  rainValue.textContent = `${rainSlider.value}%`;

  if (rainGain && audioContext) {
    const smoothTime = audioContext.currentTime + 0.1;
    rainGain.gain.linearRampToValueAtTime(level * 0.7, smoothTime);
  }
}

function updateThunderAmount() {
  thunderValue.textContent = `${thunderSlider.value}%`;
}

function scheduleThunder() {
  clearTimeout(thunderTimer);

  if (!isPlaying) {
    return;
  }

  const level = Number(thunderSlider.value) / 100;
  const minDelay = 6000;
  const maxDelay = 22000;
  const delay = maxDelay - level * (maxDelay - minDelay);

  thunderTimer = setTimeout(() => {
    triggerThunder();
    scheduleThunder();
  }, delay + Math.random() * 5000);
}

function triggerThunder() {
  if (!audioContext || !thunderGain) {
    return;
  }

  const now = audioContext.currentTime;
  const thunderLevel = Number(thunderSlider.value) / 100;
  const burstDuration = 0.8 + thunderLevel * 1.2;

  const buffer = buildRainBuffer(audioContext, burstDuration);
  const source = audioContext.createBufferSource();
  source.buffer = buffer;

  const bandPass = audioContext.createBiquadFilter();
  bandPass.type = "bandpass";
  bandPass.frequency.value = 90 + thunderLevel * 120;
  bandPass.Q.value = 0.8;

  const envelope = audioContext.createGain();
  envelope.gain.setValueAtTime(0, now);
  envelope.gain.linearRampToValueAtTime(0.2 + thunderLevel * 0.8, now + 0.02);
  envelope.gain.exponentialRampToValueAtTime(0.001, now + burstDuration);

  source.connect(bandPass);
  bandPass.connect(envelope);
  envelope.connect(thunderGain);

  source.start(now);
  source.stop(now + burstDuration);

  statusText.textContent = "Thunder rolled through the mix.";
}

async function toggleAudio() {
  ensureAudio();

  if (!audioContext) {
    return;
  }

  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  isPlaying = !isPlaying;

  if (isPlaying) {
    masterGain.gain.setValueAtTime(0.55, audioContext.currentTime);
    toggleButton.textContent = "Pause sound";
    statusText.textContent = "Playing rain ambience.";
    scheduleThunder();
  } else {
    masterGain.gain.setValueAtTime(0, audioContext.currentTime);
    toggleButton.textContent = "Start sound";
    statusText.textContent = "Paused.";
    clearTimeout(thunderTimer);
  }
}

rainSlider.addEventListener("input", updateRainIntensity);
thunderSlider.addEventListener("input", updateThunderAmount);
toggleButton.addEventListener("click", toggleAudio);
thunderNowButton.addEventListener("click", () => {
  ensureAudio();
  triggerThunder();
});

updateRainIntensity();
updateThunderAmount();
