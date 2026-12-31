# Download, Build, and Install

This guide covers the Premiere Pro 2026 UXP development build. This is a development build; do not treat it as a stable release until it has been tested inside the target Premiere installation.

## 1. Download

Clone the development branch:

    git clone --branch foundation https://github.com/kasra-rostami-1994/s2s-persian.git
    cd s2s-persian

Or download the ZIP from the repository's `foundation` branch.

## 2. Build locally

Requirements: Node.js 22, pnpm 10.0.0, CMake 3.20+, Emscripten SDK 3.1.64, and Git.

Install dependencies:

    pnpm install

Fetch the pinned whisper.cpp source and remove upstream pthread flags because this UXP build runs single-threaded WebAssembly:

    git clone https://github.com/ggml-org/whisper.cpp.git third_party/whisper.cpp
    cd third_party/whisper.cpp
    git checkout c331e9ca30b539cb5104150cabd654b6d6cd011c
    sed -i '/set(CMAKE_C_FLAGS   "${CMAKE_C_FLAGS}   -pthread")/d' CMakeLists.txt
    sed -i '/set(CMAKE_CXX_FLAGS "${CMAKE_CXX_FLAGS} -pthread")/d' CMakeLists.txt
    cd ../..

Build the Whisper runtime:

    emcmake cmake -S apps/premiere-uxp/engine -B apps/premiere-uxp/engine/build -DWHISPER_CPP_SOURCE_DIR="$PWD/third_party/whisper.cpp" -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_FLAGS="-O3 -msimd128" -DCMAKE_CXX_FLAGS="-O3 -msimd128"
    cmake --build apps/premiere-uxp/engine/build --target s2s-whisper-uxp --parallel 2
    mkdir -p apps/premiere-uxp/dist
    cp apps/premiere-uxp/engine/build/bin/s2s-whisper-uxp.js apps/premiere-uxp/dist/whisper.js

Fetch the pinned TinyASR runtime (the workflow does this automatically in CI):

    curl --fail --location https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/web/tinyasr.wasm -o apps/premiere-uxp/dist/tinyasr.wasm
    test "$(git hash-object apps/premiere-uxp/dist/tinyasr.wasm)" = "6c9551ff018670cd817e98622a7c37583d1b3834"

Then build and validate the workspace:

    pnpm build
    pnpm test
    pnpm typecheck

The Persian/English model packs, VAD, and Tinylid assets are not bundled in the installer. They are downloaded from the pinned upstream source on first use and cached in UXP persistent storage.

## 3. Install in Premiere Pro 2026

1. Install Adobe Premiere Pro 2026 (26.0+) and UXP Developer Tool 2.2 or later.
2. Launch UXP Developer Tool.
3. Choose Add Plugin and select `apps/premiere-uxp/manifest.json`.
4. Select S2S Persian and choose Load.
5. Launch the panel in Premiere from Window → UXP Plugins → S2S Persian.

For a packaged build, use the official UXP installation route: close Premiere Pro, then double-click the `.ccx` file and let Adobe Creative Cloud Desktop handle installation. Confirm the Adobe warning dialog, wait for installation to finish, then restart Premiere Pro. Do not use a legacy ZXP installer for this UXP package. Adobe documents `.ccx` installation through Creative Cloud Desktop or UPIA; development loading is a separate workflow requiring UXP Developer Tool and Developer Mode.

## 4. First use

1. Select a WAV file and press Transcribe, or choose Transcribe active sequence.
2. For sequence mode, select an audio-only WAV export preset (.epr) when prompted.
3. Choose Auto detect, Persian, or English.
4. Select TinyASR, Whisper, or Compare both.
5. On first use, only the required engine and model assets are downloaded, integrity-checked, and cached:
   - TinyASR Persian pack: about 35.8 MiB.
   - TinyASR English pack: about 31.9 MiB.
   - Shared VAD and Tinylid assets are downloaded when needed.
   - Whisper Base: about 142 MiB.
6. In Compare both mode, the two engines run sequentially. Use the result tabs to select which transcript to edit and export.
7. Export SRT to save a UTF-8 subtitle file.

Supported audio: RIFF/WAVE, PCM 8/16/24/32-bit or IEEE float32/64, mono or stereo, 8–192 kHz, up to 10 minutes and 256 MiB per input.

Sequence mode renders the full active sequence through Premiere's EncoderManager and a user-selected audio-only WAV preset. Selected-clip-only rendering is not implemented. Direct CaptionTrack construction is not exposed by the documented Premiere 26.x UXP API; the supported path is SRT import into the Project panel followed by placing the caption item on the sequence. Automatic editable MOGRT text insertion requires Premiere 27.0+ and a text-editable MOGRT template.

## 5. In-panel updates

Choose Check for updates in the panel. If a newer stable GitHub Release is available, the plugin downloads the CCX package, verifies its SHA-256 digest, and opens it in Adobe Creative Cloud Desktop. Confirm installation there, then restart Premiere.

Adobe's UXP security model does not provide a supported silent self-install or self-replacement API. The update check, download, verification, and installer launch happen from the panel; Adobe's confirmation remains required.

## 6. Troubleshooting

- **Plugin does not load:** confirm Premiere is 26.0+, install the `.ccx` through Creative Cloud Desktop (not a legacy ZXP workflow), and check the Adobe installation log via the Details link if installation reports an error. For unpackaged development loading, use UXP Developer Tool with Developer Mode enabled in both UDT and Premiere.
- **Panel opens blank:** confirm the CCX package contains `manifest.json`, `index.html`, `dist/bootstrap.js`, and `dist/main.js` at the package root/relative paths. Version 0.4.1 shows startup and script-loading errors in the panel status area; reinstall using Creative Cloud Desktop after closing Premiere.
- **Whisper runtime missing:** build the Emscripten runtime and ensure `apps/premiere-uxp/dist/whisper.js` exists.
- **TinyASR runtime missing:** ensure the pinned `tinyasr.wasm` exists at `apps/premiere-uxp/dist/tinyasr.wasm`.
- **TinyASR model checksum fails:** delete the corresponding `s2s-tinyasr-*.gz` cached file from the plugin data folder and retry.
- **Model download fails:** check access to `raw.githubusercontent.com`.
- **WAV rejected:** export PCM 16-bit or float32 WAV, mono/stereo, with a standard RIFF/WAVE header.
- **Update not found:** no stable release may have been published yet. Development builds do not automatically create releases.

## 7. Privacy

Audio is processed locally. Network requests are used only to obtain engine/model assets on first use and to check/download plugin updates. Audio content is not uploaded to a transcription service.
