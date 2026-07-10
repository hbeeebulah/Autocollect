import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';

export default function PaymentPage() {
  const { payerCode } = useParams();
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('transfer');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPaymentDetails = async () => {
      try {
        const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/pay/${payerCode}`);
        if (!response.ok) throw new Error('Payment not found');
        const result = await response.json();
        setData(result);
      } catch (err) {
        console.error(err);
        // Fallback for UI testing if backend fails
        setData({
          estate_name: 'Lakeview Gardens',
          resident_name: 'John Doe',
          unit_number: 'Block A, Flat 3',
          amount: 15000,
          due_date: '2026-12-31',
          account_number: '0123456789',
          bank_name: 'Wema Bank',
          payer_code: payerCode
        });
      } finally {
        setLoading(false);
      }
    };
    fetchPaymentDetails();
  }, [payerCode]);

    const [bankAccountNumber, setBankAccountNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [transactionId, setTransactionId] = useState(null);
  const [paymentStatus, setPaymentStatus] = useState('idle'); // idle, initiating, otp_sent, validating, success, error
  const [errorMessage, setErrorMessage] = useState('');

  const initiateBankDetails = async () => {
    setPaymentStatus('initiating');
    setErrorMessage('');
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/pay/bank-details/initiate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          collection_id: data.collection_id,
          member_id: data.member_id,
          account_number: bankAccountNumber
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to initiate');
      setTransactionId(result.transactionId);
      setPaymentStatus('otp_sent');
    } catch (err) {
      setErrorMessage(err.message);
      setPaymentStatus('error');
    }
  };

  const validateBankDetails = async () => {
    setPaymentStatus('validating');
    setErrorMessage('');
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/pay/bank-details/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transactionId,
          otp,
          collection_id: data.collection_id,
          member_id: data.member_id
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Failed to validate OTP');
      setPaymentStatus('success');
    } catch (err) {
      setErrorMessage(err.message);
      setPaymentStatus('error');
    }
  };

  if (loading) return <div className="flex justify-center items-center h-screen bg-gray-50 text-gray-500">Loading payment details...</div>;

  if (paymentStatus === 'success') {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-8 text-center animate-fade-in-up">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Payment Successful!</h2>
          <p className="text-gray-600 mb-6">Your payment of ₦{data.amount.toLocaleString()} has been processed for {data.estate_name}.</p>
          <div className="bg-gray-50 p-4 rounded-lg font-mono text-sm text-gray-700 mb-6">
            Ref: {transactionId || 'TXN-SUCCESS'}
          </div>
          <button onClick={() => window.close()} className="bg-gray-100 hover:bg-gray-200 text-gray-800 font-semibold py-2 px-6 rounded-lg transition-colors">Close Window</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden transform transition-all">
        <div className="bg-green-600 text-white p-8 text-center rounded-t-xl">
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"></path></svg>
          </div>
          <h2 className="text-2xl font-bold">{data.estate_name}</h2>
          <p className="text-green-100 text-sm mt-1 font-medium tracking-wide uppercase">Payment Collection</p>
        </div>
        
        <div className="p-8">
          <div className="mb-8 space-y-3 text-center border-b border-gray-100 pb-8">
            <p className="text-sm text-gray-500">Resident: <span className="font-semibold text-gray-900">{data.resident_name}</span> ({data.unit_number})</p>
            <div className="text-4xl font-extrabold text-gray-900 tracking-tight">₦{data.amount.toLocaleString()}</div>
            <p className="text-xs font-medium text-red-500 bg-red-50 inline-block px-2 py-1 rounded-full">Due: {new Date(data.due_date).toLocaleDateString()}</p>
          </div>

          <div className="flex border-b border-gray-200 mb-8 bg-gray-50 p-1 rounded-lg">
            <button 
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'transfer' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500 hover:text-gray-700'}`}
              onClick={() => { setActiveTab('transfer'); setPaymentStatus('idle'); setErrorMessage(''); }}
            >
              Transfer
            </button>
            <button 
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'bank_details' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500 hover:text-gray-700'}`}
              onClick={() => { setActiveTab('bank_details'); setPaymentStatus('idle'); setErrorMessage(''); }}
            >
              Bank Details
            </button>
            <button 
              className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${activeTab === 'ussd' ? 'bg-white shadow-sm text-green-700' : 'text-gray-500 hover:text-gray-700'}`}
              onClick={() => { setActiveTab('ussd'); setPaymentStatus('idle'); setErrorMessage(''); }}
            >
              USSD
            </button>
          </div>

          <div className="animate-fade-in-up">
            {errorMessage && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-600 rounded-lg text-sm text-center">
                {errorMessage}
              </div>
            )}
            
            {activeTab === 'transfer' && (
              <div className="space-y-4">
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <p className="text-xs text-gray-500 mb-1 font-medium uppercase">Bank Name</p>
                  <p className="font-semibold text-gray-900 text-lg">{data.bank_name}</p>
                </div>
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 flex justify-between items-center group">
                  <div>
                    <p className="text-xs text-gray-500 mb-1 font-medium uppercase">Account Number</p>
                    <p className="font-mono text-2xl font-bold text-gray-900 tracking-widest">{data.account_number}</p>
                  </div>
                  <button className="bg-white p-2 rounded shadow-sm text-green-600 hover:bg-green-50 transition-colors" title="Copy Account Number" onClick={() => navigator.clipboard.writeText(data.account_number)}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                  </button>
                </div>
                <div className="bg-yellow-50 border border-yellow-200 p-5 rounded-xl relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-1 h-full bg-yellow-400"></div>
                  <p className="text-sm text-yellow-800 font-medium mb-3">⚠️ Important: Add Payer Code to Narration</p>
                  <div className="flex justify-between items-center bg-white p-3 border border-yellow-100 rounded-lg shadow-sm">
                    <span className="font-mono font-bold text-lg tracking-wider text-gray-800">{data.payer_code}</span>
                    <button className="text-green-600 text-sm font-semibold hover:text-green-800" onClick={() => navigator.clipboard.writeText(data.payer_code)}>Copy</button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'bank_details' && paymentStatus !== 'otp_sent' && paymentStatus !== 'validating' && (
              <div className="space-y-5">
                <p className="text-sm text-gray-600 mb-2">Pay directly from your Wema Bank account via OTP.</p>
                <input 
                  type="text" 
                  value={bankAccountNumber}
                  onChange={(e) => setBankAccountNumber(e.target.value)}
                  placeholder="Enter 10-digit Account Number" 
                  className="w-full border-gray-200 rounded-lg p-4 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500 transition-all font-mono text-lg text-center" 
                />
                <button 
                  onClick={initiateBankDetails}
                  disabled={paymentStatus === 'initiating' || bankAccountNumber.length < 10}
                  className="w-full bg-green-600 hover:bg-green-700 disabled:bg-green-300 text-white font-bold py-4 rounded-lg transition-colors shadow-md shadow-green-200"
                >
                  {paymentStatus === 'initiating' ? 'Initiating...' : 'Send OTP to Phone'}
                </button>
              </div>
            )}

            {activeTab === 'bank_details' && (paymentStatus === 'otp_sent' || paymentStatus === 'validating') && (
              <div className="space-y-5">
                <p className="text-sm text-gray-600 mb-2 text-center">Enter the OTP sent to your registered phone number.</p>
                <input 
                  type="text" 
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter OTP" 
                  className="w-full border-gray-200 rounded-lg p-4 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500 transition-all font-mono text-2xl tracking-[0.5em] text-center" 
                />
                <button 
                  onClick={validateBankDetails}
                  disabled={paymentStatus === 'validating' || otp.length < 4}
                  className="w-full bg-green-600 hover:bg-green-700 disabled:bg-green-300 text-white font-bold py-4 rounded-lg transition-colors shadow-md shadow-green-200"
                >
                  {paymentStatus === 'validating' ? 'Processing Payment...' : 'Confirm Payment'}
                </button>
              </div>
            )}

            {activeTab === 'ussd' && (
              <div className="text-center space-y-5">
                <p className="text-sm text-gray-600">Select your bank to generate a payment USSD code.</p>
                <select className="w-full border-gray-200 rounded-lg p-4 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-green-500 transition-all font-medium text-gray-700">
                  <option>Select Bank...</option>
                  <option>Wema Bank (*945#)</option>
                  <option>GTBank (*737#)</option>
                  <option>First Bank (*894#)</option>
                </select>
                <button className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-4 rounded-lg transition-colors shadow-md shadow-green-200">
                  Generate USSD Code
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
