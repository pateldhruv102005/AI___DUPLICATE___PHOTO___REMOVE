from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import os
import numpy as np
from PIL import Image
import tensorflow as tf
from tensorflow.keras.applications import VGG16, ResNet50
from tensorflow.keras.applications.vgg16 import preprocess_input as vgg_preprocess
from tensorflow.keras.applications.resnet50 import preprocess_input as resnet_preprocess
from tensorflow.keras.models import Model
from sklearn.metrics.pairwise import cosine_similarity
import shutil
from werkzeug.utils import secure_filename
import uuid
from datetime import datetime

app = Flask(__name__)
CORS(app)

# Configuration
UPLOAD_FOLDER = 'uploads'
RESULTS_FOLDER = 'results'
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif', 'bmp', 'webp'}
MAX_FILE_SIZE = 16 * 1024 * 1024  # 16MB

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(RESULTS_FOLDER, exist_ok=True)

# Load pre-trained models
print("Loading VGG16 model...")
vgg_model = VGG16(weights='imagenet', include_top=False, pooling='avg')
vgg_feature_extractor = Model(inputs=vgg_model.input, outputs=vgg_model.output)

print("Loading ResNet50 model...")
resnet_model = ResNet50(weights='imagenet', include_top=False, pooling='avg')
resnet_feature_extractor = Model(inputs=resnet_model.input, outputs=resnet_model.output)

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def preprocess_image(image_path, model_type='vgg'):
    """Preprocess image for model input"""
    try:
        img = Image.open(image_path)
        # Convert to RGB if necessary
        if img.mode != 'RGB':
            img = img.convert('RGB')
        
        # Resize to model input size
        if model_type == 'vgg':
            img = img.resize((224, 224))
            img_array = np.array(img)
            img_array = np.expand_dims(img_array, axis=0)
            img_array = vgg_preprocess(img_array)
        else:  # resnet
            img = img.resize((224, 224))
            img_array = np.array(img)
            img_array = np.expand_dims(img_array, axis=0)
            img_array = resnet_preprocess(img_array)
        
        return img_array
    except Exception as e:
        print(f"Error preprocessing image {image_path}: {str(e)}")
        return None

def extract_features(image_path, model_type='vgg'):
    """Extract deep features from image"""
    try:
        img_array = preprocess_image(image_path, model_type)
        if img_array is None:
            return None
        
        if model_type == 'vgg':
            features = vgg_feature_extractor.predict(img_array, verbose=0)
        else:  # resnet
            features = resnet_feature_extractor.predict(img_array, verbose=0)
        
        # Normalize features
        features = features / (np.linalg.norm(features) + 1e-8)
        return features.flatten()
    except Exception as e:
        print(f"Error extracting features from {image_path}: {str(e)}")
        return None

def calculate_similarity_matrix(features_list):
    """Calculate cosine similarity matrix"""
    if len(features_list) == 0:
        return np.array([])
    
    features_array = np.array(features_list)
    similarity_matrix = cosine_similarity(features_array)
    return similarity_matrix

def find_duplicate_groups(similarity_matrix, filenames, threshold=0.85):
    """Group similar images based on similarity threshold"""
    n = len(filenames)
    visited = [False] * n
    groups = []
    
    for i in range(n):
        if visited[i]:
            continue
        
        group = [i]
        visited[i] = True
        
        for j in range(i + 1, n):
            if not visited[j] and similarity_matrix[i][j] >= threshold:
                group.append(j)
                visited[j] = True
        
        if len(group) > 1:  # Only add groups with duplicates
            groups.append(group)
    
    # Convert indices to filenames with similarity scores
    result_groups = []
    for group in groups:
        group_data = []
        for idx in group:
            # Get similarity scores with other images in group
            similarities = {}
            for other_idx in group:
                if idx != other_idx:
                    similarities[filenames[other_idx]] = float(similarity_matrix[idx][other_idx])
            
            group_data.append({
                'filename': filenames[idx],
                'similarities': similarities
            })
        result_groups.append(group_data)
    
    return result_groups

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({'status': 'healthy'})

