import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { toPng } from 'html-to-image';
import {
  DailySiteReport,
  ProjectFile,
  RectificationFollowUpItem,
  SavedInspectionRecord,
} from '../types';
import { getNcrStatusMeta, isNcrOverdue } from '../services/platformStore';
import { buildGoogleMapsUrl, buildOsmUrl, latLngToUtmGridReference } from '../services/mapService';

export interface SurveyHandoffPayload {
  id: string;
  recordType: 'finding' | 'inspection' | 'ncr';
  title: string;
  projectName: string;
  elementCategory: string;
  severity: string;
  sbcReference: string;
  locationName: string;
  latitude: number;
  longitude: number;
  gpsAccuracyMeters?: number;
  gridReference?: string;
  capturedAt: string;
  axisGrid?: string;
  floorLevel?: string;
  elevationLevel?: string;
  correctiveAction?: string;
  beforeImageUrl?: string;
  afterImageUrl?: string;
  planPinSummary?: string;
  engineerReviewStatus?: string;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: (string | number | boolean | undefined | null)[][]
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  // UTF-8 BOM guarantees clean Arabic rendering in Excel
  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadXlsxSheet(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number | boolean | undefined | null)[][],
  isRtl: boolean = true
): void {
  const aoa = [headers, ...rows.map((r) => r.map((cell) => (cell === undefined || cell === null ? '' : cell)))];
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = headers.map((h, colIdx) => {
    const maxLen = Math.max(
      String(h).length,
      ...rows.map((r) => String(r[colIdx] ?? '').length)
    );
    return { wch: Math.min(48, Math.max(14, maxLen + 4)) };
  });
  wb.Workbook = wb.Workbook || {};
  wb.Workbook.Views = [{ RTL: isRtl }];
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31) || 'Sheet1');
  const finalName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, finalName);
}

export function exportInspectionsCsv(
  records: SavedInspectionRecord[],
  language: 'ar' | 'en'
): void {
  const isEn = language === 'en';
  const headers = isEn
    ? ['Inspection ID', 'Title', 'Project', 'Location', 'Element', 'Compliance (%)', 'Critical', 'Medium', 'Minor', 'Status', 'Latitude', 'Longitude', 'Accuracy (m)', 'Grid Reference', 'Date']
    : ['رقم الفحص', 'العنوان', 'المشروع', 'الموقع', 'العنصر الإنشائي', 'نسبة الامتثال (%)', 'حرج', 'متوسط', 'بسيط', 'الحالة', 'خط العرض', 'خط الطول', 'دقة GPS (م)', 'المرجع الشبكي', 'التاريخ'];

  const rows = records.map((rec) => [
    rec.id,
    rec.title,
    rec.projectName,
    rec.locationName || rec.location,
    rec.elementCategoryLabel || rec.elementType || '-',
    rec.complianceScore,
    rec.criticalDefectsCount ?? rec.criticalCount ?? 0,
    rec.mediumDefectsCount ?? rec.mediumCount ?? 0,
    rec.minorDefectsCount ?? rec.minorCount ?? 0,
    rec.overallStatus || rec.status || '-',
    rec.latitude ?? '',
    rec.longitude ?? '',
    rec.gpsAccuracyMeters ?? '',
    rec.gridReference || (rec.latitude && rec.longitude ? latLngToUtmGridReference(rec.latitude, rec.longitude) : '-'),
    rec.dateFormatted || rec.timestamp.split('T')[0],
  ]);

  downloadCsv(isEn ? 'site-inspections-log.csv' : 'سجل-الفحوصات-الميدانية.csv', headers, rows);
}

export function exportInspectionsXlsx(
  records: SavedInspectionRecord[],
  language: 'ar' | 'en'
): void {
  const isEn = language === 'en';
  const headers = isEn
    ? ['Inspection ID', 'Title', 'Project', 'Location', 'Element', 'Compliance (%)', 'Critical', 'Medium', 'Minor', 'Status', 'Latitude', 'Longitude', 'Accuracy (m)', 'Grid Reference', 'Date']
    : ['رقم الفحص', 'العنوان', 'المشروع', 'الموقع', 'العنصر الإنشائي', 'نسبة الامتثال (%)', 'حرج', 'متوسط', 'بسيط', 'الحالة', 'خط العرض', 'خط الطول', 'دقة GPS (م)', 'المرجع الشبكي', 'التاريخ'];

  const rows = records.map((rec) => [
    rec.id,
    rec.title,
    rec.projectName,
    rec.locationName || rec.location,
    rec.elementCategoryLabel || rec.elementType || '-',
    rec.complianceScore,
    rec.criticalDefectsCount ?? rec.criticalCount ?? 0,
    rec.mediumDefectsCount ?? rec.mediumCount ?? 0,
    rec.minorDefectsCount ?? rec.minorCount ?? 0,
    rec.overallStatus || rec.status || '-',
    rec.latitude ?? '',
    rec.longitude ?? '',
    rec.gpsAccuracyMeters ?? '',
    rec.gridReference || (rec.latitude && rec.longitude ? latLngToUtmGridReference(rec.latitude, rec.longitude) : '-'),
    rec.dateFormatted || rec.timestamp.split('T')[0],
  ]);

  downloadXlsxSheet(
    isEn ? 'site-inspections-log.xlsx' : 'سجل-الفحوصات-الميدانية.xlsx',
    isEn ? 'Site Inspections' : 'سجل الفحوصات',
    headers,
    rows,
    !isEn
  );
}

