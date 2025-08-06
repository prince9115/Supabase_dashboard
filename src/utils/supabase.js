// src/utils/supabase.js
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = "https://jdqmdoswmxftuofcifgu.supabase.co";
const supabaseAnonKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpkcW1kb3N3bXhmdHVvZmNpZmd1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTQyODY4MjgsImV4cCI6MjA2OTg2MjgyOH0.Um3PjMt3Ieh7_qUTQb0we3TaknsuQhms4dyjs_-bQqc";

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing Supabase environment variables');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true
  },
  realtime: {
    params: {
      eventsPerSecond: 10
    }
  }
});

// Helper functions for common operations
export const auth = {
  signUp: async (email, password, metadata = {}) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata
      }
    });
    return { data, error };
  },

  signIn: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });
    return { data, error };
  },

  signInWithProvider: async (provider) => {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/dashboard`
      }
    });
    return { data, error };
  },

  signOut: async () => {
    const { error } = await supabase.auth.signOut();
    return { error };
  },

  resetPassword: async (email) => {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });
    return { data, error };
  }
};

export const profiles = {
  get: async (userId) => {
    try {
      console.log('🔍 Fetching profile for user:', userId);
      
      // Use direct query with explicit timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout
      
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single()
        .abortSignal(controller.signal);
        
      clearTimeout(timeoutId);
      
      if (error) {
        console.error('❌ Profile fetch error:', error);
        
        // If no profile exists, create one
        if (error.code === 'PGRST116') {
          console.log('📝 No profile found, creating default profile...');
          return await profiles.create(userId);
        }
        
        return { data: null, error };
      }
      
      console.log('✅ Profile fetched successfully:', data);
      return { data, error: null };
      
    } catch (err) {
      if (err.name === 'AbortError') {
        console.error('⏰ Profile fetch aborted due to timeout');
        return { data: null, error: { message: 'Request timeout' } };
      }
      
      console.error('💥 Profile fetch unexpected error:', err);
      return { data: null, error: err };
    }
  },

  create: async (userId, profileData = {}) => {
    try {
      console.log('📝 Creating profile for user:', userId);
      
      const defaultProfile = {
        id: userId,
        full_name: profileData.full_name || '',
        username: profileData.username || '',
        bio: profileData.bio || '',
        website: profileData.website || '',
        avatar_url: profileData.avatar_url || '',
        updated_at: new Date().toISOString()
      };
      
      const { data, error } = await supabase
        .from('profiles')
        .insert([defaultProfile])
        .select()
        .single();
      
      if (error) {
        console.error('❌ Profile creation error:', error);
        return { data: null, error };
      }
      
      console.log('✅ Profile created successfully:', data);
      return { data, error: null };
      
    } catch (err) {
      console.error('💥 Profile creation unexpected error:', err);
      return { data: null, error: err };
    }
  },

  update: async (userId, updates) => {
    try {
      console.log('🔄 Updating profile for user:', userId, 'with:', updates);
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
      
      const { data, error } = await supabase
        .from('profiles')
        .update({
          ...updates,
          updated_at: new Date().toISOString()
        })
        .eq('id', userId)
        .select()
        .single()
        .abortSignal(controller.signal);
        
      clearTimeout(timeoutId);
      
      if (error) {
        console.error('❌ Profile update error:', error);
        return { data: null, error };
      }
      
      console.log('✅ Profile updated successfully:', data);
      return { data, error: null };
      
    } catch (err) {
      if (err.name === 'AbortError') {
        console.error('⏰ Profile update aborted due to timeout');
        return { data: null, error: { message: 'Request timeout' } };
      }
      
      console.error('💥 Profile update unexpected error:', err);
      return { data: null, error: err };
    }
  },

  delete: async (userId) => {
    try {
      console.log('🗑️ Deleting profile for user:', userId);
      
      const { error } = await supabase
        .from('profiles')
        .delete()
        .eq('id', userId);
      
      if (error) {
        console.error('❌ Profile deletion error:', error);
        return { error };
      }
      
      console.log('✅ Profile deleted successfully');
      return { error: null };
      
    } catch (err) {
      console.error('💥 Profile deletion unexpected error:', err);
      return { error: err };
    }
  },

  uploadAvatar: async (userId, file) => {
    try {
      // Validate file
      if (!file) {
        return { error: 'No file provided' };
      }

      // Create file path with user ID folder structure
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}.${fileExt}`; // Use timestamp to avoid conflicts
      const filePath = `${userId}/${fileName}`;

      console.log('📤 Uploading avatar to path:', filePath);

      // Upload file to Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { 
          cacheControl: '3600',
          upsert: false // Don't overwrite, create new file
        });

      if (uploadError) {
        console.error('❌ Avatar upload error:', uploadError);
        return { error: uploadError.message };
      }

      console.log('✅ Avatar upload successful:', uploadData);

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      if (!urlData?.publicUrl) {
        return { error: 'Failed to get public URL' };
      }

      console.log('🌐 Avatar public URL:', urlData.publicUrl);
      return { data: urlData.publicUrl, error: null };

    } catch (error) {
      console.error('💥 Avatar upload unexpected error:', error);
      return { error: error.message };
    }
  },

  deleteAvatar: async (userId, avatarUrl) => {
    try {
      if (!avatarUrl) return { error: null };

      // Extract file path from URL
      const urlParts = avatarUrl.split('/');
      const fileName = urlParts[urlParts.length - 1];
      const filePath = `${userId}/${fileName}`;

      console.log('🗑️ Deleting avatar at path:', filePath);

      const { error } = await supabase.storage
        .from('avatars')
        .remove([filePath]);

      if (error) {
        console.error('❌ Avatar deletion error:', error);
      } else {
        console.log('✅ Avatar deleted successfully');
      }

      return { error };
    } catch (error) {
      console.error('💥 Avatar deletion unexpected error:', error);
      return { error: error.message };
    }
  }
};