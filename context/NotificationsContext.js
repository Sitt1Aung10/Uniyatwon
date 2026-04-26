import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import endpoints from '../endpoints/endpoints';

const NotificationsContext = createContext();

export const useNotifications = () => useContext(NotificationsContext);

export const NotificationsProvider = ({ children }) => {
  const [unreadCount, setUnreadCount] = useState(0);

  const parseJsonSafe = (text, fallback = []) => {
    const raw = String(text ?? '').trim();
    if (!raw) return fallback;
    try {
      return JSON.parse(raw);
    } catch (err) {
      console.error('Unread count parse error:', err, 'Raw text:', raw.slice(0, 500));
      return fallback;
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (!token) {
        setUnreadCount(0);
        return;
      }

      const res = await fetch(endpoints.notifications, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const text = await res.text();
      const data = parseJsonSafe(text, []);
      const list = data?.notifications || (Array.isArray(data) ? data : []);
      const unread = list.filter((item) => Number(item?.is_read) === 0).length;
      setUnreadCount(unread);
    } catch (err) {
      console.error('Fetch unread count error:', err);
    }
  };

  const markAsRead = async () => {
    // Assuming API call to mark as read
    // For now, just set to 0
    setUnreadCount(0);
  };

  useEffect(() => {
    fetchUnreadCount();
  }, []);

  return (
    <NotificationsContext.Provider value={{ unreadCount, fetchUnreadCount, markAsRead }}>
      {children}
    </NotificationsContext.Provider>
  );
};