export function exportObservationsNcrCsv(
  items: (RectificationFollowUpItem & { projectName?: string })[],
  language: 'ar' | 'en'
): void {
  const isEn = language === 'en';
  const headers = isEn
    ? ['Record ID', 'Type', 'Project', 'Title', 'Severity', 'Status', 'Overdue', 'SBC Reference', 'Location', 'Latitude', 'Longitude', 'Accuracy (m)', 'Grid Reference', 'Responsible Party', 'Due Date', 'Created']
    : ['المعرف', 'النوع', 'المشروع', 'العنوان', 'الخطورة', 'الحالة', 'متأخرة', 'مرجع SBC', 'الموقع', 'خط العرض', 'خط الطول', 'دقة GPS (م)', 'المرجع الشبكي', 'المسؤول', 'تاريخ الاستحقاق', 'تاريخ الإنشاء'];

  const rows = items.map((item) => {
    const statusMeta = getNcrStatusMeta(item.status, language);
    const overdue = isNcrOverdue(item);
    return [
      item.findingId || item.id,
      item.recordType === 'ncr' ? 'NCR' : isEn ? 'Observation' : 'ملاحظة',
      item.projectName || item.projectId || '-',
      item.title,
      item.severity,
      statusMeta.label,
      overdue ? (isEn ? 'Yes' : 'نعم') : isEn ? 'No' : 'لا',
      item.sbcCodeReference,
      item.locationName || item.locationDetails || item.elementCategory,
      item.latitude ?? '',
      item.longitude ?? '',
      item.gpsAccuracyMeters ?? '',
      item.gridReference || (item.latitude && item.longitude ? latLngToUtmGridReference(item.latitude, item.longitude) : '-'),
      item.responsibleParty,
      item.deadlineDate || item.timeframe,
      item.createdAt,
    ];
  });

  downloadCsv(isEn ? 'observations-ncr-register.csv' : 'سجل-الملاحظات-وعدم-المطابقة-NCR.csv', headers, rows);
}

export function exportObservationsNcrXlsx(
  items: (RectificationFollowUpItem & { projectName?: string })[],
  language: 'ar' | 'en'
): void {
  const isEn = language === 'en';
  const headers = isEn
    ? ['Record ID', 'Type', 'Project', 'Title', 'Severity', 'Status', 'Overdue', 'SBC Reference', 'Location', 'Latitude', 'Longitude', 'Accuracy (m)', 'Grid Reference', 'Google Maps', 'OpenStreetMap', 'Responsible Party', 'Due Date', 'Created']
    : ['المعرف', 'النوع', 'المشروع', 'العنوان', 'الخطورة', 'الحالة', 'متأخرة', 'مرجع SBC', 'الموقع', 'خط العرض', 'خط الطول', 'دقة GPS (م)', 'المرجع الشبكي', 'رابط خرائط جوجل', 'رابط OpenStreetMap', 'المسؤول', 'تاريخ الاستحقاق', 'تاريخ الإنشاء'];

  const rows = items.map((item) => {
    const statusMeta = getNcrStatusMeta(item.status, language);
    const overdue = isNcrOverdue(item);
    const lat = item.latitude;
    const lng = item.longitude;
    return [
      item.findingId || item.id,
      item.recordType === 'ncr' ? 'NCR' : isEn ? 'Observation' : 'ملاحظة',
      item.projectName || item.projectId || '-',
      item.title,
      item.severity,
      statusMeta.label,
      overdue ? (isEn ? 'Yes' : 'نعم') : isEn ? 'No' : 'لا',
      item.sbcCodeReference,
      item.locationName || item.locationDetails || item.elementCategory,
      lat ?? '',
      lng ?? '',
      item.gpsAccuracyMeters ?? '',
      item.gridReference || (lat && lng ? latLngToUtmGridReference(lat, lng) : '-'),
      lat && lng ? buildGoogleMapsUrl(lat, lng) : '-',
      lat && lng ? buildOsmUrl(lat, lng) : '-',
      item.responsibleParty,
      item.deadlineDate || item.timeframe,
      item.createdAt,
    ];
  });

  downloadXlsxSheet(
    isEn ? 'observations-ncr-register.xlsx' : 'سجل-الملاحظات-وعدم-المطابقة-NCR.xlsx',
    isEn ? 'Obs & NCR Register' : 'سجل الملاحظات وNCR',
    headers,
    rows,
    !isEn
  );
}

