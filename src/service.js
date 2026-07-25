let tf;
try {
    tf = require('@tensorflow/tfjs-node');
} catch (e) {
    tf = require('@tensorflow/tfjs');
    try {
        const { nodeFileSystemRouter } = require('@tensorflow/tfjs-node/dist/io/file_system');
        tf.io.registerLoadRouter(nodeFileSystemRouter);
    } catch (err) {
        // file system router load fallback
    }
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

async function loadModel() {
    const modelUrl = process.env.MODEL_URL || 'file://D:/projects/dicodingCancerModel/submissions-model/model.json';
    return tf.loadGraphModel(modelUrl);
}

async function predictClassification(model, imageBuffer) {
    const tensor = tf.node.decodeImage(imageBuffer)
        .resizeNearestNeighbor([224, 224])
        .expandDims()
        .toFloat();
    
    const prediction = model.predict(tensor);
    const score = await prediction.data();
    
    if (typeof tensor.dispose === 'function') {
        tensor.dispose();
    }
    if (prediction && typeof prediction.dispose === 'function') {
        prediction.dispose();
    }

    const confidenceScore = score[0];

    let result = "Cancer";
    let suggestion = "Segera periksa ke dokter!";

    if (confidenceScore <= 0.5) {
        result = "Non-cancer";
        suggestion = "Penyakit kanker tidak terdeteksi.";
    }

    return { result, suggestion };
}

module.exports = { loadModel, predictClassification };
