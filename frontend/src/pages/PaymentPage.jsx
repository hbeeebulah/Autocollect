import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { generateReceipt } from '../utils/pdfReceipt';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function PaymentPage() {
  const { payerCode } = useParams();
  const [searchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState('idle'); // idle, success, pending, error
  const [errorMessage, setErrorMessage] = useState('');
  const [paymentReference, setPaymentReference] = useState('');

  useEffect(() => {
    const fetchPaymentDetails = async () => {
      try {
        const response = await fetch(`${API_URL}/pay/${payerCode}`);
        if (!response.ok) throw new Error('Payment not found');
        const result = await response.json();
        setData(result);
        setEmail(result.email || '');
        if (result.payment_status === 'paid') {
          setPaymentStatus('success');
          setPaymentReference(result.payment_link_reference || '');
        } else if (searchParams.get('paid') === '1') {
          confirmPayment(result.payment_link_reference);
        }
      } catch (err) {
        console.error(err);
        setErrorMessage(err.message || 'Could not load payment details');
        setPaymentStatus('error');
      } finally {
        setLoading(false);
      }
    };
    fetchPaymentDetails();
  }, [payerCode]);

  const confirmPayment = async (reference) => {
    setConfirming(true);
    setErrorMessage('');
    try {
      const response = await fetch(`${API_URL}/pay/payment-link/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payer_code: payerCode,
          payment_reference: reference || undefined,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to confirm payment');

      if (result.success) {
        setPaymentStatus('success');
        setPaymentReference(result.payment?.payment_link_reference || reference || '');
      } else {
        setPaymentStatus('pending');
        setErrorMessage(result.message || 'Payment not completed yet. You can try again shortly.');
      }
    } catch (err) {
      setPaymentStatus('error');
      setErrorMessage(err.message);
    } finally {
      setConfirming(false);
    }
  };

  const startPayment = async () => {
    setPaying(true);
    setErrorMessage('');
    try {
      const response = await fetch(`${API_URL}/pay/payment-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payer_code: payerCode,
          email: email.trim(),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || result.details || 'Failed to create payment link');

      setPaymentReference(result.paymentReference);

      if (result.mock) {
        // Mock mode: confirm immediately without leaving the page
        await confirmPayment(result.paymentReference);
        return;
      }

      window.location.href = result.paymentUrl;
    } catch (err) {
      setErrorMessage(err.message);
      setPaymentStatus('error');
    } finally {
      setPaying(false);
    }
  };

  if (loading || confirming) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50 text-gray-500">
        {confirming ? 'Confirming your payment...' : 'Loading payment details...'}
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50 text-red-600">
        {errorMessage || 'Payment not found'}
      </div>
    );
  }

  if (paymentStatus === 'success') {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-8 text-center">
          <div className="w-20 h-20 bg-sky-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-sky-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h2>
          <p className="text-gray-600 mb-6">
            Your payment of ₦{Number(data.amount).toLocaleString()} has been processed for {data.estate_name}.
          </p>
          <div className="bg-gray-50 p-4 rounded-lg font-mono text-sm text-gray-700 mb-6">
            Ref: {paymentReference || data.payment_link_reference || 'ALAT-PAY'}
          </div>
          <div className="space-y-3">
            <button
              onClick={() => generateReceipt({ ...data, payment_link_reference: paymentReference || data.payment_link_reference })}
              className="w-full bg-sky-600 hover:bg-sky-700 text-white font-bold py-3 px-6 rounded-lg transition-colors shadow-md shadow-sky-200 flex justify-center items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path>
              </svg>
              Download PDF Receipt
            </button>
            <button
              onClick={() => window.close()}
              className="w-full bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold py-2 px-6 rounded-lg transition-colors"
            >
              Close Window
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="bg-sky-600 text-white p-8 text-center">
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"></path>
            </svg>
          </div>
          <h2 className="text-2xl font-bold">{data.estate_name}</h2>
          <p className="text-sky-100 text-sm mt-1 font-medium tracking-wide uppercase">
            {data.title || 'Payment Collection'}
          </p>
        </div>

        <div className="p-8">
          <div className="mb-8 space-y-3 text-center border-b border-gray-100 pb-8">
            <p className="text-sm text-gray-500">
              Resident: <span className="font-semibold text-gray-900">{data.resident_name}</span>
              {data.unit_number ? ` (${data.unit_number})` : ''}
            </p>
            <div className="text-4xl font-extrabold text-gray-900 tracking-tight">
              ₦{Number(data.amount).toLocaleString()}
            </div>
            <p className="text-xs font-medium text-red-500 bg-red-50 inline-block px-2 py-1 rounded-full">
              Due: {new Date(data.due_date).toLocaleDateString()}
            </p>
            <p className="text-xs text-gray-400 font-mono">Payer code: {data.payer_code}</p>
          </div>

          {errorMessage && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm text-center">
              {errorMessage}
            </div>
          )}

          {paymentStatus === 'pending' && (
            <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg text-sm text-center">
              Payment is still processing. Click below to check again, or pay with ALATPay.
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Email for receipt</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full border border-gray-200 rounded-lg p-3 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                required
              />
            </div>

            <button
              onClick={startPayment}
              disabled={paying || !email.trim()}
              className="w-full bg-sky-600 hover:bg-sky-700 disabled:bg-sky-300 text-white font-bold py-4 rounded-lg transition-colors shadow-md shadow-sky-200"
            >
              {paying ? 'Opening ALATPay...' : 'Pay with ALATPay'}
            </button>

            {paymentStatus === 'pending' && (
              <button
                onClick={() => confirmPayment(data.payment_link_reference || paymentReference)}
                className="w-full bg-white border border-gray-200 hover:bg-gray-50 text-gray-800 font-semibold py-3 rounded-lg transition-colors"
              >
                I have paid — Check status
              </button>
            )}

            <p className="text-xs text-center text-gray-400">
              You will be redirected to ALATPay to complete payment securely.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
