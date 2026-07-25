require('dotenv').config();
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { loadModel, predictClassification } = require('./service');
const { storeData } = require('./storeData');

const app = express();
const port = process.env.PORT || 8080;

app.use(cors());

let model;
const modelPromise = loadModel()
    .then((loadedModel) => {
        model = loadedModel;
        console.log('Model loaded successfully');
        return loadedModel;
    })
    .catch((error) => {
        console.error('Failed to load model:', error);
    });

// Middleware to ensure model is loaded before handling requests
app.use(async (req, res, next) => {
    if (!model) {
        try {
            model = await modelPromise;
        } catch (error) {
            return next(error);
        }
    }
    next();
});

// Multer setup for 1MB limit & image MIME type filtering
const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/jpg'];
const upload = multer({
    limits: { fileSize: 1000000 },
    fileFilter: (req, file, cb) => {
        if (allowedMimeTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only image files are allowed.'), false);
        }
    }
});

app.post('/predict', upload.single('image'), async (req, res, next) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                status: "fail",
                message: "Terjadi kesalahan dalam melakukan prediksi"
            });
        }

        const { result, suggestion } = await predictClassification(model, req.file.buffer);
        
        const id = uuidv4();
        const createdAt = new Date().toISOString();

        const data = {
            id,
            result,
            suggestion,
            createdAt
        };
        await storeData(id, data);

        return res.status(200).json({
            status: "success",
            message: "Model is predicted successfully",
            data
        });
    } catch (error) {
        console.error('Error during prediction or storing data:', error);
        next(error);
    }
});

// Centralized error handling middleware
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
            status: "fail",
            message: "Payload content length greater than maximum allowed: 1000000"
        });
    }
    
    return res.status(400).json({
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
