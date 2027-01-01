export function decodeAudioInput(buffer: ArrayBuffer): Float32Array {
  const view = new DataView(buffer);
  const readFourCC = (offset: number) => String.fromCharCode(
    view.getUint8(offset), view.getUint8(offset + 1), view.getUint8(offset + 2), view.getUint8(offset + 3)
  );

  if (buffer.byteLength < 44 || readFourCC(0) !== "RIFF" || readFourCC(8) !== "WAVE") {
    throw new Error("The selected file is not a valid RIFF/WAVE audio file.");
  }
  if (buffer.byteLength > 256 * 1024 * 1024) {
    throw new Error("The WAV file exceeds the 256 MiB safety limit for this build.");
  }

  let offset = 12;
  let format = 0;
  let channels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let blockAlign = 0;
  let dataOffset = -1;
  let dataLength = 0;

  while (offset + 8 <= view.byteLength) {
    const chunkName = readFourCC(offset);
    const chunkLength = view.getUint32(offset + 4, true);
    const payload = offset + 8;
    if (chunkLength > view.byteLength - payload) {
      throw new Error("The WAV file contains a truncated chunk.");
    }

    if (chunkName === "fmt ") {
      if (chunkLength < 16) throw new Error("The WAV format chunk is incomplete.");
      format = view.getUint16(payload, true);
      channels = view.getUint16(payload + 2, true);
      sampleRate = view.getUint32(payload + 4, true);
      blockAlign = view.getUint16(payload + 12, true);
      bitsPerSample = view.getUint16(payload + 14, true);

      if (format === 0xfffe) {
        if (chunkLength < 40) throw new Error("The extensible WAV format chunk is incomplete.");
        format = view.getUint16(payload + 24, true);
      }
    } else if (chunkName === "data") {
      dataOffset = payload;
      dataLength = chunkLength;
    }

    offset = payload + chunkLength + (chunkLength % 2);
  }

  const supportedPcm = format === 1 && [8, 16, 24, 32].includes(bitsPerSample);
  const supportedFloat = format === 3 && [32, 64].includes(bitsPerSample);
  if (dataOffset < 0 || dataOffset + dataLength > view.byteLength ||
      (!supportedPcm && !supportedFloat) || ![1, 2].includes(channels) ||
      sampleRate < 8000 || sampleRate > 192000) {
    throw new Error("Supported WAV input: PCM 8/16/24/32-bit or IEEE float32/64, mono or stereo, 8–192 kHz.");
  }

  const bytesPerSample = bitsPerSample / 8;
  if (blockAlign !== bytesPerSample * channels) {
    throw new Error("The WAV channel layout or block alignment is invalid.");
  }
  const frameCount = Math.floor(dataLength / blockAlign);
  if (frameCount === 0 || dataLength % blockAlign !== 0) {
    throw new Error("The WAV data chunk is empty or has an incomplete audio frame.");
  }
  const durationSeconds = frameCount / sampleRate;
  if (durationSeconds > 600) throw new Error("Audio is limited to 10 minutes per transcription in this build.");

  const mono = new Float32Array(frameCount);
  for (let frame = 0; frame < frameCount; frame += 1) {
    let sum = 0;
    for (let channel = 0; channel < channels; channel += 1) {
      const position = dataOffset + (frame * channels + channel) * bytesPerSample;
      let sample: number;
      if (format === 3) {
        sample = bitsPerSample === 32
          ? view.getFloat32(position, true)
          : view.getFloat64(position, true);
      } else if (bitsPerSample === 8) {
        sample = (view.getUint8(position) - 128) / 128;
      } else if (bitsPerSample === 16) {
        sample = view.getInt16(position, true) / 32768;
      } else if (bitsPerSample === 24) {
        let value = view.getUint8(position) |
          (view.getUint8(position + 1) << 8) |
          (view.getUint8(position + 2) << 16);
        if (value & 0x800000) value -= 0x1000000;
        sample = value / 8388608;
      } else {
        sample = view.getInt32(position, true) / 2147483648;
      }
      sum += Number.isFinite(sample) ? Math.max(-1, Math.min(1, sample)) : 0;
    }
    mono[frame] = sum / channels;
  }

  if (sampleRate === 16000) return mono;
  const outputLength = Math.floor(frameCount * 16000 / sampleRate);
  const resampled = new Float32Array(outputLength);
  const ratio = sampleRate / 16000;
  for (let index = 0; index < outputLength; index += 1) {
    const sourcePosition = index * ratio;
    const left = Math.floor(sourcePosition);
    const right = Math.min(left + 1, frameCount - 1);
    const fraction = sourcePosition - left;
    resampled[index] = (mono[left] ?? 0) * (1 - fraction) + (mono[right] ?? 0) * fraction;
  }
  return resampled;
}