export function exportDailyReportsCsv(
  reports: DailySiteReport[],
  language: 'ar' | 'en'
): void {
  const isEn = language === 'en';
  const headers = isEn
    ? ['Report ID', 'Date', 'Project', 'Weather', 'Temp (C)', 'Wind (km/h)', 'Manpower Total', 'Manpower Breakdown', 'Equipment', 'Executed Works', 'Field Notes', 'Inspector']
    : ['رقم التقرير', 'التاريخ', 'المشروع', 'حالة الطقس', 'الحرارة (م)', 'الرياح (كم/س)', 'إجمالي العمالة', 'توزيع العمالة', 'المعدات بالموقع', 'الأعمال المنفذة', 'ملاحظات ميدانية', 'المهندس المراقب'];

  const rows = reports.map((rep) => [
    rep.id,
    rep.date,
    rep.projectName,
    rep.weatherCondition,
    rep.temperatureC,
    rep.windKmh,
    rep.manpowerTotal,
    rep.manpowerBreakdown,
    rep.equipmentOnSite,
    rep.executedWorks,
    rep.fieldNotes,
    rep.inspectorName,
  ]);

  downloadCsv(isEn ? 'daily-site-reports.csv' : 'التقارير-اليومية-للموقع.csv', headers, rows);
}

export function exportDashboardCsv(
  projects: ProjectFile[],
  inspections: SavedInspectionRecord[],
  dailyReports: DailySiteReport[],
  language: 'ar' | 'en'
): void {
  const isEn = language === 'en';
  const headers = isEn
    ? ['Project Code', 'Project Name', 'City', 'Contractor', 'Consultant', 'Progress (%)', 'Compliance (%)', 'Inspections', 'Open NCRs', 'Closed NCRs', 'Overdue NCRs', 'Daily Reports', 'Latitude', 'Longitude']
    : ['رمز المشروع', 'اسم المشروع', 'المدينة', 'المقاول', 'الاستشاري', 'نسبة الإنجاز (%)', 'الامتثال (%)', 'عدد الفحوصات', 'ملاحظات مفتوحة', 'ملاحظات مغلقة', 'ملاحظات متأخرة', 'التقارير اليومية', 'خط العرض', 'خط الطول'];

  const rows = projects.map((proj) => {
    const logs = proj.rectificationLog || [];
    const projInspCount = inspections.filter((i) => i.projectId === proj.id).length || proj.inspectionsCount || 0;
    const closedCount = logs.filter((l) => l.status === 'closed' || l.status === 'approved').length;
    const openCount = logs.length - closedCount;
    const overdueCount = logs.filter((l) => isNcrOverdue(l)).length;
    const drCount = dailyReports.filter((d) => d.projectId === proj.id).length;

    return [
      proj.projectCode,
      proj.name,
      proj.city || proj.location,
      proj.contractor || '-',
      proj.consultant || '-',
      proj.progressPercent ?? 0,
      proj.complianceScore,
      projInspCount,
      openCount,
      closedCount,
      overdueCount,
      drCount,
      proj.latitude ?? '',
      proj.longitude ?? '',
    ];
  });

  downloadCsv(isEn ? 'engineering-dashboard-summary.csv' : 'ملخص-لوحة-المتابعة-الهندسية.csv', headers, rows);
}

