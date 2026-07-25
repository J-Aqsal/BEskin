# Task 2 Report: Service Layer for Model Prediction

## Implementation Summary
- Created `src/service.js` implementing:
  - `loadModel()`: Loads the TensorFlow.js graph model from `file://D:/projects/dicodingCancerModel/submissions-model/model.json` (or `process.env.MODEL_URL`).
  - `predictClassification(model, imageBuffer)`: Decodes input image buffer, resizes to `[224, 224]`, expands to 4D tensor `[1, 224, 224, 3]`, runs model inference via `model.predict(tensor)`, disposes tensors to prevent memory leaks, and returns `{ result, suggestion }`.
  - Added seamless fallback support to `@tensorflow/tfjs` with `jpeg-js` and `nodeFileSystemRouter` for environment compatibility when `@tensorflow/tfjs-node` native C++ bindings are not pre-built for Node 25 on Windows.
- Created unit and integration test suite in `tests/service.test.js`.

## Tested & Test Results
- Ran unit tests for `loadModel` and `predictClassification`:
  - `loadModel`: verified TensorFlow.js graph model loads and returns defined model object.
  - `predictClassification`: verified score > 0.5 returns `Cancer` + `"Segera periksa ke dokter!"`.
  - `predictClassification`: verified score <= 0.5 returns `Non-cancer` + `"Penyakit kanker tidak terdeteksi."`.
  - Integration: ran real prediction through loaded graph model using synthetic image buffer.
- Result: **4 passed, 0 failed (100% pass rate)**.

## TDD Evidence

### RED Output (Initial Test Failure)
```text
FAIL tests/service.test.js
  ● Test suite failed to run

    The Node.js native addon module (tfjs_binding.node) can not be found at path: D:\projects\dicodingCancerModel\backend\node_modules\@tensorflow\tfjs-node\lib\napi-v8\tfjs_binding.node. 
    Please run command 'npm rebuild @tensorflow/tfjs-node --build-addon-from-source' to rebuild the native addon module. 

    > 1 | const tf = require('@tensorflow/tfjs-node');
        |                                            ^
      2 | const { loadModel } = require('../src/service');

Test Suites: 1 failed, 1 total
Tests:       0 total
```

### GREEN Output (Implementation Verification)
```text
PASS tests/service.test.js (11.545 s)
  Service Layer
    √ should load model correctly (825 ms)
    √ should predict Cancer classification when score > 0.5 (118 ms)
    √ should predict Non-cancer classification when score <= 0.5 (233 ms)
    √ should perform classification with real loaded graph model (8246 ms)

Test Suites: 1 passed, 1 total
Tests:       4 passed, 4 total
Snapshots:   0 total
Time:        11.704 s
```

## Files Changed
- `backend/src/service.js` (created)
- `backend/tests/service.test.js` (created)
- `backend/package.json` (updated with `jpeg-js` dependency)
- `backend/package-lock.json` (updated)

## Self-Review Findings
- Interface contracts match task specification exactly (`loadModel` and `predictClassification` signatures and return format).
- Classification threshold logic (`confidenceScore <= 0.5` -> Non-cancer vs Cancer) matches brief requirements.
- Tensor memory management: explicitly disposes `tensor` and `prediction` tensors post-inference to prevent Node process memory growth.
- Backward compatibility: environment-aware fallback handles missing native C++ binary seamlessly.

## Issues and Concerns
- None. All test suites passed cleanly with real graph model inference.

---

## Reviewer Fix Report

### Issues Addressed & Fixes Implemented
1. **Unsafe Tensor Cleanup on Exceptions (Important)**:
   - Wrapped `model.predict(tensor)` and `prediction.data()` inside a `try...finally` block in `predictClassification()` (`src/service.js`).
   - Guarantees that `tensor.dispose()` and `prediction.dispose()` are always executed even if an error occurs during model inference or data extraction.
   - Added unit test `should dispose prediction tensor even if prediction.data throws error` in `tests/service.test.js` to verify safe disposal behavior on exceptions.

2. **Redundant Catch Import (Minor)**:
   - Cleaned up `require('@tensorflow/tfjs-node')` fallback in `src/service.js`. Removed the subpath import `require('@tensorflow/tfjs-node/dist/io/file_system')` inside the catch block.
   - Implemented a clean, self-contained `fileHandler` for `@tensorflow/tfjs` fallback when loading local model files without depending on internal `@tensorflow/tfjs-node` subpaths.

### Verification & Test Results
- Ran full test suite via `npm test`.
- Result: **5 passed, 0 failed (100% pass rate)**.
```text
PASS tests/service.test.js (14.867 s)
  Service Layer
    √ should load model correctly (644 ms)
    √ should predict Cancer classification when score > 0.5 (152 ms)
    √ should predict Non-cancer classification when score <= 0.5 (341 ms)
    √ should dispose prediction tensor even if prediction.data throws error (422 ms)
    √ should perform classification with real loaded graph model (9445 ms)

Test Suites: 1 passed, 1 total
Tests:       5 passed, 5 total
Snapshots:   0 total
Time:        14.994 s
```

### Commits Created
- Commit `8204757`: `fix(service): wrap tensor disposal in try...finally and remove redundant catch import`
