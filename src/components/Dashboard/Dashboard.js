// src/components/Dashboard/Dashboard.js
import React, { useState, useEffect, useCallback } from 'react';
import { 
  Users, 
  Activity, 
  TrendingUp, 
  Clock,
  Wifi,
  WifiOff,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../utils/supabase';

const Dashboard = () => {
  const { user, profile } = useAuth();
  const [stats, setStats] = useState({
    totalUsers: 0,
    onlineUsers: 0,
    recentActivity: 0
  });
  const [realtimeStatus, setRealtimeStatus] = useState('connecting');
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const [recentProfiles, setRecentProfiles] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboardData = useCallback(async () => {
    try {
      // Get total users count
      const { count: totalUsers } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      // Get recent profiles (last 10)
      const { data: profiles } = await supabase
        .from('profiles')
        .select('*')
        .order('updated_at', { ascending: false })
        .limit(10);

      setStats(prev => ({
        ...prev,
        totalUsers: totalUsers || 0,
        recentActivity: profiles?.length || 0
      }));

      setRecentProfiles(profiles || []);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const setupRealtimeSubscriptions = useCallback(() => {
    if (!user?.id) return () => {};

    // Subscribe to profile changes
    const profileChannel = supabase
      .channel('profiles_changes')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'profiles'
      }, (payload) => {
        console.log('Profile change:', payload);
        
        if (payload.eventType === 'INSERT') {
          setStats(prev => ({
            ...prev,
            totalUsers: prev.totalUsers + 1,
            recentActivity: prev.recentActivity + 1
          }));
          
          setRecentProfiles(prev => [payload.new, ...prev.slice(0, 9)]);
        } else if (payload.eventType === 'UPDATE') {
          setRecentProfiles(prev => 
            prev.map(profile => 
              profile.id === payload.new.id ? payload.new : profile
            )
          );
        } else if (payload.eventType === 'DELETE') {
          setStats(prev => ({
            ...prev,
            totalUsers: Math.max(0, prev.totalUsers - 1)
          }));
          
          setRecentProfiles(prev => 
            prev.filter(profile => profile.id !== payload.old.id)
          );
        }
      })
      .subscribe((status) => {
        console.log('Profile subscription status:', status);
        setRealtimeStatus(status);
      });

    // Subscribe to user presence
    const presenceChannel = supabase
      .channel('online_users')
      .on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        console.log('Presence sync:', state);
        
        const users = new Set();
        Object.values(state).forEach(presences => {
          presences.forEach(presence => {
            if (presence.user_id) users.add(presence.user_id);
          });
        });
        
        setOnlineUsers(users);
        setStats(prev => ({
          ...prev,
          onlineUsers: users.size
        }));
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        console.log('User joined:', key, newPresences);
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        console.log('User left:', key, leftPresences);
      })
      .subscribe(async (status) => {
        console.log('Presence subscription status:', status);
        if (status === 'SUBSCRIBED') {
          // Track current user's presence
          await presenceChannel.track({
            user_id: user.id,
            online_at: new Date().toISOString(),
            username: profile?.username || profile?.full_name || 'Anonymous'
          });
        }
      });

    // Cleanup function
    return () => {
      console.log('Cleaning up realtime subscriptions');
      profileChannel.unsubscribe();
      presenceChannel.unsubscribe();
    };
  }, [user?.id, profile?.username, profile?.full_name]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    const cleanup = setupRealtimeSubscriptions();
    return cleanup;
  }, [setupRealtimeSubscriptions]);

  const formatTimeAgo = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    
    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
    return `${Math.floor(diffInSeconds / 86400)}d ago`;
  };

  const getStatusIcon = () => {
    switch (realtimeStatus) {
      case 'SUBSCRIBED':
        return <Wifi className="h-4 w-4 text-green-500" />;
      case 'CHANNEL_ERROR':
      case 'TIMED_OUT':
        return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'CONNECTING':
        return <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>;
      default:
        return <WifiOff className="h-4 w-4 text-gray-400" />;
    }
  };

  const getStatusText = () => {
    switch (realtimeStatus) {
      case 'SUBSCRIBED':
        return 'Connected';
      case 'CHANNEL_ERROR':
        return 'Connection Error';
      case 'TIMED_OUT':
        return 'Connection Timeout';
      case 'CONNECTING':
        return 'Connecting...';
      default:
        return 'Disconnected';
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Welcome back, {profile?.full_name || 'User'}!
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Here's what's happening with your account today.
          </p>
        </div>
        
        {/* Real-time status indicator */}
        <div className="flex items-center space-x-2 px-3 py-1 rounded-full bg-gray-100 dark:bg-gray-800">
          {getStatusIcon()}
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
            {getStatusText()}
          </span>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Users className="h-6 w-6 text-gray-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Total Users
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.totalUsers}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Activity className="h-6 w-6 text-green-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Online Now
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.onlineUsers}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <TrendingUp className="h-6 w-6 text-blue-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Recent Activity
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {stats.recentActivity}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 overflow-hidden shadow rounded-lg">
          <div className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <Clock className="h-6 w-6 text-purple-400" />
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">
                    Last Login
                  </dt>
                  <dd className="text-lg font-medium text-gray-900 dark:text-white">
                    {user?.last_sign_in_at ? formatTimeAgo(user.last_sign_in_at) : 'Now'}
                  </dd>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white">
            Recent Profile Updates
          </h3>
          <div className="mt-5">
            {recentProfiles.length > 0 ? (
              <div className="flow-root">
                <ul className="-my-5 divide-y divide-gray-200 dark:divide-gray-700">
                  {recentProfiles.map((profile) => (
                    <li key={profile.id} className="py-4">
                      <div className="flex items-center space-x-4">
                        <div className="flex-shrink-0">
                          <div className="h-8 w-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                            {profile.avatar_url ? (
                              <img
                                className="h-8 w-8 rounded-full object-cover"
                                src={profile.avatar_url}
                                alt={profile.full_name}
                              />
                            ) : (
                              <span className="text-sm font-medium text-blue-600 dark:text-blue-400">
                                {profile.full_name?.charAt(0) || 'U'}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                            {profile.full_name || 'Unknown User'}
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                            {profile.username && `@${profile.username}`}
                          </p>
                        </div>
                        <div className="flex items-center space-x-2">
                          {onlineUsers.has(profile.id) && (
                            <div className="flex items-center">
                              <div className="h-2 w-2 bg-green-400 rounded-full"></div>
                              <span className="ml-1 text-xs text-green-600 dark:text-green-400">
                                Online
                              </span>
                            </div>
                          )}
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            {formatTimeAgo(profile.updated_at)}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                No recent activity to display.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Real-time Features Demo */}
      <div className="bg-white dark:bg-gray-800 shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h3 className="text-lg leading-6 font-medium text-gray-900 dark:text-white">
            Real-time Features
          </h3>
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="flex items-center space-x-3">
                <CheckCircle className="h-5 w-5 text-green-500" />
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Live User Count Updates
                </span>
              </div>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {realtimeStatus === 'SUBSCRIBED' ? 'Active' : 'Inactive'}
              </span>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="flex items-center space-x-3">
                <CheckCircle className="h-5 w-5 text-green-500" />
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Profile Change Broadcasting
                </span>
              </div>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {realtimeStatus === 'SUBSCRIBED' ? 'Active' : 'Inactive'}
              </span>
            </div>
            
            <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
              <div className="flex items-center space-x-3">
                <CheckCircle className="h-5 w-5 text-green-500" />
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  Online Presence Tracking
                </span>
              </div>
              <span className="text-sm text-gray-500 dark:text-gray-400">
                {realtimeStatus === 'SUBSCRIBED' ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;