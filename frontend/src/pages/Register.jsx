import React, { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function Register() {
  const [name, setName] = useState('');
  const [type, setType] = useState('estate');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await axios.post(`${API_URL}/auth/register`, { 
        name, type, admin_email: email, admin_phone: phone, password 
      });
      // The register endpoint returns a token just like login
      login(res.data.user, res.data.token);
      navigate('/dashboard');
    } catch (error) {
      alert(error.response?.data?.error || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl w-full max-w-md border border-gray-100">
        <div className="text-center mb-8">
          <div className="mx-auto mb-4 flex justify-center">
            <Link to="/">
              <img src="/logo.png" alt="Nevara" className="h-16 w-auto rounded-xl shadow-sm" />
            </Link>
          </div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Collector Sign Up</h1>
          <p className="text-sm text-gray-500 mt-2">Create a Nevara account to manage collections.</p>
        </div>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-gray-700 text-sm font-semibold mb-1">Institution Name</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 text-gray-900 focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all"
              placeholder="e.g. Lakeview Gardens"
              required 
            />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-semibold mb-1">Type</label>
            <select 
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 text-gray-900 focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all"
            >
              <option value="estate">Estate</option>
              <option value="school">School</option>
              <option value="association">Association</option>
              <option value="cooperative">Cooperative</option>
            </select>
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-semibold mb-1">Admin Email</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 text-gray-900 focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all"
              placeholder="admin@example.com"
              required 
            />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-semibold mb-1">Admin Phone</label>
            <input 
              type="tel" 
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 text-gray-900 focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all"
              placeholder="+234..."
              required 
            />
          </div>
          <div className="pb-2">
            <label className="block text-gray-700 text-sm font-semibold mb-1">Password</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 text-gray-900 focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all"
              placeholder="••••••••"
              required 
            />
          </div>
          
          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white font-bold py-3 px-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 transition-all shadow-md"
          >
            {loading ? 'Creating Account...' : 'Sign Up'}
          </button>
        </form>
        
        <p className="mt-6 text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-sky-600 hover:text-sky-500 transition-colors">
            Log in
          </Link>
        </p>
        <p className="mt-2 text-center text-sm text-gray-400">
          Are you a member?{' '}
          <Link to="/member/register" className="text-sky-600 hover:underline">Create member account</Link>
        </p>
      </div>
    </div>
  );
}
