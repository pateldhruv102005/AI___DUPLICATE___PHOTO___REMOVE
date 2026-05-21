import React, { useCallback, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { motion, AnimatePresence } from 'framer-motion';
import { Upload, X, Image as ImageIcon } from 'lucide-react';
import axios from 'axios';
import './ImageUploader.css';

const ImageUploader = ({ onUploadComplete }) => {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [error, setError] = useState(null);
  const [folderDetails, setFolderDetails] = useState(null);
  const folderInputRef = useRef(null);

  const describeFolder = useCallback((filesList) => {
    const relativePaths = filesList
      .map((file) => file.webkitRelativePath)
      .filter(Boolean);

    if (relativePaths.length === 0) {
      return null;
    }

    const topFolders = new Set(
      relativePaths.map((path) => path.split('/')[0]).filter(Boolean)
    );

    if (topFolders.size === 1) {
      const folderName = topFolders.values().next().value;
      const deepestPath = relativePaths.reduce(
        (longest, current) =>
          current.length > longest.length ? current : longest,
        ''
      );

      return {
        label: folderName,
        hint: deepestPath ? `${filesList.length} items from ${folderName}` : null,
      };
    }

    return {
      label: `${topFolders.size} folders`,
      hint: `${filesList.length} total items`,
    };
  }, []);

  const handleSelection = useCallback(
    (files) => {
      const prepared = Array.isArray(files) ? files : Array.from(files || []);
      if (prepared.length === 0) {
        setSelectedFiles([]);
        setFolderDetails(null);
        return;
      }
      setError(null);
      setSelectedFiles(prepared);
      setFolderDetails(describeFolder(prepared));
    },
    [describeFolder]
  );

  const uploadFiles = useCallback(async () => {
    if (!selectedFiles.length) return;

    setUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    selectedFiles.forEach((file) => {
      formData.append('images', file);
    });

    try {
      const response = await axios.post('/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          setUploadProgress(percentCompleted);
        },
      });

      if (response.data.session_id) {
        setTimeout(() => {
          onUploadComplete(response.data.session_id, response.data.files);
          setUploading(false);
          setUploadProgress(0);
          setSelectedFiles([]);
          setFolderDetails(null);
        }, 500);
      }
    } catch (err) {
      console.error('Upload error:', err);
      setError(err.response?.data?.error || 'Upload failed');
      setUploading(false);
      setUploadProgress(0);
    }
  }, [onUploadComplete, selectedFiles]);

  const onDrop = useCallback(
    (acceptedFiles) => {
      handleSelection(acceptedFiles);
    },
    [handleSelection]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp'],
    },
    multiple: true,
    maxSize: 16 * 1024 * 1024, // 16MB
  });

  const removeFile = (index) => {
    setSelectedFiles((prev) => {
      const updated = prev.filter((_, i) => i !== index);
      setFolderDetails(describeFolder(updated));
      return updated;
    });
  };

  const handleFolderPick = () => {
    folderInputRef.current?.click();
  };

  const handleFolderChange = (event) => {
    handleSelection(event.target.files);
    event.target.value = '';
  };

  const clearSelection = () => {
    setSelectedFiles([]);
    setFolderDetails(null);
    setError(null);
  };

  return (
    <div className="uploader-container">
      <motion.div
        className="uploader-card"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="uploader-header">
          <h2>Upload Images</h2>
          <p>Select images or an entire folder to find duplicates</p>
        </div>

        <div className="folder-actions">
          <motion.button
            className="secondary-button"
            onClick={handleFolderPick}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            disabled={uploading}
          >
            Select Folder
          </motion.button>
          {selectedFiles.length > 0 && !uploading && (
            <motion.button
              className="ghost-button"
              onClick={clearSelection}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              Clear Selection
            </motion.button>
          )}
          <input
            type="file"
            ref={folderInputRef}
            style={{ display: 'none' }}
            multiple
            webkitdirectory="true"
            directory=""
            onChange={handleFolderChange}
          />
        </div>

        {folderDetails && !uploading && (
          <div className="folder-info">
            <span className="folder-label">Folder:</span>
            <span className="folder-name">{folderDetails.label}</span>
            {folderDetails.hint && (
              <span className="folder-hint">{folderDetails.hint}</span>
            )}
          </div>
        )}

        {!uploading && selectedFiles.length === 0 && (
          <motion.div
            {...getRootProps()}
            className={`dropzone ${isDragActive ? 'active' : ''}`}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <input {...getInputProps()} />
            <motion.div
              animate={isDragActive ? { scale: 1.1, rotate: 5 } : { scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 300 }}
            >
              <Upload size={64} />
            </motion.div>
            <p className="dropzone-text">
              {isDragActive
                ? 'Drop images here...'
                : 'Drag & drop images, click to select, or pick a folder'}
            </p>
            <p className="dropzone-hint">
              Supports PNG, JPG, JPEG, GIF, BMP, WEBP (Max 16MB per file)
            </p>
          </motion.div>
        )}

        {selectedFiles.length > 0 && !uploading && (
          <motion.div
            className="selected-files"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            transition={{ duration: 0.3 }}
          >
            <div className="files-header">
              <span>{selectedFiles.length} file(s) selected</span>
              <motion.button
                className="upload-button"
                onClick={uploadFiles}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                disabled={uploading}
              >
                Upload
              </motion.button>
            </div>
            <div className="files-grid">
              <AnimatePresence>
                {selectedFiles.map((file, index) => (
                  <motion.div
                    key={index}
                    className="file-preview"
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    transition={{ duration: 0.2 }}
                  >
                    {file.type.startsWith('image/') ? (
                      <img
                        src={URL.createObjectURL(file)}
                        alt={file.name}
                        className="preview-image"
                      />
                    ) : (
                      <div className="preview-placeholder">
                        <ImageIcon size={32} />
                      </div>
                    )}
                    <div className="file-info">
                      <span className="file-name" title={file.name}>
                        {file.name}
                      </span>
                      <span className="file-size">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </span>
                    </div>
                    <button
                      className="remove-file"
                      onClick={() => removeFile(index)}
                    >
                      <X size={16} />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </motion.div>
        )}

        {uploading && (
          <motion.div
            className="upload-progress"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <div className="progress-bar-container">
              <motion.div
                className="progress-bar"
                initial={{ width: 0 }}
                animate={{ width: `${uploadProgress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
            <p className="progress-text">Uploading... {uploadProgress}%</p>
          </motion.div>
        )}

        {error && (
          <motion.div
            className="error-message"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            {error}
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};

export default ImageUploader;

