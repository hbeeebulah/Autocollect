import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function MemberDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const fetchPayments = async () => {
    try {
      const res = await axios.get(`${API_URL}/member/payments`);
      setPayments(res.data);
    } catch (error) {
      console.error('Failed to load payments:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  useEffect(() => {
    const paymentId = searchParams.get('paymentId');
    if (searchParams.get('paid') === '1' && paymentId) {
      confirmPayment(paymentId);
    }
  }, [searchParams]);

  const confirmPayment = async (paymentId) => {
    setConfirming(true);
    try {
      await axios.post(`${API_URL}/member/payments/${paymentId}/confirm`);
      await fetchPayments();
      navigate('/member/dashboard', { replace: true });
    } catch (error) {
      console.error('Confirm failed:', error);
    } finally {
      setConfirming(false);
    }
  };

  const handlePayNow = async (paymentId) => {
    setPayingId(paymentId);
    try {
      const res = await axios.post(`${API_URL}/member/payments/${paymentId}/pay`);
      if (res.data.mock) {
        await axios.post(`${API_URL}/member/payments/${paymentId}/confirm`);
        await fetchPayments();
        alert('Payment successful (mock mode).');
        return;
      }
      window.location.href = res.data.paymentUrl;
    } catch (error) {
      const details = error.response?.data?.details || error.response?.data?.message;
      alert(details ? `${error.response?.data?.error || 'Payment failed'}: ${details}` : (error.response?.data?.error || 'Failed to start payment.'));
    } finally {
      setPayingId(null);
    }
  };

  const pending = payments.filter((p) => p.status === 'pending');
  const paid = payments.filter((p) => p.status === 'paid');

  if (loading || confirming) {
    return (
      <div className="flex justify-center items-center min-h-screen text-gray-500">
        {confirming ? 'Confirming your payment...' : 'Loading your collections...'}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-green-700">My Collections</h1>
            <p className="text-sm text-gray-500">Welcome, {user?.name}</p>
          </div>
          <button onClick={() => { logout(); navigate('/member/login'); }} className="text-red-500 hover:text-red-700 text-sm font-medium">
            Log out
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <section>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Due Payments</h2>
          {pending.length === 0 ? (
            <div className="bg-white rounded-lg border p-8 text-center text-gray-500">
              No pending payments. When a collector adds you to a group, it will appear here.
            </div>
          ) : (
            <div className="space-y-4">
              {pending.map((p) => (
                <div key={p.payment_id} className="bg-white rounded-lg border p-6 shadow-sm">
                  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                    <div>
                      <p className="text-sm text-gray-500">{p.institution_name}</p>
                      <h3 className="text-xl font-bold text-gray-900">{p.title}</h3>
                      <p className="text-2xl font-extrabold text-green-600 mt-2">₦{Number(p.amount).toLocaleString()}</p>
                      <p className="text-sm text-red-500 mt-1">
                        Due: {new Date(p.due_date).toLocaleDateString()}
                      </p>
                    </div>
                    <button
                      onClick={() => handlePayNow(p.payment_id)}
                      disabled={payingId === p.payment_id}
                      className="bg-green-600 hover:bg-green-700 disabled:bg-green-300 text-white font-bold py-3 px-6 rounded-lg whitespace-nowrap"
                    >
                      {payingId === p.payment_id ? 'Opening ALATPay...' : 'Pay Now'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {paid.length > 0 && (
          <section>
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Payment History</h2>
            <div className="bg-white rounded-lg border overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Collection</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paid.map((p) => (
                    <tr key={p.payment_id}>
                      <td className="px-4 py-3 text-sm">
                        <div className="font-medium">{p.title}</div>
                        <div className="text-gray-500 text-xs">{p.institution_name}</div>
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-green-600">₦{Number(p.amount).toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {p.paid_at ? new Date(p.paid_at).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <p className="text-center text-sm text-gray-400">
          Need a collector account? <Link to="/register" className="text-green-600 hover:underline">Sign up as institution</Link>
        </p>
      </main>
    </div>
  );
}
