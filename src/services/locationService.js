/**
 * Geolocation GPS Hardware Service with Reverse Geocoding
 */
export const locationService = {
  /**
   * Get current position coordinates
   */
  getCurrentLocation: (options = { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }) => {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('Geolocation is not supported by your browser or device.'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude,
            heading: position.coords.heading,
            speed: position.coords.speed,
            timestamp: position.timestamp,
          });
        },
        (error) => {
          let errorMsg = 'Failed to acquire location coordinates.';
          if (error.code === error.PERMISSION_DENIED) {
            errorMsg = 'Location permission denied. Please allow location access in browser settings.';
          } else if (error.code === error.POSITION_UNAVAILABLE) {
            errorMsg = 'Location information is currently unavailable.';
          } else if (error.code === error.TIMEOUT) {
            errorMsg = 'Location request timed out.';
          }
          reject(new Error(errorMsg));
        },
        options
      );
    });
  },

  /**
   * Free Public Reverse Geocoding via OpenStreetMap Nominatim
   * Converts latitude/longitude coordinates to human-readable address string
   */
  getReverseGeocode: async (lat, lon) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
        {
          headers: {
            'Accept-Language': 'en-US,en;q=0.9',
          },
        }
      );

      if (!response.ok) return null;

      const data = await response.json();
      if (!data || !data.address) return data.display_name || null;

      const addr = data.address;
      const parts = [];

      const roadOrLocality = addr.road || addr.suburb || addr.neighbourhood || addr.residential;
      const cityOrTown = addr.city || addr.town || addr.village || addr.county || addr.district;
      const state = addr.state;
      const country = addr.country;

      if (roadOrLocality) parts.push(roadOrLocality);
      if (cityOrTown) parts.push(cityOrTown);
      if (state) parts.push(state);
      if (country) parts.push(country);

      return parts.length > 0 ? parts.join(', ') : data.display_name || null;
    } catch (err) {
      console.warn('[Reverse Geocode Notice]: Fallback to coordinates:', err);
      return null;
    }
  },
};
