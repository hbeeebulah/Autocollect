import React from 'react';
import { Link } from 'react-router-dom';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white font-sans text-gray-900 selection:bg-green-100 selection:text-green-900">
      {/* Navigation */}
      <nav className="fixed w-full bg-white/80 backdrop-blur-md z-50 border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <div className="flex-shrink-0 flex items-center gap-2">
              <div className="w-8 h-8 bg-green-600 rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              </div>
              <span className="font-bold text-xl tracking-tight text-gray-900">AutoCollect</span>
            </div>
            <div className="flex items-center space-x-4">
              <Link to="/member/login" className="text-gray-600 hover:text-gray-900 font-medium px-3 py-2 transition-colors">
                Member login
              </Link>
              <Link to="/login" className="text-gray-600 hover:text-gray-900 font-medium px-3 py-2 transition-colors">
                Collector login
              </Link>
              <Link to="/register" className="bg-green-600 hover:bg-green-700 text-white font-medium px-5 py-2.5 rounded-full transition-all shadow-sm hover:shadow-md transform hover:-translate-y-0.5">
                Get started
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="relative pt-32 pb-20 sm:pt-40 sm:pb-24 overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-green-50 via-white to-white"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green-50 text-green-700 font-medium text-sm mb-8 border border-green-100 animate-fade-in-up">
            <span className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
            Powered by ALATPay
          </div>
          <h1 className="text-5xl sm:text-7xl font-extrabold tracking-tight text-gray-900 mb-8 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
            Smart payment collection <br className="hidden sm:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-600 to-emerald-400">
              for modern estates.
            </span>
          </h1>
          <p className="mt-4 text-xl text-gray-500 max-w-2xl mx-auto mb-10 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            Generate ALATPay payment links instantly. Let residents pay securely online. Watch your dashboard update in real-time. No screenshots required.
          </p>
          <div className="flex justify-center gap-4 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
            <Link to="/register" className="bg-gray-900 hover:bg-black text-white font-semibold px-8 py-4 rounded-full transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-1">
              Start collecting now
            </Link>
          </div>
        </div>
      </div>

      {/* Feature Showcase */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-gray-900 rounded-3xl shadow-2xl overflow-hidden transform transition-all hover:scale-[1.02] duration-500">
          <div className="border-b border-gray-800 bg-gray-900 px-4 py-3 flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <div className="w-3 h-3 rounded-full bg-green-500"></div>
          </div>
          <div className="p-8 sm:p-12 text-center bg-gradient-to-br from-gray-800 to-gray-900">
             <div className="inline-block p-4 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 mb-6">
                <div className="text-4xl font-mono text-green-400 font-bold tracking-widest">Pay Now</div>
                <div className="text-sm text-gray-400 mt-2 uppercase tracking-widest font-semibold">ALATPay Payment Link</div>
             </div>
             <h3 className="text-2xl font-bold text-white mb-4">One payment link. Instant collections.</h3>
             <p className="text-gray-400 max-w-lg mx-auto">
               We use ALATPay Payment Links to let each member pay securely online. Money flows in, dashboard updates live.
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}
