const { loadModel, predictClassification } = require('../src/service');
const jpeg = require('jpeg-js');

describe('Service Layer', () => {
    it('should load model correctly', async () => {
        const model = await loadModel();
        expect(model).toBeDefined();
    });

    it('should predict Cancer classification when score > 0.5', async () => {
        const mockModel = {
            predict: () => ({
                data: async () => [0.85],
                dispose: () => {}
            })
        };
        const rawData = Buffer.alloc(224 * 224 * 4);
        const jpegData = jpeg.encode({ width: 224, height: 224, data: rawData }, 50);
        const result = await predictClassification(mockModel, jpegData.data);
        expect(result.result).toEqual('Cancer');
        expect(result.suggestion).toEqual('Segera periksa ke dokter!');
    });

    it('should predict Non-cancer classification when score <= 0.5', async () => {
        const mockModel = {
            predict: () => ({
                data: async () => [0.25],
                dispose: () => {}
            })
        };
        const rawData = Buffer.alloc(224 * 224 * 4);
        const jpegData = jpeg.encode({ width: 224, height: 224, data: rawData }, 50);
        const result = await predictClassification(mockModel, jpegData.data);
        expect(result.result).toEqual('Non-cancer');
        expect(result.suggestion).toEqual('Penyakit kanker tidak terdeteksi.');
    });

    it('should dispose prediction tensor even if prediction.data throws error', async () => {
        let predictionDisposed = false;
        const mockModel = {
            predict: () => ({
                data: async () => { throw new Error('Data processing failure'); },
                dispose: () => { predictionDisposed = true; }
            })
        };
        const rawData = Buffer.alloc(224 * 224 * 4);
        const jpegData = jpeg.encode({ width: 224, height: 224, data: rawData }, 50);
        await expect(predictClassification(mockModel, jpegData.data)).rejects.toThrow('Data processing failure');
        expect(predictionDisposed).toBe(true);
    });

    it('should perform classification with real loaded graph model', async () => {
        const model = await loadModel();
        const rawData = Buffer.alloc(224 * 224 * 4);
        const jpegData = jpeg.encode({ width: 224, height: 224, data: rawData }, 50);
        const result = await predictClassification(model, jpegData.data);
        expect(result).toHaveProperty('result');
        expect(result).toHaveProperty('suggestion');
        expect(['Cancer', 'Non-cancer']).toContain(result.result);
    });
});
