// src/utils/mediaStorage.js - Complete Media Management
import { supabase } from './supabase';

// Media storage configuration
const STORAGE_CONFIG = {
  buckets: {
    avatars: {
      name: 'avatars',
      public: true,
      maxSize: 5 * 1024 * 1024, // 5MB
      allowedTypes: ['image/jpeg', 'image/png', 'image/gif', 'image/webp']
    },
    media: {
      name: 'media',
      public: true,
      maxSize: 100 * 1024 * 1024, // 100MB
      allowedTypes: [
        'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml',
        'video/mp4', 'video/webm', 'video/ogg',
        'audio/mp3', 'audio/wav', 'audio/ogg',
        'application/pdf',
        'text/plain',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ]
    },
    documents: {
      name: 'documents',
      public: false, // Private documents
      maxSize: 50 * 1024 * 1024, // 50MB
      allowedTypes: [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/plain'
      ]
    }
  }
};

// Utility functions
export const mediaUtils = {
  // Validate file before upload
  validateFile: (file, bucketName) => {
    const config = STORAGE_CONFIG.buckets[bucketName];
    if (!config) {
      return { valid: false, error: 'Invalid bucket' };
    }

    // Check file size
    if (file.size > config.maxSize) {
      const maxSizeMB = Math.round(config.maxSize / (1024 * 1024));
      return { valid: false, error: `File size must be less than ${maxSizeMB}MB` };
    }

    // Check file type
    if (!config.allowedTypes.includes(file.type)) {
      return { valid: false, error: 'File type not allowed' };
    }

    return { valid: true };
  },

  // Generate unique filename
  generateFileName: (originalName, userId) => {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2);
    const extension = originalName.split('.').pop();
    return `${userId}/${timestamp}_${random}.${extension}`;
  },

  // Get file type category
  getFileCategory: (mimeType) => {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (mimeType === 'application/pdf') return 'pdf';
    return 'document';
  },

  // Format file size
  formatFileSize: (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
};

// Main media storage class
export class MediaStorage {
  constructor() {
    this.initializeBuckets();
  }

  // Initialize storage buckets
  async initializeBuckets() {
    try {
      for (const [key, config] of Object.entries(STORAGE_CONFIG.buckets)) {
        await this.createBucketIfNotExists(config.name, config.public, config.maxSize, config.allowedTypes);
      }
    } catch (error) {
      console.error('Error initializing buckets:', error);
    }
  }

  // Create bucket if it doesn't exist
  async createBucketIfNotExists(bucketName, isPublic = true, fileSizeLimit = null, allowedMimeTypes = null) {
    try {
      const { data: buckets } = await supabase.storage.listBuckets();
      const bucketExists = buckets?.some(bucket => bucket.name === bucketName);

      if (!bucketExists) {
        const { error } = await supabase.storage.createBucket(bucketName, {
          public: isPublic,
          fileSizeLimit,
          allowedMimeTypes
        });

        if (error) {
          console.error(`Error creating bucket ${bucketName}:`, error);
        } else {
          console.log(`✅ Bucket ${bucketName} created successfully`);
        }
      }
    } catch (error) {
      console.error(`Error checking/creating bucket ${bucketName}:`, error);
    }
  }

