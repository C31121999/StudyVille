let audioContext;
let rainSource;
let rainGain;
let rainModulator;
let rainModulationGain;

function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) throw new Error("This browser doesn't support ambient audio.");
  if (!audioContext || audioContext.state === "closed") {
    audioContext = new AudioContextClass();
    rainSource = undefined;
    rainGain = undefined;
    rainModulator = undefined;
    rainModulationGain = undefined;
  }
  return audioContext;
}

function createRainSource(context) {
  const noiseBuffer = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
  const channel = noiseBuffer.getChannelData(0);
  for (let index = 0; index < channel.length; index += 1) channel[index] = Math.random() * 2 - 1;

  rainSource = context.createBufferSource();
  rainSource.buffer = noiseBuffer;
  rainSource.loop = true;

  const highPass = context.createBiquadFilter();
  highPass.type = "highpass";
  highPass.frequency.value = 420;
  const lowPass = context.createBiquadFilter();
  lowPass.type = "lowpass";
  lowPass.frequency.value = 6500;

  rainGain = context.createGain();
  rainGain.gain.value = 0;
  rainSource.connect(highPass);
  highPass.connect(lowPass);
  lowPass.connect(rainGain);
  rainGain.connect(context.destination);
  rainSource.start();

  rainModulator = context.createOscillator();
  rainModulator.frequency.value = 0.13;
  rainModulationGain = context.createGain();
  rainModulationGain.gain.value = 0.004;
  rainModulator.connect(rainModulationGain);
  rainModulationGain.connect(rainGain.gain);
  rainModulator.start();
}

export async function unlockAmbientAudio() {
  const context = getAudioContext();
  if (context.state !== "running") await context.resume();
}

export async function playAmbientAudio() {
  const context = getAudioContext();
  if (!rainSource) createRainSource(context);
  if (context.state !== "running") await context.resume();
  rainGain.gain.cancelScheduledValues(context.currentTime);
  rainGain.gain.setTargetAtTime(0.035, context.currentTime, 0.4);
}

export async function pauseAmbientAudio() {
  if (!audioContext || audioContext.state !== "running") return;
  rainGain?.gain.setTargetAtTime(0, audioContext.currentTime, 0.12);
  await audioContext.suspend();
}
