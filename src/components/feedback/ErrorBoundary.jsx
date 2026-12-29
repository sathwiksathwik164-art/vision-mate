import React, { Component } from 'react';
import { FiAlertTriangle, FiRefreshCw } from 'react-icons/fi';
import PrimaryButton from '../ui/PrimaryButton';

/**
 * Production React Error Boundary
 * Catches unhandled UI render errors gracefully without showing a blank white screen.
 */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[VisionMate ErrorBoundary Caught UI Exception]:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center p-6 text-center">
          <div className="max-w-md w-full glass-panel p-8 rounded-3xl border border-danger-500/30 shadow-glass space-y-4">
            <div className="w-16 h-16 rounded-full bg-danger-500/20 text-danger-400 flex items-center justify-center mx-auto text-3xl font-bold border border-danger-500/30">
              <FiAlertTriangle />
            </div>

            <div>
              <h2 className="text-xl font-extrabold text-white">Application Recovered</h2>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                VisionMate AI encountered a temporary display issue. The application has preserved your safety settings and session state.
              </p>
            </div>

            <PrimaryButton onClick={this.handleReload} icon={FiRefreshCw} className="w-full">
              Reload VisionMate AI
            </PrimaryButton>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
