# Task 3 Report: Express Server, Multer setup, and Endpoint

## What Was Implemented

1. **Express Server & Middleware Setup (`backend/src/server.js`)**:
   - Created Express application `app` configured to run on `PORT || 8080`.
   - Initialized asynchronous model loading on startup using `loadModel()`.
   - Configured `multer` middleware with a 1MB (`1000000` bytes) file size limit for handling single image uploads via `upload.single('image')`.
   - Exported `{ app }` for integration testing without automatically binding port during imports (conditional `require.main === module` check for `app.listen`).

2. **Predict Endpoint (`POST /predict`)**:
   - Implemented route handler for `POST /predict`.
   - Returns HTTP `400 Bad Request` with payload `{ status: "fail", message: "Terjadi kesalahan dalam melakukan prediksi" }` when no file is uploaded (`!req.file`) or when prediction fails.
   - Passes `req.file.buffer` to `predictClassification(model, imageBuffer)`.
   - Generates unique ID via `uuid.v4()` and ISO timestamp `createdAt`.
   - Returns HTTP `200 OK` on successful classification with exact JSON structure:
     ```json
     {
       "status": "success",
       "message": "Model is predicted successfully",
       "data": {
         "id": "<uuid>",
         "result": "Cancer" | "Non-cancer",
         "suggestion": "Segera periksa ke dokter!" | "Penyakit kanker tidak terdeteksi.",
         "createdAt": "<ISO string>"
       }
     }
     ```

3. **Multer & Global Error Handling Middleware**:
   - Added Express error middleware catching `multer.MulterError`.
   - When error code is `LIMIT_FILE_SIZE` (image > 1MB), returns HTTP `413 Payload Too Large` with exact spec message:
     ```json
     {
       "status": "fail",
       "message": "Payload content length greater than maximum allowed: 1000000"
     }
     ```
   - Catches generic errors and returns HTTP `400 Bad Request` with standard failure message.

---

## TDD Evidence (RED / GREEN Cycle)

### 1. RED Phase (Failing Test)
Created `backend/tests/server.test.js` before `backend/src/server.js` existed.

**Command Executed:**
```bash
npx jest tests/server.test.js
```

**Output:**
```
FAIL tests/server.test.js
  POST /predict Endpoint
    × should return 413 when image file size exceeds 1MB (1 ms)
    × should return 400 when image is missing from request (1 ms)
    × should return 200 with valid prediction payload when valid image is provided
    × should return 400 when uploaded file is invalid corrupt buffer

  ● POST /predict Endpoint › should return 413 when image file size exceeds 1MB

    Cannot find module '../src/server' from 'tests/server.test.js'

Test Suites: 1 failed, 1 total
Tests:       4 failed, 4 total
```

---

### 2. GREEN Phase (Implementation & Passing Tests)
Created `backend/src/server.js` and updated test suite timeout setting (`jest.setTimeout(30000)`) to accommodate model inference duration on CPU.

**Command Executed:**
```bash
npx jest --forceExit
```

**Output:**
```
PASS tests/server.test.js (16.131 s)
  POST /predict Endpoint
    √ should return 413 when image file size exceeds 1MB (493 ms)
    √ should return 400 when image is missing from request (32 ms)
    √ should return 200 with valid prediction payload when valid image is provided (14807 ms)
    √ should return 400 when uploaded file is invalid corrupt buffer (244 ms)

PASS tests/service.test.js (10.744 s)
  Service Layer
    √ should load model correctly (1245 ms)
    √ should predict Cancer classification when score > 0.5 (237 ms)
    √ should predict Non-cancer classification when score <= 0.5 (233 ms)
    √ should dispose prediction tensor even if prediction.data throws error (226 ms)
    √ should perform classification with real loaded graph model (14594 ms)

Test Suites: 2 passed, 2 total
Tests:       9 passed, 9 total
Snapshots:   0 total
Time:        27.113 s, estimated 36 s
Ran all test suites.
```

---

## What Was Tested and Test Results

- **Suite 1: `tests/server.test.js` (4 tests)**
  1. `413 Payload Too Large` test sending a 1,000,001-byte file buffer via `supertest`. (PASSED)
  2. `400 Bad Request` test sending a `POST /predict` request without attaching an `image` payload. (PASSED)
  3. `200 Success` test sending a valid JPEG binary image buffer, checking `status`, `message`, `data.id`, `data.result`, `data.suggestion`, `data.createdAt`. (PASSED)
  4. `400 Bad Request` test sending an invalid corrupt text buffer disguised as file upload. (PASSED)

- **Suite 2: `tests/service.test.js` (5 tests)**
  - All existing unit and integration tests passed without regression.

- **Total Results:** 9 passed across 2 test suites (100% pass rate).

---

## Files Changed

- `backend/src/server.js` (Created): Express app, Multer config, `/predict` endpoint, error handling.
- `backend/tests/server.test.js` (Created): Integration test suite using `supertest`.

---

## Self-Review Findings

- **Compliance with Task Requirements:**
  - Route: `POST /predict` (Yes)
  - 1MB limit with HTTP 413 error format: Yes (`"Payload content length greater than maximum allowed: 1000000"`).
  - Missing payload or error handling with HTTP 400 format: Yes (`"Terjadi kesalahan dalam melakukan prediksi"`).
  - Success payload structure with HTTP 200: Yes (`id`, `result`, `suggestion`, `createdAt`).
  - Server listens on port 8080 or `process.env.PORT`: Yes.
  - Module exports `{ app }`: Yes.

- **Edge Cases Checked:**
  - Tested handling of missing file attachment.
  - Tested handling of files exceeding 1,000,000 bytes.
  - Tested corrupted image buffer handling.

---

## Concerns & Notes

- **Model Loading at Startup:** The model is initialized asynchronously via an IIFE in `server.js`. In low-resource CPU environments, model inference can take ~14s per image. Test timeouts in Jest were explicitly set to 30s (`jest.setTimeout(30000)`) to ensure clean execution.
- **Git Commit Created:** `4e2ee55` - `feat: setup express server and predict endpoint`.

---

## Reviewer Feedback Fixes (Task 3 Updates)

### Issues Addressed & Changes Made

1. **Synchronized Async Model Loading**:
   - Replaced unhandled top-level IIFE with `modelPromise = loadModel()`.
   - Added Express middleware to await `modelPromise` if `model` is not yet loaded when a request arrives, eliminating race conditions.
   - Removed arbitrary `setTimeout(500)` workaround from `tests/server.test.js`.

2. **CORS Middleware Installed & Enabled**:
   - Installed `cors` package (`npm install cors`).
   - Added `const cors = require('cors'); app.use(cors());` to `src/server.js` to allow cross-origin requests.

3. **Multer MIME Type Filtering**:
   - Added `fileFilter` to `multer` configuration in `src/server.js` restricting uploads to common images (`image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/jpg`).

4. **Centralized Error Handling**:
   - Refactored `/predict` route handler to pass caught errors to `next(error)`.
   - Streamlined global error middleware to handle Multer size limits (413) and generic/MIME errors (400) consistently.

### Verification Results
- Ran `npm test`: All 9 tests passed across 2 test suites (`tests/server.test.js` & `tests/service.test.js`).
