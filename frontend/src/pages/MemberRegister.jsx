import React, { useState } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function MemberRegister() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [unitNumber, setUnitNumber] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await axios.post(`${API_URL}/auth/member/register`, {
        name,
        email,
        phone,
        unit_number: unitNumber,
        password,
      });
      login(res.data.user, res.data.token);
      navigate('/member/dashboard');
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
          <h1 className="text-3xl font-extrabold text-gray-900">Member Sign Up</h1>
          <p className="text-sm text-gray-500 mt-2">Create your account to view and pay collections.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-gray-700 text-sm font-semibold mb-1">Full Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-sky-500" required />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-semibold mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-sky-500" required />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-semibold mb-1">Phone</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-sky-500" placeholder="+234..." />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-semibold mb-1">Unit / Apartment (optional)</label>
            <input type="text" value={unitNumber} onChange={(e) => setUnitNumber(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-sky-500" placeholder="Block A, Flat 3" />
          </div>
          <div>
            <label className="block text-gray-700 text-sm font-semibold mb-1">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-4 focus:outline-none focus:ring-2 focus:ring-sky-500" required />
          </div>
          <button type="submit" disabled={loading} className="w-full bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white font-bold py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 transition-all">
            {loading ? 'Creating Account...' : 'Create Member Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link to="/member/login" className="font-semibold text-sky-600 hover:text-sky-500">Log in</Link>
        </p>
        <p className="mt-2 text-center text-sm text-gray-400">
          Are you a collector?{' '}
          <Link to="/register" className="text-sky-600 hover:underline">Sign up as institution</Link>
        </p>
      </div>
    </div>
  );
}
