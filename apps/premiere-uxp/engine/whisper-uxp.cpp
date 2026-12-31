#include "whisper.h"

#include <emscripten.h>
#include <emscripten/bind.h>

#include <string>
#include <vector>

namespace {
whisper_context * context = nullptr;

std::string json_escape(const char * input) {
    std::string output;
    if (input == nullptr) return output;
    for (const unsigned char * cursor = reinterpret_cast<const unsigned char *>(input); *cursor; ++cursor) {
        switch (*cursor) {
            case '"': output += "\\\""; break;
            case '\\': output += "\\\\"; break;
            case '\n': output += "\\n"; break;
            case '\r': output += "\\r"; break;
            case '\t': output += "\\t"; break;
            default:
                if (*cursor < 0x20) output += ' ';
                else output += static_cast<char>(*cursor);
        }
    }
    return output;
}
}

EMSCRIPTEN_BINDINGS(s2s_whisper) {
    emscripten::function("init", emscripten::optional_override([](const std::string & model_path) {
        if (context != nullptr) return true;
        context = whisper_init_from_file_with_params(model_path.c_str(), whisper_context_default_params());
        return context != nullptr;
    }));

    emscripten::function("free", emscripten::optional_override([]() {
        if (context != nullptr) {
            whisper_free(context);
            context = nullptr;
        }
    }));

    emscripten::function("transcribe", emscripten::optional_override([](const emscripten::val & audio, const std::string & language) {
        if (context == nullptr) return std::string("{\"error\":\"model_not_initialized\"}");

        const int sample_count = audio["length"].as<int>();
        if (sample_count <= 0) return std::string("{\"error\":\"empty_audio\"}");

        std::vector<float> pcm(sample_count);
        emscripten::val heap = emscripten::val::module_property("HEAPU8");
        emscripten::val memory = heap["buffer"];
        emscripten::val view = audio["constructor"].new_(
            memory,
            reinterpret_cast<uintptr_t>(pcm.data()),
            sample_count
        );
        view.call<void>("set", audio);

        whisper_full_params params = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
        params.print_realtime = false;
        params.print_progress = false;
        params.print_timestamps = false;
        params.print_special = false;
        params.translate = false;
        params.language = language.c_str();
        params.n_threads = 1;
        params.no_context = true;
        params.single_segment = false;

        const int result = whisper_full(context, params, pcm.data(), static_cast<int>(pcm.size()));
        if (result != 0) return std::string("{\"error\":\"inference_failed\"}");

        const int language_id = whisper_full_lang_id(context);\n        const char * detected_language = whisper_lang_str(language_id);\n        std::string json = "{\"language\":\"" + json_escape(detected_language) + "\",\"segments\":[";
        const int count = whisper_full_n_segments(context);
        for (int index = 0; index < count; ++index) {
            if (index > 0) json += ",";
            const int64_t start_ms = whisper_full_get_segment_t0(context, index) * 10;
            const int64_t end_ms = whisper_full_get_segment_t1(context, index) * 10;
            const char * text = whisper_full_get_segment_text(context, index);
            json += "{\"startMs\":" + std::to_string(start_ms);
            json += ",\"endMs\":" + std::to_string(end_ms);
            json += ",\"text\":\"" + json_escape(text) + "\"}";
        }
        json += "]}";
        return json;
    }));
}
