let tf;
try {
    tf = require('@tensorflow/tfjs-node');
} catch (e) {
    tf = require('@tensorflow/tfjs');
}

if (!tf.node || !tf.node.decodeImage) {
    const jpeg = require('jpeg-js');
    tf.node = tf.node || {};
    tf.node.decodeImage = function (imageBuffer) {
        const decoded = jpeg.decode(imageBuffer, { useTFCustom: true });
        const numChannels = 3;
        const numPixels = decoded.width * decoded.height;
        const values = new Int32Array(numPixels * numChannels);
        for (let i = 0; i < numPixels; i++) {
            for (let c = 0; c < numChannels; c++) {
                values[i * numChannels + c] = decoded.data[i * 4 + c];
            }
        }
        return tf.tensor3d(values, [decoded.height, decoded.width, numChannels], 'int32');
    };
}

function fileHandler(filePath) {
    const fs = require('fs');
    const path = require('path');
    return {
        load: async () => {
            const dir = path.dirname(filePath);
            const modelJson = JSON.parse(fs.readFileSync(filePath, 'utf8'));
            let weightSpecs = [];
            let weightData = new ArrayBuffer(0);

            if (modelJson.weightsManifest) {
                const buffers = [];
                for (const group of modelJson.weightsManifest) {
                    weightSpecs.push(...group.weights);
                    for (const wPath of group.paths) {
                        const fullPath = path.join(dir, wPath);
                        const buf = fs.readFileSync(fullPath);
                        buffers.push(buf);
                    }
                }
                const totalLength = buffers.reduce((acc, b) => acc + b.length, 0);
                const combined = new Uint8Array(totalLength);
                let offset = 0;
                for (const b of buffers) {
                    combined.set(b, offset);
                    offset += b.length;
                }
                weightData = combined.buffer;
            }

            return {
                modelTopology: modelJson.modelTopology || modelJson,
                format: modelJson.format,
                generatedBy: modelJson.generatedBy,
                convertedBy: modelJson.convertedBy,
                userDefinedMetadata: modelJson.userDefinedMetadata,
                weightSpecs,
                weightData
            };
        }
    };
}

async function loadModel() {
    const modelUrl = process.env.MODEL_URL || 'file://D:/projects/dicodingCancerModel/submissions-model/model.json';
    if (!tf.node.isNative && modelUrl.startsWith('file://')) {
        let filePath = modelUrl.replace(/^file:\/\/\/?/, '');
        if (process.platform === 'win32' && !/^[a-zA-Z]:/.test(filePath)) {
            filePath = modelUrl.replace(/^file:\/\//, '');
        }
        return tf.loadGraphModel(fileHandler(filePath));
    }
    return tf.loadGraphModel(modelUrl);
}

async function predictClassification(model, imageBuffer) {
    const tensor = tf.node.decodeImage(imageBuffer)
        .resizeNearestNeighbor([224, 224])
        .expandDims()
        .toFloat();

    let prediction;
    try {
        prediction = model.predict(tensor);
        const score = await prediction.data();
        const confidenceScore = score[0];
        console.log('Confidence Score:', confidenceScore);
        let result = "Cancer";
        let suggestion = "Segera periksa ke dokter!";

        if (confidenceScore <= 0.5) {
            result = "Non-cancer";
            suggestion = "Penyakit kanker tidak terdeteksi.";
        }

        return { result, suggestion };
    } finally {
        if (tensor && typeof tensor.dispose === 'function') {
            tensor.dispose();
        }
        if (prediction && typeof prediction.dispose === 'function') {
            prediction.dispose();
        }
    }
}

module.exports = { loadModel, predictClassification };
