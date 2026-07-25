const express = require('express');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { loadModel, predictClassification } = require('./service');

const app = express();
const port = process.env.PORT || 8080;

let model;

// Load model at startup
(async () => {
    try {
        model = await loadModel();
        console.log('Model loaded successfully');
    } catch (error) {
        console.error('Failed to load model:', error);
    }
})();

// Multer setup for 1MB limit
const upload = multer({
    limits: { fileSize: 1000000 },
    fileFilter: (req, file, cb) => {
        cb(null, true);
    }
});

app.post('/predict', upload.single('image'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({
            status: "fail",
            message: "Terjadi kesalahan dalam melakukan prediksi"
        });
    }

    try {
        const { result, suggestion } = await predictClassification(model, req.file.buffer);
        
        const id = uuidv4();
        const createdAt = new Date().toISOString();

        res.status(200).json({
            status: "success",
            message: "Model is predicted successfully",
            data: {
                id,
                result,
                suggestion,
                createdAt
            }
        });
    } catch (error) {
        res.status(400).json({
            status: "fail",
            message: "Terjadi kesalahan dalam melakukan prediksi"
        });
    }
});

// Error handling middleware
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({
                status: "fail",
                message: "Payload content length greater than maximum allowed: 1000000"
            });
        }
    }
    // generic error
    res.status(400).json({
        status: "fail",
        message: "Terjadi kesalahan dalam melakukan prediksi"
    });
});

if (require.main === module) {
    app.listen(port, () => {
        console.log(`Server listening on port ${port}`);
    });
}

module.exports = { app };
