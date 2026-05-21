# AI-Based Duplicate Photo Removal System

A full-stack application that uses deep learning (CNN-based feature extraction) to detect and remove duplicate images. Built with React frontend and Flask backend, featuring VGG16 and ResNet50 models for image similarity detection.

## Features

- 🎨 **Modern Dark Theme UI** with smooth animations and transitions
- 📤 **Multi-image Upload** with drag & drop support
- 📁 **Folder Uploads** via directory selection for faster batch scans
- 🔍 **Deep Learning Analysis** using VGG16 or ResNet50 models
- 📊 **Similarity Scoring** with cosine distance calculation
- 🗂️ **Duplicate Grouping** with visual similarity indicators
- 🗑️ **Selective Deletion** of duplicate images
- ⚡ **Real-time Progress** tracking during analysis

## Tech Stack

### Frontend
- React 18
- Framer Motion (animations)
- Axios (API calls)
- React Dropzone (file uploads)
- Lucide React (icons)

### Backend
- Flask (Python web framework)
- TensorFlow/Keras (deep learning)
- VGG16 & ResNet50 (pre-trained models)
- scikit-learn (similarity calculations)
- PIL/Pillow (image processing)

### Local Cleanup CLI
- Python 3.8+
- Same dependencies as backend (TensorFlow, etc.)

## Installation

### Prerequisites
- Python 3.8+
- Node.js 16+
- npm or yarn

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Create a virtual environment (recommended):
```bash
python -m venv venv
```

3. Activate the virtual environment:
- Windows:
```bash
venv\Scripts\activate
```
- Linux/Mac:
```bash
source venv/bin/activate
```

4. Install dependencies:
```bash
pip install -r requirements.txt
```

5. Run the Flask server:
```bash
python app.py
```

The backend will start on `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm start
```

The frontend will start on `http://localhost:3000`

## Usage

1. **Upload Images**: 
   - Click or drag & drop multiple images onto the upload area
   - Supported formats: PNG, JPG, JPEG, GIF, BMP, WEBP
   - Maximum file size: 16MB per file

2. **Configure Settings**:
   - Select model: VGG16 or ResNet50
   - Adjust similarity threshold (0.70 - 0.99)
   - Higher threshold = stricter duplicate detection

3. **Start Analysis**:
   - Click "Start Analysis" button
   - Wait for the deep learning model to extract features
   - View progress in real-time

4. **Review Duplicates**:
   - Expand duplicate groups to see all similar images
   - View similarity scores for each image pair
   - Select images to delete

5. **Delete Duplicates**:
   - Select one or more images from duplicate groups
   - Click "Delete Selected" button
   - Confirm deletion

## API Endpoints

### `POST /api/upload`
Upload multiple images
- **Body**: FormData with `images` field
- **Response**: `{ session_id, uploaded_count, files }`

### `POST /api/analyze`
Analyze uploaded images for duplicates
- **Body**: `{ session_id, model_type, threshold }`
- **Response**: `{ duplicate_groups, total_images, groups_count }`

### `GET /api/images/<session_id>/<filename>`
Retrieve uploaded image
- **Response**: Image file

### `POST /api/delete`
Delete selected images
- **Body**: `{ session_id, filenames }`
- **Response**: `{ deleted_count, deleted_files }`

### `DELETE /api/cleanup/<session_id>`
Clean up session folder
- **Response**: `{ message }`

### Local Duplicate Cleanup CLI

Run duplicate detection directly on your computer (outside the browser) and optionally delete duplicates from the same folder you uploaded through the web app:

```bash
cd backend
python local_duplicate_cleaner.py "D:\path\to\your\uploaded\folder" --threshold 0.9 --dry-run
```

- The default `hash` engine uses a lightweight perceptual hash and runs without TensorFlow.
- Add `--engine deep --model vgg` if you want the same VGG/ResNet embeddings as the web app (requires TensorFlow).
- Remove `--dry-run` (or add `--yes`) to actually delete every duplicate in each group while keeping the first file.

## How It Works

1. **Image Preprocessing**: Images are resized to 224x224 and normalized for the CNN models
2. **Feature Extraction**: Deep features are extracted using pre-trained VGG16 or ResNet50 models
3. **Similarity Calculation**: Cosine similarity is computed between all image feature vectors
4. **Duplicate Grouping**: Images with similarity above the threshold are grouped together
5. **Visualization**: Groups are displayed with similarity scores and visual indicators

## Model Comparison

- **VGG16**: More accurate but slower, better for high-quality duplicate detection
- **ResNet50**: Faster processing, good balance between speed and accuracy

## Project Structure

```
DL_2_final/
├── backend/
│   ├── app.py                 # Flask application
│   ├── requirements.txt       # Python dependencies
│   ├── uploads/              # Uploaded images (created at runtime)
│   └── results/              # Analysis results (created at runtime)
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.js
│   │   │   ├── ImageUploader.js
│   │   │   ├── ProgressIndicator.js
│   │   │   └── DuplicateGroups.js
│   │   ├── App.js
│   │   ├── App.css
│   │   ├── index.js
│   │   └── index.css
│   └── package.json
└── README.md
```

## Notes

- First run will download pre-trained model weights (~500MB for VGG16, ~100MB for ResNet50)
- Images are stored temporarily in the `uploads` folder per session
- Similarity threshold of 0.85 is recommended for most use cases
- Lower thresholds (0.70-0.80) will find more similar images but may include false positives
- Higher thresholds (0.90-0.99) are stricter and only find near-identical duplicates

## Troubleshooting

**Backend won't start:**
- Ensure Python 3.8+ is installed
- Check that all dependencies are installed
- Verify port 5000 is not in use

**Frontend won't start:**
- Ensure Node.js 16+ is installed
- Run `npm install` to install dependencies
- Check that port 3000 is not in use

**Model loading errors:**
- Ensure stable internet connection for first-time model download
- Check available disk space (models require ~1GB)

**Image upload fails:**
- Verify file size is under 16MB
- Check file format is supported
- Ensure backend is running

## License

This project is for educational purposes.

## Contributing

Feel free to submit issues and enhancement requests!