@app.route('/api/upload', methods=['POST'])
def upload_images():
    """Handle image uploads"""
    try:
        if 'images' not in request.files:
            return jsonify({'error': 'No images provided'}), 400
        
        files = request.files.getlist('images')
        if not files or files[0].filename == '':
            return jsonify({'error': 'No files selected'}), 400
        
        session_id = str(uuid.uuid4())
        session_folder = os.path.join(UPLOAD_FOLDER, session_id)
        os.makedirs(session_folder, exist_ok=True)
        
        uploaded_files = []
        for file in files:
            if file and allowed_file(file.filename):
                filename = secure_filename(file.filename)
                filepath = os.path.join(session_folder, filename)
                file.save(filepath)
                uploaded_files.append({
                    'filename': filename,
                    'path': filepath,
                    'session_id': session_id
                })
        
        return jsonify({
            'session_id': session_id,
            'uploaded_count': len(uploaded_files),
            'files': [f['filename'] for f in uploaded_files]
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/analyze', methods=['POST'])
def analyze_images():
    """Analyze uploaded images for duplicates"""
    try:
        data = request.json
        session_id = data.get('session_id')
        model_type = data.get('model_type', 'vgg')  # 'vgg' or 'resnet'
        threshold = float(data.get('threshold', 0.85))
        
        if not session_id:
            return jsonify({'error': 'Session ID required'}), 400
        
        session_folder = os.path.join(UPLOAD_FOLDER, session_id)
        if not os.path.exists(session_folder):
            return jsonify({'error': 'Session not found'}), 404
        
        # Get all image files
        image_files = []
        for filename in os.listdir(session_folder):
            if allowed_file(filename):
                image_files.append(os.path.join(session_folder, filename))
        
        if len(image_files) < 2:
            return jsonify({
                'duplicate_groups': [],
                'total_images': len(image_files),
                'message': 'Need at least 2 images to find duplicates'
            }), 200
        
        # Extract features from all images
        print(f"Extracting features using {model_type}...")
        features_list = []
        filenames = []
        
        for image_path in image_files:
            filename = os.path.basename(image_path)
            features = extract_features(image_path, model_type)
            if features is not None:
                features_list.append(features)
                filenames.append(filename)
        
        if len(features_list) < 2:
            return jsonify({'error': 'Failed to extract features from images'}), 500
        
        # Calculate similarity matrix
        print("Calculating similarity matrix...")
        similarity_matrix = calculate_similarity_matrix(features_list)
        
        # Find duplicate groups
        print("Finding duplicate groups...")
        duplicate_groups = find_duplicate_groups(similarity_matrix, filenames, threshold)
        
        # Prepare response
        result = {
            'session_id': session_id,
            'total_images': len(filenames),
            'duplicate_groups': duplicate_groups,
            'groups_count': len(duplicate_groups),
            'model_used': model_type,
            'threshold': threshold
        }
        
        return jsonify(result), 200
    
    except Exception as e:
        print(f"Error in analyze_images: {str(e)}")
        return jsonify({'error': str(e)}), 500

@app.route('/api/images/<session_id>/<filename>', methods=['GET'])
def get_image(session_id, filename):
    """Serve uploaded images"""
    try:
        session_folder = os.path.join(UPLOAD_FOLDER, session_id)
        return send_from_directory(session_folder, filename)
    except Exception as e:
        return jsonify({'error': str(e)}), 404

@app.route('/api/delete', methods=['POST'])
def delete_images():
    """Delete selected duplicate images"""
    try:
        data = request.json
        session_id = data.get('session_id')
        filenames_to_delete = data.get('filenames', [])
        
        if not session_id:
            return jsonify({'error': 'Session ID required'}), 400
        
        session_folder = os.path.join(UPLOAD_FOLDER, session_id)
        if not os.path.exists(session_folder):
            return jsonify({'error': 'Session not found'}), 404
        
        deleted_files = []
        for filename in filenames_to_delete:
            filepath = os.path.join(session_folder, filename)
            if os.path.exists(filepath):
                os.remove(filepath)
                deleted_files.append(filename)
        
        return jsonify({
            'deleted_count': len(deleted_files),
            'deleted_files': deleted_files
        }), 200
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/cleanup/<session_id>', methods=['DELETE'])
def cleanup_session(session_id):
    """Clean up session folder"""
    try:
        session_folder = os.path.join(UPLOAD_FOLDER, session_id)
        if os.path.exists(session_folder):
            shutil.rmtree(session_folder)
        return jsonify({'message': 'Session cleaned up'}), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)

