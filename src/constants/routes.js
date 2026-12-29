/**
 * Route paths for VisionMate AI navigation
 */
export const ROUTES = {
  SPLASH: '/splash',
  HOME: '/',
  CAMERA: '/camera',
  OCR: '/ocr',
  VOICE: '/voice',
  MEMORY: '/memory', // Smart Memory
  EMERGENCY: '/emergency',
  SETTINGS: '/settings',
  ABOUT: '/about',
};

export const NAVIGATION_ITEMS = [
  {
    id: 'home',
    label: 'Home',
    path: ROUTES.HOME,
    icon: 'FiHome',
  },
  {
    id: 'camera',
    label: 'Camera',
    path: ROUTES.CAMERA,
    icon: 'FiCamera',
  },
  {
    id: 'memory',
    label: 'Smart Memory',
    path: ROUTES.MEMORY,
    icon: 'FiBookmark',
  },
  {
    id: 'settings',
    label: 'Settings',
    path: ROUTES.SETTINGS,
    icon: 'FiSliders',
  },
];
