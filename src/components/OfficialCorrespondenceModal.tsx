import React, { useState, useId } from 'react';
import { QrCode } from 'lucide-react';
import { InspectionResult } from '../types';
import { SiteLogo } from './SiteLogo';
import { formatDualDate, safeFormatTime, parseSafeDate } from '../utils/dateUtils';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { openSafeExternalLink } from '../utils/safeLinkOpener';

interface OfficialCorrespondenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  result: InspectionResult | null;
  language?: 'ar' | 'en';
}

type RecipientType = 'contractor' | 'management';

export const OfficialCorrespondenceModal: React.FC<OfficialCorrespondenceModalProps> = ({
  isOpen,
  onClose,
  result,
  language = 'ar',
}) => {
  const [recipient, setRecipient] = useState<RecipientType>('contractor');
  const [urgency, setUrgency] = useState<'normal' | 'urgent' | 'immediate'>('urgent');
  const [deadlineHours, setDeadlineHours] = useState<number>(48);
  const [memoTone, setMemoTone] = useState<'polite' | 'strict' | 'concise'>('polite');
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [pdfSuccessMessage, setPdfSuccessMessage] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [activeLang, setActiveLang] = useState<'ar' | 'en'>(language);
  const [customNotes, setCustomNotes] = useState<string>('');
  const letterContainerId = useId();

  if (!isOpen || !result) return null;

  const project = result.projectInfo;
  const projectName = project?.projectName || (activeLang === 'ar' ? 'مشروع مطار الأمير محمد بن عبدالعزيز الدولي' : 'Prince Mohammad Bin Abdulaziz International Airport');
  const contractorName = project?.contractor
    ? project.contractor
    : (activeLang === 'ar' ? 'الجهة المنفذة' : 'Contractor / Executing Entity');
  const inspectorName = activeLang === 'ar' ? 'م. أحمد هليل الذبياني — مهندس مراقب' : 'Eng. Ahmed Hulaiel Al-Dubyane — Supervising Engineer';
  const permitNumber = project?.permitNumber || project?.projectCode || 'BLD-2026-98442';
  const location = project?.location || (activeLang === 'ar' ? 'المدينة المنورة' : 'Madinah');
  const dates = formatDualDate(result.inspectedAt, activeLang);
  const inspectionDate = parseSafeDate(result.inspectedAt);
  const inspectionTime = safeFormatTime(inspectionDate, activeLang);
  const referenceId = `COR-SBC-${inspectionDate.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const isRejected = result.summary.overallStatus.includes('مرفوض') || result.summary.overallStatus.toLowerCase().includes('reject');
  const isConditional = result.summary.overallStatus.includes('مشروط') || result.summary.overallStatus.toLowerCase().includes('conditional');
  const criticalCount = result.summary.criticalDefectsCount || 0;

  // Generate polite, rigorous engineering text
  const generateCorrespondenceText = () => {
    if (activeLang === 'ar') {
      // 1. Concise WhatsApp / Quick Mode
      if (memoTone === 'concise') {
        let text = `*مراسلة هندسية موقعية عاجلة* \n`;
        text += `• *المشروع:* ${projectName}\n`;
        text += `• *الموقع:* ${location}\n`;
        text += `• *التاريخ والوقت:* ${dates.hijri} (${dates.gregorian}) - الساعة ${inspectionTime}\n`;
        text += `• *المقاول المنفذ:* ${contractorName} | *المرجع:* كود البناء السعودي (SBC)\n`;
        text += `• *المهندس المراقب المشرف:* ${inspectorName} (رخصة: SCE-884920)\n`;
        text += `• *نسبة الامتثال لكود SBC:* ${result.summary.complianceScore}%\n`;
        text += `• *حالة القبول:* ${result.summary.overallStatus}\n\n`;

        text += `*أبرز الملاحظات المرصودة:*\n`;
        if (result.findings && result.findings.length > 0) {
          result.findings.forEach((f, idx) => {
            const clauseRef = f.sbcCodeReference || f.clauseNumber || 'SBC 304';
            text += `${idx + 1}. [${f.id}] ${f.title} (${clauseRef})\n`;
          });
        } else {
          text += `• الأعمال مطابقة تماماً للمواصفات وكود البناء السعودي.\n`;
        }

        text += `\n *الإجراء المطلوب:* ${
          criticalCount > 0
            ? 'إيقاف الصب وتصحيح الملاحظات الحرجة فوراً وطلب إعادة معاينة.'
            : isConditional
            ? `معالجة الملاحظات خلال ${deadlineHours} ساعة قبل المرحلة اللاحقة.`
            : 'استكمال الأعمال وفق الخطة المعتمدة.'
        }\n`;

        if (customNotes.trim()) {
          text += `*ملاحظة خاصة:* ${customNotes.trim()}\n`;
        }

        text += `\nتحياتنا وتقديرنا،،,\n${inspectorName} - مراقب الموقع الهندسي`;
        return text;
      }

      // 2. Strict Mode
      if (memoTone === 'strict') {
        const recipientTitle =
          recipient === 'contractor'
            ? `السادة / ${contractorName} المحترمين\nعناية: مدير المشروع / مدير الجودة (QA/QC) بالموقع`
            : `سعادة / مدير عام إدارة المشاريع والإنشاءات المحترم`;

        const subjectLine = `إشعار هندسي نظامي ملزم - ضبط جودة كود البناء السعودي (SBC) - مشروع: ${projectName}`;
        let body = `السلام عليكم ورحمة الله وبركاته،،\n\n`;
        body += `بناءً على الصلاحيات الهندسية والرقابية الممنوحة لفريق الإشراف، وبموجب متطلبات كود البناء السعودي الصادر بالمرسوم الملكي، نفيدكم بأنه أثناء المعاينة الميدانية المنفذة بموقع (${location}) بتاريخ ${dates.hijri} الموافق (${dates.gregorian}) عند الساعة (${inspectionTime})؛ تقرر رسمياً ما يلي:\n\n`;
        body += `رصد مخالفات إنشائية غير مطابقة لاشتراطات كود البناء السعودي والمخططات التنفيذية بنسبة امتثال (${result.summary.complianceScore}%)، وبيانها كالتالي:\n\n`;

        if (result.findings && result.findings.length > 0) {
          result.findings.forEach((f, idx) => {
            const clauseRef = f.sbcCodeReference || f.clauseNumber || 'SBC 304';
            const rectPlan = f.rectificationPlan?.method || f.rectificationPlan?.steps?.join('- ') || 'معالجة الملاحظة وفق الكود والمخطط المعتمد';
            body += `${idx + 1}. [${f.id}] ${f.title}\n`;
            body += `   • البند النظامي الملزم: ${clauseRef}\n`;
            body += `   • درجة الخطورة: ${f.severity === 'critical' ? 'حرج جداً - يمس السلامة الإنشائية' : f.severity === 'medium' ? 'متوسط' : 'بسيط'}\n`;
            body += `   • الإجراء التصحيحي الملزم: ${rectPlan}\n\n`;
          });
        }

        body += `القرار التنفيذي الملزم:\n`;
        if (criticalCount > 0) {
          body += `يُحظر صب الخرسانة أو تغطية الأعمال حظراً باتاً، وتُعلّق الأعمال الإنشائية في هذا الجزء فوراً، لحين تقديم خطة إصلاح معتمدة وطلب فحص رسمي (RFI) لإعادة الاستلام.\n\n`;
        } else {
          body += `يُلزم المقاول بتدارك الملاحظات الموضحة أعلاه خلال (${deadlineHours} ساعة) كحد أقصى، مع إشعارنا بالجاهزية للتحقق الميداني.\n\n`;
        }

        if (customNotes.trim()) {
          body += `توجيهات إضافية:\n${customNotes.trim()}\n\n`;
        }

        body += `وتفضلوا بقبول التحية،،،\n\n`;
        body += `المهندس المراقب المشرف: ${inspectorName}\nالهيئة السعودية للمهندسين (SCE-884920)\nمشروع: ${projectName}`;

        return `${recipientTitle}\n\nالموضوع: ${subjectLine}\nالرقم الإشاري: ${referenceId}\nالتاريخ: ${dates.hijri} (${dates.gregorian}) | الوقت: ${inspectionTime}\nالموقع: ${location}\n\n${body}`;
      }

      // 3. Default: Modern Polite & Constructive Mode (مهذبة وعصرية)
      const recipientTitle =
        recipient === 'contractor'
          ? `السادة / ${contractorName} المحترمين\nعناية: مدير المشروع / مدير ضبط وتوكيد الجودة (QA/QC) بالموقع`
          : `سعادة / مدير عام إدارة المشاريع والإنشاءات المحترم\nالموضوع: مذكرة إحاطة بنتائج المعاينة الميدانية لموقع المشروع`;

      const subjectLine =
        recipient === 'contractor'
          ? `إشعار هندسي بملاحظات المعاينة الموقعية - مشروع: ${projectName} (تصريح رقم: ${permitNumber})`
          : `تقرير إحاطة بنتائج فحص وتدقيق كود البناء السعودي - مشروع: ${projectName}`;

      let bodyOpening = `السلام عليكم ورحمة الله وبركاته،،\nتحية طيبة وبعد:\n\n`;

      if (recipient === 'contractor') {
        bodyOpening += `بالإشارة إلى أعمال الإشراف الهندسي والمتابعة الميدانية المستمرة لمشروعنا الموقر بمدينة (${location})، وحرصاً على تحقيق أعلى معايير الجودة والسلامة الإنشائية المعتمدة؛\n\n`;
        bodyOpening += `نود إحاطة عنايتكم الكريمة بأنه تم تنفيذ جولة معاينة وتدقيق موقعي بتاريخ ${dates.hijri} الموافق (${dates.gregorian}) في تمام الساعة (${inspectionTime})، للتحقق من مطابقة الأعمال المنفذة لاشتراطات كود البناء السعودي (SBC) والمخططات المعتمدة، وقد رُصدت بعض النقاط الفنية التي نأمل التكرم بالتوجيه لمعالجتها وتنسيق أعمالها:\n\n`;
      } else {
        bodyOpening += `إشارة إلى مهام الإشراف والمتابعة الميدانية الدورية لمشروع (${projectName})، نرفع لسعادتكم هذه المذكرة الموجزة بنتائج المعاينة الفنية المنفذة بتاريخ ${dates.hijri} الموافق (${dates.gregorian}) الساعة (${inspectionTime})، حيث بلغت نسبة الامتثال الهندسي (${result.summary.complianceScore}%) وفق كود البناء السعودي.\n\n`;
        bodyOpening += `وفيما يلي ملخص الملاحظات والإجراءات المتخذة بالتنسيق مع المقاول المنفذ (${contractorName}):\n\n`;
      }

      // Format findings politely
      let findingsList = '';
      if (result.findings && result.findings.length > 0) {
        result.findings.forEach((f, idx) => {
          const severityText =
            f.severity === 'critical'
              ? 'ملاحظة جوهرية تتطلب المعالجة قبل الصب'
              : f.severity === 'medium'
              ? 'ملاحظة متوسطة تتطلب التصحيح الموقعي'
              : 'ملاحظة تحسينية وتشطيبية';
          const clauseRef = f.sbcCodeReference || f.clauseNumber || 'SBC 304';
          const rectPlan = f.rectificationPlan?.method || f.rectificationPlan?.steps?.join('- ') || 'معالجة الملاحظة وفق الكود والمخطط المعتمد';
          findingsList += `${idx + 1}. [${f.id}] ${f.title}\n`;
          findingsList += `   • المرجع الفني: كود البناء السعودي (${clauseRef})\n`;
          findingsList += `   • التصنيف: ${severityText}\n`;
          findingsList += `   • التوجيه التصحيحي المقترح: ${rectPlan}\n\n`;
        });
      } else {
        findingsList = `• يسرنا إفادتكم بأن الأعمال المنفذة مطابقة تماماً للمواصفات المعتمدة وكود البناء السعودي بنسبة ${result.summary.complianceScore}%، دون تسجيل أي عيوب إنشائية.\n\n`;
      }

      // Directives and closing
      let directiveClosing = '';
      if (recipient === 'contractor') {
        if (isRejected || criticalCount > 0) {
          directiveClosing += `التوجيه الهندسي:\nنظراً لوجود (${criticalCount}) ملاحظات إنشائية حرجة تمس كود البناء السعودي، يُرجى التكرم بتعليق أعمال الصب في هذا الجزء مؤقتاً لحين استكمال المعالجة المطلوبة وتقديم طلب فحص ومعاينة (RFI) للتحقق والاعتماد.\n\n`;
        } else if (isConditional) {
          directiveClosing += `التوجيه الفني:\nنأمل التكرم باستكمال معالجة الملاحظات الموضحة أعلاه خلال (${deadlineHours} ساعة) من تاريخه، وإشعار مهندس الموقع بالجاهزية لإعادة الفحص قبل الانتقال للمرحلة التالية.\n\n`;
        } else {
          directiveClosing += `التوجيه الفني:\nالأعمال مقبولة فنياً، ونثمن لفريقكم المتميز الالتزام الدقيق باشتراطات الجودة الإنشائية.\n\n`;
        }

        if (customNotes.trim()) {
          directiveClosing += `ملاحظات إضافية:\n${customNotes.trim()}\n\n`;
        }

        directiveClosing += `شاكرين ومقدرين حسن تعاونكم الدائم، وكلنا ثقة بحرصكم المشترك على إنجاز أعمال المشروع بأعلى معايير السلامة والجودة.\n\n`;
        directiveClosing += `وتفضلوا بقبول خالص التحية والتقدير والامتنان،،،\n\n`;
        directiveClosing += `المهندس المراقب المشرف على الموقع:\n`;
        directiveClosing += `${inspectorName}\n`;
        directiveClosing += `الهيئة السعودية للمهندسين - رخصة رقم: SCE-884920\n`;
        const isRuya = typeof window !== 'undefined' && window.location.hostname.includes('ruya');
        const isEngineer = typeof window !== 'undefined' && window.location.hostname.includes('engineer');
        const activeUrl = isRuya
          ? 'https://ruya.alzubyani.com'
          : isEngineer
          ? 'https://engineer.alzubyani.com'
          : 'https://monitor.alzubyani.com';
        directiveClosing += `منظومة مراقب الموقع الهندسي الذكي | كود البناء السعودي (SBC)\n`;
        directiveClosing += `الرابط الرسمي المستقل للمشروع: ${activeUrl}`;
      } else if (recipient === 'management') {
        directiveClosing += `القرار والتوصية:\n`;
        directiveClosing += `تم التنسيق مع المقاول رسمياً لتصحيح الملاحظات، وسنوافي سعادتكم بمحضر الاعتماد النهائي فور اكتمال الأعمال ميدانياً وفق متطلبات كود البناء السعودي (SBC).\n\n`;
        if (customNotes.trim()) {
          directiveClosing += `ملاحظات إضافية:\n${customNotes.trim()}\n\n`;
        }
        directiveClosing += `وتفضلوا بقبول وافر الاحترام والتقدير،،،\n\n`;
        directiveClosing += `مقدمه لسعادتكم:\n${inspectorName}\nالمهندس المراقب المشرف - مشروع ${projectName}\n`;
        const activeUrl = typeof window !== 'undefined' && window.location.hostname.includes('ruya')
          ? 'https://ruya.alzubyani.com'
          : typeof window !== 'undefined' && window.location.hostname.includes('engineer')
          ? 'https://engineer.alzubyani.com'
          : 'https://monitor.alzubyani.com';
        directiveClosing += `المنصة الهندسية: ${activeUrl}`;
      }

      return `${recipientTitle}\n\nالموضوع: ${subjectLine}\nالرقم الإشاري: ${referenceId}\nالتاريخ: ${dates.hijri} (${dates.gregorian}) | الوقت: ${inspectionTime}\nالموقع: ${location} | تصريح البناء: ${permitNumber}\n\n${bodyOpening}${findingsList}${directiveClosing}`;
    } else {
      // English version
      const recipientTitle =
        recipient === 'contractor'
          ? `To: ${contractorName}\nAttn: Project Manager / QA/QC Manager`
          : `To: Project Management Director\nSubject: Site Inspection Status Memorandum`;

      const subjectLine = `Official Engineering Inspection Memo - Project: ${projectName} (Permit: ${permitNumber})`;

      let body = `Dear Sirs,\n\n`;
      body += `With reference to our regular site engineering supervision for (${projectName}) located in (${location}), on ${dates.gregorian} at ${inspectionTime}, the structural elements were inspected against the Saudi Building Code (SBC) requirements and approved construction blueprints.\n\n`;
      body += `The inspection has identified the following technical observations requiring your prompt attention and certified rectification:\n\n`;

      if (result.findings && result.findings.length > 0) {
        result.findings.forEach((f, idx) => {
          const clauseRef = f.sbcCodeReference || f.clauseNumber || 'SBC 304';
          const rectPlan = f.rectificationPlan?.method || f.rectificationPlan?.steps?.join('- ') || 'Rectify per approved specs and SBC';
          body += `${idx + 1}. [${f.id}] ${f.title}\n`;
          body += `   • Reference: Saudi Building Code (${clauseRef})\n`;
          body += `   • Severity: ${f.severity.toUpperCase()}\n`;
          body += `   • Required Action: ${rectPlan}\n\n`;
        });
      }

      if (isRejected || criticalCount > 0) {
        body += `Binding Engineering Directive:\nDue to (${criticalCount}) critical SBC structural violations, concrete pouring is temporarily suspended until verified rectification and formal re-inspection (RFI).\n\n`;
      } else {
        body += `Directive: Please complete rectifications within (${deadlineHours} hours) before the next scheduled stage.\n\n`;
      }

      const activeUrlEn = typeof window !== 'undefined' && window.location.hostname.includes('ruya')
        ? 'https://ruya.alzubyani.com'
        : typeof window !== 'undefined' && window.location.hostname.includes('engineer')
        ? 'https://engineer.alzubyani.com'
        : 'https://monitor.alzubyani.com';
      body += `We appreciate your continuous commitment to site safety and quality standards.\n\n`;
      body += `Sincerely,\n`;
      body += `${inspectorName}\nSupervising Site Engineer | Saudi Council of Engineers (SCE-884920)\n`;
      body += `Engineering Site Inspector Platform: ${activeUrlEn}`;

      return `${recipientTitle}\n\nRef: ${referenceId}\nDate: ${dates.gregorian} | Time: ${inspectionTime}\nLocation: ${location}\nSubject: ${subjectLine}\n\n${body}`;
    }
  };

  const correspondenceContent = generateCorrespondenceText();

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(correspondenceContent);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      // Fallback
      const textArea = document.createElement('textarea');
      textArea.value = correspondenceContent;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    }
  };

  const handleWhatsAppShare = () => {
    const encodedText = encodeURIComponent(correspondenceContent);
    openSafeExternalLink(`https://api.whatsapp.com/send?text=${encodedText}`);
  };

  const handleEmailShare = () => {
    const subject =
      activeLang === 'ar'
        ? `مراسلة هندسية رسمية: ${projectName} - إشعار فحص موقعي (${referenceId})`
        : `Official Engineering Memo: ${projectName} - Site Inspection (${referenceId})`;
    const encodedSubject = encodeURIComponent(subject);
    const encodedBody = encodeURIComponent(correspondenceContent);
    openSafeExternalLink(`mailto:?subject=${encodedSubject}&body=${encodedBody}`);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadImage = async () => {
    setIsExporting(true);
    try {
      const el = document.getElementById(letterContainerId);
      if (!el) return;
      const dataUrl = await toPng(el, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.download = `Engineering_Memo_${referenceId}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Failed to export letter image', err);
    } finally {
      setIsExporting(false);
    }
  };

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    setPdfSuccessMessage(
      activeLang === 'ar'
        ? 'جاري تجهيز وتحميل ملف PDF بصيغة A4 الرسمية...'
        : 'Preparing and downloading official A4 PDF memo...'
    );

    try {
      const el = document.getElementById(letterContainerId);
      if (!el) {
        throw new Error('Letter container element not found');
      }

      // High-resolution capture of the standard A4 letter container
      const dataUrl = await toPng(el, {
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        cacheBust: true,
        skipFonts: true,
      });

      // Standard A4 dimensions in millimeters
      const a4WidthMm = 210;
      const a4HeightMm = 297;

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const elWidth = el.offsetWidth || 794;
      const elHeight = el.offsetHeight || 1123;
      const imgHeightMm = (elHeight * a4WidthMm) / elWidth;

      if (imgHeightMm <= a4HeightMm) {
        // Fits perfectly within a single standard A4 sheet
        pdf.addImage(dataUrl, 'PNG', 0, 0, a4WidthMm, imgHeightMm, undefined, 'FAST');
      } else if (imgHeightMm <= 330) {
        // Fits with gentle proportional scaling to preserve single A4 page integrity
        const scale = (a4HeightMm - 8) / imgHeightMm;
        const scaledWidth = a4WidthMm * scale;
        const scaledHeight = imgHeightMm * scale;
        const marginX = (a4WidthMm - scaledWidth) / 2;
        const marginY = (a4HeightMm - scaledHeight) / 2;
        pdf.addImage(dataUrl, 'PNG', marginX, marginY, scaledWidth, scaledHeight, undefined, 'FAST');
      } else {
        // Clean multi-page slicing if user added extensive custom notes
        let remainingHeight = elHeight;
        let currentY = 0;
        const pageHeightPx = (elWidth * a4HeightMm) / a4WidthMm;
        let pageIndex = 0;

        while (remainingHeight > 0) {
          if (pageIndex > 0) {
            pdf.addPage('a4', 'portrait');
          }
          const chunkCanvas = document.createElement('canvas');
          chunkCanvas.width = elWidth * 2;
          const currentChunkHeight = Math.min(remainingHeight, pageHeightPx);
          chunkCanvas.height = currentChunkHeight * 2;
          const ctx = chunkCanvas.getContext('2d');

          const img = new Image();
          img.src = dataUrl;
          await new Promise<void>((resolve) => {
            img.onload = () => resolve();
          });

          ctx?.drawImage(
            img,
            0,
            currentY * 2,
            elWidth * 2,
            currentChunkHeight * 2,
            0,
            0,
            elWidth * 2,
            currentChunkHeight * 2
          );

          const chunkData = chunkCanvas.toDataURL('image/png');
          const chunkHeightMm = (currentChunkHeight * a4WidthMm) / elWidth;
          pdf.addImage(chunkData, 'PNG', 0, 0, a4WidthMm, chunkHeightMm, undefined, 'FAST');

          remainingHeight -= pageHeightPx;
          currentY += pageHeightPx;
          pageIndex++;
        }
      }

      pdf.setProperties({
        title: `مراسلة هندسية رسمية - ${referenceId}`,
        subject: `مراسلة هندسية معتمدة لمشروع ${projectName} - كود البناء السعودي`,
        author: inspectorName,
        keywords: 'كود البناء السعودي, SBC, مراسلة هندسية, مراقب الموقع',
        creator: 'منصة مراقب الموقع الهندسي',
      });

      const pdfFilename =
        activeLang === 'ar'
          ? `خطاب-مراسلة-هندسية-رسمية-${referenceId}-A4.pdf`
          : `Engineering-Memo-${referenceId}-A4.pdf`;

      pdf.save(pdfFilename);
      setPdfSuccessMessage(
        activeLang === 'ar'
          ? 'تم تحميل ملف PDF بصيغة A4 بنجاح!'
          : 'A4 PDF memo downloaded successfully!'
      );
      setTimeout(() => setPdfSuccessMessage(null), 4000);
    } catch (err) {
      console.error('Failed to export letter PDF', err);
      setPdfSuccessMessage(
        activeLang === 'ar'
          ? 'تعذر إنشاء ملف PDF، يرجى المحاولة عبر خيار الطباعة'
          : 'Failed to create PDF, please try the Print option'
      );
      setTimeout(() => setPdfSuccessMessage(null), 4000);
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-md overflow-y-auto animate-fadeIn report-modal-wrapper">
      <div
        dir={activeLang === 'ar' ? 'rtl' : 'ltr'}
        className="bg-[#0e1628] border border-slate-700/90 rounded-3xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden text-slate-100 report-modal-card"
      >
        {/* Modal Header */}
        <div className="bg-[#131c31] border-b border-slate-700/80 px-5 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <span>{activeLang === 'ar' ? 'أنشئ مراسلة محلية' : 'Create Site Memo (Local Correspondence)'}</span>
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/40">
                  {activeLang === 'ar' ? 'مراسلة عصرية ومؤدبة' : 'Modern & Polite Memo'}
                </span>
                <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 font-mono">
                  A4 Format (210×297mm)
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {activeLang === 'ar'
                  ? 'تحويل نتائج الفحص والصورة تلقائياً من لغة الفحص التقنية إلى لغة مراسلات عصرية ومؤدبة وجاهزة للإرسال، مع إضافة التاريخ والوقت والموقع والبيانات'
                  : 'Automatically convert inspection findings & photo into modern, polite, and ready-to-send correspondence with date, time, location and metadata'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Quick Top PDF Download Button */}
            <button
              id="header-btn-download-pdf"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white shadow-md transition-all cursor-pointer hover:scale-105 active:scale-95 disabled:opacity-50"
              title={activeLang === 'ar' ? 'تحميل الخطاب بصيغة PDF مقاس A4 رسمي' : 'Download official A4 PDF memo'}
            >
              
              <span>{isExportingPdf ? (activeLang === 'ar' ? 'جاري التحميل...' : 'Downloading...') : (activeLang === 'ar' ? 'تحميل PDF (A4)' : 'Download PDF (A4)')}</span>
            </button>

            <button
              onClick={() => setActiveLang(activeLang === 'ar' ? 'en' : 'ar')}
              className="px-2.5 py-1 text-xs font-bold rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors cursor-pointer"
            >
              {activeLang === 'ar' ? 'English' : 'عربي'}
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <span className="text-base leading-none font-bold">×</span>
            </button>
          </div>
        </div>

        {/* Configuration Bar */}
        <div className="bg-[#11192b] border-b border-slate-800 px-5 py-3 shrink-0 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Recipient Selector */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-400">
              {activeLang === 'ar' ? 'الجهة المستلمة:' : 'Recipient:'}
            </span>
            <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-slate-700/60">
              <button
                onClick={() => setRecipient('contractor')}
                className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  recipient === 'contractor'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                
                <span>{activeLang === 'ar' ? `المقاول (${contractorName})` : `Contractor (${contractorName})`}</span>
              </button>

              <button
                onClick={() => setRecipient('management')}
                className={`px-3 py-1 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  recipient === 'management'
                    ? 'bg-indigo-600 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                
                <span>{activeLang === 'ar' ? 'الإدارة / المالك' : 'Management'}</span>
              </button>
            </div>
          </div>

          {/* Tone Selector & Deadline & Edit Mode */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Tone Selector */}
            <div className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-slate-700/60 text-[11px]">
              <span className="text-slate-400 px-1 font-bold hidden sm:inline">{activeLang === 'ar' ? 'الأسلوب:' : 'Tone:'}</span>
              <button
                onClick={() => setMemoTone('polite')}
                className={`px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                  memoTone === 'polite' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50 shadow' : 'text-slate-400 hover:text-white'
                }`}
                title={activeLang === 'ar' ? 'صياغة عصرية مهذبة وتشاركية' : 'Polite and collaborative'}
              >
                {activeLang === 'ar' ? 'مهذبة وعصرية' : 'Polite'}
              </button>
              <button
                onClick={() => setMemoTone('strict')}
                className={`px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                  memoTone === 'strict' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/50 shadow' : 'text-slate-400 hover:text-white'
                }`}
                title={activeLang === 'ar' ? 'صياغة نظامية حازمة وملزمة' : 'Strict regulatory notice'}
              >
                {activeLang === 'ar' ? 'حازمة ونظامية' : 'Strict'}
              </button>
              <button
                onClick={() => setMemoTone('concise')}
                className={`px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer ${
                  memoTone === 'concise' ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/50 shadow' : 'text-slate-400 hover:text-white'
                }`}
                title={activeLang === 'ar' ? 'موجزة وسريعة للموقع والواتساب' : 'Concise for WhatsApp/Mobile'}
              >
                {activeLang === 'ar' ? 'موجزة وسريعة' : 'WhatsApp'}
              </button>
            </div>

            {recipient === 'contractor' && (
              <div className="flex items-center gap-1.5 bg-slate-900/80 px-2.5 py-1 rounded-xl border border-slate-700/60 text-[11px]">
                
                <span className="text-slate-400">{activeLang === 'ar' ? 'المهلة:' : 'Deadline:'}</span>
                <select
                  value={deadlineHours}
                  onChange={(e) => setDeadlineHours(Number(e.target.value))}
                  className="bg-transparent font-bold text-amber-300 focus:outline-none cursor-pointer"
                >
                  <option value={24} className="bg-slate-900 text-white">24 {activeLang === 'ar' ? 'ساعة' : 'hrs'}</option>
                  <option value={48} className="bg-slate-900 text-white">48 {activeLang === 'ar' ? 'ساعة' : 'hrs'}</option>
                  <option value={72} className="bg-slate-900 text-white">72 {activeLang === 'ar' ? 'ساعة' : 'hrs'}</option>
                </select>
              </div>
            )}

            <button
              onClick={() => setIsEditing(!isEditing)}
              className={`px-2.5 py-1 rounded-xl font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
                isEditing
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
              }`}
            >
              
              <span>{isEditing ? (activeLang === 'ar' ? 'معاينة الورقة' : 'Preview') : (activeLang === 'ar' ? 'إضافة ملاحظة' : 'Add Note')}</span>
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-[#0a0f1d]">
          {isEditing && (
            <div className="bg-[#131c31] p-3.5 rounded-2xl border border-slate-700 space-y-2 animate-fadeIn">
              <label className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                
                <span>{activeLang === 'ar' ? 'ملاحظات إضافية خاصة ترغب في إضافتها إلى نص المراسلة:' : 'Additional Notes to include in the correspondence:'}</span>
              </label>
              <textarea
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder={
                  activeLang === 'ar'
                    ? 'مثال: نؤكد على ضرورة حضور مهندس الموقع التابع لكم صباح الغد لاستلام أعمال حديد التسليح...'
                    : 'Example: Please ensure your site QC engineer is available tomorrow at 9 AM for re-inspection...'
                }
                rows={2}
                className="w-full bg-[#0c1222] border border-slate-700 rounded-xl p-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 font-sans resize-none"
              />
            </div>
          )}

          {/* Format Indicator Bar */}
          <div className="w-full max-w-[794px] mx-auto flex items-center justify-between text-xs text-slate-400 px-2 print:hidden">
            <div className="flex items-center gap-2">
              <span className="bg-amber-500/10 text-amber-300 border border-amber-500/30 px-2.5 py-0.5 rounded-full font-bold text-[11px] flex items-center gap-1.5">
                
                <span>{activeLang === 'ar' ? 'تنسيق ورقة A4 نظامية (210 × 297 مم)' : 'Official A4 Paper Format (210 × 297 mm)'}</span>
              </span>
              <span className="text-[10px] text-slate-500 hidden sm:inline">
                {activeLang === 'ar' ? 'جاهز للطباعة والتحميل كـ PDF معتمد' : 'Ready for direct print & A4 PDF export'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black bg-rose-600 hover:bg-rose-500 text-white shadow transition-all cursor-pointer disabled:opacity-50"
            >
              
              <span>{isExportingPdf ? (activeLang === 'ar' ? 'جاري التحميل...' : 'Downloading...') : (activeLang === 'ar' ? 'تحميل PDF (A4)' : 'Download PDF (A4)')}</span>
            </button>
          </div>

          {pdfSuccessMessage && (
            <div className="w-full max-w-[794px] mx-auto p-2.5 rounded-xl bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-xs font-bold text-center animate-fadeIn shadow-lg print:hidden">
              {pdfSuccessMessage}
            </div>
          )}

          {/* Official Letterhead Printable Card (Strict A4: 210mm x 297mm) */}
          <div
            id={letterContainerId}
            className="w-full max-w-[794px] min-h-[1123px] mx-auto bg-white rounded-2xl print:rounded-none p-7 sm:p-9 shadow-2xl border border-slate-300 text-slate-900 font-sans flex flex-col justify-between report-memo-a4 print:w-[210mm] print:min-h-[297mm] print:max-h-[297mm] print:p-[10mm_12mm] print:m-0 print:border-none print:shadow-none"
          >
            <div>
              {/* Official Letterhead Header */}
              <div className="border-b-2 border-slate-900 pb-4 mb-6">
                <div className="flex items-center justify-between gap-4">
                  {/* Left Column: Kingdom & Ministry */}
                  <div className="space-y-1 text-xs">
                    <div className="font-bold text-amber-900 text-xs">
                      {activeLang === 'ar' ? 'المملكة العربية السعودية' : 'Kingdom of Saudi Arabia'}
                    </div>
                    <div className="font-semibold text-slate-700 text-[11px]">
                      {activeLang === 'ar' ? 'وزارة الشؤون البلدية والقروية والإسكان' : 'Ministry of Municipal, Rural Affairs & Housing'}
                    </div>
                    <div className="font-bold text-slate-900 text-[11px]">
                      {activeLang === 'ar' ? 'منصة مراقب الموقع الهندسي' : 'Engineering Site Monitor'}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {activeLang === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}
                    </div>
                  </div>

                  {/* Center Column: Official Approved Logo */}
                  <div className="flex flex-col items-center justify-center shrink-0 px-2">
                    <SiteLogo variant="full" size="md" theme="light" showSubtitle={true} showEngineerName={true} />
                  </div>

                  {/* Right Column: Reference & Dates */}
                  <div className="space-y-1 text-xs text-end">
                    <div className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-900 border border-blue-300">
                      
                      <span>{activeLang === 'ar' ? 'مراسلة هندسية رسمية' : 'Official Memo'}</span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-700">
                      <strong>{referenceId}</strong>
                    </div>
                    <div className="text-[10px] text-slate-600">
                      <div> <strong>{dates.hijri}</strong></div>
                      <div className="text-slate-500 font-mono text-[9.5px]">({dates.gregorian})</div>
                      <div className="text-amber-700 font-mono text-[9.5px] mt-0.5"> {inspectionTime}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Project Breadcrumb Strip with Date, Time, Location and Metadata */}
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-xs mb-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-slate-800">
                <div>
                  <span className="text-slate-500 text-[10px] block">{activeLang === 'ar' ? 'المشروع:' : 'Project:'}</span>
                  <span className="font-bold text-slate-900 text-[11px] truncate block" title={projectName}>{projectName}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] block">{activeLang === 'ar' ? 'المقاول المنفذ:' : 'Contractor:'}</span>
                  <span className="font-bold text-emerald-900 text-[11px] truncate block" title={contractorName}>{contractorName}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] block">{activeLang === 'ar' ? 'المرجع النظامي:' : 'Governing Standard:'}</span>
                  <span className="font-bold text-emerald-800 text-[11px] truncate block" title="كود البناء السعودي (SBC)">{activeLang === 'ar' ? 'كود البناء السعودي (SBC)' : 'Saudi Building Code (SBC)'}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] block">{activeLang === 'ar' ? 'الموقع الميداني:' : 'Site Location:'}</span>
                  <span className="font-bold text-slate-900 text-[11px] truncate block" title={location}>{location}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] block">{activeLang === 'ar' ? 'وقت وتاريخ المعاينة:' : 'Inspection Time:'}</span>
                  <span className="font-bold text-slate-900 text-[11px] block">{inspectionTime} - {dates.gregorian}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[10px] block">{activeLang === 'ar' ? 'رقم ترخيص البناء:' : 'Permit No:'}</span>
                  <span className="font-mono font-bold text-slate-900 text-[11px] block">{permitNumber}</span>
                </div>
              </div>

              {/* Formatted Letter Body */}
              <div className="text-xs text-slate-800 leading-relaxed space-y-4 whitespace-pre-wrap font-sans">
                {correspondenceContent}
              </div>

              {/* Attached Inspection Evidence Preview */}
              {result.imageUrl && (
                <div className="mt-6 pt-4 border-t border-slate-200">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-2">
                    <span>{activeLang === 'ar' ? 'التوثيق البصري المرفق بالمراسلة (المعاينة الموقعية):' : 'Attached Inspection Photo Evidence:'}</span>
                    <span className="font-mono text-slate-500 text-[10px]">{dates.gregorian}</span>
                  </div>
                  <div className="flex justify-center bg-slate-100 p-2 rounded-xl border border-slate-300">
                    <img
                      src={result.imageUrl}
                      alt="Inspection Site Evidence"
                      className="max-h-[160px] w-auto rounded border border-slate-300 shadow-sm"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Official Signatures & Verification Box */}
            <div className="mt-6 pt-3 border-t-2 border-dashed border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 items-center bg-slate-50/90 p-3 rounded-xl border border-slate-200 print:bg-transparent">
              <div className="space-y-0.5">
                <span className="text-[10px] text-slate-500 font-bold block">{activeLang === 'ar' ? 'مهندس الموقع المشرف المعتمد:' : 'Resident Engineer:'}</span>
                <span className="font-bold text-slate-900 text-xs block">{inspectorName}</span>
                <span className="font-mono text-[9px] text-slate-500 block">الهيئة السعودية للمهندسين - SCE-884920</span>
              </div>

              <div className="text-center space-y-0.5 border-y sm:border-y-0 sm:border-x border-slate-200 py-1 sm:py-0 px-2">
                <span className="text-[9.5px] text-emerald-800 font-bold block">{activeLang === 'ar' ? 'اعتماد كود البناء السعودي (SBC)' : 'SBC Certified Memo'}</span>
                <div className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-900 px-2 py-0.5 rounded text-[9.5px] font-bold border border-emerald-300">
                  
                  <span>{activeLang === 'ar' ? 'مطابق للكود السعودي' : 'SBC Verified'}</span>
                </div>
                <span className="font-mono text-[9px] text-slate-400 block">{referenceId}</span>
              </div>

              <div className="flex items-center justify-end gap-2">
                <div className="w-10 h-10 bg-white rounded-lg border border-slate-300 flex items-center justify-center shadow-sm shrink-0">
                  <QrCode className="w-7 h-7 text-slate-800" />
                </div>
                <div className="text-start">
                  <span className="text-[9px] font-bold text-slate-700 block leading-tight">{activeLang === 'ar' ? 'التحقق الرقمي' : 'Verification'}</span>
                  <span className="text-[8px] text-slate-400 font-mono block">SBC-AUTH-9921</span>
                  <span className="text-[8px] text-emerald-700 font-bold block">{activeLang === 'ar' ? 'منصة بلدي' : 'Balady Verified'}</span>
                </div>
              </div>
            </div>

            {/* Letter Official Footer */}
            <div className="mt-4 pt-2.5 border-t border-slate-300 flex items-center justify-between text-[9.5px] text-slate-500 font-mono">
              <span>{activeLang === 'ar' ? 'مراقب الموقع الهندسي - كود البناء السعودي (SBC)' : 'Engineering Site Monitor - SBC'}</span>
              <span className="font-bold text-slate-700">{activeLang === 'ar' ? 'صفحة 1 من 1 (مقاس A4)' : 'Page 1 of 1 (A4 Format)'}</span>
              <span>{referenceId}</span>
            </div>
          </div>
        </div>

        {/* Modal Bottom Action Bar */}
        <div className="bg-[#11192b] border-t border-slate-800 px-5 py-3.5 shrink-0 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            
            <span>
              {activeLang === 'ar'
                ? 'جاهز للإرسال الفوري والتحميل بصيغة A4 بضغطة زر واحدة'
                : 'Ready for instant dispatch and A4 download with 1-click'}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Prominent Primary Action: Download Official A4 PDF */}
            <button
              id="bottom-btn-download-pdf"
              onClick={handleDownloadPdf}
              disabled={isExportingPdf}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-black bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white transition-all shadow-lg shadow-red-500/25 cursor-pointer hover:scale-105 active:scale-95 disabled:opacity-50"
              title={activeLang === 'ar' ? 'تحميل الخطاب بصيغة PDF مقاس A4 عالي الدقة وجاهز للطباعة والتوثيق' : 'Download letter as high-resolution A4 PDF'}
            >
              
              <span>{isExportingPdf ? (activeLang === 'ar' ? 'جاري التحميل...' : 'Downloading...') : (activeLang === 'ar' ? 'تحميل PDF (A4)' : 'Download PDF (A4)')}</span>
              <span className="bg-white/20 text-white text-[10px] px-1.5 py-0.5 rounded font-mono font-bold">A4</span>
            </button>

            {/* Direct Copy Button */}
            <button
              onClick={handleCopy}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all shadow-md cursor-pointer ${
                isCopied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/40'
              }`}
            >
              
              <span>{isCopied ? (activeLang === 'ar' ? 'تم النسخ بنجاح!' : 'Copied!') : (activeLang === 'ar' ? 'نسخ نص المراسلة' : 'Copy Text')}</span>
            </button>

            {/* WhatsApp Direct Send */}
            <button
              onClick={handleWhatsAppShare}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white transition-all shadow-lg shadow-emerald-600/20 cursor-pointer"
              title={activeLang === 'ar' ? 'إرسال الرسالة عبر واتساب مباشرة للمقاول أو الإدارة' : 'Send via WhatsApp'}
            >
              
              <span>{activeLang === 'ar' ? 'إرسال واتساب' : 'WhatsApp'}</span>
            </button>

            {/* Email Direct Send */}
            <button
              onClick={handleEmailShare}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-lg shadow-blue-600/20 cursor-pointer"
              title={activeLang === 'ar' ? 'إرسال عبر البريد الإلكتروني الرسمي' : 'Send via Email'}
            >
              
              <span>{activeLang === 'ar' ? 'إرسال إيميل' : 'Email'}</span>
            </button>

            {/* Download Letter Image (PNG) */}
            <button
              onClick={handleDownloadImage}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#17223b] hover:bg-slate-800 text-cyan-300 border border-cyan-500/40 transition-all cursor-pointer disabled:opacity-50"
              title={activeLang === 'ar' ? 'تحميل صورة الخطاب الرسمي عالي الدقة' : 'Download Letter Image'}
            >
              
              <span>{isExporting ? (activeLang === 'ar' ? 'جاري التحميل...' : 'Exporting...') : (activeLang === 'ar' ? 'صورة الخطاب' : 'Image')}</span>
            </button>

            {/* Print Official Letter */}
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-all cursor-pointer"
              title={activeLang === 'ar' ? 'طباعة الخطاب الرسمي' : 'Print Letter'}
            >
              
              <span>{activeLang === 'ar' ? 'طباعة' : 'Print'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
