cmake_minimum_required(VERSION 3.20)
project(s2s_whisper_uxp C CXX)

if(NOT DEFINED WHISPER_CPP_SOURCE_DIR)
  message(FATAL_ERROR "Set WHISPER_CPP_SOURCE_DIR to a whisper.cpp checkout.")
endif()

set(WHISPER_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(WHISPER_BUILD_SERVER OFF CACHE BOOL "" FORCE)
set(WHISPER_CURL OFF CACHE BOOL "" FORCE)
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
set(GGML_METAL OFF CACHE BOOL "" FORCE)
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)

add_subdirectory("${WHISPER_CPP_SOURCE_DIR}" "${CMAKE_BINARY_DIR}/whisper.cpp")

add_executable(s2s-whisper-uxp whisper-uxp.cpp)
target_include_directories(s2s-whisper-uxp PRIVATE "${WHISPER_CPP_SOURCE_DIR}/include")
target_link_libraries(s2s-whisper-uxp PRIVATE whisper)
target_compile_options(s2s-whisper-uxp PRIVATE -O3 -msimd128)
target_link_options(s2s-whisper-uxp PRIVATE
  "--bind"
  "-sMODULARIZE=1"
  "-sEXPORT_NAME=createS2SWhisper"
  "-sSINGLE_FILE=1"
  "-sFORCE_FILESYSTEM=1"
  "-sALLOW_MEMORY_GROWTH=1"
  "-sINITIAL_MEMORY=536870912"
  "-sMAXIMUM_MEMORY=2147483648"
  "-sEXPORTED_RUNTIME_METHODS=['FS']"
  "-sENVIRONMENT=web"
)

set_target_properties(s2s-whisper-uxp PROPERTIES
  RUNTIME_OUTPUT_DIRECTORY "${CMAKE_BINARY_DIR}/bin"
)
