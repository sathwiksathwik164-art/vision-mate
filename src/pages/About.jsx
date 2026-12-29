import React from 'react';
import { FiEye, FiCheckCircle, FiShield, FiHeart, FiGlobe, FiMail } from 'react-icons/fi';
import PageContainer from '../layout/PageContainer';
import PageTitle from '../components/ui/PageTitle';
import SectionCard from '../components/ui/SectionCard';
import Divider from '../components/ui/Divider';
import { APP_CONFIG } from '../constants/appConfig';

export const About = () => {
  return (
    <PageContainer ariaLabel="About VisionMate AI Application Info Page">
      <PageTitle
        title="About VisionMate AI"
        subtitle={APP_CONFIG.tagline}
      />

      {/* Brand Hero Card */}
      <div className="glass-panel p-6 rounded-3xl mb-6 text-center flex flex-col items-center bg-gradient-to-b from-primary-500/10 via-surface to-accent-500/10 border border-primary-500/20">
        <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-primary-600 via-primary-500 to-accent-400 p-0.5 shadow-glow mb-4">
          <div className="w-full h-full bg-dark/40 backdrop-blur-md rounded-[22px] flex items-center justify-center text-white">
            <FiEye className="text-4xl text-white" />
          </div>
        </div>
        <h2 className="text-2xl font-extrabold text-gray-900 dark:text-white">
          {APP_CONFIG.name}
        </h2>
        <span className="text-xs font-bold px-3 py-1 rounded-full bg-primary-500/10 text-primary-500 mt-1 mb-3 border border-primary-500/20">
          Version {APP_CONFIG.version}
        </span>
        <p className="text-sm md:text-base text-gray-600 dark:text-gray-300 max-w-md leading-relaxed">
          Designed from the ground up to empower visually impaired individuals with intelligent, real-time spatial vision awareness and document reading.
        </p>
      </div>

      {/* Architecture Principles */}
      <SectionCard title="Accessibility Design Principles">
        <ul className="space-y-3">
          <li className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-200">
            <FiCheckCircle className="text-xl text-success-500 mt-0.5 flex-shrink-0" />
            <span><strong>Voice & Touch First:</strong> Minimum 48px touch targets and full screen-reader live region support.</span>
          </li>
          <li className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-200">
            <FiCheckCircle className="text-xl text-success-500 mt-0.5 flex-shrink-0" />
            <span><strong>High Contrast Palette:</strong> Modern accessible contrast ratios adhering to WCAG 2.1 AAA standards.</span>
          </li>
          <li className="flex items-start gap-3 text-sm text-gray-700 dark:text-gray-200">
            <FiCheckCircle className="text-xl text-success-500 mt-0.5 flex-shrink-0" />
            <span><strong>Zero Frustration UX:</strong> Responsive micro-interactions without cluttered or nested menus.</span>
          </li>
        </ul>
      </SectionCard>

      <Divider label="Support & Information" />

      {/* Contact Card */}
      <SectionCard title="Contact & Feedback">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h4 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <FiMail className="text-primary-500" /> Support Team
            </h4>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              {APP_CONFIG.supportEmail}
            </p>
          </div>
          <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300">
            Phase 1 Scalable Foundation Ready
          </span>
        </div>
      </SectionCard>
    </PageContainer>
  );
};

export default About;
