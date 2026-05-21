import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, RotateCcw } from 'lucide-react';
import './Header.css';

const Header = ({ modelType, setModelType, threshold, setThreshold, onReset }) => {
  return (
    <motion.header
      className="app-header"
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      <div className="header-content">
        <motion.div
          className="logo"
          whileHover={{ scale: 1.1, rotate: 5 }}
          transition={{ type: "spring", stiffness: 400 }}
        >
          <Sparkles size={32} />
          <h1>Duplicate Photo Remover</h1>
        </motion.div>

        <div className="header-controls">
          <div className="control-group">
            <label>Model:</label>
            <select
              value={modelType}
              onChange={(e) => setModelType(e.target.value)}
              className="control-select"
            >
              <option value="vgg">VGG16</option>
              <option value="resnet">ResNet50</option>
            </select>
          </div>

          <div className="control-group">
            <label>Threshold:</label>
            <input
              type="range"
              min="0.7"
              max="0.99"
              step="0.01"
              value={threshold}
              onChange={(e) => setThreshold(parseFloat(e.target.value))}
              className="control-slider"
            />
            <span className="threshold-value">{threshold.toFixed(2)}</span>
          </div>

          <motion.button
            className="reset-button"
            onClick={onReset}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <RotateCcw size={18} />
            Reset
          </motion.button>
        </div>
      </div>
    </motion.header>
  );
};

export default Header;

