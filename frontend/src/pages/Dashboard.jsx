import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { Link, useLocation } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const socket = io(API_URL);

export default function Dashboard() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [collections, setCollections] = useState([]);
  const [activeCollectionId, setActiveCollectionId] = useState(location.state?.newCollectionId ?? null);
  const [collectionData, setCollectionData] = useState(null);
  const [memberEmail, setMemberEmail] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [addMessage, setAddMessage] = useState('');

  useEffect(() => {
    fetchCollections();
  }, []);

  useEffect(() => {
    if (activeCollectionId) {
      fetchCollectionDetails(activeCollectionId);
    }
  }, [activeCollectionId]);

  useEffect(() => {
    socket.on('payment:confirmed', (data) => {
      if (activeCollectionId === data.collection_id) {
        setCollectionData(prev => {
          if (!prev) return prev;
          const updatedMembers = prev.members.map(m => 
            m.id === data.member_id ? { ...m, status: 'paid', amount: data.amount } : m
          );
          return { ...prev, members: updatedMembers };
        });
        fetchCollections(); // Update totals in sidebar
      }
    });
    return () => socket.off('payment:confirmed');
  }, [activeCollectionId]);

  const fetchCollections = async () => {
    try {
      const res = await axios.get(`${API_URL}/collections`);
      setCollections(res.data);
      if (res.data.length > 0 && !activeCollectionId) {
        setActiveCollectionId(res.data[0].id);
      }
    } catch (error) {
      console.error('Error fetching collections:', error);
    }
  };

  const fetchCollectionDetails = async (id) => {
    try {
      const res = await axios.get(`${API_URL}/collections/${id}`);
      setCollectionData(res.data);
    } catch (error) {
      console.error('Error fetching collection details:', error);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!memberEmail.trim() || !activeCollectionId) return;
    setAddingMember(true);
    setAddMessage('');
    try {
      const res = await axios.post(`${API_URL}/collections/${activeCollectionId}/members`, {
        emails: [memberEmail.trim()],
      });
      const { added, skipped } = res.data;
      if (added.length > 0) {
        setAddMessage(`Added ${added[0].name} (${added[0].email}) to this collection.`);
        setMemberEmail('');
        fetchCollectionDetails(activeCollectionId);
      } else if (skipped.length > 0) {
        setAddMessage(skipped[0].reason);
      }
    } catch (error) {
      setAddMessage(error.response?.data?.error || 'Failed to add member.');
    } finally {
      setAddingMember(false);
    }
  };

  const totalCollected = collectionData?.members?.filter(m => m.status === 'paid').reduce((sum, m) => sum + parseFloat(m.amount), 0) || 0;
  const targetAmount = collectionData?.members?.length * parseFloat(collectionData?.amount_per_member || 0) || 0;
  const progressPercent = targetAmount > 0 ? (totalCollected / targetAmount) * 100 : 0;

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* Sidebar */}
      <div className="w-64 bg-white border-r flex flex-col">
        <div className="p-6 border-b">
          <h2 className="text-xl font-bold text-green-700">{user?.name}</h2>
          <p className="text-sm text-gray-500">{user?.type}</p>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <Link to="/create-collection" className="block w-full text-center bg-green-600 hover:bg-green-700 text-white py-2 rounded mb-4">
            + New Collection
          </Link>
          <div className="text-sm font-semibold text-gray-400 mb-2">ACTIVE COLLECTIONS</div>
          {collections.map(c => (
            <button 
              key={c.id} 
              onClick={() => setActiveCollectionId(c.id)}
              className={`w-full text-left px-3 py-2 rounded ${activeCollectionId === c.id ? 'bg-green-50 text-green-700 font-medium' : 'hover:bg-gray-100 text-gray-700'}`}
            >
              {c.title}
            </button>
          ))}
          <div className="mt-8 text-sm font-semibold text-gray-400 mb-2">QUICK LINKS</div>
          <Link to="/history" className="block w-full text-left px-3 py-2 rounded hover:bg-gray-100 text-gray-700">Collection History</Link>
        </div>
        <div className="p-4 border-t">
          <button onClick={logout} className="text-red-500 hover:text-red-700 w-full text-left px-3 py-2">Log out</button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto">
        {collectionData ? (
          <div className="p-8">
            <div className="flex justify-between items-end mb-8">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">{collectionData.title}</h1>
                <p className="text-gray-500 mt-1">Due: {new Date(collectionData.due_date).toLocaleDateString()}</p>
                <div className="mt-2 text-sm text-gray-500">
                  Members pay via bank transfer (ALATPay virtual account)
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-500 mb-1">Total Collected</div>
                <div className="text-3xl font-bold text-green-600">₦{totalCollected.toLocaleString()}</div>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="bg-white p-6 rounded-lg shadow-sm border mb-8">
              <div className="flex justify-between text-sm mb-2 font-medium">
                <span className="text-gray-700">Collection Progress</span>
                <span className="text-gray-700">{progressPercent.toFixed(1)}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2.5">
                <div className="bg-green-600 h-2.5 rounded-full transition-all duration-1000 ease-in-out" style={{ width: `${progressPercent}%` }}></div>
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-2">
                <span>₦0</span>
                <span>Target: ₦{targetAmount.toLocaleString()}</span>
              </div>
            </div>

            {/* Add Member */}
            <div className="bg-white p-6 rounded-lg shadow-sm border mb-6">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">Add member to this collection</h3>
              <p className="text-xs text-gray-500 mb-3">Member must have registered at <span className="font-mono">/member/register</span> first.</p>
              <form onSubmit={handleAddMember} className="flex flex-col sm:flex-row gap-3">
                <input
                  type="email"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  placeholder="member@example.com"
                  className="flex-1 border border-gray-200 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-green-500"
                  required
                />
                <button
                  type="submit"
                  disabled={addingMember}
                  className="bg-green-600 hover:bg-green-700 disabled:bg-green-300 text-white font-semibold px-6 py-2.5 rounded-lg whitespace-nowrap"
                >
                  {addingMember ? 'Adding...' : 'Add Member'}
                </button>
              </form>
              {addMessage && (
                <p className={`mt-3 text-sm ${addMessage.includes('Added') ? 'text-green-600' : 'text-amber-600'}`}>
                  {addMessage}
                </p>
              )}
            </div>

            {/* Member Grid */}
            <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Resident</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {collectionData.members?.map((m) => (
                    <tr key={m.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">{m.name}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{m.email}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">₦{parseFloat(m.amount || collectionData.amount_per_member).toLocaleString()}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${m.status === 'paid' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                          {m.status || 'pending'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(!collectionData.members || collectionData.members.length === 0) && (
                    <tr>
                      <td colSpan="4" className="px-6 py-8 text-center text-gray-500">No members added to this collection yet.</td>                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Transaction Log */}
            <div className="mt-8 bg-white rounded-lg shadow-sm border overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
                <h3 className="text-lg font-medium text-gray-900">Recent Transactions</h3>
                <span className="text-xs text-gray-500 flex items-center">
                  <span className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></span>
                  Live updates
                </span>
              </div>
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-white">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date & Time</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Resident</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Channel</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Reference</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-100">
                  {collectionData.members
                    ?.filter(m => m.status === 'paid' && m.paid_at)
                    .sort((a, b) => new Date(b.paid_at) - new Date(a.paid_at))
                    .slice(0, 10)
                    .map(tx => (
                      <tr key={`tx-${tx.id}`} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-3 whitespace-nowrap text-sm text-gray-500">
                          {new Date(tx.paid_at).toLocaleString()}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">{tx.name}</div>
                          <div className="text-xs text-gray-500">{tx.unit_number}</div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-sm font-semibold text-green-600">
                          +₦{parseFloat(tx.amount || 0).toLocaleString()}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-sm text-gray-500">
                          {tx.payment_method === 'bank_transfer' ? 'Bank Transfer' : (tx.payment_method || 'ALATPay')}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap text-sm text-gray-400 font-mono">
                          {tx.alatpay_transaction_id || 'ALAT-TXN-SYS'}
                        </td>
                      </tr>
                    ))}
                  {(!collectionData.members || collectionData.members.filter(m => m.status === 'paid').length === 0) && (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-gray-400 text-sm">No transactions yet. Waiting for payments...</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-500">
            Select a collection or create a new one.
          </div>
        )}
      </div>
    </div>
  );
}
