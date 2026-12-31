# Download, Build, and Install

This guide covers the Premiere Pro 2026 UXP development build. There is not yet a stable production release.

## 1. Download

### Source ZIP

1. Open https://github.com/kasra-rostami-1994/s2s-persian.
2. Select the foundation branch.
3. Choose Code → Download ZIP.
4. Extract the ZIP to a writable folder.

Or clone the repository:

    git clone --branch foundation https://github.com/kasra-rostami-1994/s2s-persian.git
    cd s2s-persian

### Prebuilt development bundle

1. Open the repository's Actions tab.
2. Open the latest successful CI run on foundation.
3. Download s2s-persian-premiere-2026.
4. Extract the artifact. It contains the UXP panel bundle and compiled Whisper WebAssembly runtime.

GitHub Actions artifacts are temporary development outputs, not signed installers.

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

With the Emscripten environment activated:

    emcmake cmake -S apps/premiere-uxp/engine -B apps/premiere-uxp/engine/build -DWHISPER_CPP_SOURCE_DIR="$PWD/third_party/whisper.cpp" -DCMAKE_BUILD_TYPE=Release -DCMAKE_C_FLAGS="-O3 -msimd128" -DCMAKE_CXX_FLAGS="-O3 -msimd128"
    cmake --build apps/premiere-uxp/engine/build --target s2s-whisper-uxp --parallel 2
    mkdir -p apps/premiere-uxp/dist
    cp apps/premiere-uxp/engine/build/bin/s2s-whisper-uxp.js apps/premiere-uxp/dist/whisper.js
    pnpm build
    pnpm test
    pnpm typecheck

## 3. Install in Premiere Pro 2026

1. Install Adobe Premiere Pro 2026 (26.0+) and UXP Developer Tool 2.2 or later.
2. Launch UXP Developer Tool.
3. Choose Add Plugin and select apps/premiere-uxp/manifest.json.
4. Select S2S Persian and choose Load.
5. Launch the panel in Premiere from Window → UXP Plugins → S2S Persian.

For a packaged stable build, download S2S-Persian.ccx from GitHub Releases and open it with Creative Cloud Desktop. Adobe displays the install confirmation.

## 4. First use

1. Select a WAV file and press Transcribe, or choose Transcribe active sequence to render the active Premiere sequence.
2. For sequence mode, select an audio-only WAV export preset (.epr) when prompted. Create this preset in Premiere's Export settings with WAV output and PCM 16-bit or float32 audio.
3. Choose automatic language detection, Persian, or English.
4. On first use, the plugin downloads the multilingual Whisper base model (about 142 MiB), checks its SHA-256, and caches it in UXP's persistent data folder.
5. Review and edit the timestamped subtitle segments.
6. Choose Export SRT to save a UTF-8 subtitle file.

Supported audio in this first build: RIFF/WAVE, PCM 16-bit or IEEE float32, mono or stereo, up to 10 minutes per file.

Sequence mode renders the full active sequence through Premiere's EncoderManager and a user-selected audio-only WAV preset. Selected-clip-only rendering and direct insertion into a native caption track are not implemented yet.

## 5. In-panel updates

Choose Check for updates in the panel. If a newer stable GitHub Release is available, the plugin downloads the CCX package, verifies its SHA-256 digest, and opens it in Adobe Creative Cloud Desktop. Confirm installation there, then restart Premiere.

The updater requires a stable release containing the asset named S2S-Persian.ccx. The tag-triggered release workflow creates that package after a version tag is pushed. No stable release is published as part of ordinary development commits.

Adobe's UXP security model does not provide a supported silent self-install or self-replacement API. The update check, download, verification, and installer launch happen from the panel; Adobe's confirmation remains required.

## 6. Troubleshooting

- **Plugin does not load:** confirm Premiere is 26.0+, UXP Developer Tool is current, and the manifest is loaded from the extracted source folder.
- **Whisper runtime missing:** use the CI artifact or build the Emscripten runtime and ensure apps/premiere-uxp/dist/whisper.js exists.
- **Model download fails:** check network access to Hugging Face. The model is not included in the Git repository.
- **Model checksum fails:** delete the cached ggml-base.bin from the plugin data folder and retry the download.
- **WAV rejected:** export PCM 16-bit or float32 WAV, mono/stereo, with a standard RIFF/WAVE header.
- **Update not found:** no stable release may have been published yet. Development builds do not automatically create releases.

## 7. Privacy

Audio is processed locally. Network requests are used only to obtain the model on first use and to check/download plugin updates. Audio content is not uploaded to a transcription service.
