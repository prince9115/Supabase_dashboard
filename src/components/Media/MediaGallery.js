// src/components/Media/MediaGallery.js
import React, { useState, useEffect } from 'react';
import { 
  Grid, 
  List, 
  Download, 
  Trash2, 
  Eye, 
  Copy, 
  ExternalLink,
  RefreshCw,
  Search,
  Filter,
  Image,
  Video,
  Music,
  File,
  FileText,
  X
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { mediaStorage, mediaUtils } from '../../utils/mediaStorage';

const MediaGallery = ({ bucketName = 'media', showUpload = true }) => {
  const { user } = useAuth();
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [previewFile, setPreviewFile] = useState(null);

  // Load files
  const loadFiles = async () => {
    setLoading(true);
    try {
      const { data, error } = await mediaStorage.listFiles(bucketName, user?.id || '');
      if (error) {
        console.error('Error loading files:', error);
      } else {
        setFiles(data || []);
      }
    } catch (error) {
      console.error('Error loading files:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadFiles();
    }
  }, [user, bucketName]);

  // Filter files
  const filteredFiles = files.filter(file => {
    const matchesSearch = file.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'all' || file.category === filterType;
    return matchesSearch && matchesFilter;
  });

  // Get file icon
  const getFileIcon = (category, size = 'h-6 w-6') => {
    switch (category) {
      case 'image': return <Image className={size} />;
      case 'video': return <Video className={size} />;
      case 'audio': return <Music className={size} />;
      case 'pdf': return <FileText className={size} />;
      default: return <File className={size} />;
    }
  };

  // Toggle file selection
  const toggleFileSelection = (file) => {
    setSelectedFiles(prev => {
      const isSelected = prev.some(f => f.name === file.name);
      if (isSelected) {
        return prev.filter(f => f.name !== file.name);
      } else {
        return [...prev, file];
      }
    });
  };

  // Delete files
  const deleteFiles = async (filesToDelete) => {
    if (!window.confirm(`Delete ${filesToDelete.length} file(s)?`)) return;

    try {
      const filePaths = filesToDelete.map(file => 
        user?.id ? `${user.id}/${file.name}` : file.name
      );
      
      const { error } = await mediaStorage.deleteMultipleFiles(bucketName, filePaths);
      
      if (error) {
        alert('Error deleting files: ' + error);
      } else {
        await loadFiles();
        setSelectedFiles([]);
        alert('Files deleted successfully');
      }
    } catch (error) {
      alert('Error deleting files: ' + error.message);
    }
  };

  // Copy URL to clipboard
  const copyUrl = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      alert('URL copied to clipboard!');
    } catch (error) {
      console.error('Failed to copy URL:', error);
    }
  };

  // Download file
  const downloadFile = (file) => {
    if (file.publicUrl) {
      const link = document.createElement('a');
      link.href = file.publicUrl;
      link.download = file.metadata?.originalName || file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // Preview file
  const previewFileHandler = (file) => {
    setPreviewFile(file);
  };

  // File type filter options
  const filterOptions = [
    { value: 'all', label: 'All Files' },
    { value: 'image', label: 'Images' },
    { value: 'video', label: 'Videos' },
    { value: 'audio', label: 'Audio' },
    { value: 'pdf', label: 'PDFs' },
    { value: 'document', label: 'Documents' }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-4 sm:mb-0">
          Media Gallery
        </h2>
        <div className="flex items-center space-x-2">
          <button
            onClick={loadFiles}
            className="p-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
            title="Refresh"
          >
            <RefreshCw className="h-5 w-5" />
          </button>
          <button
            onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
            className="p-2 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
            title={`Switch to ${viewMode === 'grid' ? 'list' : 'grid'} view`}
          >
            {viewMode === 'grid' ? <List className="h-5 w-5" /> : <Grid className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search files..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Filter */}
        <div className="relative">
          <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="pl-10 pr-8 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          >
            {filterOptions.map(option => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {/* Bulk Actions */}
        {selectedFiles.length > 0 && (
          <button
            onClick={() => deleteFiles(selectedFiles)}
            className="inline-flex items-center px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete ({selectedFiles.length})
          </button>
        )}
      </div>

      {/* Files Display */}
      {filteredFiles.length === 0 ? (
        <div className="text-center py-12">
          <File className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
            No files found
          </h3>
          <p className="text-gray-500 dark:text-gray-400">
            {searchTerm || filterType !== 'all' 
              ? 'Try adjusting your search or filter' 
              : 'Upload some files to get started'
            }
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        // Grid View
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {filteredFiles.map((file) => (
            <div
              key={file.name}
              className={`relative group bg-white dark:bg-gray-800 rounded-lg shadow-sm border-2 transition-all duration-200 ${
                selectedFiles.some(f => f.name === file.name)
                  ? 'border-blue-500 ring-2 ring-blue-200 dark:ring-blue-800'
                  : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
              }`}
            >
              {/* Selection Checkbox */}
              <div className="absolute top-2 left-2 z-10">
                <input
                  type="checkbox"
                  checked={selectedFiles.some(f => f.name === file.name)}
                  onChange={() => toggleFileSelection(file)}
                  className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
              </div>

              {/* File Preview */}
              <div className="aspect-square p-4 flex items-center justify-center">
                {file.category === 'image' && file.publicUrl ? (
                  <img
                    src={file.publicUrl}
                    alt={file.name}
                    className="max-w-full max-h-full object-contain rounded cursor-pointer"
                    onClick={() => previewFileHandler(file)}
                  />
                ) : file.category === 'video' && file.publicUrl ? (
                  <video
                    src={file.publicUrl}
                    className="max-w-full max-h-full object-contain rounded cursor-pointer"
                    onClick={() => previewFileHandler(file)}
                    controls={false}
                  />
                ) : (
                  <div className="text-gray-400 dark:text-gray-500">
                    {getFileIcon(file.category, 'h-16 w-16')}
                  </div>
                )}
              </div>

              {/* File Info */}
              <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                <h3 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                  {file.name}
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {file.formattedSize}
                </p>
              </div>

              {/* Actions */}
              <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-50 transition-all duration-200 flex items-center justify-center opacity-0 group-hover:opacity-100">
                <div className="flex space-x-2">
                  {file.publicUrl && (
                    <>
                      <button
                        onClick={() => previewFileHandler(file)}
                        className="p-2 bg-white text-gray-700 rounded-full hover:bg-gray-100 transition-colors"
                        title="Preview"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => downloadFile(file)}
                        className="p-2 bg-white text-gray-700 rounded-full hover:bg-gray-100 transition-colors"
                        title="Download"
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => copyUrl(file.publicUrl)}
                        className="p-2 bg-white text-gray-700 rounded-full hover:bg-gray-100 transition-colors"
                        title="Copy URL"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => deleteFiles([file])}
                    className="p-2 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        // List View
        <div className="bg-white dark:bg-gray-800 shadow rounded-lg overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-700">
              <tr>
                <th className="w-8 px-6 py-3">
                  <input
                    type="checkbox"
                    checked={selectedFiles.length === filteredFiles.length && filteredFiles.length > 0}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedFiles([...filteredFiles]);
                      } else {
                        setSelectedFiles([]);
                      }
                    }}
                    className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Name
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Size
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Modified
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {filteredFiles.map((file) => (
                <tr
                  key={file.name}
                  className={`hover:bg-gray-50 dark:hover:bg-gray-700 ${
                    selectedFiles.some(f => f.name === file.name)
                      ? 'bg-blue-50 dark:bg-blue-900/20'
                      : ''
                  }`}
                >
                  <td className="px-6 py-4">
                    <input
                      type="checkbox"
                      checked={selectedFiles.some(f => f.name === file.name)}
                      onChange={() => toggleFileSelection(file)}
                      className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                    />
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 mr-3 text-gray-400 dark:text-gray-500">
                        {getFileIcon(file.category)}
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          {file.name}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400 capitalize">
                    {file.category}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                    {file.formattedSize}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                    {file.created_at ? new Date(file.created_at).toLocaleDateString() : 'Unknown'}
                  </td>
                  <td className="px-6 py-4 text-right text-sm font-medium space-x-2">
                    {file.publicUrl && (
                      <>
                        <button
                          onClick={() => previewFileHandler(file)}
                          className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                          title="Preview"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => downloadFile(file)}
                          className="text-green-600 hover:text-green-900 dark:text-green-400 dark:hover:text-green-300"
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => copyUrl(file.publicUrl)}
                          className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-300"
                          title="Copy URL"
                        >
                          <Copy className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => window.open(file.publicUrl, '_blank')}
                          className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                          title="Open in new tab"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => deleteFiles([file])}
                      className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* File Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-75">
          <div className="relative max-w-4xl max-h-full p-4">
            <button
              onClick={() => setPreviewFile(null)}
              className="absolute -top-2 -right-2 p-2 bg-white text-gray-700 rounded-full hover:bg-gray-100 z-10"
            >
              <X className="h-4 w-4" />
            </button>
            
            {previewFile.category === 'image' && (
              <img
                src={previewFile.publicUrl}
                alt={previewFile.name}
                className="max-w-full max-h-full object-contain"
              />
            )}
            
            {previewFile.category === 'video' && (
              <video
                src={previewFile.publicUrl}
                controls
                className="max-w-full max-h-full"
              />
            )}
            
            {previewFile.category === 'audio' && (
              <div className="bg-white p-8 rounded-lg">
                <h3 className="text-lg font-medium mb-4">{previewFile.name}</h3>
                <audio src={previewFile.publicUrl} controls className="w-full" />
              </div>
            )}
            
            {previewFile.category === 'pdf' && (
              <iframe
                src={previewFile.publicUrl}
                className="w-full h-96"
                title={previewFile.name}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MediaGallery;