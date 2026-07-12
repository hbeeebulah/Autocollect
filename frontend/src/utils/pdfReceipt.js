import jsPDF from 'jspdf';
import 'jspdf-autotable';

export const generateReceipt = (paymentData) => {
  const doc = new jsPDF();
  
  // Define Nevara brand colors
  const primaryColor = [2, 132, 199]; // sky-600
  
  const {
    estate_name = 'Institution',
    resident_name = 'Resident',
    title = 'Collection',
    amount = 0,
    payer_code = 'N/A',
    payment_link_reference = 'N/A',
    payment_id = 'N/A',
    paid_at = new Date().toISOString()
  } = paymentData;

  // Header Background
  doc.setFillColor(...primaryColor);
  doc.rect(0, 0, 210, 40, 'F');

  // Nevara Logo / Title
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(24);
  doc.setFont('helvetica', 'bold');
  doc.text('NEVARA', 14, 25);
  
  // Receipt Label
  doc.setFontSize(14);
  doc.setFont('helvetica', 'normal');
  doc.text('PAYMENT RECEIPT', 150, 25);

  // Institution / Estate Name
  doc.setTextColor(50, 50, 50);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(estate_name, 14, 55);

  // Bill To (Resident)
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('Received From:', 14, 65);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'bold');
  doc.text(`${resident_name}`, 14, 71);
  doc.setFont('helvetica', 'normal');
  doc.text(`Payer Code: ${payer_code}`, 14, 77);

  // Receipt Details (Right Aligned)
  doc.setTextColor(100, 100, 100);
  doc.text('Receipt No:', 130, 65);
  doc.text('Date Paid:', 130, 71);
  doc.text('Reference:', 130, 77);
  
  doc.setTextColor(0, 0, 0);
  doc.text(`${payment_id}`, 160, 65);
  doc.text(`${new Date(paid_at).toLocaleDateString()}`, 160, 71);
  doc.text(`${payment_link_reference || payment_id}`, 160, 77);

  // Items Table
  doc.autoTable({
    startY: 95,
    head: [['Description', 'Status', 'Amount (NGN)']],
    body: [
      [title, 'PAID', `N${Number(amount).toLocaleString()}`]
    ],
    headStyles: {
      fillColor: primaryColor,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center'
    },
    bodyStyles: {
      halign: 'center',
      fontSize: 12,
    },
    columnStyles: {
      0: { halign: 'left' },
      2: { fontStyle: 'bold' }
    },
    theme: 'striped',
    margin: { top: 10 }
  });

  // Total Section
  const finalY = doc.lastAutoTable.finalY || 120;
  
  doc.setFillColor(240, 249, 255); // sky-50
  doc.rect(120, finalY + 10, 75, 25, 'F');
  
  doc.setTextColor(50, 50, 50);
  doc.setFontSize(12);
  doc.text('Total Paid:', 130, finalY + 26);
  
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...primaryColor);
  doc.text(`N${Number(amount).toLocaleString()}`, 160, finalY + 26);

  // Footer
  doc.setTextColor(150, 150, 150);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Thank you for your payment.', 105, 270, null, null, 'center');
  doc.text('Powered by Nevara', 105, 276, null, null, 'center');

  // Download PDF
  const filename = `Receipt_${payer_code}_${new Date(paid_at).getTime()}.pdf`;
  doc.save(filename);
};
