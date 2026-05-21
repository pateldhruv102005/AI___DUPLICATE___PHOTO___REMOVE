import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ImageUploader from './components/ImageUploader';
import ProgressIndicator from './components/ProgressIndicator';
import DuplicateGroups from './components/DuplicateGroups';
import Header from './components/Header';
import './App.css';

function App() {
  const [sessionId, setSessionId] = useState(null);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [duplicateGroups, setDuplicateGroups] = useState([]);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [modelType, setModelType] = useState('vgg');
  const [threshold, setThreshold] = useState(0.85);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);

  const handleUploadComplete = (sessionId, files) => {
    setSessionId(sessionId);
    setUploadedFiles(files);
    setHasAnalyzed(false);
  };

  const handleAnalysisComplete = (groups) => {
    setDuplicateGroups(groups);
    setHasAnalyzed(true);
    setIsAnalyzing(false);
    setAnalysisProgress(0);
  };

  const handleDeleteComplete = () => {
    // Refresh analysis after deletion
    if (sessionId) {
      analyzeImages();
    }
  };

  const analyzeImages = async () => {
    if (!sessionId) return;

    setIsAnalyzing(true);
    setAnalysisProgress(0);
    setDuplicateGroups([]);

    try {
      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setAnalysisProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 300);

      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          session_id: sessionId,
          model_type: modelType,
          threshold: threshold,
        }),
      });

      clearInterval(progressInterval);
      setAnalysisProgress(100);

      if (response.ok) {
        const data = await response.json();
        setTimeout(() => {
          handleAnalysisComplete(data.duplicate_groups || []);
        }, 500);
      } else {
        const error = await response.json();
        alert(`Error: ${error.error}`);
        setIsAnalyzing(false);
        setAnalysisProgress(0);
      }
    } catch (error) {
      console.error('Analysis error:', error);
      alert('Failed to analyze images');
      setIsAnalyzing(false);
      setAnalysisProgress(0);
    }
  };

  const resetApp = () => {
    setSessionId(null);
    setUploadedFiles([]);
    setDuplicateGroups([]);
    setIsAnalyzing(false);
    setAnalysisProgress(0);
    setHasAnalyzed(false);
  };

  return (
    <div className="App">
      <Header 
        modelType={modelType}
        setModelType={setModelType}
        threshold={threshold}
        setThreshold={setThreshold}
        onReset={resetApp}
      />
      
      <motion.div
        className="app-container"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <AnimatePresence mode="wait">
          {!sessionId ? (
            <motion.div
              key="upload"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
            >
              <ImageUploader onUploadComplete={handleUploadComplete} />
            </motion.div>
          ) : (
            <motion.div
              key="results"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.4 }}
            >
              {!isAnalyzing && !hasAnalyzed && (
                <motion.div
                  className="analyze-section"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <div className="analyze-info">
                    <h2>Ready to Analyze</h2>
                    <p>{uploadedFiles.length} images uploaded</p>
                    <motion.button
                      className="analyze-button"
                      onClick={analyzeImages}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      Start Analysis
                    </motion.button>
                  </div>
                </motion.div>
              )}

              {isAnalyzing && (
                <ProgressIndicator progress={analysisProgress} />
              )}

              {!isAnalyzing && hasAnalyzed && (
                <DuplicateGroups
                  sessionId={sessionId}
                  groups={duplicateGroups}
                  onDeleteComplete={handleDeleteComplete}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export default App;