export function buildSurveyHandoffText(payload: SurveyHandoffPayload, language: 'ar' | 'en'): string {
  const gridRef = payload.gridReference || latLngToUtmGridReference(payload.latitude, payload.longitude);
  const gmaps = buildGoogleMapsUrl(payload.latitude, payload.longitude);
  const osm = buildOsmUrl(payload.latitude, payload.longitude);
  const accText = payload.gpsAccuracyMeters ? `+/- ${payload.gpsAccuracyMeters.toFixed(1)} m` : (language === 'ar' ? 'تقدير يدوي / على الخريطة' : 'Manual Map Pin');

  if (language === 'en') {
    return [
      `SURVEY TEAM HANDOFF BRIEF (${payload.id})`,
      `Project: ${payload.projectName}`,
      `Item / Finding: ${payload.title}`,
      `Element Category: ${payload.elementCategory} | Severity: ${payload.severity}`,
      `SBC Code Reference: ${payload.sbcReference}`,
      `Site Location Name: ${payload.locationName}`,
      `GPS Coordinates: ${payload.latitude.toFixed(6)}, ${payload.longitude.toFixed(6)}`,
      `GPS Accuracy: ${accText}`,
      `Grid Reference (UTM/MGRS): ${gridRef}`,
      `Captured At: ${payload.capturedAt}`,
      payload.axisGrid ? `Axis / Grid Line: ${payload.axisGrid}` : '',
      payload.floorLevel ? `Floor / Zone: ${payload.floorLevel}` : '',
      payload.elevationLevel ? `Elevation Level: ${payload.elevationLevel}` : '',
      payload.planPinSummary ? `Plan Pin Reference: ${payload.planPinSummary}` : '',
      payload.correctiveAction ? `Required Corrective Action: ${payload.correctiveAction}` : '',
      `Google Maps Pin: ${gmaps}`,
      `OpenStreetMap Pin: ${osm}`,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `نموذج تسليم مساحي للموقع (${payload.id})`,
    `المشروع: ${payload.projectName}`,
    `العنصر / الملاحظة: ${payload.title}`,
    `تصنيف العنصر: ${payload.elementCategory} | الخطورة: ${payload.severity}`,
    `مرجع الكود السعودي (SBC): ${payload.sbcReference}`,
    `اسم الموقع: ${payload.locationName}`,
    `الإحداثيات الجغرافية (GPS): ${payload.latitude.toFixed(6)}, ${payload.longitude.toFixed(6)}`,
    `دقة الموقع (GPS Accuracy): ${accText}`,
    `المرجع الشبكي (Grid Reference): ${gridRef}`,
    `تاريخ ووقت الالتقاط: ${payload.capturedAt}`,
    payload.axisGrid ? `المحور الإنشائي: ${payload.axisGrid}` : '',
    payload.floorLevel ? `الدور / القطاع: ${payload.floorLevel}` : '',
    payload.elevationLevel ? `المنسوب (Elevation): ${payload.elevationLevel}` : '',
    payload.planPinSummary ? `موقع الدبوس على المخطط: ${payload.planPinSummary}` : '',
    payload.correctiveAction ? `الإجراء التصحيحي المطلوب: ${payload.correctiveAction}` : '',
    `رابط خرائط Google Maps: ${gmaps}`,
    `رابط خريطة OpenStreetMap: ${osm}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function exportSurveyHandoffCsv(payload: SurveyHandoffPayload, language: 'ar' | 'en'): void {
  const isEn = language === 'en';
  const gridRef = payload.gridReference || latLngToUtmGridReference(payload.latitude, payload.longitude);
  const headers = isEn
    ? [
        'Handoff ID',
        'Record Type',
        'Project Name',
        'Item / Title',
        'Element Category',
        'Severity',
        'SBC Reference',
        'Site Location',
        'Latitude',
        'Longitude',
        'GPS Accuracy (m)',
        'Grid Reference',
        'Captured At',
        'Axis / Floor / Elevation',
        'Plan Pin',
        'Corrective Action',
        'Google Maps Link',
        'OpenStreetMap Link',
      ]
    : [
        'رقم التسليم',
        'النوع',
        'اسم المشروع',
        'العنوان / الملاحظة',
        'العنصر الهندسي',
        'الخطورة',
        'مرجع SBC',
        'اسم الموقع',
        'خط العرض',
        'خط الطول',
        'دقة GPS (م)',
        'المرجع الشبكي (Grid)',
        'تاريخ ووقت الالتقاط',
        'المحور / الدور / المنسوب',
        'موقع الدبوس على المخطط',
        'الإجراء التصحيحي',
        'رابط Google Maps',
        'رابط OpenStreetMap',
      ];

  const rows = [
    [
      payload.id,
      payload.recordType,
      payload.projectName,
      payload.title,
      payload.elementCategory,
      payload.severity,
      payload.sbcReference,
      payload.locationName,
      payload.latitude.toFixed(6),
      payload.longitude.toFixed(6),
      payload.gpsAccuracyMeters !== undefined ? payload.gpsAccuracyMeters.toFixed(1) : '-',
      gridRef,
      payload.capturedAt,
      [payload.axisGrid, payload.floorLevel, payload.elevationLevel].filter(Boolean).join(' | ') || '-',
      payload.planPinSummary || '-',
      payload.correctiveAction || '-',
      buildGoogleMapsUrl(payload.latitude, payload.longitude),
      buildOsmUrl(payload.latitude, payload.longitude),
    ],
  ];

  downloadCsv(
    isEn ? `survey-handoff-${payload.id}.csv` : `التسليم-المساحي-${payload.id}.csv`,
    headers,
    rows
  );
}

export function exportSurveyHandoffXlsx(payload: SurveyHandoffPayload, language: 'ar' | 'en'): void {
  const isEn = language === 'en';
  const gridRef = payload.gridReference || latLngToUtmGridReference(payload.latitude, payload.longitude);
  const headers = isEn
    ? ['Field', 'Value']
    : ['البيان المساحي والهندسي', 'القيمة المعتمدة'];

  const rows: [string, string | number][] = [
    [isEn ? 'Handoff Reference ID' : 'الرقم المرجعي للتسليم', payload.id],
    [isEn ? 'Project Name' : 'اسم المشروع', payload.projectName],
    [isEn ? 'Record Title' : 'عنوان الملاحظة / الفحص', payload.title],
    [isEn ? 'Element Category' : 'العنصر الهندسي', payload.elementCategory],
    [isEn ? 'Severity' : 'درجة الخطورة', payload.severity],
    [isEn ? 'SBC Clause Reference' : 'مرجع الكود السعودي (SBC)', payload.sbcReference],
    [isEn ? 'Site Location Name' : 'اسم الموقع الجغرافي', payload.locationName],
    [isEn ? 'GPS Latitude' : 'خط العرض (Latitude)', payload.latitude.toFixed(6)],
    [isEn ? 'GPS Longitude' : 'خط الطول (Longitude)', payload.longitude.toFixed(6)],
    [
      isEn ? 'GPS Accuracy (meters)' : 'دقة الإحداثيات بالمتر (GPS Accuracy)',
      payload.gpsAccuracyMeters !== undefined ? `+/- ${payload.gpsAccuracyMeters.toFixed(1)} m` : (isEn ? 'Manual Map Pin' : 'تحديد يدوي على الخريطة'),
    ],
    [isEn ? 'Grid Reference (UTM/MGRS)' : 'المرجع الشبكي (Grid Reference)', gridRef],
    [isEn ? 'Captured Timestamp' : 'تاريخ ووقت الالتقاط', payload.capturedAt],
    [isEn ? 'Axis / Floor / Elevation' : 'المحور / الدور / المنسوب', [payload.axisGrid, payload.floorLevel, payload.elevationLevel].filter(Boolean).join(' | ') || '-'],
    [isEn ? 'Plan Deviation Pin' : 'موقع الدبوس على المخطط', payload.planPinSummary || '-'],
    [isEn ? 'Corrective Action' : 'الإجراء التصحيحي المطلوب', payload.correctiveAction || '-'],
    [isEn ? 'Google Maps Pin URL' : 'رابط خرائط جوجل (Google Maps)', buildGoogleMapsUrl(payload.latitude, payload.longitude)],
    [isEn ? 'OpenStreetMap Pin URL' : 'رابط خريطة الشوارع (OpenStreetMap)', buildOsmUrl(payload.latitude, payload.longitude)],
  ];

  downloadXlsxSheet(
    isEn ? `survey-handoff-${payload.id}.xlsx` : `التسليم-المساحي-${payload.id}.xlsx`,
    isEn ? 'Survey Handoff' : 'التسليم المساحي',
    headers,
    rows,
    !isEn
  );
}

export async function exportSurveyHandoffPdf(element: HTMLElement, filename: string): Promise<void> {
  const dataUrl = await toPng(element, {
    quality: 0.96,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
  });
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  const imgProps = pdf.getImageProperties(dataUrl);
  const pageWidth = pdf.internal.pageSize.getWidth() - 16;
  const pageHeight = (imgProps.height * pageWidth) / imgProps.width;
  const maxH = pdf.internal.pageSize.getHeight() - 16;
  if (pageHeight <= maxH) {
    pdf.addImage(dataUrl, 'PNG', 8, 8, pageWidth, pageHeight, undefined, 'FAST');
  } else {
    const scaledW = (pageWidth * maxH) / pageHeight;
    pdf.addImage(dataUrl, 'PNG', (210 - scaledW) / 2, 8, scaledW, maxH, undefined, 'FAST');
  }
  pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}
