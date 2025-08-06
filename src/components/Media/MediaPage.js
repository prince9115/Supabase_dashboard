// src/components/Media/MediaPage.js
import React, { useState } from 'react';
import { Upload, Image, Folder, Settings } from 'lucide-react';
import MediaUpload from './MediaUpload';
import MediaGallery from './MediaGallery';

const MediaPage = () => {
  const [activeTab, setActiveTab] = useState('gallery');
  const [activeBucket, setActiveBucket] = useState('media');

  const tabs = [
    { id: 'gallery', name: 'Gallery', icon: Image },
    { id: 'upload', name: 'Upload', icon: Upload },
  ];

  const buckets = [
    { id: 'media', name: 'Media Files', description: 'Images, videos, audio files' },
    { id: 'documents', name: 'Documents', description: 'PDFs, Word docs, spreadsheets' },
    { id: 'avatars', name: 'Avatars', description: 'Profile pictures' },
  ];

  const handleUploadComplete = (results) => {
    console.log('Upload complete:', results);
    // Switch to gallery to see uploaded files
    setActiveTab('gallery');
    // Optionally refresh gallery here
  };

  return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
          Media Storage
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          Upload, organize, and manage your media files
        </p>
      </div>

      {/* Bucket Selector */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Storage Bucket
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {buckets.map((bucket) => (
            <button
              key={bucket.id}
              onClick={() => setActiveBucket(bucket.id)}
              className={`p-4 text-left border-2 rounded-lg transition-all ${
                activeBucket === bucket.id
                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              <div className="flex items-center mb-2">
                <Folder className={`h-5 w-5 mr-2 ${
                  activeBucket === bucket.id ? 'text-blue-600' : 'text-gray-400'
                }`} />
                <h3 className={`font-medium ${
                  activeBucket === bucket.id 
                    ? 'text-blue-900 dark:text-blue-100' 
                    : 'text-gray-900 dark:text-white'
                }`}>
                  {bucket.name}
                </h3>
              </div>
              <p className={`text-sm ${
                activeBucket === bucket.id 
                  ? 'text-blue-700 dark:text-blue-300' 
                  : 'text-gray-500 dark:text-gray-400'
              }`}>
                {bucket.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200 dark:border-gray-700 mb-6">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
                }`}
              >
                <Icon className="h-4 w-4 mr-2" />
                {tab.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {activeTab === 'upload' && (
          <MediaUpload
            bucketName={activeBucket}
            onUploadComplete={handleUploadComplete}
            maxFiles={activeBucket === 'avatars' ? 1 : 10}
          />
        )}
        
        {activeTab === 'gallery' && (
          <MediaGallery
            bucketName={activeBucket}
            showUpload={false}
          />
        )}
      </div>

      {/* Storage Stats */}
      <div className="mt-8 bg-gray-50 dark:bg-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
          Storage Information
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-gray-500 dark:text-gray-400">Current Bucket</p>
            <p className="font-medium text-gray-900 dark:text-white">
              {buckets.find(b => b.id === activeBucket)?.name || 'Unknown'}
            </p>
          </div>
          <div>
            <p className="text-gray-500 dark:text-gray-400">Max File Size</p>
            <p className="font-medium text-gray-900 dark:text-white">
              {activeBucket === 'avatars' ? '5MB' : activeBucket === 'documents' ? '50MB' : '100MB'}
            </p>
          </div>
          <div>
            <p className="text-gray-500 dark:text-gray-400">Storage Type</p>
            <p className="font-medium text-gray-900 dark:text-white">
              {activeBucket === 'documents' ? 'Private' : 'Public'}
            </p>
          </div>
        </div>
      </div>

      {/* Usage Tips */}
      <div className="mt-6 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
        <h4 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
          💡 Tips for better file management:
        </h4>
        <ul className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
          <li>• Use descriptive filenames for easier searching</li>
          <li>• Images are automatically optimized for web viewing</li>
          <li>• Documents bucket is private - files require authentication to access</li>
          <li>• You can copy public URLs to share images and media files</li>
          <li>• Use bulk selection to delete multiple files at once</li>
        </ul>
      </div>
    </div>
  );
};

export default MediaPage;