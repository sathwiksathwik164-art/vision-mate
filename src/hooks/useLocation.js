import { useState, useCallback } from 'react';
import { locationService } from '../services/locationService';

/**
 * Custom hook for HTML5 Geolocation & Reverse Geocoding
 */
export const useLocation = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [location, setLocation] = useState(null);
  const [placeName, setPlaceName] = useState('');

  const requestLocation = useCallback(async () => {
    setLoading(true);
    setError(null);
    setPermissionDenied(false);

    try {
      const coords = await locationService.getCurrentLocation();
      setLocation(coords);

      // Attempt Reverse Geocoding into human-readable location
      const resolvedName = await locationService.getReverseGeocode(coords.latitude, coords.longitude);
      if (resolvedName) {
        setPlaceName(resolvedName);
      } else {
        setPlaceName('');
      }

      return coords;
    } catch (err) {
      console.warn('[Location Error]:', err.message);
      setError(err.message);
      if (err.message.includes('permission denied')) {
        setPermissionDenied(true);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    loading,
    error,
    permissionDenied,
    location,
    placeName,
    requestLocation,
  };
};

export default useLocation;
