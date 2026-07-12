import React from 'react';
import { Link } from 'react-router-dom';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white font-sans text-gray-900 selection:bg-sky-100 selection:text-sky-900">
      {/* Navigation */}
      <nav className="fixed w-full bg-white/80 backdrop-blur-md z-50 border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-20">
            <div className="flex-shrink-0 flex items-center gap-2">
              <Link to="/">
                <img src="/logo.png" alt="Nevara" className="h-10 w-auto rounded-lg" />
              </Link>
            </div>
            <div className="flex items-center space-x-4">
              <Link to="/member/login" className="text-gray-600 hover:text-sky-600 font-medium px-3 py-2 transition-colors">
                Member login
              </Link>
              <Link to="/login" className="text-gray-600 hover:text-sky-600 font-medium px-3 py-2 transition-colors">
                Collector login
              </Link>
              <Link to="/register" className="bg-sky-600 hover:bg-sky-700 text-white font-medium px-5 py-2.5 rounded-full transition-all shadow-sm hover:shadow-md transform hover:-translate-y-0.5">
                Get started
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="relative pt-32 pb-20 sm:pt-40 sm:pb-24 overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-sky-50 via-white to-white"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            {/* Left Content */}
            <div className="text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sky-50 text-sky-700 font-medium text-sm mb-8 border border-sky-100 animate-fade-in-up">
                <span className="flex h-2 w-2 rounded-full bg-sky-500 animate-pulse"></span>
                Powered by ALATPay
              </div>
              <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-gray-900 mb-6 leading-tight animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
                Smart payment collection <br className="hidden sm:block" />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-600 to-cyan-500">
                  for modern communities.
                </span>
              </h1>
              <p className="text-lg text-gray-500 mb-8 animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
                Nevara is a secure payment collection platform that helps estates, schools, associations, and clubs automatically send customized payment links to members. Enable members to make payments securely from the comfort of their homes, while your dashboard updates in real-time. No manual screenshot validation needed.
              </p>
              <div className="flex flex-wrap gap-4 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
                <Link to="/register" className="bg-sky-600 hover:bg-sky-700 text-white font-semibold px-8 py-4 rounded-full transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-1">
                  Start collecting now
                </Link>
                <Link to="/member/login" className="bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 font-semibold px-8 py-4 rounded-full transition-all shadow-md">
                  Pay a collection
                </Link>
              </div>
            </div>

            {/* Right Image */}
            <div className="relative animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
              <div className="relative mx-auto max-w-md lg:max-w-none">
                <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-sky-600 to-cyan-500 opacity-20 blur-lg"></div>
                <div className="relative bg-white p-2 rounded-2xl shadow-2xl border border-gray-100">
                  <img 
                    src="/nevara-hero.jpg" 
                    alt="Nevara payment from home" 
                    className="w-full h-auto rounded-xl object-cover shadow-inner"
                  />
                  {/* Floating Badge */}
                  <div className="absolute -bottom-6 -left-6 bg-white p-4 rounded-xl shadow-xl border border-gray-100 flex items-center gap-3">
                    <div className="w-10 h-10 bg-sky-100 rounded-full flex items-center justify-center">
                      <svg className="w-6 h-6 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"></path>
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 font-medium">Convenience</p>
                      <p className="text-sm font-bold text-gray-800">Make payments from the comfort of your home</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Feature Showcase */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-gray-900 rounded-3xl shadow-2xl overflow-hidden transform transition-all hover:scale-[1.02] duration-500">
          <div className="border-b border-gray-800 bg-gray-900 px-4 py-3 flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
            <div className="w-3 h-3 rounded-full bg-sky-500"></div>
          </div>
          <div className="p-8 sm:p-12 text-center bg-gradient-to-br from-gray-800 to-gray-900">
            <div className="inline-block p-4 rounded-2xl bg-white/5 backdrop-blur-sm border border-white/10 mb-6">
              <div className="text-4xl font-mono text-sky-400 font-bold tracking-widest">Pay Now</div>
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
