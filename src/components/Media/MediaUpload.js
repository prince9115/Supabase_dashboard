// src/components/Media/MediaUpload.js
import React, { useState, useRef } from 'react';
import { 
  Upload, 
  X, 
  File, 
  Image, 
  Video, 
  Music, 
  FileText,
  CheckCircle,
  AlertCircle,
  Loader
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { mediaStorage, mediaUtils } from '../../utils/mediaStorage';

const MediaUpload = ({ bucketName = 'media', onUploadComplete, maxFiles = 10 }) => {
  const { user } = useAuth();
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({});
  const [uploadResults, setUploadResults] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  // File type icons
  const getFileIcon = (fileType) => {
    if (fileType.startsWith('image/')) return <Image className="h-8 w-8" />;
    if (fileType.startsWith('video/')) return <Video className="h-8 w-8" />;
    if (fileType.startsWith('audio/')) return <Music className="h-8 w-8" />;
    if (fileType === 'application/pdf') return <FileText className="h-8 w-8" />;
    return <File className="h-8 w-8" />;
  };

  // Handle file selection
  const handleFileSelect = (files) => {
    const fileArray = Array.from(files);
    
    // Validate and filter files
    const validFiles = fileArray.filter(file => {
      const validation = mediaUtils.validateFile(file, bucketName);
      if (!validation.valid) {
        console.warn(`File ${file.name} rejected: ${validation.error}`);
        return false;
      }
      return true;
    }).slice(0, maxFiles);

    // Add preview URLs for images
    const filesWithPreviews = validFiles.map(file => ({
      file,
      id: Math.random().toString(36).substring(2),
      preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
      status: 'pending'
    }));

    setSelectedFiles(prev => [...prev, ...filesWithPreviews].slice(0, maxFiles));
  };

  // Handle drag and drop
  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files);
    }
  };

  // Remove file from selection
  const removeFile = (fileId) => {
    setSelectedFiles(prev => {
      const updated = prev.filter(f => f.id !== fileId);
      // Clean up preview URLs
      const removed = prev.find(f => f.id === fileId);
      if (removed?.preview) {
        URL.revokeObjectURL(removed.preview);
      }
      return updated;
    });
  };

  // Upload files
  const handleUpload = async () => {
    if (!user || selectedFiles.length === 0) return;

    setUploading(true);
    const results = [];
    const errors = [];

    for (let i = 0; i < selectedFiles.length; i++) {
      const fileItem = selectedFiles[i];
      const { file } = fileItem;

      // Update progress
      setUploadProgress(prev => ({
        ...prev,
        [fileItem.id]: { status: 'uploading', progress: 0 }
      }));

      // Update file status
      setSelectedFiles(prev => prev.map(f => 
        f.id === fileItem.id ? { ...f, status: 'uploading' } : f
      ));

      try {
        const result = await mediaStorage.uploadFile(file, bucketName, user.id);

        if (result.error) {
          errors.push({ file: file.name, error: result.error });
          setSelectedFiles(prev => prev.map(f => 
            f.id === fileItem.id ? { ...f, status: 'error', error: result.error } : f
          ));
        } else {
          results.push(result.data);
          setSelectedFiles(prev => prev.map(f => 
            f.id === fileItem.id ? { ...f, status: 'success', result: result.data } : f
          ));
        }

        // Update progress
        setUploadProgress(prev => ({
          ...prev,
          [fileItem.id]: { 
            status: result.error ? 'error' : 'success', 
            progress: 100 
          }
        }));

      } catch (error) {
        errors.push({ file: file.name, error: error.message });
        setSelectedFiles(prev => prev.map(f => 
          f.id === fileItem.id ? { ...f, status: 'error', error: error.message } : f
        ));
      }
    }

    setUploading(false);
    setUploadResults({ results, errors });

    if (onUploadComplete) {
      onUploadComplete({ results, errors });
    }

    // Clear successful uploads after a delay
    setTimeout(() => {
      setSelectedFiles(prev => prev.filter(f => f.status !== 'success'));
      setUploadProgress({});
    }, 3000);
  };

  // Clear all files
  const clearAll = () => {
    selectedFiles.forEach(f => {
      if (f.preview) {
        URL.revokeObjectURL(f.preview);
      }
    });
    setSelectedFiles([]);
    setUploadProgress({});
    setUploadResults([]);
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-6">
      {/* Upload Area */}
      <div
        className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          dragActive
            ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
            : 'border-gray-300 dark:border-gray-600 hover:border-gray-400 dark:hover:border-gray-500'
        }`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => handleFileSelect(e.target.files)}
          accept={bucketName === 'avatars' ? 'image/*' : '*'}
        />

        <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
        <p className="text-lg font-medium text-gray-900 dark:text-white mb-2">
          Drop files here or click to upload
        </p>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
          Maximum {maxFiles} files, up to {bucketName === 'avatars' ? '5MB' : '100MB'} each
        </p>
        
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700"
        >
          <Upload className="h-4 w-4 mr-2" />
          Select Files
        </button>
      </div>

      {/* Selected Files */}
      {selectedFiles.length > 0 && (
        <div className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              Selected Files ({selectedFiles.length})
            </h3>
            <div className="space-x-2">
              <button
                type="button"
                onClick={clearAll}
                disabled={uploading}
                className="px-3 py-1 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 disabled:opacity-50"
              >
                Clear All
              </button>
              <button
                type="button"
                onClick={handleUpload}
                disabled={uploading || selectedFiles.length === 0}
                className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {uploading ? (
                  <>
                    <Loader className="animate-spin h-4 w-4 mr-2" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Upload All
                  </>
                )}
              </button>
            </div>
          </div>

          {/* File List */}
          <div className="space-y-3">
            {selectedFiles.map((fileItem) => (
              <div
                key={fileItem.id}
                className="flex items-center space-x-4 p-4 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg"
              >
                {/* File Preview/Icon */}
                <div className="flex-shrink-0">
                  {fileItem.preview ? (
                    <img
                      src={fileItem.preview}
                      alt={fileItem.file.name}
                      className="h-12 w-12 object-cover rounded"
                    />
                  ) : (
                    <div className="h-12 w-12 flex items-center justify-center bg-gray-100 dark:bg-gray-700 rounded">
                      {getFileIcon(fileItem.file.type)}
                    </div>
                  )}
                </div>

                {/* File Info */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {fileItem.file.name}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400">
                    {mediaUtils.formatFileSize(fileItem.file.size)} • {fileItem.file.type}
                  </p>
                  
                  {/* Error Message */}
                  {fileItem.status === 'error' && (
                    <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                      {fileItem.error}
                    </p>
                  )}
                  
                  {/* Success Message */}
                  {fileItem.status === 'success' && (
                    <p className="text-sm text-green-600 dark:text-green-400 mt-1">
                      Upload successful!
                    </p>
                  )}
                </div>

                {/* Status */}
                <div className="flex-shrink-0">
                  {fileItem.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => removeFile(fileItem.id)}
                      className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                  {fileItem.status === 'uploading' && (
                    <Loader className="animate-spin h-5 w-5 text-blue-600" />
                  )}
                  {fileItem.status === 'success' && (
                    <CheckCircle className="h-5 w-5 text-green-600" />
                  )}
                  {fileItem.status === 'error' && (
                    <AlertCircle className="h-5 w-5 text-red-600" />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upload Results Summary */}
      {uploadResults.results?.length > 0 || uploadResults.errors?.length > 0 ? (
        <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
          <h4 className="font-medium text-gray-900 dark:text-white mb-2">Upload Results</h4>
          {uploadResults.results?.length > 0 && (
            <p className="text-sm text-green-600 dark:text-green-400">
              ✅ {uploadResults.results.length} file(s) uploaded successfully
            </p>
          )}
          {uploadResults.errors?.length > 0 && (
            <p className="text-sm text-red-600 dark:text-red-400">
              ❌ {uploadResults.errors.length} file(s) failed to upload
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
};

export default MediaUpload;