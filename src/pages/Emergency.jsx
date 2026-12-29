import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { FiShield, FiPhoneCall, FiMapPin, FiAlertOctagon, FiCheckCircle, FiVolume2, FiRadio, FiBatteryCharging, FiLock, FiRefreshCw, FiAlertCircle, FiClock, FiCalendar, FiUser, FiPhone, FiMail, FiHeart, FiExternalLink, FiSliders } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import PageContainer from '../layout/PageContainer';
import PageTitle from '../components/ui/PageTitle';
import PrimaryButton from '../components/ui/PrimaryButton';
import SecondaryButton from '../components/ui/SecondaryButton';
import SectionCard from '../components/ui/SectionCard';
import useLocation from '../hooks/useLocation';
import { useVoiceAnnouncement } from '../hooks/useVoiceAnnouncement';
import { useToast } from '../hooks/useToast';
import { ROUTES } from '../constants/routes';

export const Emergency = () => {
  const navigate = useNavigate();
  const { speak } = useVoiceAnnouncement();
  const { addToast } = useToast();
  const { loading: locationLoading, error: locationError, permissionDenied, location, placeName, requestLocation } = useLocation();

  const [sosSent, setSosSent] = useState(false);
  const [currentDateTime, setCurrentDateTime] = useState(new Date());
  const [caregiver, setCaregiver] = useState(null);

  // Live updating clock timer
  useEffect(() => {
    const timer = setInterval(() => setCurrentDateTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Request location & load caregiver settings on mount
  useEffect(() => {
    requestLocation();
    try {
      const saved = localStorage.getItem('visionmate_caregiver_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.name || parsed.phone || parsed.email) {
          setCaregiver(parsed);
        }
      }
    } catch (e) {
      console.warn('Failed to load caregiver settings in Emergency:', e);
    }
  }, [requestLocation]);

  const formattedDate = currentDateTime.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const formattedTime = currentDateTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const handleRequestLocation = async () => {
    speak('Requesting device GPS location...', 'assertive');
    const coords = await requestLocation();
    if (coords) {
      speak(`Location detected. ${placeName || 'GPS coordinates acquired'}. Accuracy within ${Math.round(coords.accuracy)} meters.`);
      addToast('GPS location acquired', 'success');
    } else {
      speak('Location permission is required for emergency assistance. Please allow location access.');
    }
  };

  const handleTriggerSOS = () => {
    setSosSent(true);
    const locText = placeName ? `at ${placeName}` : location ? `at GPS coordinates ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}` : '';
    const caregiverText = caregiver?.name ? `for caregiver ${caregiver.name}` : '';
    
    speak(`Emergency alert prepared ${locText} ${caregiverText}. Use the action buttons below to call or email your caregiver.`, 'assertive');
    addToast('Emergency SOS payload prepared with location', 'danger', 7000);
  };

  const handleCallCaregiver = () => {
    if (!caregiver?.phone) {
      speak('Caregiver phone number is not configured in Settings.');
      addToast('Caregiver phone number not configured', 'warning');
      return;
    }
    speak(`Opening phone dialer to call caregiver ${caregiver.name}...`, 'assertive');
    addToast(`Opening dialer for ${caregiver.phone}`, 'info');
    window.location.href = `tel:${caregiver.phone}`;
  };

  const handleEmailCaregiver = () => {
    if (!caregiver?.email) {
      speak('Caregiver email address is not configured in Settings.');
      addToast('Caregiver email not configured', 'warning');
      return;
    }
    speak(`Opening email client for caregiver ${caregiver.name}...`, 'assertive');
    addToast(`Opening email application for ${caregiver.email}`, 'info');
    const subject = encodeURIComponent('EMERGENCY SOS ALERT - VisionMate Assistance Needed');
    const body = encodeURIComponent(
      `EMERGENCY ALERT\n\nDate: ${formattedDate}\nTime: ${formattedTime}\nLocation: ${placeName || 'GPS Coordinates'}\nCoordinates: ${location ? `${location.latitude}, ${location.longitude}` : 'N/A'}\n\nPlease check on me immediately.`
    );
    window.location.href = `mailto:${caregiver.email}?subject=${subject}&body=${body}`;
  };

  return (
    <PageContainer ariaLabel="Emergency SOS Assistance Screen">
      <PageTitle
        title="SOS Emergency Assistance"
        subtitle="Real-time GPS emergency beacon and direct caregiver alert"
      />

      {/* Main Large Red SOS Trigger Box */}
      <div className="glass-panel p-6 sm:p-8 rounded-3xl mb-8 border-2 border-danger-500 bg-gradient-to-b from-danger-500/25 via-surface to-transparent dark:via-dark text-center flex flex-col items-center shadow-[0_0_35px_rgba(239,68,68,0.25)]">
        <motion.div
          animate={sosSent ? { scale: [1, 1.15, 1] } : {}}
          transition={{ duration: 0.9, repeat: Infinity }}
          className="p-6 rounded-full bg-danger-500 text-white mb-4 shadow-[0_0_50px_rgba(239,68,68,0.6)]"
        >
          <FiAlertOctagon className="text-6xl" />
        </motion.div>

        <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white mb-2 tracking-tight">
          {sosSent ? 'Emergency Alert Prepared' : 'Need Emergency Assistance?'}
        </h2>

        <p className="text-base text-gray-600 dark:text-gray-200 max-w-md mb-6 leading-relaxed font-medium">
          {sosSent
            ? `Emergency payload ready with your live location (${placeName || 'GPS Location'}). Use the Call or Email Caregiver actions below.`
            : 'Pressing the button below prepares an emergency alert using your current location and caregiver details.'}
        </p>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.97 }}
          onClick={handleTriggerSOS}
          disabled={sosSent}
          className={`w-full max-w-md py-5 rounded-2xl font-black text-xl text-white shadow-xl transition-all duration-300 min-h-[64px] ${
            sosSent
              ? 'bg-emerald-600 shadow-emerald-500/50 cursor-default'
              : 'bg-danger-500 hover:bg-danger-600 active:bg-danger-700 shadow-danger-500/50 animate-pulse'
          }`}
          aria-label="Broadcast Emergency SOS Signal"
        >
          {sosSent ? '✓ EMERGENCY ALERT PREPARED' : 'PRESS FOR EMERGENCY SOS'}
        </motion.button>
      </div>

      {/* GPS Location & Live Status Panel */}
      <SectionCard title="Live Location & Emergency Status" subtitle="Real-time Geolocation Data">
        <div className="glass-card p-5 sm:p-6 rounded-3xl space-y-4">
          
          {/* Live Date & Time Display */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-gray-200 dark:border-gray-800">
            <div className="flex items-center gap-2 text-sm font-bold text-gray-700 dark:text-gray-300">
              <FiCalendar className="text-primary-500 text-lg" />
              <span>{formattedDate}</span>
            </div>
            <div className="flex items-center gap-2 text-sm font-extrabold text-gray-900 dark:text-white bg-primary-500/10 px-3 py-1 rounded-xl border border-primary-500/20">
              <FiClock className="text-accent-500 text-lg" />
              <span>{formattedTime}</span>
            </div>
          </div>

          {/* HUMAN-READABLE LOCATION DISPLAY (PRIMARY) */}
          <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/80 border border-gray-200 dark:border-gray-700 space-y-2">
            <span className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider block">
              Detected Location:
            </span>

            {locationLoading ? (
              <div className="flex items-center gap-2 text-accent-500 text-sm font-bold animate-pulse">
                <FiRefreshCw className="animate-spin text-lg" />
                <span>Acquiring device GPS position...</span>
              </div>
            ) : placeName ? (
              <div>
                <p className="text-lg font-extrabold text-gray-900 dark:text-white flex items-start gap-2">
                  <FiMapPin className="text-danger-500 text-xl flex-shrink-0 mt-1" />
                  <span>{placeName}</span>
                </p>
                <p className="text-xs font-mono text-gray-500 dark:text-gray-400 mt-1">
                  GPS Coordinates: {location?.latitude.toFixed(4)}° N, {location?.longitude.toFixed(4)}° W
                </p>
              </div>
            ) : location ? (
              <div>
                <p className="text-base font-extrabold text-emerald-500 flex items-center gap-2">
                  <FiMapPin className="text-danger-500 text-xl" />
                  <span>Coordinates Available</span>
                </p>
                <p className="text-xs font-mono text-gray-700 dark:text-gray-300 mt-1">
                  {location.latitude.toFixed(4)}° N, {location.longitude.toFixed(4)}° W
                </p>
                <p className="text-xs text-gray-400 italic">Current location detected, but the place name could not be determined.</p>
              </div>
            ) : (
              <div className="text-sm text-gray-500 dark:text-gray-400">
                {permissionDenied
                  ? 'Location permission is required for emergency assistance. Allow location access and try again.'
                  : 'Unable to determine your current location.'}
              </div>
            )}

            {/* Accuracy Badge */}
            {location && (
              <div className="pt-2 flex items-center justify-between border-t border-gray-200/60 dark:border-gray-700/60">
                <span className="text-xs font-bold text-gray-600 dark:text-gray-400 flex items-center gap-1.5">
                  <FiRadio className="text-accent-500" /> Signal Accuracy:
                </span>
                <span className="text-xs font-extrabold text-emerald-500 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                  Within {Math.round(location.accuracy)} meters
                </span>
              </div>
            )}
          </div>

          {/* Permission Denied Error Card */}
          {permissionDenied && (
            <div className="p-4 rounded-2xl bg-danger-500/10 border border-danger-500/30 text-xs font-bold text-danger-500 space-y-2">
              <div className="flex items-center gap-2">
                <FiAlertCircle className="text-xl flex-shrink-0" />
                <span>Location permission is required for emergency assistance. Please grant permission in browser settings.</span>
              </div>
              <PrimaryButton onClick={handleRequestLocation} icon={FiRefreshCw} size="sm" className="mt-2">
                Try Again
              </PrimaryButton>
            </div>
          )}

          {/* Action Trigger Retry */}
          {!location && !locationLoading && !permissionDenied && (
            <div className="pt-2">
              <PrimaryButton onClick={handleRequestLocation} icon={FiRefreshCw} className="w-full">
                Try Again
              </PrimaryButton>
            </div>
          )}
        </div>
      </SectionCard>

      {/* PRIMARY CAREGIVER SECTION */}
      <SectionCard title="Primary Caregiver" subtitle="Emergency Contact Information">
        {caregiver && (caregiver.name || caregiver.phone || caregiver.email) ? (
          <div className="glass-card p-5 sm:p-6 rounded-3xl space-y-5">
            <div className="flex items-center gap-4 pb-4 border-b border-gray-200 dark:border-gray-800">
              <div className="w-14 h-14 rounded-full bg-primary-500/10 text-primary-500 border border-primary-500/20 flex items-center justify-center text-2xl font-bold">
                <FiUser />
              </div>
              <div>
                <h3 className="text-xl font-black text-gray-900 dark:text-white">
                  {caregiver.name || 'Primary Caregiver'}
                </h3>
                <span className="text-xs font-bold text-accent-500 bg-accent-500/10 px-2.5 py-0.5 rounded-full border border-accent-500/20">
                  {caregiver.relationship || 'Emergency Contact'}
                </span>
              </div>
            </div>

            {/* Contact Information Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm font-semibold">
              <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700">
                <span className="text-xs font-bold text-gray-400 block mb-0.5 flex items-center gap-1">
                  <FiPhone /> Phone Number:
                </span>
                <span className="text-gray-900 dark:text-white font-mono font-bold">
                  {caregiver.phone || 'Phone number not configured.'}
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700">
                <span className="text-xs font-bold text-gray-400 block mb-0.5 flex items-center gap-1">
                  <FiMail /> Email Address:
                </span>
                <span className="text-gray-900 dark:text-white font-mono font-bold truncate block">
                  {caregiver.email || 'Email address not configured.'}
                </span>
              </div>
            </div>

            {/* Emergency Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
              <PrimaryButton
                onClick={handleCallCaregiver}
                icon={FiPhoneCall}
                className="w-full sm:w-1/2 min-h-[52px]"
                disabled={!caregiver.phone}
              >
                Call Caregiver
              </PrimaryButton>

              <SecondaryButton
                onClick={handleEmailCaregiver}
                icon={FiMail}
                className="w-full sm:w-1/2 min-h-[52px]"
                disabled={!caregiver.email}
              >
                Email Caregiver
              </SecondaryButton>
            </div>
          </div>
        ) : (
          /* Empty State if no caregiver configured */
          <div className="glass-card p-6 sm:p-8 rounded-3xl text-center space-y-4 border border-dashed border-gray-300 dark:border-gray-700">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-500 flex items-center justify-center mx-auto text-2xl font-bold border border-amber-500/20">
              <FiUser />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">
                No primary caregiver has been configured yet
              </h3>
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1 max-w-md mx-auto leading-relaxed">
                Add a trusted emergency contact in Settings so VisionMate can provide quick dial and email access during an emergency.
              </p>
            </div>
            <PrimaryButton
              onClick={() => navigate(ROUTES.SETTINGS)}
              icon={FiSliders}
              className="w-full sm:w-auto mx-auto"
            >
              Open Settings
            </PrimaryButton>
          </div>
        )}
      </SectionCard>
    </PageContainer>
  );
};

export default Emergency;
