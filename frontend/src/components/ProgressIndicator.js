import React from 'react';
import { motion } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import './ProgressIndicator.css';

const ProgressIndicator = ({ progress }) => {
  return (
    <motion.div
      className="progress-container"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      <div className="progress-card">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
        >
          <Loader2 size={64} className="spinner" />
        </motion.div>
        
        <h3>Analyzing Images</h3>
        <p>Extracting features and finding duplicates...</p>
        
        <div className="progress-bar-wrapper">
          <div className="progress-bar-bg">
            <motion.div
              className="progress-bar-fill"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5, ease: "easeOut" }}
            />
          </div>
          <span className="progress-percentage">{progress}%</span>
        </div>

        <div className="progress-steps">
          <motion.div
            className={`step ${progress > 20 ? 'completed' : ''}`}
            animate={{ scale: progress > 20 ? 1.1 : 1 }}
          >
            <span>Upload</span>
          </motion.div>
          <motion.div
            className={`step ${progress > 50 ? 'completed' : ''}`}
            animate={{ scale: progress > 50 ? 1.1 : 1 }}
          >
            <span>Extract</span>
          </motion.div>
          <motion.div
            className={`step ${progress > 80 ? 'completed' : ''}`}
            animate={{ scale: progress > 80 ? 1.1 : 1 }}
          >
            <span>Compare</span>
          </motion.div>
          <motion.div
            className={`step ${progress >= 100 ? 'completed' : ''}`}
            animate={{ scale: progress >= 100 ? 1.1 : 1 }}
          >
            <span>Group</span>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
};

export default ProgressIndicator;

