import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trash2, X, Check } from 'lucide-react';
import axios from 'axios';
import './DuplicateGroups.css';

const DuplicateGroups = ({ sessionId, groups, onDeleteComplete }) => {
  const [selectedImages, setSelectedImages] = useState(new Set());
  const [deleting, setDeleting] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState(new Set());
  const [activePreview, setActivePreview] = useState(null);

  const toggleImageSelection = (filename) => {
    setSelectedImages(prev => {
      const newSet = new Set(prev);
      if (newSet.has(filename)) {
        newSet.delete(filename);
      } else {
        newSet.add(filename);
      }
      return newSet;
    });
  };

  const toggleGroup = (groupIndex) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupIndex)) {
        newSet.delete(groupIndex);
      } else {
        newSet.add(groupIndex);
      }
      return newSet;
    });
  };

  const handleDelete = async () => {
    if (selectedImages.size === 0) return;

    if (!window.confirm(`Delete ${selectedImages.size} selected image(s)?`)) {
      return;
    }

    setDeleting(true);
    try {
      const response = await axios.post('/api/delete', {
        session_id: sessionId,
        filenames: Array.from(selectedImages),
      });

      if (response.data.deleted_count > 0) {
        setSelectedImages(new Set());
        onDeleteComplete();
      }
    } catch (error) {
      console.error('Delete error:', error);
      alert('Failed to delete images');
    } finally {
      setDeleting(false);
    }
  };

  const selectAllInGroup = (group) => {
    const duplicateFilenames = group.slice(1).map(item => item.filename);
    if (duplicateFilenames.length === 0) return;

    setSelectedImages(prev => {
      const newSet = new Set(prev);
      const allSelected = duplicateFilenames.every(filename => newSet.has(filename));
      duplicateFilenames.forEach(filename => {
        if (allSelected) {
          newSet.delete(filename);
        } else {
          newSet.add(filename);
        }
      });
      return newSet;
    });
  };

  const getImageUrl = useCallback(
    (filename) => `/api/images/${sessionId}/${filename}`,
    [sessionId]
  );

  const createPreviewData = useCallback(
    (item) => ({
      filename: item.filename,
      url: getImageUrl(item.filename),
      similarities: item.similarities,
    }),
    [getImageUrl]
  );

  useEffect(() => {
    setExpandedGroups(new Set(groups.map((_, index) => index)));
    if (groups.length && groups[0].length) {
      setActivePreview(createPreviewData(groups[0][0]));
    } else {
      setActivePreview(null);
    }
  }, [groups, createPreviewData]);

  const allDuplicateFilenames = useMemo(() => {
    return groups.flatMap(group => group.slice(1).map(item => item.filename));
  }, [groups]);

  const duplicatesAlreadySelected = useMemo(() => {
    if (allDuplicateFilenames.length === 0) return false;
    return allDuplicateFilenames.every(filename => selectedImages.has(filename));
  }, [allDuplicateFilenames, selectedImages]);

  const selectAllDuplicates = () => {
    if (allDuplicateFilenames.length === 0) return;

    setSelectedImages(prev => {
      const newSet = new Set(prev);
      allDuplicateFilenames.forEach(filename => newSet.add(filename));
      return newSet;
    });
  };

  const clearSelection = () => setSelectedImages(new Set());

  const getMaxSimilarity = (item) => {
    const similarities = Object.values(item.similarities);
    return similarities.length > 0 ? Math.max(...similarities) : 0;
  };

  if (groups.length === 0) {
    return (
      <motion.div
        className="no-duplicates"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.3 }}
      >
        <div className="no-duplicates-card">
          <Check size={64} className="success-icon" />
          <h2>No Duplicates Found</h2>
          <p>All images are unique!</p>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="duplicate-groups-container">
      <motion.div
        className="groups-header"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="header-info">
          <h2>Duplicate Groups</h2>
          <p>{groups.length} group(s) found with {groups.reduce((sum, g) => sum + g.length, 0)} duplicate images</p>
        </div>
        <div className="bulk-actions">
          <motion.button
            className="primary-button"
            onClick={selectAllDuplicates}
            disabled={allDuplicateFilenames.length === 0 || duplicatesAlreadySelected}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
          >
            {duplicatesAlreadySelected ? 'All Duplicates Selected' : 'Select All Duplicates'}
          </motion.button>
          {selectedImages.size > 0 && (
            <motion.button
              className="ghost-button"
              onClick={clearSelection}
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
            >
              Clear Selection
            </motion.button>
          )}
          {selectedImages.size > 0 && (
            <motion.button
              className="delete-selected-button"
              onClick={handleDelete}
              disabled={deleting}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              <Trash2 size={18} />
              Delete {selectedImages.size} Selected
            </motion.button>
          )}
        </div>
      </motion.div>

      {activePreview && (
        <motion.div
          className="preview-panel"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <div className="preview-image-wrapper">
            <img
              src={activePreview.url}
              alt={activePreview.filename}
              className="preview-image"
              loading="lazy"
            />
          </div>
          <div className="preview-info">
            <h3>{activePreview.filename}</h3>
            <p>Hover an image to preview it instantly.</p>
            <div className="preview-similarities">
              {Object.entries(activePreview.similarities).map(([otherFile, sim]) => (
                <span key={otherFile}>
                  {otherFile}: {(sim * 100).toFixed(1)}%
                </span>
              ))}
              {Object.keys(activePreview.similarities).length === 0 && (
                <span>No similarity data available.</span>
              )}
            </div>
          </div>
        </motion.div>
      )}

      <div className="groups-list">
        <AnimatePresence>
          {groups.map((group, groupIndex) => {
            const isExpanded = expandedGroups.has(groupIndex);
            const groupFilenames = group.slice(1).map(item => item.filename);
            const duplicatesSelected = groupFilenames.length > 0 && groupFilenames.every(f => selectedImages.has(f));
            const originalFilename = group[0]?.filename;

            return (
              <motion.div
                key={groupIndex}
                className="duplicate-group"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3, delay: groupIndex * 0.1 }}
              >
                <div
                  className="group-header"
                  onClick={() => toggleGroup(groupIndex)}
                >
                  <div className="group-info">
                    <motion.div
                      animate={{ rotate: isExpanded ? 180 : 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <X size={20} className="expand-icon" />
                    </motion.div>
                    <span className="group-count">{group.length} duplicates</span>
                    <span className="group-similarity">
                      Max similarity: {(getMaxSimilarity(group[0]) * 100).toFixed(1)}%
                    </span>
                  </div>
                  <motion.button
                    className="select-all-button"
                    onClick={(e) => {
                      e.stopPropagation();
                      selectAllInGroup(group);
                    }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    disabled={group.slice(1).length === 0}
                  >
                    {duplicatesSelected ? 'Deselect Duplicates' : 'Select Duplicates'}
                  </motion.button>
                </div>

                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      className="group-images"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <div className="images-grid">
                        {group.map((item, itemIndex) => {
                          const isSelected = selectedImages.has(item.filename);
                          const maxSim = getMaxSimilarity(item);
                          const isPreviewed = activePreview?.filename === item.filename;
                          const isOriginal = item.filename === originalFilename;

                          return (
                            <motion.div
                              key={itemIndex}
                              className={`image-card ${isSelected ? 'selected' : ''} ${isPreviewed ? 'previewing' : ''} ${isOriginal ? 'original' : ''}`}
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: itemIndex * 0.05 }}
                              whileHover={{ scale: 1.02, y: -4 }}
                              onMouseEnter={() => setActivePreview(createPreviewData(item))}
                              onFocus={() => setActivePreview(createPreviewData(item))}
                            >
                              <div
                                className="image-wrapper"
                                onClick={() => {
                                  if (isOriginal) return;
                                  toggleImageSelection(item.filename);
                                }}
                                onKeyPress={(e) => {
                                  if (isOriginal) return;
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    toggleImageSelection(item.filename);
                                  }
                                }}
                              >
                                <img
                                  src={getImageUrl(item.filename)}
                                  alt={item.filename}
                                  className="duplicate-image"
                                  loading="lazy"
                                />
                                <div className="image-overlay">
                                  {isSelected && (
                                    <motion.div
                                      className="selected-badge"
                                      initial={{ scale: 0 }}
                                      animate={{ scale: 1 }}
                                    >
                                      <Check size={24} />
                                    </motion.div>
                                  )}
                                  {isOriginal && (
                                    <span className="original-badge">
                                      Original
                                    </span>
                                  )}
                                  <div className="similarity-badge">
                                    {(maxSim * 100).toFixed(0)}%
                                  </div>
                                </div>
                              </div>
                              <div className="image-details">
                                <span className="image-name" title={item.filename}>
                                  {item.filename}
                                </span>
                                <div className="similarity-list">
                                  {Object.entries(item.similarities).map(([otherFile, sim]) => (
                                    <span key={otherFile} className="similarity-item">
                                      {sim > 0.9 ? '🔴' : sim > 0.85 ? '🟡' : '🟢'} {(sim * 100).toFixed(0)}%
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default DuplicateGroups;

