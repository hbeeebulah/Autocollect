import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { generateReceipt } from '../utils/pdfReceipt';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function MemberDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);
  const [transferDetails, setTransferDetails] = useState({});

  const fetchPayments = async () => {
    try {
      const res = await axios.get(`${API_URL}/member/payments`);
      setPayments(res.data);

      // Restore virtual account details for pending payments that already have accounts
      const restored = {};
      res.data.forEach((p) => {
        if (p.status === 'pending' && p.virtual_account_number) {
          restored[p.payment_id] = {
            virtualAccountNumber: p.virtual_account_number,
            virtualBankName: p.virtual_bank_name,
            virtualBankCode: p.virtual_bank_code,
            amount: p.amount,
            expiredAt: p.virtual_account_expires_at,
            payerCode: p.payer_code,
            institutionName: p.institution_name,
            description: p.title,
            transactionId: p.alatpay_transaction_id,
          };
        }
      });
      setTransferDetails(restored);
    } catch (error) {
      console.error('Failed to load payments:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const handlePayNow = async (paymentId) => {
    setPayingId(paymentId);
    try {
      const res = await axios.post(`${API_URL}/member/payments/${paymentId}/pay`);
      setTransferDetails((prev) => ({ ...prev, [paymentId]: res.data }));
    } catch (error) {
      const details = error.response?.data?.details || error.response?.data?.message;
      alert(
        details
          ? `${error.response?.data?.error || 'Payment failed'}: ${typeof details === 'string' ? details : JSON.stringify(details)}`
          : error.response?.data?.error || 'Failed to generate bank account.'
      );
    } finally {
      setPayingId(null);
    }
  };

  const handleConfirmTransfer = async (paymentId) => {
    setConfirmingId(paymentId);
    try {
      const res = await axios.post(`${API_URL}/member/payments/${paymentId}/confirm`);
      if (res.data.success) {
        setTransferDetails((prev) => {
          const next = { ...prev };
          delete next[paymentId];
          return next;
        });
        await fetchPayments();
        alert('Payment confirmed successfully!');
      } else {
        alert(res.data.message || 'Transfer not received yet. Please try again shortly.');
      }
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to confirm payment.');
    } finally {
      setConfirmingId(null);
    }
  };

  const copyText = (text) => {
    navigator.clipboard.writeText(text);
  };

  const pending = payments.filter((p) => p.status === 'pending');
  const paid = payments.filter((p) => p.status === 'paid');

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen text-gray-500">
        Loading your collections...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="max-w-4xl mx-auto px-4 py-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl font-bold text-sky-700">My Collections</h1>
            <p className="text-sm text-gray-500">Welcome, {user?.name}</p>
          </div>
          <button
            onClick={() => { logout(); navigate('/member/login'); }}
            className="text-red-500 hover:text-red-700 text-sm font-medium"
          >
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
              {pending.map((p) => {
                const transfer = transferDetails[p.payment_id];
                return (
                  <div key={p.payment_id} className="bg-white rounded-lg border p-6 shadow-sm">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
                      <div>
                        <p className="text-sm text-gray-500">{p.institution_name}</p>
                        <h3 className="text-xl font-bold text-gray-900">{p.title}</h3>
                        <p className="text-2xl font-extrabold text-sky-600 mt-2">
                          ₦{Number(p.amount).toLocaleString()}
                        </p>
                        <p className="text-sm text-red-500 mt-1">
                          Due: {new Date(p.due_date).toLocaleDateString()}
                        </p>
                      </div>
                      {!transfer && (
                        <button
                          onClick={() => handlePayNow(p.payment_id)}
                          disabled={payingId === p.payment_id}
                          className="bg-sky-600 hover:bg-sky-700 disabled:bg-sky-300 text-white font-bold py-3 px-6 rounded-lg whitespace-nowrap"
                        >
                          {payingId === p.payment_id ? 'Generating account...' : 'Pay Now'}
                        </button>
                      )}
                    </div>

                    {transfer && (
                      <div className="mt-6 border-t pt-6 space-y-4">
                        <p className="text-sm font-semibold text-gray-700">
                          Transfer ₦{Number(transfer.amount).toLocaleString()} to this account:
                        </p>

                        <div className="grid sm:grid-cols-2 gap-3">
                          <div className="bg-gray-50 p-4 rounded-lg border">
                            <p className="text-xs text-gray-500 uppercase font-medium">Bank</p>
                            <p className="font-semibold text-gray-900">{transfer.virtualBankName || 'Wema Bank'}</p>
                          </div>
                          <div className="bg-gray-50 p-4 rounded-lg border flex justify-between items-center">
                            <div>
                              <p className="text-xs text-gray-500 uppercase font-medium">Account Number</p>
                              <p className="font-mono text-xl font-bold text-gray-900">{transfer.virtualAccountNumber}</p>
                            </div>
                            <button
                              onClick={() => copyText(transfer.virtualAccountNumber)}
                              className="text-sky-600 text-sm font-semibold hover:underline"
                            >
                              Copy
                            </button>
                          </div>
                        </div>

                        <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-lg">
                          <p className="text-sm text-yellow-800 font-medium mb-2">
                            Add your payer code to the transfer narration:
                          </p>
                          <div className="flex justify-between items-center bg-white p-3 rounded border border-yellow-100">
                            <span className="font-mono font-bold">{transfer.payerCode}</span>
                            <button
                              onClick={() => copyText(transfer.payerCode)}
                              className="text-sky-600 text-sm font-semibold hover:underline"
                            >
                              Copy
                            </button>
                          </div>
                        </div>

                        {transfer.expiredAt && (
                          <p className="text-xs text-gray-400">
                            Account expires: {new Date(transfer.expiredAt).toLocaleString()}
                          </p>
                        )}

                        <button
                          onClick={() => handleConfirmTransfer(p.payment_id)}
                          disabled={confirmingId === p.payment_id}
                          className="w-full bg-sky-600 hover:bg-sky-700 disabled:bg-sky-300 text-white font-bold py-3 rounded-lg"
                        >
                          {confirmingId === p.payment_id ? 'Checking transfer...' : "I've made the transfer"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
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
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paid.map((p) => (
                    <tr key={p.payment_id}>
                      <td className="px-4 py-3 text-sm">
                        <div className="font-medium">{p.title}</div>
                        <div className="text-gray-500 text-xs">{p.institution_name}</div>
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-sky-600">
                        ₦{Number(p.amount).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500">
                        {p.paid_at ? new Date(p.paid_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <button
                          onClick={() => generateReceipt({
                            estate_name: p.institution_name,
                            resident_name: user?.name,
                            title: p.title,
                            amount: p.amount,
                            payer_code: p.payer_code,
                            payment_link_reference: p.alatpay_transaction_id || p.payment_link_reference,
                            payment_id: p.payment_id,
                            paid_at: p.paid_at
                          })}
                          className="text-sky-600 hover:text-sky-800 font-medium text-xs flex items-center gap-1"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
                          </svg>
                          Receipt
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <p className="text-center text-sm text-gray-400">
          Need a collector account?{' '}
          <Link to="/register" className="text-sky-600 hover:underline">Sign up as institution</Link>
        </p>
      </main>
    </div>
  );
}
