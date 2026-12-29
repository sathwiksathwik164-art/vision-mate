import { useState, useEffect } from 'react';

/**
 * Custom hook to monitor hardware device status (Camera, Microphone, Online Network, Battery, Permissions)
 */
export const useDeviceStatus = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [hasCamera, setHasCamera] = useState(true);
  const [hasMicrophone, setHasMicrophone] = useState(true);
  const [batteryLevel, setBatteryLevel] = useState(null);
  const [isCharging, setIsCharging] = useState(false);
  const [cameraPermission, setCameraPermission] = useState('prompt');
  const [micPermission, setMicPermission] = useState('prompt');
  const [locationPermission, setLocationPermission] = useState('prompt');

  // Monitor Online/Offline Status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Monitor Media Devices Hardware (Camera & Mic)
  useEffect(() => {
    const checkDevices = async () => {
      if ('mediaDevices' in navigator && navigator.mediaDevices.enumerateDevices) {
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInput = devices.some((d) => d.kind === 'videoinput');
          const audioInput = devices.some((d) => d.kind === 'audioinput');
          setHasCamera(videoInput);
          setHasMicrophone(audioInput);
        } catch (e) {
          console.warn('Enumerate devices warning:', e);
        }
      }
    };

    checkDevices();
    if ('mediaDevices' in navigator && navigator.mediaDevices.addEventListener) {
      navigator.mediaDevices.addEventListener('devicechange', checkDevices);
    }
  }, []);

  // Monitor Battery Status API if supported
  useEffect(() => {
    if ('getBattery' in navigator) {
      navigator.getBattery().then((battery) => {
        setBatteryLevel(Math.round(battery.level * 100));
        setIsCharging(battery.charging);

        battery.onlevelchange = () => setBatteryLevel(Math.round(battery.level * 100));
        battery.onchargingchange = () => setIsCharging(battery.charging);
      }).catch(() => {});
    }
  }, []);

  // Monitor Permissions API status
  useEffect(() => {
    if ('permissions' in navigator && navigator.permissions.query) {
      navigator.permissions.query({ name: 'camera' }).then((status) => {
        setCameraPermission(status.state);
        status.onchange = () => setCameraPermission(status.state);
      }).catch(() => {});

      navigator.permissions.query({ name: 'microphone' }).then((status) => {
        setMicPermission(status.state);
        status.onchange = () => setMicPermission(status.state);
      }).catch(() => {});

      navigator.permissions.query({ name: 'geolocation' }).then((status) => {
        setLocationPermission(status.state);
        status.onchange = () => setLocationPermission(status.state);
      }).catch(() => {});
    }
  }, []);

  return {
    isOnline,
    hasCamera,
    hasMicrophone,
    batteryLevel,
    isCharging,
    permissions: {
      camera: cameraPermission,
      microphone: micPermission,
      location: locationPermission,
    },
  };
};

export default useDeviceStatus;
