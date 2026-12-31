import { describe, expect, it } from "vitest";
import { decodeAudioInput } from "./asr";

function wavFile(options: {
  format: 1 | 3;
  channels: number;
  sampleRate: number;
  bits: number;
  samples: number[];
  dataBeforeFormat?: boolean;
}): ArrayBuffer {
  const bytesPerSample = options.bits / 8;
  const blockAlign = bytesPerSample * options.channels;
  const data = new Uint8Array(options.samples.length * bytesPerSample);
  const dataView = new DataView(data.buffer);

  options.samples.forEach((sample, index) => {
    const offset = index * bytesPerSample;
    if (options.format === 3 && options.bits === 32) dataView.setFloat32(offset, sample, true);
    else if (options.bits === 8) dataView.setUint8(offset, sample, true);
    else if (options.bits === 16) dataView.setInt16(offset, sample, true);
    else if (options.bits === 24) {
      const value = sample < 0 ? sample + 0x1000000 : sample;
      dataView.setUint8(offset, value & 0xff);
      dataView.setUint8(offset + 1, (value >> 8) & 0xff);
      dataView.setUint8(offset + 2, (value >> 16) & 0xff);
    } else dataView.setInt32(offset, sample, true);
  });

  const fmt = new ArrayBuffer(24);
  const fmtView = new DataView(fmt);
  fmtView.setUint32(0, 16, true);
  fmtView.setUint16(4, options.format, true);
  fmtView.setUint16(6, options.channels, true);
  fmtView.setUint32(8, options.sampleRate, true);
  fmtView.setUint32(12, options.sampleRate * blockAlign, true);
  fmtView.setUint16(16, blockAlign, true);
  fmtView.setUint16(18, options.bits, true);
  fmtView.setUint32(20, data.byteLength, true);

  const header = new ArrayBuffer(12);
  const headerView = new DataView(header);
  const write = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i += 1) headerView.setUint8(offset + i, value.charCodeAt(i));
  };
  write(0, "RIFF");
  headerView.setUint32(4, 36 + data.byteLength, true);
  write(8, "WAVE");

  const fmtChunk = new Uint8Array(fmt, 0, 24);
  const dataChunk = new Uint8Array(8 + data.byteLength);
  dataChunk.set(new TextEncoder().encode("data"), 0);
  new DataView(dataChunk.buffer).setUint32(4, data.byteLength, true);
  dataChunk.set(data, 8);

  const chunks = options.dataBeforeFormat ? [dataChunk, fmtChunk] : [fmtChunk, dataChunk];
  const length = 12 + chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const output = new Uint8Array(length);
  output.set(new Uint8Array(header), 0);
  let cursor = 12;
  for (const chunk of chunks) {
    output.set(chunk, cursor);
    cursor += chunk.byteLength;
  }
  new DataView(output.buffer).setUint32(4, output.byteLength - 8, true);
  return output.buffer;
}

describe("decodeAudioInput", () => {
  it("decodes stereo PCM16 and downmixes it to mono", () => {
    const audio = decodeAudioInput(wavFile({
      format: 1, channels: 2, sampleRate: 16000, bits: 16,
      samples: [16384, -16384, 32767, 32767]
    }));
    expect(audio).toHaveLength(2);
    expect(audio[0]).toBeCloseTo(0);
    expect(audio[1]).toBeCloseTo(0.99998, 4);
  });

  it("supports 24-bit PCM and WAV files whose data chunk precedes fmt", () => {
    const audio = decodeAudioInput(wavFile({
      format: 1, channels: 1, sampleRate: 16000, bits: 24,
      samples: [4194304, -4194304], dataBeforeFormat: true
    }));
    expect(Array.from(audio)).toEqual([0.5, -0.5]);
  });

  it("resamples 48 kHz audio to 16 kHz", () => {
    const audio = decodeAudioInput(wavFile({
      format: 1, channels: 1, sampleRate: 48000, bits: 16,
      samples: [0, 8192, 16384, 24576, 16384, 8192]
    }));
    expect(audio).toHaveLength(2);
    expect(audio[0]).toBeCloseTo(0);
    expect(audio[1]).toBeCloseTo(0.5);
  });

  it("rejects a non-WAV file", () => {
    expect(() => decodeAudioInput(new ArrayBuffer(64))).toThrow(/RIFF\/WAVE/i);
  });
});
