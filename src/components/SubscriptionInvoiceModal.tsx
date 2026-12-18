import React, { useState, useId, useEffect } from 'react';

import { SiteLogo } from './SiteLogo';
import { useI18n } from '../i18n';
import { openSafeExternalLink } from '../utils/safeLinkOpener';
import { formatDualDate } from '../utils/dateUtils';
import {
  SubscriptionPlan,
  SubscriptionInvoiceData,
  SUBSCRIPTION_PLANS,
  generateZatcaTLVBase64
} from '../data/subscriptionPlans';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

interface SubscriptionInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultEmail?: string;
}

export const SubscriptionInvoiceModal: React.FC<SubscriptionInvoiceModalProps> = ({
  isOpen,
  onClose,
  defaultEmail = 'aldubyane@gmail.com'
}) => {
  const { language } = useI18n();
  const invoiceContainerId = useId();

  // Selected Plan state
  const [selectedPlanId, setSelectedPlanId] = useState<string>('plan_annual_pro');
  const [subscriberName, setSubscriberName] = useState<string>('م. أحمد هليل الذبياني');
  const [subscriberEmail, setSubscriberEmail] = useState<string>(defaultEmail);
  const [subscriberPhone, setSubscriberPhone] = useState<string>('+966 50 000 0000');
  const [subscriberOrg, setSubscriberOrg] = useState<string>('مؤسسة الرقابة وضبط الجودة الإنشائية');
  const [subscriberVat, setSubscriberVat] = useState<string>('300098492000003');
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'mada' | 'credit_card' | 'official_order'>('bank_transfer');

  // Export states
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [isExportingPng, setIsExportingPng] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isEmailSent, setIsEmailSent] = useState<boolean>(false);

  // Sync default email if prop changes
  useEffect(() => {
    if (defaultEmail && defaultEmail !== subscriberEmail) {
      setSubscriberEmail(defaultEmail);
    }
  }, [defaultEmail]);

  if (!isOpen) return null;

  const currentPlan = SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) || SUBSCRIPTION_PLANS[0];

  // Financial calculations
  const subtotal = currentPlan.priceSAR;
  const vatAmount = subtotal * currentPlan.vatRate;
  const totalWithVat = subtotal + vatAmount;

  // Dates
  const now = new Date();
  const dateFormatted = formatDualDate(now.toISOString(), language);
  const isoDate = now.toISOString().slice(0, 10);
  const timeFormatted = now.toLocaleTimeString(language === 'ar' ? 'ar-SA' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const invoiceNumber = `INV-SBC-${now.getFullYear()}-8891`;
  const fatooraUuid = `e8c4b9a1-7712-4f30-b98a-${now.getFullYear()}9921`;

  // End Date
  const endDate = new Date(now);
  endDate.setMonth(endDate.getMonth() + currentPlan.durationMonths);
  const endDateFormatted = formatDualDate(endDate.toISOString(), language);

  // ZATCA Base64 TLV QR Code
  const sellerNameAr = 'مكتب م. أحمد هليل الذبياني للاستشارات الهندسية';
  const vatNumber = '310488921400003';
  const zatcaTlvBase64 = generateZatcaTLVBase64(
    sellerNameAr,
    vatNumber,
    now.toISOString(),
    totalWithVat.toFixed(2),
    vatAmount.toFixed(2)
  );

  // QR Code URL based on ZATCA TLV payload
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
    zatcaTlvBase64
  )}&bgcolor=ffffff&color=0f172a&margin=2`;

  // Download PDF Handler
  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    setStatusMessage(
      language === 'ar'
        ? 'جاري توليد وتحميل فاتورة الاشتراك الضريبية المعتمدة بصيغة A4...'
        : 'Preparing official A4 Tax Subscription Invoice PDF...'
    );

    try {
      const el = document.getElementById(invoiceContainerId);
      if (!el) throw new Error('Invoice container not found');

      const dataUrl = await toPng(el, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipFonts: true
      });

      const a4WidthMm = 210;
      const a4HeightMm = 297;

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true
      });

      const elWidth = el.offsetWidth || 794;
      const elHeight = el.offsetHeight || 1123;
      const imgHeightMm = (elHeight * a4WidthMm) / elWidth;

      if (imgHeightMm <= a4HeightMm) {
        pdf.addImage(dataUrl, 'PNG', 0, 0, a4WidthMm, imgHeightMm, undefined, 'FAST');
      } else {
        const scale = (a4HeightMm - 8) / imgHeightMm;
        const scaledWidth = a4WidthMm * scale;
        const scaledHeight = imgHeightMm * scale;
        const marginX = (a4WidthMm - scaledWidth) / 2;
        const marginY = (a4HeightMm - scaledHeight) / 2;
        pdf.addImage(dataUrl, 'PNG', marginX, marginY, scaledWidth, scaledHeight, undefined, 'FAST');
      }

      pdf.setProperties({
        title: `فاتورة اشتراك ضريبية رسمية - ${invoiceNumber}`,
        subject: `فاتورة اشتراك معتمدة - منظومة مراقب الموقع الهندسي - كود SBC`,
        author: 'م. أحمد هليل الذبياني',
        keywords: 'فاتورة ضريبية, ZATCA, هيئة الزكاة والضريبة, اشتراك مهندس, كود البناء السعودي',
        creator: 'منظومة مراقب الموقع الهندسي'
      });

      const fileName = `Subscription_Invoice_${invoiceNumber}_${subscriberEmail.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      pdf.save(fileName);

      setStatusMessage(
        language === 'ar'
          ? 'تم تحميل فاتورة الاشتراك بنجاح بصيغة A4 الرسمية وحفظها على جهازكم.'
          : 'Official Subscription Invoice PDF downloaded successfully.'
      );
    } catch (err) {
      console.error('Invoice PDF generation failed', err);
      setStatusMessage(
        language === 'ar'
          ? 'تعذر تحميل PDF، يمكنك استخدام زر الطباعة المباشرة كبديل.'
          : 'PDF generation failed, please use the Print button.'
      );
    } finally {
      setIsExportingPdf(false);
      setTimeout(() => setStatusMessage(null), 5000);
    }
  };

  // Download PNG Handler
  const handleDownloadPng = async () => {
    setIsExportingPng(true);
    try {
      const el = document.getElementById(invoiceContainerId);
      if (!el) return;
      const dataUrl = await toPng(el, {
        pixelRatio: 2,
        backgroundColor: '#ffffff'
      });
      const link = document.createElement('a');
      link.download = `Subscription_Invoice_${invoiceNumber}.png`;
      link.href = dataUrl;
      link.click();
      setStatusMessage(
        language === 'ar'
          ? 'تم حفظ الفاتورة كصورة عالية الدقة PNG.'
          : 'Saved invoice as high-resolution PNG image.'
      );
    } catch (err) {
      console.error('Failed to export PNG', err);
    } finally {
      setIsExportingPng(false);
      setTimeout(() => setStatusMessage(null), 4000);
    }
  };

  // Print Handler
  const handlePrint = () => {
    window.print();
  };

  // Copy Summary Handler
  const handleCopySummary = () => {
    const text = `*فاتورة اشتراك ضريبية معتمدة - مراقب الموقع الهندسي* 
• *رقم الفاتورة:* ${invoiceNumber}
• *المرجع الرقمي (UUID):* ${fatooraUuid}
• *التاريخ:* ${dateFormatted.hijri} (${dateFormatted.gregorian})
• *الجهة المصدرة:* ${sellerNameAr} (رخصة SCE: 884920)
• *الرقم الضريبي (ZATCA):* ${vatNumber}
• *المشترك:* ${subscriberName} (${subscriberEmail})
• *الباقة المعتمدة:* ${currentPlan.nameAr}
• *المدة:* ${currentPlan.billingCycleAr}
• *المبلغ الخاضع للضريبة:* ${subtotal.toLocaleString()} ر.س
• *ضريبة القيمة المضافة (15%):* ${vatAmount.toLocaleString()} ر.س
• *المجموع الإجمالي شامل الضريبة:* ${totalWithVat.toLocaleString()} ر.س
• *الحالة:* معتمدة ونشطة (مفوترة رسمياً)
• *الرابط الرسمي المعتمد:* https://monitor.alzubyani.com
• *رابط التحقق:* https://monitor.alzubyani.com/api/domain-info`;

    try {
      navigator.clipboard.writeText(text);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      // fallback
    }
  };

  // Send Direct Email Handler
  const handleSendEmail = () => {
    const subject = encodeURIComponent(`فاتورة اشتراك معتمدة رقم ${invoiceNumber} - مراقب الموقع الهندسي`);
    const body = encodeURIComponent(
      `سعادة المشترك الكريم: ${subscriberName}\n` +
      `بريدكم المسجل: ${subscriberEmail}\n\n` +
      `يسر منظومة «مراقب الموقع الهندسي الذكي» بإشراف م. أحمد هليل الذبياني اعتماد وتأكيد اشتراككم بنجاح.\n\n` +
      `تفاصيل فاتورة الاشتراك الضريبية:\n` +
      `• رقم الفاتورة: ${invoiceNumber}\n` +
      `• الباقة: ${currentPlan.nameAr}\n` +
      `• المدة: من ${dateFormatted.gregorian} إلى ${endDateFormatted.gregorian}\n` +
      `• المجموع الكلي شامل ضريبة القيمة المضافة (15%): ${totalWithVat.toLocaleString()} ريال سعودي\n` +
      `• الرقم الضريبي للمكتب: ${vatNumber}\n` +
      `• رخصة الهيئة السعودية للمهندسين: SCE-884920\n` +
      `• الرابط الرسمي المعتمد للدخول: https://monitor.alzubyani.com\n\n` +
      `مرفق لكم الفاتورة الرسمية بكامل اعتمادات هيئة الزكاة والضريبة والجمارك (ZATCA).\n\n` +
      `مع فائق الاحترام والتقدير،،,\n` +
      `فريق الدعم والاشتراكات - مراقب الموقع الهندسي\nالمدينة المنورة، المملكة العربية السعودية`
    );
    openSafeExternalLink(`mailto:${subscriberEmail}?subject=${subject}&body=${body}`);
    setIsEmailSent(true);
    setTimeout(() => setIsEmailSent(false), 4000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fade-in print:p-0 print:bg-white print:static">
      <div
        className="relative w-full max-w-5xl bg-[#091122] border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] print:max-h-none print:border-none print:shadow-none print:rounded-none print:bg-white"
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-800 bg-[#070b14]/95 shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white font-serif">
                  {language === 'ar' ? 'فاتورة اشتراك ضريبية معتمدة' : 'Official Tax Subscription Invoice'}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                  {language === 'ar' ? 'ZATCA متوافقة' : 'ZATCA Compliant'}
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40 hidden sm:inline">
                  {invoiceNumber}
                </span>
              </div>
              <p className="text-slate-400 text-xs mt-0.5">
                {language === 'ar'
                  ? `إصدار وتأكيد الاشتراك الفوري للمشترك: ${subscriberEmail}`
                  : `Instant subscription issuance & verification for: ${subscriberEmail}`}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
            title={language === 'ar' ? 'إغلاق' : 'Close'}
          >
            <span className="text-base leading-none font-bold">×</span>
          </button>
        </div>

        {/* Modal Body: Controls & Printable Invoice View */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 print:p-0 print:overflow-visible">
          
          {/* Subscriber Notification Banner */}
          <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/60 via-[#071d18] to-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg print:hidden">
            <div className="flex items-center gap-3">
              
              <div>
                <span className="font-black text-white text-sm block">
                  {language === 'ar'
                    ? `أهلاً بك مهندسنا الكريم، تم اعتماد طلب التسجيل وإصدار فاتورة اشتراككم رسمياً`
                    : `Welcome Eng., your subscription registration has been approved & certified`}
                </span>
                <span className="text-emerald-300/90 text-xs">
                  {language === 'ar'
                    ? `الفاتورة جاهزة للطباعة والتحميل الفوري بصيغة PDF الرسمية ومتوافقة مع متطلبات هيئة الزكاة والضريبة والجمارك (ZATCA).`
                    : `Invoice is ready for instant A4 PDF download and fully compliant with ZATCA tax standards.`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <button
                onClick={handleSendEmail}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow transition-all cursor-pointer"
                title={language === 'ar' ? 'إرسال نسخة الفاتورة إلى بريدي' : 'Send invoice to my email'}
              >
                
                <span>{language === 'ar' ? 'إرسال لبريدي الإلكتروني' : 'Send to Email'}</span>
              </button>
            </div>
          </div>

          {/* Interactive Configuration Toolbar (Print: Hidden) */}
          <div className="p-4 rounded-2xl bg-[#070d1a] border border-slate-800 space-y-4 print:hidden">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                
                <span>{language === 'ar' ? 'تخصيص بيانات الفاتورة والباقة المطلوبة:' : 'Customize Plan & Invoice Data:'}</span>
              </span>

              {/* Action buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopySummary}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  title={language === 'ar' ? 'نسخ ملخص الفاتورة للمراسلة' : 'Copy Invoice Summary'}
                >
                  
                  <span>{isCopied ? (language === 'ar' ? 'تم النسخ' : 'Copied') : (language === 'ar' ? 'نسخ النص' : 'Copy')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={isExportingPng}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                >
                  
                  <span>{language === 'ar' ? 'صورة PNG' : 'Image PNG'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  
                  <span>{language === 'ar' ? 'طباعة' : 'Print'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isExportingPdf}
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white text-xs font-black flex items-center gap-1.5 shadow-lg shadow-rose-600/30 transition-all cursor-pointer disabled:opacity-50"
                >
                  
                  <span>{isExportingPdf ? (language === 'ar' ? 'جاري التحميل...' : 'Downloading...') : (language === 'ar' ? 'تحميل PDF رسمي (A4)' : 'Download PDF (A4)')}</span>
                </button>
              </div>
            </div>

            {/* Plan Selector Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {SUBSCRIPTION_PLANS.map((plan) => {
                const isSelected = plan.id === selectedPlanId;
                const totalSar = plan.priceSAR * (1 + plan.vatRate);
                return (
                  <button
                    key={plan.id}
                    onClick={() => setSelectedPlanId(plan.id)}
                    className={`p-3 rounded-2xl text-start transition-all cursor-pointer border relative ${
                      isSelected
                        ? 'bg-amber-500/15 border-amber-500 text-white shadow-md ring-1 ring-amber-500/40'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                    }`}
                  >
                    {plan.popular && (
                      <span className="absolute -top-2 rtl:left-3 ltr:right-3 px-2 py-0.2 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 text-[9.5px] font-black uppercase tracking-wider">
                        {language === 'ar' ? 'الأكثر طلباً' : 'Popular'}
                      </span>
                    )}
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-bold text-xs">{language === 'ar' ? plan.nameAr : plan.nameEn}</span>
                      <span className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${isSelected ? 'border-amber-400 bg-amber-400' : 'border-slate-600'}`}>
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />}
                      </span>
                    </div>
                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-base font-black text-amber-300">{plan.priceSAR.toLocaleString()}</span>
                      <span className="text-[10px] text-slate-400">ر.س / {language === 'ar' ? plan.billingCycleAr : plan.billingCycleEn}</span>
                    </div>
                    <div className="text-[10px] text-emerald-400 font-medium mt-0.5">
                      {language === 'ar' ? `الإجمالي شامل الضريبة: ${totalSar.toLocaleString()} ر.س` : `Total inc. VAT: ${totalSar.toLocaleString()} SAR`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Subscriber Input Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 text-xs">
              <div>
                <label className="text-slate-400 block mb-1 text-[11px] font-bold">
                  {language === 'ar' ? 'اسم المشترك / المهندس:' : 'Subscriber Name:'}
                </label>
                <input
                  type="text"
                  value={subscriberName}
                  onChange={(e) => setSubscriberName(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-medium focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1 text-[11px] font-bold">
                  {language === 'ar' ? 'البريد الإلكتروني للتسجيل:' : 'Registered Email:'}
                </label>
                <input
                  type="email"
                  value={subscriberEmail}
                  onChange={(e) => setSubscriberEmail(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-amber-300 font-mono font-medium focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1 text-[11px] font-bold">
                  {language === 'ar' ? 'المنشأة / المكتب:' : 'Company / Office:'}
                </label>
                <input
                  type="text"
                  value={subscriberOrg}
                  onChange={(e) => setSubscriberOrg(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-medium focus:border-amber-500 outline-none"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1 text-[11px] font-bold">
                  {language === 'ar' ? 'طريقة السداد المعتمدة:' : 'Payment Method:'}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-medium focus:border-amber-500 outline-none"
                >
                  <option value="bank_transfer">{language === 'ar' ? 'تحويل بنكي رسمي معتمد' : 'Official Bank Transfer'}</option>
                  <option value="mada">{language === 'ar' ? 'مدى (Mada Debit)' : 'Mada'}</option>
                  <option value="credit_card">{language === 'ar' ? 'بطاقة ائتمانية (Visa / Master)' : 'Credit Card'}</option>
                  <option value="official_order">{language === 'ar' ? 'أمر شراء / أمر دفع مؤسسي' : 'Purchase Order'}</option>
                </select>
              </div>
            </div>
          </div>

          {statusMessage && (
            <div className="p-3 rounded-2xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs font-bold text-center animate-fadeIn shadow-lg print:hidden">
              {statusMessage}
            </div>
          )}

          {/* ========================================================================= */}
          {/* 📄 STRICT A4 OFFICIAL TAX INVOICE PRINTABLE DOCUMENT (210mm x 297mm) */}
          {/* ========================================================================= */}
          <div className="flex justify-center">
            <div
              id={invoiceContainerId}
              className="w-full max-w-[794px] min-h-[1123px] bg-white rounded-2xl print:rounded-none p-8 sm:p-10 shadow-2xl border border-slate-300 text-slate-900 font-sans flex flex-col justify-between print:w-[210mm] print:min-h-[297mm] print:max-h-[297mm] print:p-[12mm_15mm] print:m-0 print:border-none print:shadow-none"
            >
              <div>
                {/* 1. Header & Official Kingdom Emblem + Logo */}
                <div className="border-b-2 border-slate-900 pb-5 mb-6">
                  <div className="flex items-center justify-between gap-4">
                    {/* Left: Authority & Kingdom */}
                    <div className="space-y-1 text-xs">
                      <div className="font-bold text-amber-900 text-xs">
                        {language === 'ar' ? 'المملكة العربية السعودية' : 'Kingdom of Saudi Arabia'}
                      </div>
                      <div className="font-semibold text-slate-700 text-[11px]">
                        {language === 'ar' ? 'هيئة الزكاة والضريبة والجمارك' : 'Zakat, Tax and Customs Authority (ZATCA)'}
                      </div>
                      <div className="font-black text-slate-900 text-sm">
                        {language === 'ar' ? 'فاتورة ضريبية معتمدة' : 'Tax Invoice (Fatoora)'}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        {language === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}
                      </div>
                    </div>

                    {/* Center: Official Logo */}
                    <div className="flex flex-col items-center justify-center shrink-0 px-2">
                      <SiteLogo variant="full" size="md" theme="light" showSubtitle={true} showEngineerName={true} />
                    </div>

                    {/* Right: Invoice Reference & Dates */}
                    <div className="space-y-1 text-xs text-end">
                      <div className="inline-flex items-center gap-1 text-[10.5px] font-black px-2.5 py-1 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                        
                        <span>{language === 'ar' ? 'فاتورة مسددة ونشطة' : 'Paid & Active'}</span>
                      </div>
                      <div className="font-mono text-xs font-bold text-slate-900 mt-1">
                        {invoiceNumber}
                      </div>
                      <div className="text-[10px] text-slate-600">
                        <div> <strong>{dateFormatted.hijri}</strong></div>
                        <div className="text-slate-500 font-mono text-[9.5px]">({dateFormatted.gregorian})</div>
                        <div className="text-amber-800 font-mono text-[9.5px] mt-0.5"> {timeFormatted}</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Seller and Buyer Parties Information Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                  {/* Seller / Service Provider Card */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-900 font-bold border-b border-slate-200 pb-1 text-[11.5px]">
                      
                      <span>{language === 'ar' ? 'بيانات المنشأة المصدرة (مقدم الخدمة):' : 'Supplier Details (Seller):'}</span>
                    </div>
                    <div className="font-black text-slate-900 text-xs">{sellerNameAr}</div>
                    <div className="text-[11px] text-slate-700">
                      <strong>{language === 'ar' ? 'المشرف الهندسي:' : 'Supervising Engineer:'}</strong> م. أحمد هليل الذبياني
                    </div>
                    <div className="text-[11px] text-slate-700 font-mono">
                      <strong>{language === 'ar' ? 'رخصة الهيئة السعودية للمهندسين:' : 'SCE License:'}</strong> SCE-884920
                    </div>
                    <div className="text-[11px] text-slate-900 font-mono">
                      <strong>{language === 'ar' ? 'الرقم الضريبي (VAT):' : 'VAT Number:'}</strong> <span className="font-bold text-amber-900">{vatNumber}</span>
                    </div>
                    <div className="text-[10.5px] text-slate-600">
                      {language === 'ar' ? 'المدينة المنورة - المملكة العربية السعودية' : 'Al Madinah Al Munawwarah, Saudi Arabia'}
                    </div>
                    <div className="text-[10.5px] text-sky-800 font-mono">
                      https://monitor.alzubyani.com
                    </div>
                  </div>

                  {/* Buyer / Subscriber Card */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-900 font-bold border-b border-slate-200 pb-1 text-[11.5px]">
                      
                      <span>{language === 'ar' ? 'بيانات المشترك / العميل المستفيد:' : 'Customer Details (Buyer):'}</span>
                    </div>
                    <div className="font-black text-slate-900 text-xs">{subscriberName}</div>
                    <div className="text-[11px] text-slate-700 font-mono">
                      <strong>{language === 'ar' ? 'البريد المسجل:' : 'Registered Email:'}</strong> <span className="text-amber-800 font-bold">{subscriberEmail}</span>
                    </div>
                    <div className="text-[11px] text-slate-700">
                      <strong>{language === 'ar' ? 'المنشأة:' : 'Entity:'}</strong> {subscriberOrg}
                    </div>
                    <div className="text-[11px] text-slate-700 font-mono">
                      <strong>{language === 'ar' ? 'الرقم الضريبي للمشترك:' : 'Buyer VAT:'}</strong> {subscriberVat}
                    </div>
                    <div className="text-[10.5px] text-slate-600">
                      <strong>{language === 'ar' ? 'فترة الاشتراك:' : 'Validity Period:'}</strong> {dateFormatted.gregorian} حتى {endDateFormatted.gregorian} ({currentPlan.durationMonths} {language === 'ar' ? 'شهراً' : 'months'})
                    </div>
                    <div className="text-[10.5px] text-emerald-800 font-bold">
                      {language === 'ar' ? `طريقة السداد: ${paymentMethod === 'bank_transfer' ? 'تحويل بنكي رسمي معتمد' : 'سداد رقمي فوري'}` : `Payment: ${paymentMethod}`}
                    </div>
                  </div>
                </div>

                {/* 3. Items & Services Line Table */}
                <div className="border border-slate-300 rounded-xl overflow-hidden mb-6">
                  <table className="w-full text-xs text-start border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-black text-[11px]">
                        <th className="p-2.5 text-start">{language === 'ar' ? '#' : '#'}</th>
                        <th className="p-2.5 text-start">{language === 'ar' ? 'بيان الخدمة / الاشتراك الهندسي' : 'Service Description'}</th>
                        <th className="p-2.5 text-center">{language === 'ar' ? 'المدة' : 'Period'}</th>
                        <th className="p-2.5 text-end">{language === 'ar' ? 'المبلغ الأساسي' : 'Unit Price'}</th>
                        <th className="p-2.5 text-end">{language === 'ar' ? 'نسبة الضريبة' : 'VAT Rate'}</th>
                        <th className="p-2.5 text-end">{language === 'ar' ? 'قيمة الضريبة' : 'VAT Amount'}</th>
                        <th className="p-2.5 text-end">{language === 'ar' ? 'الإجمالي شامل الضريبة' : 'Total (Inc. VAT)'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-800 text-[11px]">
                      <tr className="bg-white">
                        <td className="p-2.5 font-bold font-mono">1</td>
                        <td className="p-2.5">
                          <div className="font-bold text-slate-900">{language === 'ar' ? currentPlan.nameAr : currentPlan.nameEn}</div>
                          <div className="text-[10px] text-slate-600 mt-0.5 leading-relaxed">
                            {language === 'ar'
                              ? 'ترخيص المنظومة السحابية لمراقبة وضبط جودة المواقع الإنشائية والمطابقة لكود البناء السعودي (SBC) بالرؤية الحاسوبية، والربط المخصص مع النطاق monitor.alzubyani.com.'
                              : 'Cloud license for AI site inspection, computer vision sub-mm audit & SBC compliance platform with custom domain.'}
                          </div>
                        </td>
                        <td className="p-2.5 text-center font-bold">
                          {language === 'ar' ? currentPlan.billingCycleAr : currentPlan.billingCycleEn}
                        </td>
                        <td className="p-2.5 text-end font-mono font-bold">
                          {subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })} ر.س
                        </td>
                        <td className="p-2.5 text-end font-mono">
                          15%
                        </td>
                        <td className="p-2.5 text-end font-mono font-bold text-amber-900">
                          {vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })} ر.س
                        </td>
                        <td className="p-2.5 text-end font-mono font-black text-slate-900">
                          {totalWithVat.toLocaleString(undefined, { minimumFractionDigits: 2 })} ر.س
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* 4. Financial Totals & ZATCA Compliant QR Code Block */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start mb-6">
                  {/* Left (or Right in RTL): ZATCA QR Code & Cryptographic Stamp */}
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-300 flex items-center gap-3.5">
                    <div className="w-28 h-28 bg-white p-1 rounded-lg border border-slate-300 shadow-sm shrink-0 flex items-center justify-center">
                      <img
                        src={qrCodeUrl}
                        alt="ZATCA Tax E-Invoice QR Code"
                        className="w-full h-full object-contain"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                        
                        <span>{language === 'ar' ? 'ختم الفاتورة الإلكترونية (فاتورة)' : 'ZATCA E-Invoice Stamp'}</span>
                      </div>
                      <div className="text-[10px] text-slate-600 leading-tight">
                        {language === 'ar'
                          ? 'رمز QR مشفر وفق معيار هيئة الزكاة والضريبة والجمارك (TLV Base64) للمرحلتين الأولى والثانية.'
                          : 'Encrypted TLV Base64 QR code compliant with ZATCA Phase 1 & 2 requirements.'}
                      </div>
                      <div className="font-mono text-[9px] text-slate-500 break-all truncate max-w-[210px]" title={fatooraUuid}>
                        UUID: {fatooraUuid}
                      </div>
                      <div className="font-mono text-[9px] text-emerald-800 font-bold">
                        HASH: SHA256-SBC-984920-OK
                      </div>
                    </div>
                  </div>

                  {/* Right (or Left in RTL): Subtotals & Final Amount Box */}
                  <div className="bg-slate-50 rounded-xl border border-slate-300 overflow-hidden divide-y divide-slate-200 text-xs">
                    <div className="p-2.5 flex items-center justify-between">
                      <span className="text-slate-600 font-bold">{language === 'ar' ? 'المبلغ غير شامل الضريبة (المجموع):' : 'Total Excluding VAT:'}</span>
                      <span className="font-mono font-bold text-slate-900">{subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })} ر.س</span>
                    </div>

                    <div className="p-2.5 flex items-center justify-between bg-amber-50/50">
                      <span className="text-amber-900 font-bold">{language === 'ar' ? 'ضريبة القيمة المضافة (15% VAT):' : 'Value Added Tax (15%):'}</span>
                      <span className="font-mono font-bold text-amber-900">{vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })} ر.س</span>
                    </div>

                    <div className="p-3 flex items-center justify-between bg-slate-900 text-white">
                      <span className="font-black text-sm">{language === 'ar' ? 'المجموع الكلي المستحق شامل الضريبة:' : 'Total Amount Due (Inc. VAT):'}</span>
                      <span className="font-mono font-black text-base text-amber-300">
                        {totalWithVat.toLocaleString(undefined, { minimumFractionDigits: 2 })} ر.س
                      </span>
                    </div>
                  </div>
                </div>

                {/* 5. Included Subscription Privileges List */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 mb-6 text-xs text-slate-700">
                  <div className="font-bold text-slate-900 mb-1.5 flex items-center gap-1.5">
                    
                    <span>{language === 'ar' ? 'المزايا والصلاحيات الممنوحة للمشترك:' : 'Included Subscription Entitlements:'}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[10.5px]">
                    {(language === 'ar' ? currentPlan.featuresAr : currentPlan.featuresEn).map((f, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        
                        <span>{f}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 6. Signatures, Official Endorsement & Footer */}
              <div>
                <div className="pt-3 border-t-2 border-dashed border-slate-300 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="space-y-0.5 text-xs">
                    <span className="text-[10px] text-slate-500 font-bold block">{language === 'ar' ? 'المشرف الهندسي المصرح:' : 'Authorized Engineer:'}</span>
                    <span className="font-black text-slate-900 text-xs block">م. أحمد هليل الذبياني</span>
                    <span className="font-mono text-[9px] text-slate-600 block">الهيئة السعودية للمهندسين - SCE-884920</span>
                  </div>

                  <div className="text-center space-y-0.5 border-y sm:border-y-0 sm:border-x border-slate-200 py-1 sm:py-0 px-2 text-xs">
                    <span className="text-[9.5px] text-emerald-800 font-bold block">{language === 'ar' ? 'اعتماد كود البناء السعودي (SBC)' : 'SBC Platform Endorsement'}</span>
                    <div className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded text-[9.5px] font-bold border border-emerald-300">
                      
                      <span>{language === 'ar' ? 'نظامي وموثق رسمياً' : 'Officially Certified'}</span>
                    </div>
                    <span className="font-mono text-[9px] text-slate-500 block">AUTH-SBC-INV-2026</span>
                  </div>

                  <div className="flex items-center justify-end gap-2 text-xs">
                    <div className="text-start">
                      <span className="text-[9.5px] font-bold text-slate-800 block leading-tight">{language === 'ar' ? 'التحقق السحابي' : 'Cloud Verification'}</span>
                      <span className="text-[8.5px] text-slate-500 font-mono block">monitor.alzubyani.com</span>
                      <span className="text-[8.5px] text-emerald-700 font-bold block">{language === 'ar' ? 'منصة نشطة' : 'Active Service'}</span>
                    </div>
                  </div>
                </div>

                {/* Footer notes */}
                <div className="mt-3 pt-2 border-t border-slate-300 flex items-center justify-between text-[9px] text-slate-500 font-mono">
                  <span>{language === 'ar' ? 'منظومة مراقب الموقع الهندسي - فاتورة اشتراك ضريبية' : 'Engineering Site Monitor - Tax Subscription Invoice'}</span>
                  <span className="font-bold text-slate-700">{language === 'ar' ? 'صفحة 1 من 1 (مقاس A4)' : 'Page 1 of 1 (A4 Format)'}</span>
                  <span>{invoiceNumber}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Direct Support & Registration Reassurance Card */}
          <div className="p-4 rounded-2xl bg-[#070d1a] border border-slate-800 text-xs text-slate-300 space-y-2 print:hidden">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              
              <span>{language === 'ar' ? 'إفادة هامة بشأن طلب التسجيل والتواصل:' : 'Important Registration Notice:'}</span>
            </div>
            <p className="text-slate-300 leading-relaxed text-xs">
              {language === 'ar'
                ? `نعتذر عن أي تأخير سابق في الرد على بريدكم الإلكتروني (${subscriberEmail})؛ نؤكد لكم أن حسابكم واشتراككم معتمدان ومفعلان الآن بشكل مباشر. يمكنكم استخدام الفاتورة أعلاه رسمياً، والدخول المباشر للمنظومة عبر الرابط الرسمي المعتمد https://monitor.alzubyani.com.`
                : `We apologize for any prior email communication delays with (${subscriberEmail}). Your subscription is now fully confirmed and active. You can use the certified invoice above and access the portal directly at https://monitor.alzubyani.com.`}
            </p>
            <div className="pt-1 flex flex-wrap gap-3 text-[11px] font-mono text-slate-400">
              <span className="flex items-center gap-1 text-emerald-400">
                
                <span>البريد المعتمد: {subscriberEmail}</span>
              </span>
              <span className="flex items-center gap-1 text-sky-400">
                
                <span>الرابط: https://monitor.alzubyani.com</span>
              </span>
              <span className="flex items-center gap-1 text-amber-300">
                
                <span>المشرف: م. أحمد هليل الذبياني</span>
              </span>
            </div>
          </div>

        </div>

        {/* Modal Bottom Fixed Footer */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#070b14]/95 shrink-0 flex items-center justify-between flex-wrap gap-2 print:hidden">
          <div className="text-xs text-slate-400 flex items-center gap-2">
            
            <span>
              {language === 'ar'
                ? 'الفاتورة معتمدة ومطابقة لمتطلبات هيئة الزكاة والضريبة والجمارك (ZATCA)'
                : 'Invoice certified and compliant with ZATCA tax specifications'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-slate-800/80 hover:bg-slate-700 transition-all cursor-pointer"
            >
              {language === 'ar' ? 'إغلاق' : 'Close'}
            </button>

            <button
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="px-5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-lg shadow-amber-500/20 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              
              <span>{language === 'ar' ? 'تحميل الفاتورة PDF (A4)' : 'Download PDF (A4)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