  // Upload single file
  async uploadFile(file, bucketName, userId, metadata = {}) {
    try {
      // Validate file
      const validation = mediaUtils.validateFile(file, bucketName);
      if (!validation.valid) {
        return { data: null, error: validation.error };
      }

      // Generate unique filename
      const fileName = mediaUtils.generateFileName(file.name, userId);
      
      console.log(`📤 Uploading ${file.name} to ${bucketName}/${fileName}`);

      // Upload file
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from(bucketName)
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false,
          metadata: {
            ...metadata,
            originalName: file.name,
            uploadedBy: userId,
            uploadedAt: new Date().toISOString()
          }
        });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        return { data: null, error: uploadError.message };
      }

      // Get public URL
      let publicUrl = null;
      if (STORAGE_CONFIG.buckets[bucketName]?.public) {
        const { data: urlData } = supabase.storage
          .from(bucketName)
          .getPublicUrl(fileName);
        publicUrl = urlData.publicUrl;
      }

      const result = {
        path: uploadData.path,
        fullPath: uploadData.fullPath,
        publicUrl,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        category: mediaUtils.getFileCategory(file.type),
        uploadedAt: new Date().toISOString(),
        uploadedBy: userId
      };

      console.log('✅ Upload successful:', result);
      return { data: result, error: null };

    } catch (error) {
      console.error('Upload error:', error);
      return { data: null, error: error.message };
    }
  }

  // Upload multiple files
  async uploadMultipleFiles(files, bucketName, userId, onProgress = null) {
    const results = [];
    const errors = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      if (onProgress) {
        onProgress(i + 1, files.length, file.name);
      }

      const result = await this.uploadFile(file, bucketName, userId);
      
      if (result.error) {
        errors.push({ file: file.name, error: result.error });
      } else {
        results.push(result.data);
      }
    }

    return { results, errors };
  }

  // Get signed URL for private files
  async getSignedUrl(bucketName, filePath, expiresIn = 3600) {
    try {
      const { data, error } = await supabase.storage
        .from(bucketName)
        .createSignedUrl(filePath, expiresIn);

      if (error) {
        return { data: null, error: error.message };
      }

      return { data: data.signedUrl, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  // List files in a bucket
  async listFiles(bucketName, folderPath = '', limit = 100, offset = 0) {
    try {
      const { data, error } = await supabase.storage
        .from(bucketName)
        .list(folderPath, {
          limit,
          offset,
          sortBy: { column: 'created_at', order: 'desc' }
        });

      if (error) {
        return { data: null, error: error.message };
      }

      // Add public URLs for public buckets
      const filesWithUrls = data.map(file => {
        let publicUrl = null;
        if (STORAGE_CONFIG.buckets[bucketName]?.public) {
          const fullPath = folderPath ? `${folderPath}/${file.name}` : file.name;
          const { data: urlData } = supabase.storage
            .from(bucketName)
            .getPublicUrl(fullPath);
          publicUrl = urlData.publicUrl;
        }

        return {
          ...file,
          publicUrl,
          category: mediaUtils.getFileCategory(file.metadata?.mimetype || ''),
          formattedSize: mediaUtils.formatFileSize(file.metadata?.size || 0)
        };
      });

      return { data: filesWithUrls, error: null };
    } catch (error) {
      return { data: null, error: error.message };
    }
  }

  // Delete file
  async deleteFile(bucketName, filePath) {
    try {
      console.log(`🗑️ Deleting ${bucketName}/${filePath}`);
      
      const { error } = await supabase.storage
        .from(bucketName)
        .remove([filePath]);

      if (error) {
        console.error('Delete error:', error);
        return { error: error.message };
      }

      console.log('✅ File deleted successfully');
      return { error: null };
    } catch (error) {
      console.error('Delete error:', error);
      return { error: error.message };
    }
  }

  // Delete multiple files
  async deleteMultipleFiles(bucketName, filePaths) {
    try {
      const { error } = await supabase.storage
        .from(bucketName)
        .remove(filePaths);

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    } catch (error) {
      return { error: error.message };
    }
  }

  // Move/rename file
  async moveFile(bucketName, fromPath, toPath) {
    try {
      const { error } = await supabase.storage
        .from(bucketName)
        .move(fromPath, toPath);

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    } catch (error) {
      return { error: error.message };
    }
  }

  // Copy file
  async copyFile(bucketName, fromPath, toPath) {
    try {
      const { error } = await supabase.storage
        .from(bucketName)
        .copy(fromPath, toPath);

      if (error) {
        return { error: error.message };
      }

      return { error: null };
    } catch (error) {
      return { error: error.message };
    }
  }
}

// Create singleton instance
export const mediaStorage = new MediaStorage();