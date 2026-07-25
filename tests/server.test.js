const request = require('supertest');
const jpeg = require('jpeg-js');

describe('POST /predict Endpoint', () => {
    jest.setTimeout(30000);
    let app;

    beforeAll(async () => {
        // Require app from server.js
        const serverModule = require('../src/server');
        app = serverModule.app;
        // Small delay to ensure model loading IIFE completes
        await new Promise((resolve) => setTimeout(resolve, 500));
    });

    it('should return 413 when image file size exceeds 1MB', async () => {
        // 1,000,001 bytes buffer (> 1MB)
        const largeBuffer = Buffer.alloc(1000001);

        const response = await request(app)
            .post('/predict')
            .attach('image', largeBuffer, 'large_image.jpg');

        expect(response.status).toBe(413);
        expect(response.body).toEqual({
            status: 'fail',
            message: 'Payload content length greater than maximum allowed: 1000000'
        });
    });

    it('should return 400 when image is missing from request', async () => {
        const response = await request(app)
            .post('/predict');

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            status: 'fail',
            message: 'Terjadi kesalahan dalam melakukan prediksi'
        });
    });

    it('should return 200 with valid prediction payload when valid image is provided', async () => {
        const rawData = Buffer.alloc(224 * 224 * 4);
        const jpegData = jpeg.encode({ width: 224, height: 224, data: rawData }, 50);

        const response = await request(app)
            .post('/predict')
            .attach('image', jpegData.data, 'test.jpg');

        expect(response.status).toBe(200);
        expect(response.body.status).toBe('success');
        expect(response.body.message).toBe('Model is predicted successfully');
        expect(response.body.data).toHaveProperty('id');
        expect(response.body.data).toHaveProperty('result');
        expect(response.body.data).toHaveProperty('suggestion');
        expect(response.body.data).toHaveProperty('createdAt');
        expect(['Cancer', 'Non-cancer']).toContain(response.body.data.result);
    });

    it('should return 400 when uploaded file is invalid corrupt buffer', async () => {
        const invalidBuffer = Buffer.from('not an image content');

        const response = await request(app)
            .post('/predict')
            .attach('image', invalidBuffer, 'invalid.txt');

        expect(response.status).toBe(400);
        expect(response.body).toEqual({
            status: 'fail',
            message: 'Terjadi kesalahan dalam melakukan prediksi'
        });
    });
});
